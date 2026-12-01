import { test } from "node:test";
import assert from "node:assert/strict";
import { excludePostedTopics, parseTweet, validateCount } from "../lib/tweets.ts";

test("validateCount defaults to 10 and bounds 1..25", () => {
  assert.equal(validateCount(undefined), 10);
  assert.equal(validateCount(15), 15);
  assert.equal(validateCount("7"), 7);
  assert.throws(() => validateCount(0));
  assert.throws(() => validateCount(26));
  assert.throws(() => validateCount(2.5));
  assert.throws(() => validateCount("abc"));
});

test("excludePostedTopics removes same-story topics, keeps others", () => {
  const mk = (title: string) => ({ title, news: [] });
  const topics = [
    mk("Delimitation Bills: Lok Sabha special session day 3"),
    mk("RBI repo rate decision"),
    mk("IND vs NZ 2nd Test drawn"),
  ];
  const out = excludePostedTopics(topics, ["Delimitation Bills Lok Sabha Special Session Day 2", "Nifty today"]);
  assert.deepEqual(out.map((t) => t.title), ["RBI repo rate decision", "IND vs NZ 2nd Test drawn"]);
  assert.equal(excludePostedTopics(topics, []).length, 3);
});

const good = {
  id: "abc-1",
  topic: "RBI repo rate",
  category: "business",
  text: "RBI holds rates; watch inflation.",
  images: [{ description: "RBI building", search: "RBI building Mumbai" }],
  sources: [{ title: "RBI holds", url: "https://example.com/a", source: "X" }],
  neutrality: 0.01,
};

test("parseTweet accepts a well-formed tweet", () => {
  assert.deepEqual(parseTweet(good), good);
});

test("parseTweet rejects bad shapes and non-http source urls", () => {
  assert.throws(() => parseTweet(null));
  assert.throws(() => parseTweet({ ...good, id: "" }));
  assert.throws(() => parseTweet({ ...good, text: "a".repeat(281) }));
  assert.throws(() => parseTweet({ ...good, sources: [{ title: "x", url: "javascript:alert(1)" }] }));
});
