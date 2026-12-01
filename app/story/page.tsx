import type { Metadata } from "next";
import StoryClient from "./StoryClient";

export const metadata: Metadata = { title: "Story · India Tweet Researcher" };

export default function StoryPage() {
  return (
    <>
      <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.02em]">Story</h1>
      <p className="mb-6 mt-2 text-[15px] text-fg-2">
        Give a topic and get one long, gripping post people will read to the end
      </p>
      <StoryClient />
    </>
  );
}
