import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { DailyResult } from "./types.ts";

const DATA_DIR = path.join(process.cwd(), "data");
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in India (Asia/Kolkata) as YYYY-MM-DD. */
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

function fileFor(date: string): string {
  if (!DATE_RE.test(date)) throw new Error("Invalid date");
  return path.join(DATA_DIR, `${date}.json`);
}

export async function loadDay(date: string): Promise<DailyResult | null> {
  try {
    return JSON.parse(await readFile(fileFor(date), "utf8")) as DailyResult;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

export async function saveDay(result: DailyResult): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(fileFor(result.date), JSON.stringify(result, null, 2), "utf8");
}
