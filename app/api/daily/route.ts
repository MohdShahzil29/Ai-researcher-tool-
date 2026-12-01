import { runDaily } from "@/lib/daily.ts";
import { saveDay } from "@/lib/store.ts";
import { validateCount } from "@/lib/tweets.ts";
import type { DailyResult } from "@/lib/types.ts";

export const maxDuration = 300;

// One run at a time: a second click while running joins the same run (protects free-tier quota).
let inFlight: Promise<DailyResult> | null = null;

export async function POST(request: Request) {
  let count: number;
  try {
    const text = await request.text();
    const body = text ? (JSON.parse(text) as { count?: unknown }) : {};
    count = validateCount(body?.count);
  } catch (err) {
    const message = err instanceof SyntaxError ? "Invalid request body" : (err as Error).message;
    return Response.json({ error: message }, { status: 400 });
  }
  try {
    inFlight ??= runDaily(count)
      .then(async (result) => {
        await saveDay(result);
        return result;
      })
      .finally(() => {
        inFlight = null;
      });
    return Response.json(await inFlight);
  } catch (err) {
    console.error("Daily run failed:", err);
    return Response.json({ error: (err as Error).message || "Daily run failed" }, { status: 502 });
  }
}
