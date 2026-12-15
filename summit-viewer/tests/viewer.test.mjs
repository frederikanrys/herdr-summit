// The viewer: diffs as rows, find's matches, markdown cut into blocks and prepared for TextView.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diffRows, findIn, blocksOf, prepareMarkdown, rawBlocks, withoutBlock, taskRows, toggleTask, preparedBlocks } from "../mods/summit-viewer/text.js";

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





test("task boxes are left for TextView to draw", () => {
  assert.equal(prepareMarkdown("- [ ] milk\n- [x] bread"), "- [ ] milk\n- [x] bread");
});

test("source blocks keep frontmatter whole, even with a blank line in it", () => {
  const src = "---\ntitle: X\n\ntags: a\n---\n# Title\n\npara\n";
  const blocks = rawBlocks(src).map(([a, b]) => src.slice(a, b));
  assert.equal(blocks.join(""), src);
  assert.deepEqual(blocks.map((b) => b.split("\n")[0]), ["---", "# Title", "para"]);
});

test("an emptied block goes with its blank line", () => {
  assert.equal(withoutBlock("# A\n\n", "\n\npara\n"), "# A\n\npara\n");
  assert.equal(withoutBlock("# A\n\n", "\n"), "# A\n");
  assert.equal(withoutBlock("", "\n\npara"), "para");
});

test("a block with tasks is cut into task rows (with where their box is) and plain markdown", () => {
  const src = "Shopping:\n- [ ] milk\n  from the farm\n    - [x] bread **fresh**\n- plain item";
  const rows = taskRows(src, 100);
  assert.deepEqual(rows.map((r) => r.kind), ["md", "task", "task", "md"]);
  assert.equal(rows[0].text, "Shopping:");
  assert.deepEqual([rows[1].checked, rows[1].level, rows[1].text, rows[1].at], [false, 0, "milk\nfrom the farm", 100 + src.indexOf("[ ] milk")]);
  assert.deepEqual([rows[2].checked, rows[2].level, rows[2].text], [true, 1, "bread **fresh**"]);
  assert.equal(rows[3].text, "- plain item");
  assert.equal(taskRows("no tasks here", 0), null);
  assert.equal(taskRows("```\n- [ ] code\n```", 0), null, "not in code");
});

test("ticking flips only a real box", () => {
  assert.equal(toggleTask("- [ ] a", 2), "- [x] a");
  assert.equal(toggleTask("- [X] a", 2), "- [ ] a");
  assert.equal(toggleTask("- a", 2), null);
});

test("an edit prepares only the block it changed again, and draws what preparing everything would", () => {
  const page = (third) => `---\ntitle: Log\n---\n# Log\n\n- [ ] milk [[Shop]]\n\n${third}\n\n- [x] bread\n  more <b>bold</b>\n`;
  const first = preparedBlocks(page("A paragraph."), true);
  const edited = preparedBlocks(page("A longer paragraph, with [[Notes]]."), true, first.cache);
  assert.deepEqual(edited.list, preparedBlocks(page("A longer paragraph, with [[Notes]]."), true).list);
  const prepared = [...edited.cache.keys()].filter((k) => !first.cache.has(k));
  assert.equal(prepared.length, 1, "only the edited block");
  // The task after it moved: its box is where it is now in the file.
  const box = edited.list.flatMap((b) => b.rows ?? []).find((r) => r.kind === "task" && r.checked);
  assert.equal(page("A longer paragraph, with [[Notes]].").slice(box.at, box.at + 3), "[x]");
});
