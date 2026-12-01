import { runDaily } from "@/lib/daily.ts";
import { saveDay } from "@/lib/store.ts";
import { validateTopicKinds, type TopicKind } from "@/lib/topics.ts";
import { validateCount } from "@/lib/tweets.ts";
import type { DailyResult } from "@/lib/types.ts";

export const maxDuration = 300;

// One run at a time: a repeat click with the same settings joins the running run (protects free-tier quota).
let inFlight: { key: string; run: Promise<DailyResult> } | null = null;

export async function POST(request: Request) {
  let count: number;
  let kinds: TopicKind[];
  try {
    const text = await request.text();
    const body = text ? (JSON.parse(text) as { count?: unknown; topics?: unknown }) : {};
    count = validateCount(body?.count);
    kinds = validateTopicKinds(body?.topics);
  } catch (err) {
    const message = err instanceof SyntaxError ? "Invalid request body" : (err as Error).message;
    return Response.json({ error: message }, { status: 400 });
  }
  const key = `${count}|${kinds.join(",")}`;
  if (inFlight && inFlight.key !== key) {
    return Response.json({ error: "Another generation is still running. Try again in a minute." }, { status: 409 });
  }
  try {
    if (!inFlight) {
      const run = runDaily(count, kinds)
        .then(async (result) => {
          await saveDay(result);
          return result;
        })
        .finally(() => {
          inFlight = null;
        });
      inFlight = { key, run };
    }
    return Response.json(await inFlight.run);
  } catch (err) {
    console.error("Daily run failed:", err);
    return Response.json({ error: (err as Error).message || "Daily run failed" }, { status: 502 });
  }
}
