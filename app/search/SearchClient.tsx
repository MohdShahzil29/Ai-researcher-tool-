"use client";

import { useState, type FormEvent } from "react";
import type { SearchResult } from "@/lib/types.ts";
import { ArrowUpRightIcon, SearchIcon } from "../components/icons";
import TweetCard from "../components/TweetCard";

export default function SearchClient() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postedIds, setPostedIds] = useState<Set<string>>(new Set());

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!query.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Search failed");
      setResult(data as SearchResult);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const visible = result?.tweets.filter((t) => !postedIds.has(t.id)) ?? [];

  return (
    <div>
      <form
        onSubmit={onSubmit}
        className="glass mb-6 flex items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5"
      >
        <SearchIcon className="shrink-0 text-muted" />
        <label htmlFor="q" className="sr-only">Topic</label>
        <input
          id="q"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={200}
          placeholder="RBI repo rate, delimitation, IND vs NZ"
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[16px] outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="press h-9 shrink-0 rounded-full bg-accent px-4 text-[15px] font-semibold text-on-accent hover:brightness-110 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {loading ? "Reading…" : "Research"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mb-4 rounded-2xl bg-card px-5 py-4 text-[15px] text-danger">
          {error}
        </p>
      )}
      {loading && (
        <p className="px-1 text-[15px] text-fg-2" aria-live="polite">
          Reading the latest coverage and writing a brief
        </p>
      )}

      {!result && !loading && !error && (
        <div className="rounded-[22px] bg-card px-6 py-12 text-center">
          <p className="text-[17px] font-medium">Start with a topic</p>
          <p className="mt-1 text-[15px] text-fg-2">A person, a bill, a match or a market move. Anything in Indian news this week.</p>
        </div>
      )}

      {result && !loading && (
        <div className="space-y-8">
          <section className="rounded-[22px] bg-card px-5 py-5">
            <h2 className="text-[13px] font-medium text-muted">Brief</h2>
            <p className="mt-1 text-[20px] font-semibold leading-tight tracking-[-0.01em]">{result.query}</p>
            <p className="mt-3 text-[16px] leading-[1.55] text-fg">{result.brief}</p>
            {result.keyPoints.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-line pt-4">
                {result.keyPoints.map((p, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-[1.45] text-fg-2">
                    <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-muted" aria-hidden="true" />
                    {p}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {result.tweets.length > 0 ? (
            <section>
              <h2 className="mb-2 px-1 text-[13px] font-medium text-muted">
                Tweets
                {postedIds.size > 0 && <span> · posted ones moved to Today › Posted</span>}
              </h2>
              <div className="grid gap-4">
                {visible.map((t) => (
                  <TweetCard key={t.id} tweet={t} onPosted={(p) => setPostedIds((s) => new Set(s).add(p.id))} />
                ))}
              </div>
            </section>
          ) : (
            result.sources.length > 0 && <p className="px-1 text-[15px] text-fg-2">No tweets passed the tone check. Try again.</p>
          )}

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
