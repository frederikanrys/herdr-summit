// The Git panel as a person uses it, on a real repository: the history with its uncommitted row, the
// changed files, a file's diff opening in the Viewer (which the panel needs: without it, a notice and
// nothing opens), the list following new changes, and Commit… committing for real.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, installed, mount, find, textOf, fireTimers } from "../../harness/fake/index.mjs";
import { repo, git, write, until } from "./repo.mjs";

const MOD = new URL("../mods/summit-git/main.js", import.meta.url);
beforeEach(() => reset());

// A repo with "first" and "second" committed, then `change(dir)` left uncommitted; the panel on it.
async function panel(change = (dir) => { write(dir, "README.md", "# Changed\n"); write(dir, "notes.md", "new\n"); }) {
  const dir = repo({ "README.md": "# Hi\n", "src/app.js": "one\n" });
  write(dir, "src/app.js", "two\n"); git(dir, "commit", "-qam", "second");
  change(dir);
  const view = await mount(MOD, null);
  const graph = view.view.part;
  await until(view, () => graph.state === "ready", "the history");
  return { dir, view, graph, list: () => find(view.render(), graph.listId) };
}

// Clicks a row of the history (by its key: a commit's hash, "*" for the uncommitted changes) and
// waits for its files below.
async function pick({ view, graph }, key) {
  await view.trigger(graph.listId, "on_item_click", key);
  await until(view, () => find(view.render(), "gf-0"), "the row's files");
}

// The id of the file row that shows this path.
function fileRow(view, path) {
  for (let i = 0; i < 50; i++) {
    const row = find(view.render(), `gf-${i}`);
    if (!row) break;
    if (textOf(row).replace(/ /g, "").includes(path)) return `gf-${i}`;
  }
  throw new Error(`no file row for ${path}`);
}

const splits = () => world.runs.filter((r) => r.name === "pane.split");

test("the history shows the commits, newest first, under a row for the uncommitted changes", async () => {
  const { list } = await panel();
  assert.match(textOf(list()), /Uncommitted changes \(2\).*second.*first/s);
});

test("a clean repository has no uncommitted row", async () => {
  const { list } = await panel(() => {});
  assert.doesNotMatch(textOf(list()), /Uncommitted/);
  assert.match(textOf(list()), /second.*first/s);
});

test("clicking the uncommitted row lists the changed files: M for a change, A for a new file", async () => {
  const s = await panel();
  await pick(s, "*");
  assert.match(textOf(find(s.view.render(), fileRow(s.view, "README.md"))), /^M/);
  assert.match(textOf(find(s.view.render(), fileRow(s.view, "notes.md"))), /^A/);
});

test("a changed file opens its live diff against HEAD in the Viewer, beside the terminals", async () => {
  const s = await panel();
  installed("summit-viewer");
  await pick(s, "*");
  await s.view.click(fileRow(s.view, "README.md"));
  assert.equal(splits().length, 1);
  const { direction, mod, props } = splits()[0].args;
  assert.equal(direction, "right"); assert.equal(mod, "summit-viewer");
  assert.equal(props.diff.root, s.dir); assert.equal(props.diff.path, "README.md");
  assert.equal(props.diff.live, true); assert.equal(props.diff.untracked, false);
  assert.deepEqual(props.diff.args.slice(-3), ["HEAD", "--", "README.md"]);
});

test("a new file opens as untracked: the Viewer shows its text, no git diff", async () => {
  const s = await panel();
  installed("summit-viewer");
  await pick(s, "*");
  await s.view.click(fileRow(s.view, "notes.md"));
  const { diff } = splits()[0].args.props;
  assert.equal(diff.untracked, true); assert.equal(diff.args, null); assert.equal(diff.live, true);
});

test("with a Viewer already in the tab, the diff goes there and it takes the focus", async () => {
  const s = await panel();
  installed("summit-viewer");
  world.panes.push({ pane: "p2", tab: "t1", space: "s1", terminal: null, cwd: null, mod: "summit-viewer", program: {} });
  await pick(s, "*");
  await s.view.click(fileRow(s.view, "README.md"));
  assert.equal(splits().length, 0);
  assert.equal(world.shared["summit-viewer.open"].diff.path, "README.md");
  assert.deepEqual(world.runs.find((r) => r.name === "pane.focus").args, { pane: "p2" });
});

test("a committed file's diff is that commit's, against its parent, and doesn't follow the folder", async () => {
  const s = await panel();
  installed("summit-viewer");
  const [second, first] = git(s.dir, "log", "--format=%H", "-2").trim().split("\n");
  await pick(s, second);
  await s.view.click(fileRow(s.view, "src/app.js"));
  const { diff } = splits()[0].args.props;
  assert.equal(diff.live, false);
  assert.deepEqual(diff.args.slice(-4), [first, second, "--", "src/app.js"]);
  assert.match(diff.title, /second/);
});

test("without the Viewer, a file click says so and opens nothing", async () => {
  const s = await panel();
  await pick(s, "*");
  await s.view.click(fileRow(s.view, "README.md"));
  assert.equal(splits().length, 0);
  assert.equal(world.shared["summit-viewer.open"], undefined);
  const notice = world.notifications.at(-1);
  assert.equal(notice?.title, "The Viewer isn't installed");
  assert.equal(notice.level, "warning");
});

test("the list follows the folder: a new change shows in the uncommitted row and its files", async () => {
  const s = await panel();
  await pick(s, "*");
  write(s.dir, "later.md", "later\n");
  s.graph.refresh(s.view.cx, false); // as the folder's watch or the next poll does
  await until(s.view, () => /Uncommitted changes \(3\)/.test(textOf(s.list())), "the third change");
  await until(s.view, () => { try { return fileRow(s.view, "later.md"); } catch { return false; } }, "the new file in the list");
});

test("Commit… on the uncommitted changes opens the commit dialog, staging everything when nothing is staged", async () => {
  const s = await panel();
  await pick(s, "*");
  await s.view.click("graph-commit");
  const dialog = world.overlays.at(-1);
  assert.equal(dialog.kind, "dialog");
  assert.equal(dialog.props.role, "dialog");
  assert.deepEqual(dialog.props.action, { type: "commit", staged: false });
  assert.equal(dialog.props.ctx.root, s.dir);
});

// Opens Commit… from the panel, then the dialog it asked for (as Herdr would), and types the message.
async function commitDialog(s, message) {
  await pick(s, "*");
  await s.view.click("graph-commit");
  const props = { ...world.overlays.at(-1).props, overlay: `overlay-${world.overlays.length}` };
  const dialog = await mount(MOD, props);
  const input = dialog.view.part.inputs[0].state;
  input.set_value(message); input.handlers.change(null, dialog.cx);
  return dialog;
}

test("the commit dialog commits every change for real, then closes", async () => {
  const s = await panel();
  const dialog = await commitDialog(s, "Add notes");
  await dialog.click("gd-ok");
  await until(dialog, () => world.overlays.length === 0, "the dialog to close");
  assert.equal(git(s.dir, "log", "-1", "--format=%s").trim(), "Add notes");
  assert.equal(git(s.dir, "status", "--porcelain").trim(), "");
});

test("with changes already staged, the dialog commits only those", async () => {
  const s = await panel();
  git(s.dir, "add", "README.md");
  s.graph.refresh(s.view.cx, false);
  await until(s.view, () => s.graph.files.some((f) => f.staged), "the staged file");
  const dialog = await commitDialog(s, "Update the readme");
  assert.equal(dialog.view.part.values.all, false);
  await dialog.click("gd-ok");
  await until(dialog, () => world.overlays.length === 0, "the dialog to close");
  assert.equal(git(s.dir, "log", "-1", "--format=%s").trim(), "Update the readme");
  assert.equal(git(s.dir, "status", "--porcelain").trim(), "?? notes.md");
});

test("an empty message commits nothing and the dialog stays, saying why", async () => {
  const s = await panel();
  const dialog = await commitDialog(s, "  ");
  await dialog.click("gd-ok");
  assert.match(textOf(dialog.render()), /Message is empty\./);
  assert.equal(world.overlays.length, 1);
  assert.equal(git(s.dir, "log", "-1", "--format=%s").trim(), "second");
});

test("after a commit the panel shows it on top and the uncommitted row is gone", async () => {
  const s = await panel();
  const dialog = await commitDialog(s, "Add notes");
  await dialog.click("gd-ok");
  await until(dialog, () => world.overlays.length === 0, "the dialog to close");
  world.props = null; // the panel's props again
  s.graph.refresh(s.view.cx); // as every copy does when the shared "changed" stamp moves
  await until(s.view, () => !/Uncommitted/.test(textOf(s.list())), "the uncommitted row to go");
  assert.match(textOf(s.list()), /Add notes.*second.*first/s);
});

test("a Git pane is named Git, not after the mod's folder", async () => {
  const { view } = await panel();
  world.panes.push({ pane: "pg", mod: "summit-git", tab: "t1", name: null });
  view.render(); await fireTimers();
  assert.deepEqual(world.runs.filter((r) => r.name === "pane.rename").map((r) => r.args), [{ pane: "pg", name: "Git" }]);
});
