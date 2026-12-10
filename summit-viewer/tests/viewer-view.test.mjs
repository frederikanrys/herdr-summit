// The viewer as a person sees it, through the fake Herdr: what its header shows, its Follow button,
// and opening a file from a request.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, installed, mount, find, textOf, fireTimers } from "../../harness/fake/index.mjs";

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
