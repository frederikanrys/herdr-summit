// The viewer: diffs as rows, find's matches, markdown cut into blocks and prepared for TextView.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diffRows, findIn, blocksOf, prepareMarkdown } from "../mods/summit-viewer/text.js";

test("a diff numbers kept and added lines by the new file, removed ones by the old", () => {
  const rows = diffRows("diff --git a/x b/x\n@@ -10,3 +10,3 @@ fn\n keep\n-old\n+new\n");
  assert.deepEqual(rows.map((r) => [r.kind, r.number, r.text]),
    [["@", undefined, "@@ -10,3 +10,3 @@ fn"], [" ", 10, "keep"], ["-", 11, "old"], ["+", 11, "new"]]);
  assert.equal(diffRows("Binary files differ"), null);
});

test("find ignores case unless asked, and can't loop on an empty match", () => {
  assert.deepEqual(findIn("Foo foo FOO", "foo", { case: false }), [[0, 3], [4, 7], [8, 11]]);
  assert.deepEqual(findIn("Foo foo FOO", "foo", { case: true }), [[4, 7]]);
  assert.deepEqual(findIn("a.b", ".", { case: false }), [[1, 2]]);
  assert.deepEqual(findIn("text", "", { case: false }), []);
});

test("markdown blocks cover the text exactly and keep lists and code whole", () => {
  const text = "# Title\npara\n\n- item\n\n  more of item\n\n```\ncode\n\nstill code\n```\n\n> quote\n>\n> more";
  const blocks = blocksOf(text).map(([a, b]) => text.slice(a, b));
  assert.equal(blocks.join(""), text);
  assert.deepEqual(blocks.map((b) => b.split("\n")[0]), ["# Title", "- item", "```", "> quote"]);
});

test("Obsidian markdown: wiki links become links, callouts a titled quote, frontmatter a table", () => {
  const out = prepareMarkdown("---\ntitle: X\ntags:\n  - a\n---\n> [!note] Hi\n[[Some Note|alias]]");
  assert.match(out, /\| title \| X \|/);
  assert.match(out, /\*\*📝 Hi\*\*/);
  assert.match(out, /\[alias\]\(wiki:Some%20Note\)/);
});
