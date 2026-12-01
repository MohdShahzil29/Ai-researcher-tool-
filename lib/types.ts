import type { TopicKind } from "./topics.ts";

export interface NewsItem {
  title: string;
  url: string;
  source?: string;
}

export interface Topic {
  title: string;
  traffic?: string;
  news: NewsItem[];
}

export interface ImageIdea {
  /** What the image should show. */
  description: string;
  /** Search phrase to find a matching image. */
  search: string;
}

export interface Tweet {
  id: string;
  topic: string;
  category: string;
  text: string;
  images: ImageIdea[];
  sources: NewsItem[];
  /** Probability (0–1) the tweet is partisan/inflammatory, per Decider V1.3. */
  neutrality?: number;
}

export interface DailyResult {
  date: string;
  generatedAt: string;
  /** How many tweets were asked for. */
  requested?: number;
  /** Topic filters used for this run. */
  topics?: TopicKind[];
  tweets: Tweet[];
  dropped: number;
}

export interface SearchResult {
  query: string;
  brief: string;
  keyPoints: string[];
  tweets: Tweet[];
  sources: NewsItem[];
}

export interface PostedTweet extends Tweet {
  postedAt: string;
}
