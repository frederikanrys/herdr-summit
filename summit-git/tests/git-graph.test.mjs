// The Git panel: uncommitted files and the diff each one opens in the viewer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStatus, diffArgs } from "../mods/summit-git/git.js";

test("git status: untracked, staged and changed files", () => {
  const files = parseStatus("?? new.txt\0M  staged.js\0 M changed.js\0");
  assert.deepEqual(files.map((f) => [f.path, f.status, f.untracked, f.staged]),
    [["new.txt", "A", true, false], ["staged.js", "M", false, true], ["changed.js", "M", false, false]]);
});

test("an uncommitted file's diff is against HEAD; a commit's against its parent", () => {
  assert.deepEqual(diffArgs({ uncommitted: true }, "a.js").slice(-3), ["HEAD", "--", "a.js"]);
  const commit = { hash: "b".repeat(40), parents: ["a".repeat(40)] };
  assert.deepEqual(diffArgs(commit, "a.js").slice(-4), ["a".repeat(40), "b".repeat(40), "--", "a.js"]);
});
