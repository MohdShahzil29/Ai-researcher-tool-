import { test } from "node:test";
import assert from "node:assert/strict";
import { interleaveByKind, validateTopicKinds, type TopicKind } from "../lib/topics.ts";
import type { Topic } from "../lib/types.ts";

test("validateTopicKinds defaults to trending, dedupes, keeps canonical order", () => {
  assert.deepEqual(validateTopicKinds(undefined), ["trending"]);
  assert.deepEqual(validateTopicKinds([]), ["trending"]);
  assert.deepEqual(validateTopicKinds(["facts", "bollywood", "facts"]), ["bollywood", "facts"]);
});

test("validateTopicKinds rejects unknown or non-list input", () => {
  assert.throws(() => validateTopicKinds(["politics"]));
  assert.throws(() => validateTopicKinds("bollywood"));
  assert.throws(() => validateTopicKinds([1]));
});

test("interleaveByKind round-robins selected kinds, preserving ranked order", () => {
  const mk = (title: string): Topic => ({ title, news: [] });
  const [b1, b2, b3, f1, s1] = ["b1", "b2", "b3", "f1", "s1"].map(mk);
  const kindOf = new Map<Topic, TopicKind>([[b1, "bollywood"], [b2, "bollywood"], [b3, "bollywood"], [f1, "facts"], [s1, "science"]]);
  const out = interleaveByKind([b1, b2, b3, f1, s1], kindOf, ["bollywood", "science", "facts"]);
  assert.deepEqual(out.map((t) => t.title), ["b1", "s1", "f1", "b2", "b3"]);
});
