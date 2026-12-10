// File History on a real repo: the commits that touched a file or a folder, newest first with
// uncommitted changes on top, a commit's change, and Restore putting a file back after a yes.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { world, reset, mount, find, textOf, nodeOf, realPrograms } from "../../harness/fake/index.mjs";
import { workspace, write, until } from "./workspace.mjs";

const MOD = new URL("../mods/summit-file-history/main.js", import.meta.url);
beforeEach(() => reset());

function commit(dir, message, files) {
  for (const [path, text] of Object.entries(files)) write(dir, path, text);
  execFileSync("git", ["add", "-A"], { cwd: dir });
  execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@localhost", "commit", "-qm", message], { cwd: dir });
}

// The window on a file or folder, as View History opens it, once its history is loaded.
async function history(file, dir = false) {
  world.shared["summit-file-history.target"] = { file, dir, on: null, at: Date.now() };
  const view = await mount(MOD, { overlay: "overlay-1" });
  await until(view, () => !view.view.loading && (view.view.commits.length || view.view.error), "the history");
  return view;
}

// What a virtual list draws for all its rows (the fake doesn't draw them by itself).
function listRows(view, box) {
  const search = (el) => { const n = nodeOf(el); return !n ? null : n.kind === "v_virtual_list" ? el : n.children.map(search).find(Boolean) ?? null; };
  const list = search(find(view.render(), box));
  const [, count, , , draw] = nodeOf(list).args;
  return { rows: draw({ start: 0, end: count }).map(textOf), list: nodeOf(list) };
}

test("a file's commits, newest first, under its uncommitted changes", async () => {
  const dir = workspace({ "README.md": "one\n", "other.md": "x\n" });
  commit(dir, "Second readme", { "README.md": "two\n" });
  commit(dir, "Only the other file", { "other.md": "y\n" });
  write(dir, "README.md", "three\n");
  const view = await history(`${dir}/README.md`);
  const { rows } = listRows(view, "fh-graph-box");
  assert.equal(rows.length, 3);
  assert.match(rows[0], /Uncommitted changes/);
  assert.match(rows[1], /Second readme/);
  assert.match(rows[2], /workspace/);
  assert.match(textOf(find(view.render(), "summit-file-history")), /README\.md/);
});

test("picking a commit shows its change to the file", async () => {
  const dir = workspace({ "README.md": "one\n" });
  commit(dir, "Second readme", { "README.md": "two\n" });
  const view = await history(`${dir}/README.md`);
  const { list } = listRows(view, "fh-graph-box");
  list.handlers.on_item_click(view.view.commits[0].key, view.cx);
  await until(view, () => listRows(view, "fh-diff-box").rows.length > 0, "the diff");
  const diff = listRows(view, "fh-diff-box").rows.join("\n");
  assert.match(diff, /one/);
  assert.match(diff, /two/);
  assert.match(textOf(find(view.render(), "fh-footer")), /Restore this version/);
});

test("Restore asks first, then puts the file back as it was in that commit", async () => {
  const dir = workspace({ "README.md": "one\n" });
  commit(dir, "Second readme", { "README.md": "two\n" });
  const view = await history(`${dir}/README.md`);
  const { list } = listRows(view, "fh-graph-box");
  list.handlers.on_item_click(view.view.commits[1].key, view.cx);   // the first version
  await view.settle();
  await view.click("fh-restore");
  assert.equal(readFileSync(`${dir}/README.md`, "utf8"), "two\n", "nothing changes before the yes");
  assert.match(textOf(find(view.render(), "fh-confirm")), /Put README\.md back/);
  await view.click("fh-yes");
  await until(view, () => readFileSync(`${dir}/README.md`, "utf8") === "one\n", "the restore");
  assert.equal(world.notifications.at(-1)?.title, "File restored");
});

test("a folder's history holds the commits that touched anything in it, and has no Restore", async () => {
  const dir = workspace({ "docs/a.md": "a\n", "src/b.ts": "b\n" });
  commit(dir, "Docs change", { "docs/a.md": "a2\n" });
  commit(dir, "Source change", { "src/b.ts": "b2\n" });
  const view = await history(`${dir}/docs`, true);
  const { rows } = listRows(view, "fh-graph-box");
  assert.equal(rows.length, 2);
  assert.match(rows[0], /Docs change/);
  assert.equal(find(view.render(), "fh-restore"), null);
});

test("a new file has no history yet, and says so", async () => {
  const dir = workspace({ "README.md": "x\n" });
  write(dir, "new.md", "n\n");
  const view = await history(`${dir}/new.md`);
  assert.match(textOf(find(view.render(), "fh-empty")), /New file: not committed yet/);
});

test("outside a git repository it says so", async (t) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "summit-nogit-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  write(dir, "a.md", "a\n");
  realPrograms(["sh", "git"]);
  const view = await history(`${dir}/a.md`);
  assert.match(textOf(find(view.render(), "fh-empty")), /Not in a git repository/);
});
