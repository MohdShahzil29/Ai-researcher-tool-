import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractJson,
  isFlagged,
  isTweetValid,
  normalizeImages,
  pickTopTopics,
  validateQuery,
} from "../lib/tweets.ts";

test("extractJson handles plain, fenced and prose-wrapped JSON", () => {
  assert.deepEqual(extractJson('{"a":1}'), { a: 1 });
  assert.deepEqual(extractJson('```json\n{"a":[1,2]}\n```'), { a: [1, 2] });
  assert.deepEqual(extractJson('Sure! Here it is: {"a":"x}y"} hope it helps'), { a: "x}y" });
  assert.deepEqual(extractJson("[1,2]"), [1, 2]);
  assert.throws(() => extractJson("no json here"));
});

test("isFlagged treats refusal / missing / high scores as flagged", () => {
  assert.equal(isFlagged({ type: "noul", noul: 0.02 }), false);
  assert.equal(isFlagged({ type: "noul", noul: 0.5 }), false);
  assert.equal(isFlagged({ type: "noul", noul: 0.51 }), true);
  assert.equal(isFlagged({ type: "refusal" }), true);
  assert.equal(isFlagged(undefined), true);
  assert.equal(isFlagged({ type: "choice", choice: "x" }), true);
});

test("isTweetValid enforces 1..280 chars", () => {
  assert.equal(isTweetValid("hello"), true);
  assert.equal(isTweetValid("a".repeat(280)), true);
  assert.equal(isTweetValid("a".repeat(281)), false);
  assert.equal(isTweetValid("   "), false);
});

test("validateQuery trims and bounds length", () => {
  assert.equal(validateQuery("  budget 2027 "), "budget 2027");
  assert.throws(() => validateQuery("   "));
  assert.throws(() => validateQuery("a".repeat(201)));
  assert.throws(() => validateQuery(42));
});

test("normalizeImages keeps at most 4 well-formed ideas", () => {
  const six = Array.from({ length: 6 }, (_, i) => ({ description: `d${i}`, search: `s${i}` }));
  assert.equal(normalizeImages(six).length, 4);
  assert.deepEqual(normalizeImages([{ description: "x" }, { description: "", search: "" }, "junk"]), [
    { description: "x", search: "x" },
  ]);
  assert.deepEqual(normalizeImages(null), []);
});

test("pickTopTopics ranks by decider score, missing answers last", () => {
  const topics = ["a", "b", "c"].map((title) => ({ title, news: [] }));
  const answers = {
    t0: { type: "score", score: 0.4 },
    t1: { type: "refusal" },
    t2: { type: "score", score: 1.9 },
  };
  assert.deepEqual(
    pickTopTopics(topics, answers, 2).map((t) => t.title),
    ["c", "a"],
  );
});

test("diversifyTopics pushes same-story and over-cap categories to the back", async () => {
  const { diversifyTopics } = await import("../lib/tweets.ts");
  const mk = (title: string) => ({ title, news: [] });
  const a = mk("Delimitation Bills Lok Sabha special session");
  const b = mk("Delimitation Bills: Lok Sabha special session day 2");
  const c = mk("Nifty today");
  const d = mk("Gambhir under fire after series");
  const e = mk("RBI repo rate decision");
  const cat = new Map([[a, "politics"], [b, "politics"], [c, "business"], [d, "sports"], [e, "business"]]);
  const out = diversifyTopics([a, b, c, d, e], cat, 1).map((t) => t.title);
  assert.deepEqual(out, [a.title, c.title, d.title, b.title, e.title]);
});
