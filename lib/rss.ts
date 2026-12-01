import type { NewsItem, Topic } from "./types.ts";

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return NAMED[code.toLowerCase()] ?? m;
  });
}

function stripCdata(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

/** Text of the first <tag>…</tag> in `xml`, decoded and trimmed. */
function tag(xml: string, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = xml.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)</${escaped}>`, "i"));
  if (!m) return undefined;
  const text = decodeEntities(stripCdata(m[1])).replace(/<[^>]+>/g, "").trim();
  return text || undefined;
}

function blocks(xml: string, name: string): string[] {
  return xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>[\\s\\S]*?</${name}>`, "gi")) ?? [];
}

export function parseTrendsRss(xml: string): Topic[] {
  return blocks(xml, "item").flatMap((item) => {
    const title = tag(item, "title");
    if (!title) return [];
    const news = blocks(item, "ht:news_item").flatMap((n) => {
      const t = tag(n, "ht:news_item_title");
      const url = tag(n, "ht:news_item_url");
      return t && url ? [{ title: t, url, source: tag(n, "ht:news_item_source") }] : [];
    });
    return [{ title, traffic: tag(item, "ht:approx_traffic"), news }];
  });
}

export function parseNewsRss(xml: string): NewsItem[] {
  return blocks(xml, "item").flatMap((item) => {
    const rawTitle = tag(item, "title");
    const url = tag(item, "link");
    if (!rawTitle || !url) return [];
    const source = tag(item, "source");
    const suffix = source ? ` - ${source}` : "";
    const title = suffix && rawTitle.endsWith(suffix) ? rawTitle.slice(0, -suffix.length).trim() : rawTitle;
    return [{ title, url, source }];
  });
}
