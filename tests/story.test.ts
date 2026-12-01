import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_STORY, parseStoryReply, validateStoryInput } from "../lib/story.ts";

test("validateStoryInput trims topic, defaults mode to true", () => {
  assert.deepEqual(validateStoryInput({ topic: "  Chandrayaan  " }), { topic: "Chandrayaan", mode: "true" });
  assert.deepEqual(validateStoryInput({ topic: "ghost train", mode: "fiction" }), { topic: "ghost train", mode: "fiction" });
});

test("validateStoryInput rejects bad input", () => {
  assert.throws(() => validateStoryInput({ topic: "" }));
  assert.throws(() => validateStoryInput({ topic: "x".repeat(201) }));
  assert.throws(() => validateStoryInput({ topic: "ok", mode: "poem" }));
  assert.throws(() => validateStoryInput(null));
});

test("parseStoryReply cleans text, falls back to topic title, caps length", () => {
  const body = "Hook line.\r\n\r\n\r\n\r\n" + "A".repeat(500);
  const out = parseStoryReply({ story: body }, "Topic");
  assert.equal(out.title, "Topic");
  assert.ok(out.story.startsWith("Hook line.\n\nA"));
  assert.equal(parseStoryReply({ title: " T ", story: "B".repeat(MAX_STORY + 50) }, "x").story.length, MAX_STORY);
});

test("parseStoryReply rejects missing or too-short stories", () => {
  assert.throws(() => parseStoryReply({ story: "short" }, "t"));
  assert.throws(() => parseStoryReply("nope", "t"));
});
