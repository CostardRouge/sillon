import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// The store reads LIBRARY_DIR once, at import: point it at a scratch folder
// before loading it.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sillon-library-"));
process.env.LIBRARY_DIR = dir;
const { readLibrary, writeLibrary, deleteLibrary } = await import("../lib/libraryStore.ts");

before(() => fs.mkdirSync(dir, { recursive: true }));
after(() => fs.rmSync(dir, { recursive: true, force: true }));

test("forgetting one account deletes its copy and only its copy", () => {
  assert.equal(writeLibrary("me", [], 3), true);
  assert.equal(writeLibrary("friend", [], 7), true);

  assert.equal(deleteLibrary("me"), true);

  assert.equal(readLibrary("me"), null);
  assert.equal(readLibrary("friend")?.likedSongs, 7);
});

test("forgetting what was never stored is not an error", () => {
  assert.equal(deleteLibrary("nobody"), true);
  assert.equal(deleteLibrary("me"), true);
});
