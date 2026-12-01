# India Tweet Researcher — Design (approved 2026-12-01)

## Intent
A personal AI research platform that (a) researches any topic on demand and (b) every day
produces at least 10 tweets on what is trending in India, each with 2–4 suggested images.
Political topics are allowed, but every tweet is written as a neutral **commentator**:
observe and analyse, never take a partisan side, attack a group, or provoke conflict.

## Goals
- ≥10 tweets per day, on India trending topics, ≤280 chars each.
- 2–4 image suggestions per tweet (description + search phrase), plus source links.
- On-demand search: research brief with sources for any query (India news context).
- Use only free OpenRouter models (key in `.env` as `OPENROUTER_API_KEY`, server-side only).

## Non-goals / anti-goals
- No posting to X/Twitter. No image generation. No accounts/auth (local personal tool).
- Anti-goal: a tweet that reads as partisan, inflammatory or communal.

## Constraints
- Next.js 16.4 with `cacheComponents: true`; Tailwind v4. No new npm dependencies.
- Free models: `perplexity/pplx-decider-flash-v1.3:free`, `perplexity/pplx-decider-v1.3:free`
  (Decisions API `POST /api/alpha/decisions` — classify/score only, no text),
  `baidu/ernie-5.5-flash-preview:free` (chat completions, writes text). All verified live, $0.
- OpenRouter free tier has daily request caps, so a daily run must use few requests (~6–8).

## Approaches considered
1. **Pipeline: feeds → Decider Flash filter → ERNIE write → Decider V1.3 neutrality check** (chosen).
   Each model does what it is built for; neutrality is independently verified.
2. ERNIE only — simpler, but no independent neutrality check. Rejected.
3. Paid web-search models (Perplexity Sonar / `:online`) — costs money. Rejected.

## Design
- **Sources:** Google Trends daily RSS (`geo=IN`), Google News India top stories RSS, and
  Google News search RSS (for search and per-topic context). Reddit dropped (blocks bots).
- **Daily pipeline** (`lib/daily.ts`):
  1. Collect ~30–40 candidate topics with headlines/snippets/links.
  2. One Decider Flash call: per-topic `score` (relevance to Indian audience today) +
     `choice` category. Keep top ~13, de-duplicated.
  3. ERNIE (batched, JSON output): per topic → 1 tweet, 2–4 images, sources.
  4. One Decider V1.3 call: per-tweet `noul` "partisan/inflammatory". Flagged (>0.5) or
     >280 chars → one ERNIE rewrite batch → re-check; still failing is dropped.
     Refusal/missing answers = "not answered" → treat as needs-recheck, not pass.
- **Storage:** `data/YYYY-MM-DD.json` (Asia/Kolkata date), git-ignored. Same-day loads
  read the file; "Regenerate" re-runs.
- **UI:** Home `/` shows today's tweets (cards: topic, category, tweet, char count, copy,
  image ideas, sources) + Generate/Regenerate. `/search`: query → brief + sources + 3 tweets.
- **API:** `POST /api/daily` (run + save), `POST /api/search`. Server-side only key usage,
  input validated (query length cap), errors returned without internals.

## Left to the builder
Exact prompts, concurrency (≤3 parallel ERNIE calls), UI styling, retry/backoff on 429.
Automatic scheduling (e.g. Windows Task Scheduler hitting `/api/daily`) is a follow-up.
