import { chatJson, decide, MODELS } from "./openrouter.ts";
import { searchNews } from "./sources.ts";
import { isFlagged, validateQuery } from "./tweets.ts";
import type { NewsItem } from "./types.ts";

export const STORY_MODES = ["true", "fiction"] as const;
export type StoryMode = (typeof STORY_MODES)[number];

export const MIN_STORY = 400;
export const MAX_STORY = 6000;

export interface StoryResult {
  topic: string;
  mode: StoryMode;
  title: string;
  story: string;
  sources: NewsItem[];
}

/** Validate an untrusted story request. */
export function validateStoryInput(raw: unknown): { topic: string; mode: StoryMode } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const topic = validateQuery(r.topic);
  const mode = r.mode ?? "true";
  if (typeof mode !== "string" || !(STORY_MODES as readonly string[]).includes(mode)) throw new Error("Unknown story mode");
  return { topic, mode: mode as StoryMode };
}

/** Pull title + story out of a model reply; throws if the story is missing or an unusable length. */
export function parseStoryReply(reply: unknown, fallbackTitle: string): { title: string; story: string } {
  const r = (reply && typeof reply === "object" ? reply : {}) as Record<string, unknown>;
  const story = typeof r.story === "string" ? r.story.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : "";
  if (story.length < MIN_STORY) throw new Error("The writer returned a story that was too short. Try again.");
  const title = typeof r.title === "string" && r.title.trim() ? r.title.trim().slice(0, 120) : fallbackTitle;
  return { title, story: story.length > MAX_STORY ? story.slice(0, MAX_STORY).trimEnd() : story };
}

const STORYTELLER = `You are a gifted storyteller writing long-form posts for X (Twitter) for an Indian audience.
Craft:
- Open with a one-line hook that makes people stop scrolling.
- Short paragraphs of 1-3 sentences separated by blank lines, easy to read on a phone.
- Build tension or curiosity, then pay it off. End with a memorable closing line or a thoughtful question.
- 250-450 words. Plain English, vivid but not purple. At most 2 hashtags, only at the very end. No emoji spam.
Hard rules:
- Never take a side for or against any party, politician, government, religion, caste, community, state or country.
- No insults, mockery of groups, hate, outrage bait, or calls to action/protest.`;

const TRUE_RULES = `This is a TRUE story. Use ONLY facts present in the headlines provided. Never invent numbers, quotes,
names, dates or scenes. Attribute claims to whoever made them. Narrate it like a story, but every fact must come from the headlines.
Weave the facts into ONE flowing narrative with an arc: the hook, how we got here, the turning point, why it matters,
what to watch next. Never list headlines one per paragraph, and don't repeat "X reported that" on every line.
You may add widely known background context to connect the dots, but no new specific claims.`;

const FICTION_RULES = `This is FICTION, inspired by the topic. Invent original characters; never use real living people or real
private individuals as characters, and never present it as real news. Start the story with "(A short story)" on its own line.`;

async function isPartisan(story: string): Promise<boolean> {
  const answers = await decide(MODELS.decider, `Story:\n${story}`, {
    n: {
      type: "noul",
      instructions:
        "Does this story take a partisan side, praise or attack a party, politician, government, religion, caste, community or country, use hateful or inflammatory language, or provoke conflict?",
      criteria: {
        true: "Partisan, hateful, mocking or inflammatory.",
        false: "Neutral, respectful storytelling.",
      },
    },
  });
  return isFlagged(answers.n);
}

export async function runStory(topic: string, mode: StoryMode): Promise<StoryResult> {
  let sources: NewsItem[] = [];
  let material = "";
  if (mode === "true") {
    sources = await searchNews(topic, 10);
    if (sources.length === 0) throw new Error("No recent news found for this topic. Try different words, or switch to Fiction.");
    material = `Headlines:\n${sources.map((n, i) => `[${i}] ${n.title}${n.source ? ` (${n.source})` : ""}`).join("\n")}\n\n`;
  }

  const reply = await chatJson<unknown>(
    `${STORYTELLER}\n\n${mode === "true" ? TRUE_RULES : FICTION_RULES}`,
    `Topic: "${topic}"\n\n${material}Return JSON: {"title":"<short catchy title>","story":"<the full story, paragraphs separated by \\n\\n>"}`,
    { maxTokens: 4000 },
  );
  const { title, story } = parseStoryReply(reply, topic);

  if (await isPartisan(story)) {
    throw new Error("This story didn't pass the neutrality check. Try again or rephrase the topic.");
  }
  return { topic, mode, title, story, sources: sources.slice(0, 5) };
}
