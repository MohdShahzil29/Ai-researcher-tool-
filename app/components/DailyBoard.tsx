"use client";

import { useState } from "react";
import { DEFAULT_KINDS, TOPIC_KINDS, TOPIC_LABELS, type TopicKind } from "@/lib/topics.ts";
import type { DailyResult, PostedTweet } from "@/lib/types.ts";
import { MinusIcon, PlusIcon, UndoIcon } from "./icons";
import { unmarkPosted } from "./postedApi";
import TweetCard from "./TweetCard";

const MAX_COUNT = 25;

function istTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });
}

function istDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
}

function PostedItem({ item, onUndo }: { item: PostedTweet; onUndo: (id: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function undo() {
    setBusy(true);
    setError(null);
    try {
      await onUndo(item.id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <li className="px-5 py-4">
      <div className="mb-1.5 flex items-center gap-2 text-[13px]">
        <span className="font-medium capitalize text-fg-2">{item.category}</span>
        <span className="font-mono text-xs tabular-nums text-muted">
          {istDay(item.postedAt)}, {istTime(item.postedAt)}
        </span>
        <span className="flex-1" />
        <button
          type="button"
          onClick={undo}
          disabled={busy}
          className="press -mr-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-accent-ink hover:bg-raised disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <UndoIcon size={14} />
          Undo
        </button>
      </div>
      <p className="text-[15px] leading-[1.45] text-fg">{item.text}</p>
      {error && <p role="alert" className="mt-1 text-[13px] text-danger">{error}</p>}
    </li>
  );
}

export default function DailyBoard({
  initial,
  initialPosted,
  today,
}: {
  initial: DailyResult | null;
  initialPosted: PostedTweet[];
  today: string;
}) {
  const [result, setResult] = useState(initial);
  const [posted, setPosted] = useState(initialPosted);
  const [count, setCount] = useState(String(initial?.requested ?? 10));
  const [kinds, setKinds] = useState<TopicKind[]>(initial?.topics?.length ? initial.topics : DEFAULT_KINDS);
  const [tab, setTab] = useState<"new" | "posted">("new");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const countNum = Number(count);
  const countValid = Number.isInteger(countNum) && countNum >= 1 && countNum <= MAX_COUNT;
  const postedIds = new Set(posted.map((p) => p.id));
  const tweets = (result?.tweets ?? []).filter((t) => !postedIds.has(t.id));

  function step(delta: number) {
    const base = countValid ? countNum : 10;
    setCount(String(Math.min(MAX_COUNT, Math.max(1, base + delta))));
  }

  function toggleKind(k: TopicKind) {
    setKinds((cur) => {
      if (cur.includes(k)) return cur.length > 1 ? cur.filter((x) => x !== k) : cur;
      return TOPIC_KINDS.filter((x) => x === k || cur.includes(x));
    });
  }

  async function generate() {
    if (!countValid) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: countNum, topics: kinds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Generation failed");
      setResult(data as DailyResult);
      setTab("new");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function undo(id: string) {
    await unmarkPosted(id);
    setPosted((list) => list.filter((p) => p.id !== id));
  }

  const segment = (active: boolean) =>
    `press flex-1 rounded-full px-4 py-1.5 text-[13px] font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-accent ${
      active ? "bg-card text-fg shadow-[0_1px_3px_rgb(0_0_0/0.12)] dark:bg-glass-thumb" : "text-fg-2 hover:text-fg"
    }`;

  const status = loading
    ? `Reading ${kinds.map((k) => TOPIC_LABELS[k]).join(", ")} stories and writing tweets, usually under a minute`
    : result
      ? `Updated ${istTime(result.generatedAt)}${result.dropped ? ` · ${result.dropped} held back for tone` : ""}`
      : "Nothing generated yet";

  return (
    <div>
      <p className="mb-6 text-[15px] text-fg-2" aria-live="polite">
        {status}
      </p>

      <fieldset className="mb-5">
        <legend className="mb-2 text-[13px] font-medium text-muted">Topics · pick one or more</legend>
        <div className="flex flex-wrap gap-2">
          {TOPIC_KINDS.map((k) => {
            const on = kinds.includes(k);
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                disabled={loading}
                onClick={() => toggleKind(k)}
                title={on && kinds.length === 1 ? "Keep at least one topic" : undefined}
                className={`press rounded-full px-3.5 py-1.5 text-[14px] font-medium disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  on ? "bg-accent text-on-accent" : "bg-card text-fg-2 hover:text-fg"
                }`}
              >
                {TOPIC_LABELS[k]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mb-4 flex">
        <div role="tablist" aria-label="Tweets" className="glass flex w-full rounded-full p-0.5 sm:w-72">
          <button type="button" role="tab" aria-selected={tab === "new"} onClick={() => setTab("new")} className={segment(tab === "new")}>
            To post <span className="text-muted">{tweets.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "posted"} onClick={() => setTab("posted")} className={segment(tab === "posted")}>
            Posted <span className="text-muted">{posted.length}</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-2xl bg-card px-5 py-4 text-[15px] text-danger">
          {error}
        </p>
      )}

      {tab === "new" ? (
        <>
          {result && !loading && result.requested && result.tweets.length < result.requested && (
            <p className="mb-4 px-1 text-[13px] text-muted">
              {result.tweets.length} of {result.requested} passed the tone check. Generate again to try more stories.
            </p>
          )}
          {tweets.length === 0 && !loading && (
            <div className="rounded-[22px] bg-card px-6 py-12 text-center">
              <p className="text-[17px] font-medium">{result ? "All caught up" : `No tweets for ${today} yet`}</p>
              <p className="mt-1 text-[15px] text-fg-2">
                {result ? "Everything in this batch is posted. Generate a fresh set for new stories." : "Pick how many you want below and tap Generate."}
              </p>
            </div>
          )}
          <div className="grid gap-4">
            {tweets.map((t) => (
              <TweetCard key={t.id} tweet={t} onPosted={(p) => setPosted((list) => [p, ...list.filter((x) => x.id !== p.id)])} />
            ))}
          </div>
        </>
      ) : posted.length === 0 ? (
        <div className="rounded-[22px] bg-card px-6 py-12 text-center">
          <p className="text-[17px] font-medium">Nothing posted yet</p>
          <p className="mt-1 text-[15px] text-fg-2">Tweets you post or mark as posted land here and won’t be suggested again.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[22px] bg-card">
          {posted.map((p) => (
            <PostedItem key={p.id} item={p} onUndo={undo} />
          ))}
        </ul>
      )}

      {/* Floating toolbar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="glass pointer-events-auto flex items-center gap-2 rounded-full p-1.5">
          <div className="flex items-center" role="group" aria-label="How many tweets">
            <button
              type="button"
              onClick={() => step(-1)}
              disabled={loading || (countValid && countNum <= 1)}
              aria-label="Fewer tweets"
              className="press grid size-10 place-items-center rounded-full text-fg-2 hover:bg-raised hover:text-fg disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <MinusIcon />
            </button>
            <label className="flex flex-col items-center px-1">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_COUNT}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                aria-invalid={!countValid}
                aria-label="How many tweets"
                className={`w-10 bg-transparent text-center text-[17px] font-semibold tabular-nums outline-none ${countValid ? "" : "text-danger"}`}
              />
              <span className="-mt-0.5 text-[11px] leading-3 text-muted">tweets</span>
            </label>
            <button
              type="button"
              onClick={() => step(1)}
              disabled={loading || (countValid && countNum >= MAX_COUNT)}
              aria-label="More tweets"
              className="press grid size-10 place-items-center rounded-full text-fg-2 hover:bg-raised hover:text-fg disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <PlusIcon />
            </button>
          </div>
          <button
            type="button"
            onClick={generate}
            disabled={loading || !countValid}
            title={countValid ? undefined : `Choose 1 to ${MAX_COUNT}`}
            className="press h-11 rounded-full bg-accent px-6 text-[15px] font-semibold text-on-accent hover:brightness-110 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {loading ? "Writing…" : result ? "Regenerate" : "Generate"}
          </button>
        </div>
      </div>
    </div>
  );
}
