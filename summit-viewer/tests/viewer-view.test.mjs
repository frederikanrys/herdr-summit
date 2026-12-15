// The viewer as a person sees it, through the fake Herdr: what its header shows, its Follow button,
// and opening a file from a request.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, installed, mount, find, textOf, fireTimers, nodeOf } from "../../harness/fake/index.mjs";

const MOD = new URL("../mods/summit-viewer/main.js", import.meta.url);

beforeEach(() => reset());

test("with no file, the header says Viewer", async () => {
  const view = await mount(MOD, { tab: "t1" });
  assert.match(textOf(find(view.render(), "viewer-header")), /Viewer/);
});

test("a file given in its props is shown by name", async () => {
  world.files["/work/docs/notes.md"] = "# Notes\n";
  const view = await mount(MOD, { tab: "t1", file: "/work/docs/notes.md" });
  assert.match(textOf(find(view.render(), "viewer-header")), /notes\.md/);
});

const SUMMIT = { id: "root", type: "row", children: [
  { id: "panel", type: "column", children: [{ id: "panel-body", type: "stack", active: "files", children: [{ id: "files", type: "block" }] }] },
  { id: "main", type: "block" }] };

test("with Files installed, Follow turns on and asks Files to reveal the file", async () => {
  installed("summit-files");
  world.layout = SUMMIT;
  world.files["/work/docs/notes.md"] = "# Notes\n";
  const view = await mount(MOD, { tab: "t1", file: "/work/docs/notes.md" });
  assert.ok(find(view.render(), "viewer-follow"), "a Follow button");
  await view.click("viewer-follow");
  assert.equal(world.shared["summit-viewer.follow"], true);
  assert.equal(world.shared["summit-files.reveal"]?.file, "/work/docs/notes.md");
  assert.deepEqual(world.runs.find((r) => r.name === "layout.show")?.args, { id: "panel" });
});

test("a request for this tab opens that file; one for another tab doesn't", async () => {
  world.files["/work/a.md"] = "a\n";
  world.files["/work/b.ts"] = "export const b = 1;\n";
  const view = await mount(MOD, { tab: "t1", file: "/work/a.md" });
  world.shared["summit-viewer.open"] = { tab: "t2", file: "/work/b.ts", at: Date.now() + 1000 };
  view.render(); await view.settle();
  assert.match(textOf(find(view.render(), "viewer-header")), /a\.md/);
  world.shared["summit-viewer.open"] = { tab: "t1", file: "/work/b.ts", at: Date.now() + 2000 };
  view.render(); await view.settle();
  assert.match(textOf(find(view.render(), "viewer-header")), /b\.ts/);
});

test("without Files installed, there's no Follow button", async () => {
  world.files["/work/docs/notes.md"] = "# Notes\n";
  const view = await mount(MOD, { tab: "t1", file: "/work/docs/notes.md" });
  assert.equal(find(view.render(), "viewer-follow"), null);
});

test("a diff asked for while a save conflict waits names the diff's file in the strip", async () => {
  world.files["/work/a.ts"] = "export const a = 1;\n";
  const view = await mount(MOD, { tab: "t1", file: "/work/a.ts" });
  view.view.draft.set_value("export const a = 2;\n");
  world.files["/work/a.ts"] = "export const a = 3;\n"; // changed on disk meanwhile
  world.shared["summit-viewer.open"] = { tab: "t1", diff: { root: "/work", path: "src/b.ts", staged: false }, at: Date.now() + 1000 };
  view.render(); await view.settle();
  assert.match(textOf(find(view.render(), "viewer-overwrite")), /Overwrite/);
  assert.match(textOf(view.render()), /Answer to open b\.ts/);
});

test("on a layout without Summit's panel, Follow reveals the file but runs no layout commands", async () => {
  installed("summit-files");
  world.files["/work/docs/notes.md"] = "# Notes\n";
  const view = await mount(MOD, { tab: "t1", file: "/work/docs/notes.md" });
  await view.click("viewer-follow");
  assert.equal(world.shared["summit-files.reveal"]?.file, "/work/docs/notes.md");
  assert.equal(world.runs.some((r) => r.name.startsWith("layout.")), false);
});

test("Viewer panes are named Viewer, not after the mod's folder; a name someone gave stays", async () => {
  world.panes = [{ pane: "pv", mod: "summit-viewer", tab: "t1", name: null }, { pane: "pw", mod: "summit-viewer", tab: "t2", name: "notes" }];
  const view = await mount(MOD, { tab: "t1" });
  view.render(); await fireTimers();
  const renames = world.runs.filter((r) => r.name === "pane.rename").map((r) => r.args);
  assert.deepEqual(renames, [{ pane: "pv", name: "Viewer" }]);
});

// ---- editing in the preview ----

const PAGE = "viewer-live-/work/todo.md";
// A markdown file open in the preview, ready to edit.
async function previewing(text) {
  world.files["/work/todo.md"] = text;
  const view = await mount(MOD, { tab: "t1", file: "/work/todo.md" });
  await view.click("viewer-swap");
  return view;
}
// The page is one view per block: the id of the one whose text matches, and that text.
function block(view, re) {
  const tree = view.render();
  for (let k = 0; k < 50; k++) {
    const el = find(tree, `${PAGE}-b${k}-wrap`) ?? find(tree, `${PAGE}-b${k}`);
    if (el && re.test(textOf(el))) return { id: `${PAGE}-b${k}`, md: textOf(el) };
  }
  throw new Error(`no block matching ${re}`);
}
const saved = async () => { await fireTimers(); return world.files["/work/todo.md"]; };
const press = (count, y = 0, height = 100) => ({ click_count: count, position: { x: 0, y }, local_position: { x: 0, y }, bounds: { x: 0, y: 0, width: 400, height }, modifiers: {} });

test("a click on a task's box ticks it in the file, and another unticks it", async () => {
  const view = await previewing("# Todo\n\n- [ ] milk\n- [ ] bread\n");
  const at = "# Todo\n\n- [ ] milk\n- ".length;
  assert.ok(find(view.render(), `task-${at}`), "a box for bread");
  await view.click(`task-${at}`);
  assert.equal(await saved(), "# Todo\n\n- [ ] milk\n- [x] bread\n");
  await view.click(`task-${at}`);
  assert.equal(await saved(), "# Todo\n\n- [ ] milk\n- [ ] bread\n");
});

test("a task's text is drawn beside its box, without the box's markdown", async () => {
  const view = await previewing("- [x] milk **now**\n");
  assert.match(textOf(find(view.render(), "task-2")) + " " + textOf(view.render()), /milk \*\*now\*\*/);
  assert.doesNotMatch(textOf(view.render()), /\[x\]/);
});

test("a double-click on a block turns it into its source, typing there saves, and leaving renders it again", async () => {
  const view = await previewing("# Title\n\nOld text here.\n\n- item\n");
  const { id } = block(view, /Old text/);
  await view.trigger(`${id}-wrap`, "on_mouse_down:left", press(2));
  assert.ok(find(view.render(), "viewer-block"), "an editor in place of the block");
  const state = view.view.blockEdit.state;
  assert.equal(state.value(), "Old text here.");
  state.set_value("New text here.\n\nAnd a second paragraph.");
  state.handlers.change({}, view.cx);
  await view.trigger("viewer-block", "on_mouse_down_out", press(1));
  assert.equal(find(view.render(), "viewer-block"), null, "rendered again");
  assert.equal(await saved(), "# Title\n\nNew text here.\n\nAnd a second paragraph.\n\n- item\n");
});

test("the cursor goes to the end of the line double-clicked", async () => {
  const view = await previewing("- one\n- two\n- three\n- four\n");
  const { id } = block(view, /three/);
  await view.trigger(`${id}-wrap`, "on_mouse_down:left", press(2, 60, 100)); // 60% down: the third line
  const { state } = view.view.blockEdit;
  assert.equal(state.range.start, "- one\n- two\n- three".length);
});

test("a block emptied in place is removed with its blank line", async () => {
  const view = await previewing("# Title\n\nGone soon.\n\n- item\n");
  const { id } = block(view, /Gone/);
  await view.trigger(`${id}-wrap`, "on_mouse_down:left", press(2));
  view.view.blockEdit.state.set_value("");
  view.view.blockEdit.state.handlers.change({}, view.cx);
  await view.trigger("viewer-block", "on_key_down", { keystroke: "escape", key: "escape", modifiers: {} });
  assert.equal(await saved(), "# Title\n\n- item\n");
});

test("a read-only preview (a file on another machine) is one page and edits nothing", async () => {
  world.files["/work/todo.md"] = "- [ ] milk\n";
  localStorage.setItem("preview", "1");
  const view = await mount(MOD, { tab: "t1", file: "/work/todo.md", on: "vps" });
  const md = nodeOf(find(view.render(), "viewer-/work/todo.md")).markdown;
  assert.equal(md, "- [ ] milk\n");
});

// A note over 30,000 characters is drawn in a few large pieces, prepared in the background, and
// not edited in place: a render must stay within Herdr's script time, whatever the note's size.
const LONG = Array.from({ length: 600 }, (_, i) => `## Day ${i}\n\n- [ ] call [[Alice]] about item ${i}\n\nWhat happened on day ${i}, with a few words more to make it longer.\n`).join("\n");

test("a long note's preview is drawn in a few pieces, with no boxes to click and no double-click editing", async () => {
  const view = await previewing(LONG);
  assert.match(textOf(view.render()), /Loading/, "prepared in the background");
  await view.settle();
  const tree = view.render();
  assert.match(textOf(tree), /Day 599/);
  assert.equal(find(tree, `${PAGE}-b40`), null, "a few pieces, not one view per block");
  assert.equal(find(tree, `${PAGE}-b0-wrap`), null, "no double-click editing");
  assert.equal(find(tree, `task-${LONG.indexOf("[ ]")}`), null, "no boxes to click");
});

test("find in a long note's preview counts its matches", async () => {
  const view = await previewing(LONG);
  view.render(); await view.settle();
  view.view.finding = true;
  view.view.findInput.set_value("item 42");
  view.render(); await view.settle();
  assert.match(textOf(view.render()), /1 of 1/);
});
