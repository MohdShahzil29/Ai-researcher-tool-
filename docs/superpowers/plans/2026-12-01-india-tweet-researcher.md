# India Tweet Researcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Daily ≥10 neutral-commentator tweets on India trends (with 2–4 image ideas each) plus on-demand topic research, using free OpenRouter models.

**Architecture:** Server-only `lib/` modules (RSS fetch/parse, OpenRouter client, pure tweet helpers, pipelines, JSON-file store) behind two POST route handlers; Server Component pages render saved data and hand off to small Client Components for buttons/copy.

**Tech Stack:** Next.js 16.4 (cacheComponents), React 19.3, Tailwind v4, Node 24 `node:test` with native TS stripping. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-01-india-tweet-researcher-design.md`

## Global Constraints
- Models: `perplexity/pplx-decider-flash-v1.3:free`, `perplexity/pplx-decider-v1.3:free` (`POST https://openrouter.ai/api/alpha/decisions`), `baidu/ernie-5.5-flash-preview:free` (`/api/v1/chat/completions`).
- `OPENROUTER_API_KEY` read only in server modules (`import "server-only"` is not installed — guard by keeping it out of `"use client"` files).
- Tweet ≤ 280 chars; 2–4 image ideas; ≥10 tweets target; neutrality flag threshold `noul > 0.5`.
- Daily date key = Asia/Kolkata `YYYY-MM-DD`; stored at `data/<date>.json`; `data/` git-ignored.
- Relative imports use explicit `.ts` extension (tsconfig `allowImportingTsExtensions`) so `node --test` runs them.

## Review Focus
- ERNIE returns JSON wrapped in prose/```json fences → `extractJson` must still parse it (test in Task 1).
- Decider returns `{"type":"refusal"}` or omits a key → treated as not-passed, never as neutral (test in Task 1).
- Search query empty / >200 chars / only whitespace → 400 with message, no model call (test in Task 1 `validateQuery`).
- Trends titles in Hindi/Telugu and HTML entities (`&apos;`, `&amp;`) → decoded correctly (test in Task 1).
- Free-tier 429 → retried with backoff, then a readable error in UI, not a crash (Task 2 client).

---

### Task 1: Pure helpers + tests
**Files:** Create `lib/types.ts`, `lib/rss.ts`, `lib/tweets.ts`, `tests/rss.test.ts`, `tests/tweets.test.ts`; Modify `tsconfig.json` (add `allowImportingTsExtensions: true`), `package.json` (`"test": "node --test tests/"`), `.gitignore` (`/data`).

**Produces:**
- `types.ts`: `NewsItem {title; url; source?}`, `Topic {title; traffic?; news: NewsItem[]}`, `ImageIdea {description; search}`, `Tweet {id; topic; category; text; images: ImageIdea[]; sources: NewsItem[]; neutrality?: number}`, `DailyResult {date; generatedAt; tweets: Tweet[]; dropped: number}`, `SearchResult {query; brief; keyPoints: string[]; tweets: Tweet[]; sources: NewsItem[]}`.
- `rss.ts`: `decodeEntities(s): string`, `parseTrendsRss(xml): Topic[]`, `parseNewsRss(xml): NewsItem[]` (Google News title "Headline - Source" → split source).
- `tweets.ts`: `extractJson<T>(text): T` (throws if none), `normalizeImages(x): ImageIdea[]` (clamp 2–4, drop empties), `isTweetValid(t): boolean` (1..280 chars), `isFlagged(answer: unknown): boolean` (true unless `type==="noul"` and `noul<=0.5`), `validateQuery(q: unknown): string` (trim; throw on empty or >200), `pickTopTopics(topics, answers, n): Topic[]` (rank by score answer `score`, missing → -1).

- [ ] Tests: entity decode `&apos;&amp;` → `'&`; trends sample with Telugu title + 2 news items parsed; news title split; `extractJson` on fenced and prose-wrapped JSON; `isFlagged({type:"refusal"})===true`, `isFlagged({type:"noul",noul:0.02})===false`, `isFlagged(undefined)===true`; `validateQuery("  ")` throws, `"a".repeat(201)` throws; `normalizeImages` clamps 6→4 and pads none (1 stays 1, flagged by caller); `pickTopTopics` ordering.
- [ ] Run `npm test` → fail, implement, → pass.

### Task 2: OpenRouter client + sources + store
**Files:** Create `lib/openrouter.ts`, `lib/sources.ts`, `lib/store.ts`.
- `openrouter.ts`: `MODELS`, `chatJson<T>(system, user, opts?): Promise<T>` (ERNIE, `response_format: {type:"json_object"}`, `extractJson` on content), `decide(model, state, questions): Promise<Record<string, unknown>>` (returns `answers`). Both: 90s timeout, retry 429/502/503 up to 3× (2s, 5s, 10s), errors thrown as `Error("OpenRouter <status>: <message>")` without key.
- `sources.ts`: `fetchTrendingTopics(): Promise<Topic[]>` (Trends IN + Google News IN top + NATION/BUSINESS/SPORTS/ENTERTAINMENT/TECHNOLOGY sections; dedupe by lowercase title; ≤40), `searchNews(q, limit=10): Promise<NewsItem[]>`.
- `store.ts`: `todayIST(): string`, `loadDay(date): Promise<DailyResult|null>`, `saveDay(r): Promise<void>` (date validated `^\d{4}-\d{2}-\d{2}$`).
- [ ] Smoke: `node -e` script hitting `fetchTrendingTopics` returns ≥15 topics.

### Task 3: Pipelines + API routes
**Files:** Create `lib/daily.ts` (`runDaily(): Promise<DailyResult>`), `lib/search.ts` (`runSearch(q): Promise<SearchResult>`), `app/api/daily/route.ts` (POST → runDaily + saveDay), `app/api/search/route.ts` (POST `{query}` → validateQuery → runSearch). `maxDuration = 300`.
- Daily: Decider Flash one call (questions `t0..tN`: score ["Not relevant","Somewhat","Highly relevant/trending in India today"], `c0..cN` choice category) → top 13 → ERNIE in batches of 5 (≤3 parallel) → Decider V1.3 one call `n0..nM` noul → flagged/invalid rewritten once → recheck → drop failures.
- [ ] Verify: `curl -X POST localhost:3000/api/daily` returns ≥10 tweets; `/api/search` with `""` → 400.

### Task 4: UI
**Files:** Modify `app/layout.tsx` (title/nav), `app/page.tsx`; Create `app/components/TweetCard.tsx` (client: copy button), `app/components/DailyBoard.tsx` (client: generate button + list), `app/search/page.tsx`, `app/search/SearchClient.tsx`.
- Loading / empty / error / success states; char count; image ideas link to Unsplash + Google Images search.
- [ ] Verify: `npm run lint`, `npx tsc --noEmit`, `npm run build`, manual run in browser.
