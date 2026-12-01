import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PostedTweet, Tweet } from "./types.ts";

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "posted.json");
/** Stories posted within this window are not generated again. */
export const NO_REPEAT_DAYS = 3;

// Serialise read-modify-write so two quick clicks can't lose an entry.
let queue: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/** All posted tweets, newest first. */
export async function loadPosted(): Promise<PostedTweet[]> {
  try {
    const list = JSON.parse(await readFile(FILE, "utf8")) as PostedTweet[];
    return Array.isArray(list) ? list : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

async function save(list: PostedTweet[]): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(list, null, 2), "utf8");
  await rename(tmp, FILE);
}

export function addPosted(tweet: Tweet): Promise<PostedTweet> {
  return locked(async () => {
    const list = await loadPosted();
    const existing = list.find((p) => p.id === tweet.id);
    if (existing) return existing;
    const entry: PostedTweet = { ...tweet, postedAt: new Date().toISOString() };
    await save([entry, ...list]);
    return entry;
  });
}

export function removePosted(id: string): Promise<void> {
  return locked(async () => {
    const list = await loadPosted();
    await save(list.filter((p) => p.id !== id));
  });
}

/** Topic titles posted recently (used to avoid repeating stories). */
export async function recentPostedTitles(days = NO_REPEAT_DAYS, now = Date.now()): Promise<string[]> {
  const cutoff = now - days * 86_400_000;
  return (await loadPosted()).filter((p) => Date.parse(p.postedAt) >= cutoff).map((p) => p.topic);
}
