import { runSearch } from "@/lib/search.ts";
import { validateQuery } from "@/lib/tweets.ts";

export const maxDuration = 120;

export async function POST(request: Request) {
  let query: string;
  try {
    const body = (await request.json()) as { query?: unknown };
    query = validateQuery(body?.query);
  } catch (err) {
    const message = err instanceof SyntaxError ? "Invalid request body" : (err as Error).message;
    return Response.json({ error: message }, { status: 400 });
  }
  try {
    return Response.json(await runSearch(query));
  } catch (err) {
    console.error("Search failed:", err);
    return Response.json({ error: (err as Error).message || "Search failed" }, { status: 502 });
  }
}
