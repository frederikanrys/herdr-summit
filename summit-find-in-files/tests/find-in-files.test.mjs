// Find in Files: reading the search's output, and marking the matches.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseResults, spans, searchScript } from "../mods/summit-find-in-files/search.js";

test("git grep output: path, line and text, even with colons in the text", () => {
  assert.deepEqual(parseResults("GIT\nsrc/a.ts:12:5:const x = { a: 1 };\nREADME.md:3:1:Hello\n"),
    [{ path: "src/a.ts", line: 12, text: "const x = { a: 1 };" }, { path: "README.md", line: 3, text: "Hello" }]);
});

test("plain grep output outside a repo, without the leading ./", () => {
  assert.deepEqual(parseResults("GREP\n./notes/x.md:7:a line\n"), [{ path: "notes/x.md", line: 7, text: "a line" }]);
});

test("matches are marked with or without case", () => {
  assert.deepEqual(spans("Test test", "test", false), [[0, 4], [5, 9]]);
  assert.deepEqual(spans("Test test", "test", true), [[5, 9]]);
});

// The real search script, in a folder with a hidden .vault/ (a repo, then a plain folder).
function searchIn(dir, text, hidden) {
  const out = execFileSync("sh", ["-c", searchScript(2000), "find", dir, text, "0", hidden ? "1" : "0"], { encoding: "utf8" });
  return parseResults(out).map((r) => r.path).sort();
}
for (const repo of [true, false]) {
  test(`hidden files are left out, unless asked for (${repo ? "git grep" : "grep"})`, () => {
    const dir = mkdtempSync(join(tmpdir(), "fif-"));
    try {
      mkdirSync(join(dir, ".vault"));
      writeFileSync(join(dir, "README.md"), "a needle\n");
      writeFileSync(join(dir, ".vault", "notes.md"), "a needle in the vault\n");
      if (repo) execFileSync("git", ["init", "-q"], { cwd: dir });
      assert.deepEqual(searchIn(dir, "needle", false), ["README.md"]);
      assert.deepEqual(searchIn(dir, "needle", true), [".vault/notes.md", "README.md"]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
}
