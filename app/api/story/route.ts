import { runStory, validateStoryInput, type StoryMode } from "@/lib/story.ts";

export const maxDuration = 120;

export async function POST(request: Request) {
  let input: { topic: string; mode: StoryMode };
  try {
    input = validateStoryInput(await request.json());
  } catch (err) {
    const message = err instanceof SyntaxError ? "Invalid request body" : (err as Error).message;
    return Response.json({ error: message }, { status: 400 });
  }
  try {
    return Response.json(await runStory(input.topic, input.mode));
  } catch (err) {
    console.error("Story failed:", err);
    return Response.json({ error: (err as Error).message || "Story failed" }, { status: 502 });
  }
}
