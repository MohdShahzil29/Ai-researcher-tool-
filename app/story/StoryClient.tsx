"use client";

import { useState, type FormEvent } from "react";
import type { StoryMode, StoryResult } from "@/lib/story.ts";
import { ArrowUpRightIcon, CheckIcon, CopyIcon } from "../components/icons";

const MODES: { value: StoryMode; label: string; hint: string }[] = [
  { value: "true", label: "True story", hint: "Told from real news, no made-up facts" },
  { value: "fiction", label: "Fiction", hint: "An original short story inspired by your topic" },
];

export default function StoryClient() {
  const [topic, setTopic] = useState("");
  const [mode, setMode] = useState<StoryMode>("true");
  const [result, setResult] = useState<StoryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!topic.trim() || loading) return;
    setLoading(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch("/api/story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Story failed");
      setResult(data as StoryResult);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.story);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Couldn't copy. Select the text and copy it manually.");
    }
  }

  return (
    <div>
      <form onSubmit={onSubmit} className="mb-6 space-y-3">
        <div className="glass flex items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5">
          <label htmlFor="topic" className="sr-only">Story topic</label>
          <input
            id="topic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={200}
            placeholder="Chandrayaan, a Mumbai local train, the first IPL"
            enterKeyHint="go"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-[16px] outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={loading || !topic.trim()}
            className="press h-9 shrink-0 rounded-full bg-accent px-4 text-[15px] font-semibold text-on-accent hover:brightness-110 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {loading ? "Writing…" : "Write story"}
          </button>
        </div>
        <fieldset>
          <legend className="sr-only">Story type</legend>
          <div className="flex flex-wrap gap-2">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={mode === m.value}
                title={m.hint}
                disabled={loading}
                onClick={() => setMode(m.value)}
                className={`press rounded-full px-3.5 py-1.5 text-[14px] font-medium disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  mode === m.value ? "bg-accent text-on-accent" : "bg-card text-fg-2 hover:text-fg"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="mt-2 px-1 text-[13px] text-muted">{MODES.find((m) => m.value === mode)?.hint}</p>
        </fieldset>
      </form>

      {error && (
        <p role="alert" className="mb-4 rounded-2xl bg-card px-5 py-4 text-[15px] text-danger">
          {error}
        </p>
      )}
      {loading && (
        <p className="px-1 text-[15px] text-fg-2" aria-live="polite">
          {mode === "true" ? "Reading the news and writing your story" : "Writing your story"}, usually under a minute
        </p>
      )}

      {!result && !loading && !error && (
        <div className="rounded-[22px] bg-card px-6 py-12 text-center">
          <p className="text-[17px] font-medium">What should the story be about?</p>
          <p className="mt-1 text-[15px] text-fg-2">An event, a place, a person in the news, or any idea for fiction.</p>
        </div>
      )}

      {result && !loading && (
        <div className="space-y-8">
          <article className="rounded-[22px] bg-card px-5 py-5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-muted">{result.mode === "true" ? "True story" : "Fiction"}</p>
                <h2 className="mt-1 text-[20px] font-semibold leading-tight tracking-[-0.01em]">{result.title}</h2>
              </div>
              <button
                type="button"
                onClick={copy}
                className="press inline-flex shrink-0 items-center gap-1.5 rounded-full bg-raised px-3 py-1.5 text-[13px] font-medium text-fg hover:brightness-95 focus-visible:outline-2 focus-visible:outline-accent"
              >
                {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-4 whitespace-pre-line text-[16px] leading-[1.6] text-fg">{result.story}</p>
            <p className="mt-4 border-t border-line pt-3 font-mono text-xs tabular-nums text-muted">
              {result.story.length.toLocaleString("en-IN")} characters · long post (X Premium) or split into a thread
            </p>
          </article>

          {result.sources.length > 0 && (
            <section>
              <h2 className="mb-2 px-1 text-[13px] font-medium text-muted">Sources</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-[22px] bg-card">
                {result.sources.map((s) => (
                  <li key={s.url}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-3 px-5 py-3 hover:bg-raised/60 focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] leading-5 text-fg">{s.title}</span>
                        {s.source && <span className="mt-0.5 block text-[13px] text-muted">{s.source}</span>}
                      </span>
                      <ArrowUpRightIcon size={16} className="mt-0.5 shrink-0 text-muted" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
