import type { Topic } from "./types.ts";

/** Pure topic-filter definitions. No Node imports: safe to use from client components. */
export const TOPIC_KINDS = ["trending", "bollywood", "hollywood", "funny", "knowledge", "science", "facts"] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];
export const DEFAULT_KINDS: TopicKind[] = ["trending"];

export const TOPIC_LABELS: Record<TopicKind, string> = {
  trending: "Trending",
  bollywood: "Bollywood",
  hollywood: "Hollywood",
  funny: "Funny",
  knowledge: "Knowledge",
  science: "Science",
  facts: "Facts",
};

/** Google News search queries per kind ("trending" and "science" use dedicated feeds). */
export const TOPIC_QUERIES: Record<Exclude<TopicKind, "trending">, string[]> = {
  bollywood: ["Bollywood", "Bollywood box office"],
  hollywood: ["Hollywood", "Hollywood film"],
  funny: ["viral offbeat news", "bizarre news"],
  knowledge: ["explained", "what is explained"],
  science: ["ISRO", "scientists discover"],
  facts: ["study finds", "world record"],
};

/** Extra writing guidance per kind, added to the writer prompt. */
export const TOPIC_STYLES: Record<TopicKind, string> = {
  trending: "",
  bollywood: "Bollywood angle: films, box office, music, stars. Fun and lively, no gossip about private lives.",
  hollywood: "Hollywood angle: films, box office, series, awards. Fun and lively, no gossip about private lives.",
  funny: "Make it genuinely funny: light, playful wit about the situation. Never mock people, groups or tragedies.",
  knowledge: "Explainer: teach the reader one clear, useful thing from the headline in plain words.",
  science: "Science angle: make the discovery or mission exciting and easy to grasp.",
  facts: "Lead with one surprising fact taken from the headline (a 'Did you know' style opener is fine).",
};

/** Validate an untrusted list of kinds; empty/missing means the default. */
export function validateTopicKinds(raw: unknown): TopicKind[] {
  if (raw === undefined || raw === null) return [...DEFAULT_KINDS];
  if (!Array.isArray(raw)) throw new Error("Topics must be a list");
  const kinds = new Set<TopicKind>();
  for (const k of raw) {
    if (typeof k !== "string" || !(TOPIC_KINDS as readonly string[]).includes(k)) throw new Error("Unknown topic");
    kinds.add(k as TopicKind);
  }
  return kinds.size ? TOPIC_KINDS.filter((k) => kinds.has(k)) : [...DEFAULT_KINDS];
}

/**
 * Round-robin across kinds, keeping each kind's ranked order,
 * so every selected topic gets a fair share of the first N slots.
 */
export function interleaveByKind(ranked: Topic[], kindOf: Map<Topic, TopicKind>, kinds: TopicKind[]): Topic[] {
  const buckets = kinds.map((k) => ranked.filter((t) => kindOf.get(t) === k));
  const out: Topic[] = [];
  for (let i = 0; buckets.some((b) => i < b.length); i++) {
    for (const b of buckets) if (b[i]) out.push(b[i]);
  }
  return out;
}
