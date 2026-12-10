// File links (⌘-click a path in a terminal), through the fake Herdr: where the file opens, and when
// Files is asked to reveal it.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, installed } from "../../harness/fake/index.mjs";

const { handleLink } = await import(new URL("../mods/summit-file-link/link.js", import.meta.url));

const source = { terminal: "t1", cwd: "/work", pane: "p1", tab: "tab1", machine: null };
const click = (path, extra = {}) => handleLink({ link: { kind: "file", path, raw: path, ...extra }, source });
let kinds;

beforeEach(() => {
  reset();
  kinds = { "/work/a.md": "file", "/work/docs": "dir" };
  // link.js asks the shell whether a path is a file or a folder.
  world.exec = (cmd, args) => (cmd === "sh" && args[2] === "kind" ? { code: 0, stdout: `${kinds[args[3]] ?? ""}\n`, stderr: "" } : null);
});

test("a file opens in the tab's viewer, through its request", async () => {
  world.panes = [{ pane: "pv", mod: "summit-viewer", tab: "tab1" }];
  assert.equal(await click("/work/a.md"), "handled");
  assert.deepEqual({ ...world.shared["summit-viewer.open"], at: 0 }, { tab: "tab1", file: "/work/a.md", on: null, at: 0 });
  assert.deepEqual(world.runs.find((r) => r.name === "pane.focus")?.args, { pane: "pv" });
  assert.equal(world.execs.some((e) => e.cmd.endsWith("summit-open")), false, "no script in between");
});

test("with no viewer in the tab, one is split in beside the terminal", async () => {
  assert.equal(await click("/work/a.md"), "handled");
  assert.deepEqual(world.runs.find((r) => r.name === "pane.split")?.args,
    { direction: "right", pane: "p1", mod: "summit-viewer", props: { file: "/work/a.md", on: null, tab: "tab1" } });
});

test("with Files installed the file is revealed there too; without Files it isn't", async () => {
  await click("/work/a.md");
  assert.equal(world.shared["summit-files.reveal"], undefined);
  reset(); world.exec = (cmd, args) => (cmd === "sh" && args[2] === "kind" ? { code: 0, stdout: "file\n", stderr: "" } : null);
  installed("summit-files");
  await click("/work/a.md");
  assert.equal(world.shared["summit-files.reveal"]?.file, "/work/a.md");
});

const SUMMIT = { id: "root", type: "row", children: [
  { id: "panel", type: "column", children: [{ id: "panel-body", type: "stack", active: "files", children: [{ id: "files", type: "block" }] }] },
  { id: "main", type: "block" }] };

test("the Summit panel is shown for a reveal on the Summit layout, and left alone on others", async () => {
  installed("summit-files");
  await click("/work/a.md");
  assert.equal(world.runs.some((r) => r.name.startsWith("layout.")), false, "no layout commands without Summit's panel");
  world.layout = SUMMIT;
  await click("/work/a.md");
  assert.deepEqual(world.runs.find((r) => r.name === "layout.show")?.args, { id: "panel" });
});

test("a click leaves nothing behind in the app's data", async () => {
  await click("/work/a.md");
  assert.equal(world.execs.some((e) => JSON.stringify(e).includes("last-click")), false);
});

test("a folder is revealed in Files, or passed on to Herdr without Files", async () => {
  assert.equal(await click("/work/docs"), "pass");
  installed("summit-files");
  assert.equal(await click("/work/docs"), "handled");
  assert.equal(world.shared["summit-files.reveal"]?.file, "/work/docs");
});

test("a line number goes along to the viewer", async () => {
  world.panes = [{ pane: "pv", mod: "summit-viewer", tab: "tab1" }];
  await click("/work/a.md", { line: 12 });
  assert.equal(world.shared["summit-viewer.open"]?.line, 12);
});
