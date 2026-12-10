// The Files panel as a person sees it, on a real folder: the tree of the focused terminal's folder, git
// colours, opening folders, hidden files, following space switches, revealing a file, and opening a
// file in the Viewer (which Files needs: without it, a notice and nothing opens).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, installed, mount, find, textOf, fireTimers } from "../../harness/fake/index.mjs";
import { workspace, write, spacesOn, focus, until } from "./workspace.mjs";

const MOD = new URL("../mods/summit-files/main.js", import.meta.url);
beforeEach(() => reset());

async function panel(files, ...more) {
  const dir = workspace(files);
  spacesOn(dir, ...more);
  const view = await mount(MOD, null);
  await until(view, () => find(view.render(), "file-README.md"), "the first listing");
  return { dir, view };
}

test("it shows the focused terminal's folder: folders first, then files, without .git", async () => {
  const { dir, view } = await panel({ "README.md": "# Hi\n", "b.txt": "b\n", "src/app.ts": "x\n", ".env": "A=1\n" });
  const tree = find(view.render(), "files-tree");
  assert.ok(find(tree, "file-src") && find(tree, "file-README.md") && find(tree, "file-b.txt") && find(tree, "file-.env"));
  assert.equal(find(tree, "file-.git"), null);
  assert.match(textOf(tree), /src.*\.env.*b\.txt.*README\.md/s);
  assert.match(textOf(view.render()), new RegExp(dir.split("/").pop()));
});

test("changed files show their git letter: M for a modified file, U for a new one", async () => {
  const { dir, view } = await panel({ "README.md": "# Hi\n", "src/app.ts": "x\n" });
  write(dir, "README.md", "# Changed\n");
  write(dir, "new.md", "new\n");
  view.view.refresh(view.cx); // as a change in the folder (its watch) or the next poll does
  await until(view, () => textOf(find(view.render(), "file-new.md")).includes("U"), "the new file's mark");
  assert.match(textOf(find(view.render(), "file-README.md")), /M$/);
});

test("clicking a folder opens it, clicking it again closes it", async () => {
  const { view } = await panel({ "README.md": "x\n", "docs/guide.md": "g\n" });
  await view.click("file-docs");
  await until(view, () => find(view.render(), "file-docs/guide.md"), "the folder's contents");
  await view.click("file-docs");
  assert.equal(find(view.render(), "file-docs/guide.md"), null);
});

test("the eye hides dotfiles and dot-folders, and shows them again", async () => {
  const { view } = await panel({ "README.md": "x\n", ".env": "A=1\n", ".vault/x.md": "v\n" });
  await view.click("files-dotfiles");
  assert.equal(find(view.render(), "file-.env"), null);
  assert.equal(find(view.render(), "file-.vault"), null);
  assert.match(textOf(find(view.render(), "files-dotfiles")), /hidden/);
  await view.click("files-dotfiles");
  assert.ok(find(view.render(), "file-.env"));
});

test("it follows a switch to another space, and comes back with that space's folders still open", async () => {
  const other = workspace({ "OTHER.md": "o\n" });
  const dir = workspace({ "README.md": "x\n", "docs/guide.md": "g\n" });
  spacesOn(dir, other);
  const view = await mount(MOD, null);
  await until(view, () => find(view.render(), "file-README.md"));
  await view.click("file-docs");
  await until(view, () => find(view.render(), "file-docs/guide.md"));
  focus(1);
  await until(view, () => find(view.render(), "file-OTHER.md"), "the other space's folder");
  assert.equal(find(view.render(), "file-README.md"), null);
  focus(0);
  await until(view, () => find(view.render(), "file-docs/guide.md"), "the first space again, docs open");
});

test("a reveal three folders deep opens each folder and selects the file", async () => {
  const { dir, view } = await panel({ "README.md": "x\n", "docs/deep/inner/note.md": "n\n" });
  world.shared["summit-files.reveal"] = { file: `${dir}/docs/deep/inner/note.md`, on: null, at: Date.now() + 1, from: "summit-viewer", follow: true };
  view.render();
  await fireTimers();
  await until(view, () => find(view.render(), "file-docs/deep/inner/note.md"), "the revealed row");
  assert.equal(view.view.revealed, "docs/deep/inner/note.md");
  assert.deepEqual([...view.view.sel], ["docs/deep/inner/note.md"]);
  assert.equal(world.notifications.length, 0);
});

test("Show in Files for a file outside the folder says so; Follow stays quiet", async () => {
  const { view } = await panel({ "README.md": "x\n" });
  world.shared["summit-files.reveal"] = { file: "/elsewhere/a.md", on: null, at: Date.now() + 1, from: "summit-viewer", follow: true };
  view.render(); await view.settle();
  assert.equal(world.notifications.length, 0);
  world.shared["summit-files.reveal"] = { file: "/elsewhere/a.md", on: null, at: Date.now() + 2, from: "summit-viewer", follow: false };
  view.render(); await view.settle();
  assert.equal(world.notifications[0]?.title, "Not in this folder");
});

test("with the Viewer installed, a click on a file splits a viewer in beside the terminal", async () => {
  const { dir, view } = await panel({ "README.md": "x\n" });
  installed("summit-viewer");
  await view.click("file-README.md");
  const split = world.runs.find((r) => r.name === "pane.split");
  assert.deepEqual(split?.args, { direction: "right", mod: "summit-viewer", props: { file: `${dir}/README.md`, on: null, tab: "t1" } });
});

test("a viewer already in the tab gets the file instead of a new pane", async () => {
  const { dir, view } = await panel({ "README.md": "x\n" });
  installed("summit-viewer");
  world.panes = [...world.panes, { pane: "pv", tab: "t1", space: "s1", terminal: null, cwd: null, mod: "summit-viewer", program: {} }];
  await view.click("file-README.md");
  assert.equal(world.shared["summit-viewer.open"]?.file, `${dir}/README.md`);
  assert.deepEqual(world.runs.map((r) => r.name), ["pane.focus"]);
});

test("without the Viewer, a click on a file says it's needed and opens nothing", async () => {
  const { view } = await panel({ "README.md": "x\n" });
  await view.click("file-README.md");
  assert.equal(world.runs.length, 0);
  assert.equal(world.shared["summit-viewer.open"], undefined);
  assert.match(world.notifications[0]?.title ?? "", /Viewer isn't installed/);
});

test("a PDF opens in its app, Viewer or not", async () => {
  const { dir, view } = await panel({ "README.md": "x\n", "report.pdf": "%PDF\n" });
  await view.click("file-report.pdf");
  assert.deepEqual(world.execs.filter((e) => e.cmd === "open").map((e) => e.args), [[`${dir}/report.pdf`]]);
  assert.equal(world.notifications.length, 0);
});

test("outside a test Files writes nothing for scripts; with data/smoke/summit-files.on it writes what it shows", async () => {
  const { existsSync, readFileSync } = await import("node:fs");
  const { view } = await panel({ "README.md": "x\n" });
  fireTimers(); view.render(); fireTimers(); await view.settle();
  const state = `${world.home}/data/smoke-state/summit-files.json`;
  assert.equal(existsSync(state), false);
  world.files[`${world.home}/data/smoke/summit-files.on`] = "on";
  const again = await mount(MOD, null);
  await until(again, () => { fireTimers(); return existsSync(state); }, "the state file");
  assert.deepEqual(JSON.parse(readFileSync(state, "utf8")).rows, ["README.md"]);
});
