import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeEntities, parseNewsRss, parseTrendsRss } from "../lib/rss.ts";

test("decodeEntities decodes named and numeric entities", () => {
  assert.equal(decodeEntities("Kim&apos;s &amp; &quot;x&quot; &#39;y&#39; &#x26;"), `Kim's & "x" 'y' &`);
});

const TRENDS = `<?xml version="1.0"?><rss xmlns:ht="https://trends.google.com/trending/rss"><channel>
<title>Daily Search Trends</title>
<item>
  <title>షీ జిన్పింగ్</title>
  <ht:approx_traffic>200+</ht:approx_traffic>
  <ht:news_item>
    <ht:news_item_title>North Korea&apos;s Kim Jong Un visits</ht:news_item_title>
    <ht:news_item_url>https://example.com/a</ht:news_item_url>
    <ht:news_item_source>News18 Telugu</ht:news_item_source>
  </ht:news_item>
  <ht:news_item>
    <ht:news_item_title><![CDATA[Second & story]]></ht:news_item_title>
    <ht:news_item_url>https://example.com/b</ht:news_item_url>
    <ht:news_item_source>The Hindu</ht:news_item_source>
  </ht:news_item>
</item>
<item><title>IND vs AUS</title><ht:approx_traffic>50000+</ht:approx_traffic></item>
</channel></rss>`;

test("parseTrendsRss extracts topics, traffic and news (non-Latin titles)", () => {
  const topics = parseTrendsRss(TRENDS);
  assert.equal(topics.length, 2);
  assert.equal(topics[0].title, "షీ జిన్పింగ్");
  assert.equal(topics[0].traffic, "200+");
  assert.deepEqual(topics[0].news, [
    { title: "North Korea's Kim Jong Un visits", url: "https://example.com/a", source: "News18 Telugu" },
    { title: "Second & story", url: "https://example.com/b", source: "The Hindu" },
  ]);
  assert.deepEqual(topics[1].news, []);
});

const NEWS = `<rss><channel><title>Top stories - Google News</title>
<item><title>Parliament session opens: what to watch - The Hindu</title><link>https://news.google.com/x</link><source url="https://thehindu.com">The Hindu</source></item>
<item><title>No source here</title><link>https://news.google.com/y</link></item>
</channel></rss>`;

test("parseNewsRss splits headline and source, skips channel title", () => {
  assert.deepEqual(parseNewsRss(NEWS), [
    { title: "Parliament session opens: what to watch", url: "https://news.google.com/x", source: "The Hindu" },
    { title: "No source here", url: "https://news.google.com/y", source: undefined },
  ]);
});
