import type { ImageIdea, NewsItem, Topic, Tweet } from "./types.ts";

export const MAX_TWEET = 280;
export const MAX_QUERY = 200;
export const FLAG_THRESHOLD = 0.5;

/** Parse the first JSON object/array in a model reply (tolerates ``` fences and prose). */
export function extractJson<T = unknown>(text: string): T {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    /* fall through */
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1]) as T;
    } catch {
      /* fall through */
    }
  }
  // Scan for a balanced {...} or [...] honouring strings.
  for (let start = 0; start < trimmed.length; start++) {
    const open = trimmed[start];
    if (open !== "{" && open !== "[") continue;
    const close = open === "{" ? "}" : "]";
    let depth = 0;
    let inStr = false;
    for (let i = start; i < trimmed.length; i++) {
      const c = trimmed[i];
      if (inStr) {
        if (c === "\\") i++;
        else if (c === '"') inStr = false;
      } else if (c === '"') inStr = true;
      else if (c === open) depth++;
      else if (c === close && --depth === 0) {
        try {
          return JSON.parse(trimmed.slice(start, i + 1)) as T;
        } catch {
          break;
        }
      }
    }
  }
  throw new Error("Model reply did not contain valid JSON");
}

export function isTweetValid(text: unknown): text is string {
  return typeof text === "string" && text.trim().length > 0 && text.length <= MAX_TWEET;
}

/**
 * True unless the Decider gave a usable "noul" answer at or below the threshold.
 * Refusals, missing keys and unexpected types count as "not verified".
 */
export function isFlagged(answer: unknown): boolean {
  if (!answer || typeof answer !== "object") return true;
  const a = answer as { type?: unknown; noul?: unknown };
  return !(a.type === "noul" && typeof a.noul === "number" && a.noul <= FLAG_THRESHOLD);
}

export function validateQuery(q: unknown): string {
  if (typeof q !== "string") throw new Error("Query must be text");
  const trimmed = q.trim();
  if (!trimmed) throw new Error("Please enter a topic to research");
  if (trimmed.length > MAX_QUERY) throw new Error(`Query must be ${MAX_QUERY} characters or fewer`);
  return trimmed;
}

export function normalizeImages(raw: unknown): ImageIdea[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((x): ImageIdea[] => {
      if (!x || typeof x !== "object") return [];
      const { description, search } = x as Record<string, unknown>;
      const d = typeof description === "string" ? description.trim() : "";
      const s = typeof search === "string" && search.trim() ? search.trim() : d;
      return d ? [{ description: d, search: s }] : [];
    })
    .slice(0, 4);
}

function scoreOf(answer: unknown): number {
  if (!answer || typeof answer !== "object") return -1;
  const a = answer as { type?: unknown; score?: unknown };
  return a.type === "score" && typeof a.score === "number" ? a.score : -1;
}

/** Rank topics by Decider answers keyed `t<i>`; stable for ties. */
export function pickTopTopics(topics: Topic[], answers: Record<string, unknown>, n: number): Topic[] {
  return topics
    .map((topic, i) => ({ topic, i, s: scoreOf(answers[`t${i}`]) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, n)
    .map((x) => x.topic);
}

const STOP = new Set([
  "india", "indian", "today", "says", "said", "after", "with", "from", "over", "amid", "news", "live",
  "updates", "update", "what", "when", "this", "that", "will", "have", "into", "about", "their", "here",
]);

function keywords(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length >= 4 && !STOP.has(w)),
  );
}

function sameStory(a: Set<string>, b: Set<string>): boolean {
  const small = a.size <= b.size ? a : b;
  const big = small === a ? b : a;
  if (small.size === 0) return false;
  let hit = 0;
  for (const w of small) if (big.has(w)) hit++;
  return hit / small.size >= 0.5;
}

/**
 * Keep ranked order but move repeat stories and categories beyond `perCategory`
 * to the back, so the first N topics cover different stories.
 */
export function diversifyTopics(ranked: Topic[], category: Map<Topic, string>, perCategory = 3): Topic[] {
  const front: Topic[] = [];
  const back: Topic[] = [];
  const counts = new Map<string, number>();
  const seen: Set<string>[] = [];
  for (const t of ranked) {
    const kw = keywords(t.title);
    const cat = category.get(t) ?? "other";
    if (seen.some((s) => sameStory(s, kw)) || (counts.get(cat) ?? 0) >= perCategory) {
      back.push(t);
      continue;
    }
    seen.push(kw);
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
    front.push(t);
  }
  return [...front, ...back];
}

export const DEFAULT_COUNT = 10;
export const MAX_COUNT = 25;

/** How many tweets to generate: integer 1..25, default 10. */
export function validateCount(raw: unknown): number {
  if (raw === undefined || raw === null || raw === "") return DEFAULT_COUNT;
  const n = typeof raw === "string" ? Number(raw) : raw;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > MAX_COUNT) {
    throw new Error(`Number of tweets must be a whole number from 1 to ${MAX_COUNT}`);
  }
  return n;
}

/** Drop topics that are the same story as something already posted. */
export function excludePostedTopics(topics: Topic[], postedTitles: string[]): Topic[] {
  const posted = postedTitles.map(keywords).filter((k) => k.size > 0);
  return topics.filter((t) => {
    const kw = keywords(t.title);
    return !posted.some((p) => sameStory(p, kw));
  });
}

function str(x: unknown, max: number, field: string, required = true): string {
  if (typeof x !== "string" || (required && !x.trim()) || x.length > max) throw new Error(`Invalid tweet ${field}`);
  return x;
}

function httpUrl(x: unknown): string {
  const s = str(x, 2000, "source url");
  const u = new URL(s);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Invalid tweet source url");
  return s;
}

/** Validate an untrusted Tweet (e.g. from a request body). */
export function parseTweet(raw: unknown): Tweet {
  if (!raw || typeof raw !== "object") throw new Error("Invalid tweet");
  const r = raw as Record<string, unknown>;
  if (!isTweetValid(r.text)) throw new Error("Invalid tweet text");
  if (!Array.isArray(r.images) || r.images.length > 4) throw new Error("Invalid tweet images");
  if (!Array.isArray(r.sources) || r.sources.length > 12) throw new Error("Invalid tweet sources");
  const images: ImageIdea[] = r.images.map((i) => {
    const o = (i ?? {}) as Record<string, unknown>;
    return { description: str(o.description, 300, "image"), search: str(o.search, 300, "image") };
  });
  const sources: NewsItem[] = r.sources.map((s) => {
    const o = (s ?? {}) as Record<string, unknown>;
    const item: NewsItem = { title: str(o.title, 500, "source title"), url: httpUrl(o.url) };
    if (o.source !== undefined) item.source = str(o.source, 200, "source name");
    return item;
  });
  const tweet: Tweet = {
    id: str(r.id, 100, "id"),
    topic: str(r.topic, 500, "topic"),
    category: str(r.category, 40, "category"),
    text: r.text,
    images,
    sources,
  };
  if (typeof r.neutrality === "number" && Number.isFinite(r.neutrality)) tweet.neutrality = r.neutrality;
  return tweet;
}
