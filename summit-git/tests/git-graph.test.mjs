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

test("Fetch, Pull and Push run git so it can't stop to ask for a login; local actions run git itself", async () => {
  const { executeAction } = await import("../mods/summit-git/execute.js");
  const ran = [];
  const exec = async (cmd, args) => { ran.push([cmd, ...args]); return { code: 0, stdout: args.includes("symbolic-ref") ? "main\n" : "abc\n", stderr: "" }; };
  const ctx = { root: "/work", on: null, head: "abc", current: "main", remotes: ["origin"] };
  for (const action of [{ type: "fetch" }, { type: "pull" }, { type: "push", name: "main" }, { type: "pushTag", name: "v1" }]) {
    ran.length = 0;
    assert.equal((await executeAction(action, { remote: "origin" }, ctx, exec)).ok, true, action.type);
    const run = ran.at(-1);
    assert.equal(run[0], "env", action.type);
    assert.ok(run.includes("GIT_TERMINAL_PROMPT=0") && run.includes("GIT_ASKPASS=") && run.includes("GCM_INTERACTIVE=0"), action.type);
  }
  ran.length = 0;
  await executeAction({ type: "stash" }, {}, ctx, exec);
  assert.equal(ran.at(-1)[0], "git");
});
