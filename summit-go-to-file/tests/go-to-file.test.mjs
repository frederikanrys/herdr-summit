// Go to File: what a typed text finds, and in which order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// The matching runs in python (Herdr's JS engine is too slow for big repos): feed it the paths.
const SCRIPT = fileURLToPath(new URL("../mods/summit-go-to-file/match.py", import.meta.url));
const run = (paths, q, limit = 60, { recent = [], hidden = false } = {}) =>
  JSON.parse(execFileSync("python3", ["-I", SCRIPT, "find", "-", q, String(limit), JSON.stringify(recent), hidden ? "1" : "0"],
    { input: paths.join("\n"), encoding: "utf8" }));

const FILES = [
  "mods/go-to-file/main.js", "mods/go-to-file/mod.json", "mods/my-spaces/sessions.js",
  "mods/my-git-graph/settings.js", "mods/artifacts/slides.svg", "mods/my-git-graph/LICENSE-git-graph.txt",
  "libs/chat/chat-composer.component.ts", "src/ChatComposerTest.ts", "README.md", "docs/readme-old.md",
  "tests/go-to-file.test.mjs", "tests/smoke.sh", "mods/my-files/icons/file-text.svg",
];
const find = (q) => run(FILES, q).rows.map((r) => r.path);
const words = (path, q) => run([path], q).count === 1;

test("a name that starts with the text comes first", () => {
  assert.deepEqual(find("readme"), ["README.md", "docs/readme-old.md"]);
});

test("word starts match across the path, as IntelliJ: gtfm is go-to-file/main", () => {
  // A name with those word starts (go-to-file.test.mjs) comes first, then paths.
  assert.deepEqual(find("gtfm"), ["tests/go-to-file.test.mjs", "mods/go-to-file/main.js", "mods/go-to-file/mod.json"]);
});

test("word starts in the name and camelCase humps", () => {
  assert.ok(words("chat-composer.component.ts", "ccc"));
  assert.ok(words("ChatComposerTest.ts", "cct"));
});

test("letters scattered inside words don't match", () => {
  assert.deepEqual(find("tettt"), []);
  assert.deepEqual(find("sess"), ["mods/my-spaces/sessions.js"]);
});

test("the matched part of the name is reported for highlighting", () => {
  assert.deepEqual(run(["mods/my-spaces/sessions.js"], "sion").rows[0].at, [3, 7]);
});

test("a big repo: 25,000 files answer quickly, only the best rows come back", () => {
  const many = Array.from({ length: 25000 }, (_, i) => `libs/area-${i % 50}/feature-${i}/src/lib/component-${i}.component.ts`);
  const t = Date.now(), r = run(many, "comp", 60);
  assert.equal(r.rows.length, 60);
  assert.equal(r.count, 25000);
  assert.ok(Date.now() - t < 3000, `took ${Date.now() - t} ms`);
});

test("names holding the text, then names by word starts, then paths (tes)", () => {
  assert.deepEqual(find("tes"), ["tests/go-to-file.test.mjs", "src/ChatComposerTest.ts",
    "mods/my-files/icons/file-text.svg", "tests/smoke.sh"]);
});

test("hidden files and folders are left out", () => {
  assert.deepEqual(run([".claude/settings.json", "a/.vault/notes.md", ".gitignore", "src/settings.ts"], "settings").rows.map((r) => r.path), ["src/settings.ts"]);
});

test("Include hidden files: a file in .vault/ is found too", () => {
  const paths = [".claude/settings.json", "a/.vault/settings-notes.md", ".gitignore", "src/settings.ts"];
  assert.deepEqual(run(paths, "settings", 60, { hidden: true }).rows.map((r) => r.path),
    ["src/settings.ts", ".claude/settings.json", "a/.vault/settings-notes.md"]);
});

test("a hidden file opened recently stays in the recent list with hidden files left out", () => {
  assert.deepEqual(run(["a/.vault/notes.md", "src/a.ts"], "", 60, { recent: ["a/.vault/notes.md", "gone.md"] }).recent, ["a/.vault/notes.md"]);
});
