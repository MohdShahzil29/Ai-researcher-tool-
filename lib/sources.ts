import { parseNewsRss, parseTrendsRss } from "./rss.ts";
import type { NewsItem, Topic } from "./types.ts";

const UA = "Mozilla/5.0 (compatible; IndiaTweetResearcher/1.0)";
const GN = "hl=en-IN&gl=IN&ceid=IN:en";
const TRENDS_URL = "https://trends.google.com/trending/rss?geo=IN";
const TOP_URL = `https://news.google.com/rss?${GN}`;
const SECTIONS = ["NATION", "BUSINESS", "SPORTS", "ENTERTAINMENT", "TECHNOLOGY"];
const MAX_TOPICS = 40;

async function getText(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Feed ${new URL(url).hostname} returned ${res.status}`);
  return res.text();
}

/** India trending topics from Google Trends + Google News India (top + sections), de-duplicated. */
export async function fetchTrendingTopics(): Promise<Topic[]> {
  const [trends, top, ...sections] = await Promise.allSettled([
    getText(TRENDS_URL).then(parseTrendsRss),
    getText(TOP_URL).then(parseNewsRss),
    ...SECTIONS.map((s) => getText(`https://news.google.com/rss/headlines/section/topic/${s}?${GN}`).then(parseNewsRss)),
  ]);

  const topics: Topic[] = [];
  const seen = new Set<string>();
  const add = (t: Topic) => {
    const key = t.title.toLowerCase().replace(/\W+/g, " ").trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    topics.push(t);
  };

  if (trends.status === "fulfilled") trends.value.slice(0, 15).forEach(add);
  // Interleave news feeds so every section is represented.
  const newsLists = [top, ...sections].flatMap((r) => (r.status === "fulfilled" ? [r.value.slice(0, 8)] : []));
  for (let i = 0; i < 8; i++) {
    for (const list of newsLists) {
      const item = list[i];
      if (item) add({ title: item.title, news: [item] });
    }
  }

  if (topics.length === 0) throw new Error("Could not load any trend sources (network issue?)");
  return topics.slice(0, MAX_TOPICS);
}

export async function searchNews(query: string, limit = 10): Promise<NewsItem[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${GN}`;
  return parseNewsRss(await getText(url)).slice(0, limit);
}
