// The viewer as a person sees it, through the fake Herdr: what its header shows, its Follow button,
// and opening a file from a request.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, installed, mount, find, textOf } from "../../harness/fake/index.mjs";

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

test("with Files installed, Follow turns on and asks Files to reveal the file", async () => {
  installed("summit-files");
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
