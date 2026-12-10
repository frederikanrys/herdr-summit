// The right-click menu and what its actions do to real files: what the menu offers where, the menu and
// the dialog handing a pick back, cut/copy/paste, new file, rename and delete.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { world, reset, mount, find } from "../../harness/fake/index.mjs";
import { workspace, spacesOn, until } from "./workspace.mjs";

const FILES = new URL("../mods/summit-files/main.js", import.meta.url);
const MENU = new URL("../mods/summit-files-menu/main.js", import.meta.url);
const DIALOG = new URL("../mods/summit-files-dialog/main.js", import.meta.url);

beforeEach(() => reset());

async function panel(files) {
  const dir = workspace(files);
  spacesOn(dir);
  const view = await mount(FILES, null);
  await until(view, () => find(view.render(), "file-README.md"), "the first listing");
  return { dir, view };
}

// The menu the panel opened last: its labels, with the ones it shows disabled marked "(off)".
const menuOpened = () => world.overlays.filter((o) => o.mod === "summit-files-menu").at(-1);
const labels = (menu) => menu.props.items.filter((i) => i !== "-").map((i) => (i[2] ? `${i[0]} (off)` : i[0]));

// A pick from the menu (or the dialog), as it comes back to the panel: shared "summit-files.choice".
let picks = 0;
async function choose(view, target, action, extra = {}) {
  world.shared["summit-files.choice"] = { panel: view.view.id, ...target, action, ...extra, at: Date.now() + ++picks };
  view.render();
  await view.settle();
}
const row = (dir, path, isDir = false) => ({ abs: `${dir}/${path}`, path, dir: isDir });

test("a file's menu offers cut, copy, rename and trash; Paste waits for something to paste", async () => {
  const { view } = await panel({ "README.md": "x\n" });
  await view.trigger("file-README.md", "on_mouse_down:right");
  const items = labels(menuOpened());
  for (const l of ["New File…", "Cut", "Copy", "Paste (off)", "Copy Path", "View History", "Rename…", "Move to Trash", "Delete…"]) assert.ok(items.includes(l), l);
});

test("the menu on empty space is for the folder itself: no cut, copy, rename or delete", async () => {
  const { view } = await panel({ "README.md": "x\n" });
  await view.trigger("files-tree", "on_mouse_down:right");
  const items = labels(menuOpened());
  assert.ok(items.includes("New Folder…") && items.includes("Collapse All"));
  for (const l of ["Cut", "Copy", "Rename…", "Delete…"]) assert.ok(!items.includes(l), l);
});

test("Copy, then Paste into a folder, copies the file; a second Paste doesn't overwrite it", async () => {
  const { dir, view } = await panel({ "README.md": "# Readme\n", "docs/guide.md": "g\n" });
  await choose(view, row(dir, "README.md"), "copy");
  await view.trigger("file-docs", "on_mouse_down:right");
  assert.ok(labels(menuOpened()).includes("Paste “README.md”"));
  await choose(view, row(dir, "docs", true), "paste");
  await until(view, () => existsSync(`${dir}/docs/README.md`), "the copy");
  assert.equal(readFileSync(`${dir}/docs/README.md`, "utf8"), "# Readme\n");
  await choose(view, row(dir, "docs", true), "paste");
  await until(view, () => existsSync(`${dir}/docs/README copy.md`), "the second copy, under a new name");
  assert.ok(existsSync(`${dir}/README.md`), "the original stays");
  await until(view, () => find(view.render(), "file-docs/README copy.md"), "the folder opened on the copies");
});

test("Cut, then Paste, moves the file and empties the clipboard", async () => {
  const { dir, view } = await panel({ "README.md": "x\n", "src/app.ts": "a\n", "docs/guide.md": "g\n" });
  await choose(view, row(dir, "src/app.ts"), "cut");
  assert.equal(world.shared["summit-files.clipboard"]?.mode, "cut");
  await choose(view, row(dir, "docs/guide.md"), "paste");   // on a file: into its folder
  await until(view, () => existsSync(`${dir}/docs/app.ts`), "the move");
  assert.ok(!existsSync(`${dir}/src/app.ts`));
  assert.equal(world.shared["summit-files.clipboard"], null);
});

test("a folder can't be pasted into itself", async () => {
  const { dir, view } = await panel({ "README.md": "x\n", "docs/inner/a.md": "a\n" });
  await choose(view, row(dir, "docs", true), "copy");
  await choose(view, row(dir, "docs/inner", true), "paste");
  assert.equal(world.notifications[0]?.title, "Can't paste a folder into itself");
  assert.ok(!existsSync(`${dir}/docs/inner/docs`));
});

test("New File with a path makes its folders too and opens them", async () => {
  const { dir, view } = await panel({ "README.md": "x\n" });
  await choose(view, { abs: dir, path: "", dir: true }, "create-file", { name: "notes/today.md" });
  await until(view, () => find(view.render(), "file-notes/today.md"), "the new file in its open folder");
  assert.ok(existsSync(`${dir}/notes/today.md`));
});

test("Rename and Delete, as the dialog hands them back", async () => {
  const { dir, view } = await panel({ "README.md": "x\n", "old.md": "o\n" });
  await choose(view, row(dir, "old.md"), "do-rename", { name: "new.md" });
  await until(view, () => find(view.render(), "file-new.md"), "the renamed row");
  assert.ok(existsSync(`${dir}/new.md`) && !existsSync(`${dir}/old.md`));
  await choose(view, row(dir, "new.md"), "do-delete");
  await until(view, () => !find(view.render(), "file-new.md"), "the row gone");
  assert.ok(!existsSync(`${dir}/new.md`));
  assert.equal(world.notifications.at(-1)?.title, "Deleted");
});

test("Rename and Delete ask first, in the dialog", async () => {
  const { dir, view } = await panel({ "README.md": "x\n" });
  await choose(view, row(dir, "README.md"), "rename");
  const dialog = world.overlays.at(-1);
  assert.equal(dialog.mod, "summit-files-dialog");
  assert.equal(dialog.props.mode, "rename");
  assert.equal(dialog.props.value, "README.md");
  assert.ok(existsSync(`${dir}/README.md`), "nothing renamed yet");
});

test("the menu hands the pick back to the panel that opened it, and closes", async () => {
  const target = { panel: "p1", abs: "/w/a.md", path: "a.md", dir: false };
  world.props = { items: [["Cut", "cut"], "-", ["Paste", "paste", true]], target, overlay: "overlay-1" };
  world.overlays = [{ mod: "summit-files-menu" }];
  const menu = await mount(MENU, world.props);
  await assert.rejects(menu.click("fm-2"), /no on_click/, "a disabled item can't be picked");
  await menu.click("fm-0");
  assert.deepEqual({ ...world.shared["summit-files.choice"], at: 0 }, { ...target, action: "cut", at: 0 });
  assert.equal(world.overlays.length, 0);
});

test("the dialog checks the name before handing it back", async () => {
  const target = { panel: "p1", abs: "/w/notes.md", path: "notes.md", dir: false };
  world.overlays = [{ mod: "summit-files-dialog" }];
  const props = { mode: "rename", title: "Rename notes.md", value: "notes.md", dir: false, target, overlay: "overlay-1" };
  const dialog = await mount(DIALOG, props);
  const input = dialog.view.input;
  assert.deepEqual(input.range, { start: 0, end: 5 }, "the name without its extension is selected");
  const type = async (text) => { input.set_value(text); input.handlers.change({}, dialog.cx); await dialog.click("fd-ok"); };
  await type("a/b.md");
  assert.equal(dialog.view.error, "A name can't contain /");
  await type("  ");
  assert.equal(dialog.view.error, "Type a name");
  assert.equal(world.shared["summit-files.choice"], undefined);
  await type("ideas.md");
  assert.equal(world.shared["summit-files.choice"]?.action, "do-rename");
  assert.equal(world.shared["summit-files.choice"]?.name, "ideas.md");
  assert.equal(world.overlays.length, 0);
});
