import { chatJson } from "./openrouter.ts";
import { searchNews } from "./sources.ts";
import type { SearchResult } from "./types.ts";
import { normalizeImages } from "./tweets.ts";
import { reviewTweets, VOICE } from "./writer.ts";

interface BriefReply {
  brief?: string;
  key_points?: unknown;
  tweets?: { text?: string; category?: string; images?: unknown }[];
}

export async function runSearch(query: string): Promise<SearchResult> {
  const news = await searchNews(query, 12);
  if (news.length === 0) {
    return { query, brief: "No recent Indian news coverage found for this topic.", keyPoints: [], tweets: [], sources: [] };
  }
  const headlines = news.map((n, i) => `[${i}] ${n.title}${n.source ? ` (${n.source})` : ""}`).join("\n");
  const reply = await chatJson<BriefReply>(
    VOICE,
    `Research topic: "${query}" (India focus). Use ONLY these recent headlines:
${headlines}

Return JSON:
{"brief":"<neutral 120-180 word research summary: what happened, context, different perspectives, what to watch>",
 "key_points":["<4-6 short factual bullet points>"],
 "tweets":[{"category":"<politics|business|sports|entertainment|tech|world|society|other>","text":"<tweet>","images":[{"description":"...","search":"..."}]}]}
Write exactly 3 tweets with different angles.`,
  );

  const drafts = (reply.tweets ?? []).flatMap((d, i) =>
    typeof d.text === "string"
      ? [{
          id: `s-${Date.now().toString(36)}-${i}`,
          topic: query,
          category: d.category || "other",
          text: d.text.trim(),
          images: normalizeImages(d.images),
          sources: news.slice(0, 3),
        }]
      : [],
  );
  const { passed } = await reviewTweets(drafts);
  const keyPoints = Array.isArray(reply.key_points)
    ? reply.key_points.filter((p): p is string => typeof p === "string" && p.trim() !== "").slice(0, 6)
    : [];

  return { query, brief: (reply.brief ?? "").trim(), keyPoints, tweets: passed, sources: news };
}
