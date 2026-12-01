import { addPosted, removePosted } from "@/lib/posted.ts";
import { parseTweet } from "@/lib/tweets.ts";

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = (await request.json()) as unknown;
  if (!body || typeof body !== "object") throw new SyntaxError("not an object");
  return body as Record<string, unknown>;
}

function badRequest(err: unknown) {
  const message = err instanceof SyntaxError ? "Invalid request body" : (err as Error).message;
  return Response.json({ error: message }, { status: 400 });
}

/** Mark a tweet as posted. Body: { tweet }. */
export async function POST(request: Request) {
  let tweet;
  try {
    tweet = parseTweet((await readJson(request)).tweet);
  } catch (err) {
    return badRequest(err);
  }
  try {
    return Response.json(await addPosted(tweet));
  } catch (err) {
    console.error("Saving posted tweet failed:", err);
    return Response.json({ error: "Could not save posted tweet" }, { status: 500 });
  }
}

/** Undo: move a tweet out of Posted. Body: { id }. */
export async function DELETE(request: Request) {
  let id: string;
  try {
    const raw = (await readJson(request)).id;
    if (typeof raw !== "string" || !raw || raw.length > 100) throw new Error("Invalid id");
    id = raw;
  } catch (err) {
    return badRequest(err);
  }
  try {
    await removePosted(id);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Removing posted tweet failed:", err);
    return Response.json({ error: "Could not update posted tweets" }, { status: 500 });
  }
}
