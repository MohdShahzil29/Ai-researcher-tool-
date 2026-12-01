import os from "node:os";
import path from "node:path";

/**
 * Directory for JSON storage.
 * - DATA_DIR env var wins when set.
 * - On serverless hosts (Vercel / AWS Lambda) the deploy dir is read-only,
 *   so fall back to the OS temp dir (ephemeral: wiped on cold start).
 * - Locally, use ./data in the project.
 */
export function resolveDataDir(env: Record<string, string | undefined> = process.env, cwd: string = process.cwd()): string {
  if (env.DATA_DIR) return path.resolve(env.DATA_DIR);
  const serverless = Boolean(env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME || env.LAMBDA_TASK_ROOT);
  return serverless ? path.join(os.tmpdir(), "data") : path.join(cwd, "data");
}

export const DATA_DIR = resolveDataDir();
