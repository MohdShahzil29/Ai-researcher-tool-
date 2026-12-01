import { extractJson } from "./tweets.ts";

export const MODELS = {
  /** Fast decision model: topic relevance + category. */
  deciderFlash: "perplexity/pplx-decider-flash-v1.3:free",
  /** Stronger decision model: neutrality check of written tweets. */
  decider: "perplexity/pplx-decider-v1.3:free",
  /** Text model: research summaries and tweet writing. */
  writer: "baidu/ernie-5.5-flash-preview:free",
} as const;

const BASE = "https://openrouter.ai/api";
const RETRY_STATUS = new Set([429, 502, 503, 504]);
const BACKOFF_MS = [2000, 5000, 10000];
const TIMEOUT_MS = 120_000;

function apiKey(): string {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set in .env");
  return key;
}

async function post(path: string, body: unknown): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${BASE}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey()}`,
          "X-Title": "India Tweet Researcher",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      if (attempt < BACKOFF_MS.length) {
        await new Promise((r) => setTimeout(r, BACKOFF_MS[attempt]));
        continue;
      }
      throw new Error(`OpenRouter request failed: ${(err as Error).name}`);
    }
    if (res.ok) return res.json();
    if (RETRY_STATUS.has(res.status) && attempt < BACKOFF_MS.length) {
      await new Promise((r) => setTimeout(r, BACKOFF_MS[attempt]));
      continue;
    }
    let message = res.statusText;
    try {
      const data = (await res.json()) as { error?: { message?: string } };
      message = data.error?.message ?? message;
    } catch {
      /* non-JSON body */
    }
    if (res.status === 429) message = `Free-model rate limit reached (${message}). Try again in a few minutes.`;
    throw new Error(`OpenRouter ${res.status}: ${message}`);
  }
}

/** Ask the writer model for a JSON reply. */
export async function chatJson<T>(system: string, user: string, opts: { maxTokens?: number } = {}): Promise<T> {
  const data = (await post("/v1/chat/completions", {
    model: MODELS.writer,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
    reasoning: { effort: "low" },
    max_tokens: opts.maxTokens ?? 8000,
    temperature: 0.7,
  })) as { choices?: { message?: { content?: string | null } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Writer model returned an empty reply");
  return extractJson<T>(content);
}

export type DecisionQuestion =
  | { type: "noul"; instructions: string; criteria?: { true: string; false: string } }
  | { type: "choice"; instructions: string; criteria: Record<string, string> }
  | { type: "score"; instructions: string; criteria: string[] };

/** Perplexity Decider call. Returns the `answers` map (keyed by question id). */
export async function decide(
  model: string,
  state: string,
  questions: Record<string, DecisionQuestion>,
): Promise<Record<string, unknown>> {
  const data = (await post("/alpha/decisions", { model, state, questions })) as { answers?: Record<string, unknown> };
  return data.answers ?? {};
}
