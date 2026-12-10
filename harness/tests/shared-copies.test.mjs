// Packages install on their own, so a helper two packages need is copied into each (Repo structure,
// issue #6). This keeps the copies in step: change one, change them all.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const repo = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, repo), "utf8");
const FILES = "summit-files/mods/summit-files/main.js";
const GO_TO = "summit-go-to-file/mods/summit-go-to-file/main.js";

// The text between two markers, with whitespace evened out.
function between(path, from, to) {
  const text = read(path), a = text.indexOf(from);
  assert.ok(a >= 0, `${path}: no "${from}"`);
  const b = text.indexOf(to, a + from.length);
  assert.ok(b >= 0, `${path}: no "${to}" after "${from}"`);
  return text.slice(a + from.length, b).replace(/\s+/g, " ").trim();
}

test("Spaces' group folders are Files' folder icons", () => {
  for (const name of ["folder.svg", "folder-open.svg"]) {
    assert.equal(read(`summit-spaces/mods/summit-spaces/icons/${name}`), read(`summit-files/mods/summit-files/icons/${name}`), name);
  }
});

test("Go to File's icons are the same files as Files' icons", () => {
  const dir = (p) => new URL(p, repo);
  const mine = readdirSync(dir("summit-go-to-file/mods/summit-go-to-file/icons/"));
  assert.ok(mine.length > 0);
  for (const name of mine) {
    assert.equal(read(`summit-go-to-file/mods/summit-go-to-file/icons/${name}`), read(`summit-files/mods/summit-files/icons/${name}`), name);
  }
  // Every icon the table or iconFor can pick for a file is there.
  const picked = new Set(["file", "git", "book", "lock", "config"]);
  for (const m of read(GO_TO).matchAll(/"([a-z-]+)": "[a-z0-9 ]+"/g)) picked.add(m[1]);
  for (const icon of picked) assert.ok(mine.includes(`${icon}.svg`), `icons/${icon}.svg`);
});

test("both pick an icon by the same table and rules", () => {
  const table = (p) => between(p, "for (const [icon, exts] of Object.entries({", "}))");
  assert.equal(table(GO_TO), table(FILES));
  // Files' iconFor first handles folders; the rest is Go to File's iconFor.
  const files = between(FILES, "function iconFor(name, dir, open) {", "\n}").replace(/^if \(dir\) return open \? "folder-open" : "folder";\s*/, "");
  assert.equal(between(GO_TO, "function iconFor(name) {", "\n}"), files);
});

test("every copy opens the same kinds of file in their app", () => {
  const set = (p) => between(p, "const EXTERNAL = new Set([", "]);").match(/"[a-z0-9]+"/g).map((s) => s.slice(1, -1)).sort();
  const open = between("summit-viewer/mods/summit-viewer/bin/summit-open", 'case " ', ' " in').split(" ").sort();
  const files = set(FILES);
  assert.ok(files.length > 10);
  assert.deepEqual(set(GO_TO), files, "summit-go-to-file");
  assert.deepEqual(set("summit-viewer/mods/summit-file-link/link.js"), files, "summit-file-link");
  assert.deepEqual(open, files, "summit-open");
});
