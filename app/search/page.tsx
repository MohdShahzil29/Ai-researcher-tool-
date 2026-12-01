import type { Metadata } from "next";
import SearchClient from "./SearchClient";

export const metadata: Metadata = { title: "Research · India Tweet Researcher" };

export default function SearchPage() {
  return (
    <>
      <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.02em]">Research</h1>
      <p className="mb-6 mt-2 text-[15px] text-fg-2">
        A neutral brief from recent Indian coverage, plus 3 tweets you can post
      </p>
      <SearchClient />
    </>
  );
}
