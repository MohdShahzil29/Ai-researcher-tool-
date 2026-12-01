import type { PostedTweet, Tweet } from "@/lib/types.ts";

async function call<T>(method: "POST" | "DELETE", body: unknown): Promise<T> {
  const res = await fetch("/api/posted", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}

export const markPosted = (tweet: Tweet) => call<PostedTweet>("POST", { tweet });
export const unmarkPosted = (id: string) => call<{ ok: true }>("DELETE", { id });
