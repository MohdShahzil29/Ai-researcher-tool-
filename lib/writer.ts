import { chatJson, decide, MODELS, type DecisionQuestion } from "./openrouter.ts";
import { isFlagged, isTweetValid, normalizeImages } from "./tweets.ts";
import type { Topic, Tweet } from "./types.ts";

export const VOICE = `You are a sharp, neutral Indian news commentator writing for X (Twitter).
Voice: observant, analytical, informative, lightly witty — a commentator, never a partisan.
Hard rules:
- Never take a side for or against any party, politician, government, religion, caste, community, state or country.
- No insults, mockery of groups, accusations, loaded words, outrage bait, or calls to action/protest.
- Political topics are allowed: explain what happened, why it matters, what to watch, or ask a balanced open question.
- Only use facts present in the provided headlines. Never invent numbers or quotes. Attribute claims and
  allegations to whoever made them ("X alleges", "per FT") instead of stating them as fact.
- Be a commentator, not a headline copier: add one line of insight — context, why it matters, the trade-off,
  or what to watch next. Vary openings; do not start tweets with "Reports say".
- Each tweet at most 260 characters including at most 2 relevant hashtags. English.
- Images: 2 to 4 ideas per tweet. Each is a concrete visual (news photo, symbolic stock photo, chart or infographic)
  with a short search phrase for stock/news photo sites. Avoid private individuals; prefer symbolic or official imagery.`;

interface DraftReply {
  tweets?: { index?: number; category?: string; text?: string; images?: unknown }[];
}

function topicBlock(topics: Topic[], styles: string[] = []): string {
  return topics
    .map((t, i) => {
      const heads = t.news.slice(0, 4).map((n) => `   - ${n.title}${n.source ? ` (${n.source})` : ""}`);
      const style = styles[i] ? `\n   Style: ${styles[i]}` : "";
      return `[${i}] ${t.title}${t.traffic ? ` — searches: ${t.traffic}` : ""}\n${heads.join("\n") || "   - (no headlines)"}${style}`;
    })
    .join("\n");
}

let counter = 0;
function newId(): string {
  return `${Date.now().toString(36)}-${(counter++).toString(36)}`;
}

/** Write one tweet per topic (single writer call). */
export async function writeTweets(topics: Topic[], categories: string[] = [], styles: string[] = []): Promise<Tweet[]> {
  if (topics.length === 0) return [];
  const reply = await chatJson<DraftReply>(
    VOICE,
    `Current stories for an Indian audience. Write exactly one tweet for EACH numbered topic below.
Where a topic has a "Style" line, follow it (the hard rules above still apply).
Return JSON: {"tweets":[{"index":<topic number>,"category":"<politics|business|sports|entertainment|tech|world|society|other>","text":"<tweet>","images":[{"description":"...","search":"..."}]}]}

${topicBlock(topics, styles)}`,
  );
  return (reply.tweets ?? []).flatMap((d) => {
    const i = typeof d.index === "number" ? d.index : -1;
    const topic = topics[i];
    if (!topic || typeof d.text !== "string") return [];
    return [
      {
        id: newId(),
        topic: topic.title,
        category: categories[i] || d.category || "other",
        text: d.text.trim(),
        images: normalizeImages(d.images),
        sources: topic.news.slice(0, 3),
      },
    ];
  });
}

/** Decider V1.3: probability each tweet is partisan/inflammatory. Keyed by tweet index. */
async function neutralityScores(tweets: Tweet[]): Promise<Record<string, unknown>> {
  const state = tweets.map((t, i) => `Tweet ${i}: ${t.text}`).join("\n\n");
  const questions: Record<string, DecisionQuestion> = {};
  tweets.forEach((_, i) => {
    questions[`n${i}`] = {
      type: "noul",
      instructions: `Consider only "Tweet ${i}". Does it take a partisan side, praise or attack a party, politician, government, religion, caste, community or country, use loaded or inflammatory language, or provoke conflict?`,
      criteria: {
        true: "Partisan, one-sided, mocking, accusatory or inflammatory.",
        false: "Neutral commentary: facts, context, stakes, or a balanced open question.",
      },
    };
  });
  return decide(MODELS.decider, state, questions);
}

function needsFix(t: Tweet): boolean {
  return !isTweetValid(t.text) || t.images.length < 2;
}

async function rewrite(tweets: Tweet[]): Promise<Tweet[]> {
  const reply = await chatJson<DraftReply>(
    VOICE,
    `These draft tweets failed review (too long, missing 2-4 images, or not neutral enough).
Rewrite each as strictly neutral commentary, at most 260 characters, with 2-4 image ideas.
Return JSON: {"tweets":[{"index":<number>,"text":"...","images":[{"description":"...","search":"..."}]}]}

${tweets.map((t, i) => `[${i}] Topic: ${t.topic}\nDraft: ${t.text}`).join("\n\n")}`,
  );
  return (reply.tweets ?? []).flatMap((d) => {
    const orig = typeof d.index === "number" ? tweets[d.index] : undefined;
    if (!orig || typeof d.text !== "string") return [];
    const images = normalizeImages(d.images);
    return [{ ...orig, text: d.text.trim(), images: images.length >= 2 ? images : orig.images }];
  });
}

/**
 * Neutrality + format gate. Failing tweets get one rewrite and one re-check;
 * anything still failing is dropped.
 */
export async function reviewTweets(tweets: Tweet[]): Promise<{ passed: Tweet[]; dropped: number }> {
  if (tweets.length === 0) return { passed: [], dropped: 0 };
  const scores = await neutralityScores(tweets);
  const passed: Tweet[] = [];
  const failed: Tweet[] = [];
  tweets.forEach((t, i) => {
    const a = scores[`n${i}`] as { noul?: number } | undefined;
    const scored = { ...t, neutrality: typeof a?.noul === "number" ? a.noul : undefined };
    (isFlagged(a) || needsFix(t) ? failed : passed).push(scored);
  });
  if (failed.length === 0) return { passed, dropped: 0 };

  const rewritten = (await rewrite(failed)).filter((t) => !needsFix(t));
  if (rewritten.length === 0) return { passed, dropped: failed.length };
  const second = await neutralityScores(rewritten);
  rewritten.forEach((t, i) => {
    const a = second[`n${i}`] as { noul?: number } | undefined;
    if (!isFlagged(a)) passed.push({ ...t, neutrality: a?.noul });
  });
  return { passed, dropped: tweets.length - passed.length };
}

