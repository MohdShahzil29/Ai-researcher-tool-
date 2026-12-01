import { test } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { resolveDataDir } from "../lib/dataDir.ts";

test("resolveDataDir: explicit DATA_DIR wins", () => {
  assert.equal(resolveDataDir({ DATA_DIR: "/srv/x", VERCEL: "1" }, "/app"), path.resolve("/srv/x"));
});

test("resolveDataDir: serverless uses writable temp dir, not read-only cwd", () => {
  assert.equal(resolveDataDir({ VERCEL: "1" }, "/var/task"), path.join(os.tmpdir(), "data"));
  assert.equal(resolveDataDir({ AWS_LAMBDA_FUNCTION_NAME: "f" }, "/var/task"), path.join(os.tmpdir(), "data"));
});

test("resolveDataDir: local uses ./data", () => {
  assert.equal(resolveDataDir({}, "/proj"), path.join("/proj", "data"));
});
