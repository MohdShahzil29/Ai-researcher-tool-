"use client";

import { useState } from "react";
import type { PostedTweet, Tweet } from "@/lib/types.ts";
import { ArrowUpRightIcon, CheckCircleIcon, CheckIcon, CopyIcon, ImageIcon } from "./icons";
import { markPosted } from "./postedApi";

const LIMIT = 280;

/** X-style compose ring: fills as the tweet approaches 280 characters. */
function CharRing({ length }: { length: number }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  const ratio = Math.min(length / LIMIT, 1);
  const left = LIMIT - length;
  const tone = left < 0 ? "var(--danger)" : left <= 20 ? "#ff9f0a" : "var(--accent-ink)";
  return (
    <span className="flex items-center gap-2" title={`${length} of ${LIMIT} characters`}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" className="-rotate-90">
        <circle cx="11" cy="11" r={r} fill="none" stroke="var(--line)" strokeWidth="2" />
        <circle
          cx="11"
          cy="11"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${c * ratio} ${c}`}
        />
      </svg>
      <span className="font-mono text-xs tabular-nums text-muted">{left}</span>
    </span>
  );
}

const iconBtn =
  "press grid size-9 place-items-center rounded-full text-fg-2 hover:bg-raised hover:text-fg disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent";

export default function TweetCard({
  tweet,
  onPosted,
}: {
  tweet: Tweet;
  /** Called after the tweet is saved to Posted. */
  onPosted?: (posted: PostedTweet) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function posted() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      onPosted?.(await markPosted(tweet));
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(tweet.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article className="overflow-hidden rounded-[22px] bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04)] dark:shadow-none">
      <div className="px-5 pb-4 pt-5">
        <p className="mb-3 flex min-w-0 items-baseline gap-2 text-[13px]">
          <span className="shrink-0 font-medium capitalize text-fg-2">{tweet.category}</span>
          <span className="min-w-0 truncate text-muted">{tweet.topic}</span>
        </p>

        <p className="whitespace-pre-wrap text-[17px] leading-[1.45] tracking-[-0.01em]">{tweet.text}</p>

        <div className="mt-4 flex items-center gap-1">
          <CharRing length={tweet.text.length} />
          <span className="flex-1" />
          <button type="button" onClick={copy} aria-label={copied ? "Copied" : "Copy tweet"} title="Copy" className={iconBtn}>
            {copied ? <CheckIcon className="text-accent-ink" /> : <CopyIcon />}
          </button>
          <button type="button" onClick={posted} disabled={saving} aria-label="Mark as posted" title="Mark as posted" className={iconBtn}>
            <CheckCircleIcon />
          </button>
          <a
            href={`https://x.com/intent/post?text=${encodeURIComponent(tweet.text)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={posted}
            className="press ml-1 rounded-full bg-fg px-4 py-2 text-[14px] font-medium text-bg hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Post on X
          </a>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-[13px] text-danger">
            {error}
          </p>
        )}
      </div>

      {tweet.images.length > 0 && (
        <section aria-label="Image ideas" className="border-t border-line">
          <ul>
            {tweet.images.map((img, i) => (
              <li key={i} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
                <ImageIcon size={16} className="shrink-0 text-muted" />
                <a
                  href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(img.search)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1 text-[14px] leading-5 text-fg hover:text-accent-ink"
                >
                  {img.description}
                </a>
                <a
                  href={`https://unsplash.com/s/photos/${encodeURIComponent(img.search)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 text-[12px] text-muted hover:text-fg"
                >
                  Unsplash
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tweet.sources.length > 0 && (
        <details className="group border-t border-line">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-[13px] text-muted hover:text-fg [&::-webkit-details-marker]:hidden">
            {tweet.sources.length} {tweet.sources.length === 1 ? "source" : "sources"}
            <span className="transition-transform duration-150 group-open:rotate-90">›</span>
          </summary>
          <ul className="space-y-2 px-5 pb-4">
            {tweet.sources.map((s) => (
              <li key={s.url} className="text-[13px] leading-5">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex gap-1 text-fg-2 hover:text-fg">
                  <span>{s.title}</span>
                  <ArrowUpRightIcon size={14} className="mt-0.5 shrink-0" />
                </a>
                {s.source && <span className="text-muted"> · {s.source}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}
