import { decide, MODELS, type DecisionQuestion } from "./openrouter.ts";
import { recentPostedTitles } from "./posted.ts";
import { fetchKindTopics, fetchTrendingTopics } from "./sources.ts";
import { DEFAULT_KINDS, interleaveByKind, TOPIC_STYLES, type TopicKind } from "./topics.ts";
import { todayIST } from "./store.ts";
import { DEFAULT_COUNT, diversifyTopics, excludePostedTopics, pickTopTopics } from "./tweets.ts";
import type { DailyResult, Topic, Tweet } from "./types.ts";
import { reviewTweets, writeTweets } from "./writer.ts";

/** Extra topics written in the first round, since some drafts fail review. */
const BUFFER = 3;
const MAX_ROUNDS = 3;
const WRITE_CONCURRENCY = 3;
const WRITE_BATCH = 5;
/** Max topics per category in the first pick, so the day's set stays varied. */
const PER_CATEGORY = 3;

const CATEGORIES: Record<string, string> = {
  politics: "Indian politics, government, elections, policy, parliament",
  business: "Economy, markets, companies, prices, jobs",
  sports: "Cricket and all other sports",
  entertainment: "Films, music, celebrities, OTT, TV",
  tech: "Technology, science, startups, AI, space",
  world: "International affairs and foreign news",
  society: "Weather, education, health, crime, local or social issues",
  other: "Anything else",
};

/** Decider Flash ranks topics by India relevance and assigns a category. */
async function rankTopics(topics: Topic[]): Promise<{ ranked: Topic[]; category: Map<Topic, string> }> {
  const state = topics
    .map((t, i) => `Topic ${i}: ${t.title}${t.traffic ? ` (searches ${t.traffic})` : ""} | ${t.news
      .slice(0, 2)
      .map((n) => n.title)
      .join(" | ")}`)
    .join("\n");
  const questions: Record<string, DecisionQuestion> = {};
  topics.forEach((_, i) => {
    questions[`t${i}`] = {
      type: "score",
      instructions: `How strongly is "Topic ${i}" trending and worth commenting on for a broad Indian audience on X today?`,
      criteria: ["Niche or stale", "Moderately interesting", "Major trending story in India today"],
    };
    questions[`c${i}`] = { type: "choice", instructions: `Category of "Topic ${i}"`, criteria: CATEGORIES };
  });

  let answers: Record<string, unknown> = {};
  try {
    answers = await decide(MODELS.deciderFlash, state, questions);
  } catch (err) {
    // Ranking is an optimisation; fall back to feed order rather than failing the run.
    console.warn("Topic ranking failed, using feed order:", (err as Error).message);
  }
  const category = new Map<Topic, string>();
  topics.forEach((t, i) => {
    const c = answers[`c${i}`] as { type?: string; choice?: string } | undefined;
    if (c?.type === "choice" && c.choice) category.set(t, c.choice);
  });
  const ranked = diversifyTopics(pickTopTopics(topics, answers, topics.length), category, PER_CATEGORY);
  return { ranked, category };
}

/** Total candidate topics sent to ranking when several kinds are selected. */
const CANDIDATE_BUDGET = 45;

/** Fetch candidates for every selected kind; tag each topic with its kind, de-duplicated across kinds. */
async function gatherTopics(kinds: TopicKind[]): Promise<{ topics: Topic[]; kindOf: Map<Topic, TopicKind> }> {
  const perKind = Math.ceil(CANDIDATE_BUDGET / kinds.length);
  const settled = await Promise.allSettled(
    kinds.map((k) => (k === "trending" ? fetchTrendingTopics() : fetchKindTopics(k))),
  );
  const topics: Topic[] = [];
  const kindOf = new Map<Topic, TopicKind>();
  const seen = new Set<string>();
  settled.forEach((r, i) => {
    if (r.status !== "fulfilled") {
      console.warn(`Loading "${kinds[i]}" topics failed:`, (r.reason as Error)?.message);
      return;
    }
    for (const t of r.value.slice(0, perKind)) {
      const key = t.title.toLowerCase().replace(/\W+/g, " ").trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      topics.push(t);
      kindOf.set(t, kinds[i]);
    }
  });
  if (topics.length === 0) throw new Error("Could not load stories for the selected topics (network issue?)");
  return { topics, kindOf };
}

async function writeInBatches(topics: Topic[], category: Map<Topic, string>, style: Map<Topic, string>): Promise<Tweet[]> {
  const batches: Topic[][] = [];
  for (let i = 0; i < topics.length; i += WRITE_BATCH) batches.push(topics.slice(i, i + WRITE_BATCH));
  // Small worker pool: free models rate-limit bursts.
  const results: PromiseSettledResult<Tweet[]>[] = new Array(batches.length);
  let next = 0;
  async function worker() {
    while (next < batches.length) {
      const i = next++;
      const b = batches[i];
      results[i] = await writeTweets(
        b,
        b.map((t) => category.get(t) ?? ""),
        b.map((t) => style.get(t) ?? ""),
      ).then(
        (value) => ({ status: "fulfilled" as const, value }),
        (reason: unknown) => ({ status: "rejected" as const, reason }),
      );
    }
  }
  await Promise.all(Array.from({ length: Math.min(WRITE_CONCURRENCY, batches.length) }, worker));
  const ok = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const firstError = results.find((r) => r.status === "rejected");
  if (ok.length === 0 && firstError?.status === "rejected") throw firstError.reason;
  return ok;
}

export async function runDaily(count: number = DEFAULT_COUNT, kinds: TopicKind[] = DEFAULT_KINDS): Promise<DailyResult> {
  const [{ topics: allTopics, kindOf }, postedTitles] = await Promise.all([gatherTopics(kinds), recentPostedTitles()]);
  const topics = excludePostedTopics(allTopics, postedTitles);
  if (topics.length === 0) throw new Error("Every story for these topics was already posted. Try again later.");
  const { ranked: byScore, category: llmCategory } = await rankTopics(topics);
  const ranked = kinds.length > 1 ? interleaveByKind(byScore, kindOf, kinds) : byScore;

  // Chosen topic (e.g. "bollywood") is the label; trending keeps the model's category.
  const category = new Map<Topic, string>();
  const style = new Map<Topic, string>();
  for (const t of topics) {
    const kind = kindOf.get(t) ?? "trending";
    const c = kind === "trending" ? llmCategory.get(t) : kind;
    if (c) category.set(t, c);
    if (TOPIC_STYLES[kind]) style.set(t, TOPIC_STYLES[kind]);
  }

  const tweets: Tweet[] = [];
  let dropped = 0;
  let cursor = 0;
  for (let round = 0; round < MAX_ROUNDS && tweets.length < count && cursor < ranked.length; round++) {
    const missing = count - tweets.length;
    const take = round === 0 ? missing + BUFFER : missing + 2;
    const slice = ranked.slice(cursor, cursor + take);
    cursor += take;
    const drafts = await writeInBatches(slice, category, style);
    const review = await reviewTweets(drafts);
    tweets.push(...review.passed);
    dropped += review.dropped + (slice.length - drafts.length);
  }

  return {
    date: todayIST(),
    generatedAt: new Date().toISOString(),
    requested: count,
    topics: kinds,
    tweets: tweets.slice(0, count),
    dropped,
  };
}
