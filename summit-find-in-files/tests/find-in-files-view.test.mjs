// The Find in Files dialog as a person sees it, searching a real repo or plain folder (sh, git and grep
// really run): the count, match case, hidden files, the preview around a match, opening a match at its
// line in the Viewer (a package it needs), and the last search kept for next time.
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { world, reset, installed, mount, find, textOf, fireTimers, realPrograms, realFiles } from "../../harness/fake/index.mjs";

const MOD = new URL("../mods/summit-find-in-files/main.js", import.meta.url);
const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
beforeEach(() => reset());

const FILES = {
  "README.md": "# Workspace\nA needle in the readme.\n",
  "src/app.ts": "export const Needle = 1;\nconst needle = 2; // needle\n",
  ".vault/secret.md": "A needle in the vault.\n",
};

// A folder with these files (committed in a repo unless repo is false), a space on it with its terminal focused.
function folder(files = FILES, repo = true) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "summit-fif-")));
  made.push(base);
  const dir = join(base, "ws");
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  if (repo) {
    const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "pipe" });
    git("init", "-q"); git("add", "-A"); git("-c", "user.name=t", "-c", "user.email=t@localhost", "commit", "-qm", "ws");
  }
  world.home = join(base, "herdr-home");
  world.spaces = [{ id: "s1", active: true, folder: dir, machine: null, name: "ws", tabs: [] }];
  world.panes = [{ pane: "p1", tab: "t1", space: "s1", terminal: "term1", cwd: dir, mod: null, program: {} }];
  world.focused = { space: "s1", tab: "t1", pane: "p1", terminal: "term1", cwd: dir };
  realPrograms(["sh", "git"]);
  realFiles(dir);
  return dir;
}

async function dialog() {
  const view = await mount(MOD, { overlay: "overlay-1" });
  world.overlays = [{ mod: "summit-find-in-files" }];
  return view;
}
// Types as a person does: the search runs once typing pauses (a timer).
async function type(view, text) {
  view.view.input.set_value(text);
  view.view.input.handlers.change({}, view.cx);
  await fireTimers();
}
const header = (view) => textOf(find(view.render(), "summit-find-in-files")).split("Include hidden files")[0];
const rows = (view) => { const out = []; for (let i = 0; find(view.render(), `fif-${i}`); i++) out.push(textOf(find(view.render(), `fif-${i}`))); return out; };
const enter = async (view) => { view.view.input.handlers.submit({}, view.cx); await view.settle(); };

test("in a repo it counts matching lines and files, hidden files left out", async () => {
  folder();
  const view = await dialog();
  await type(view, "needle");
  assert.match(header(view), /3 matches in 2 files/);
  assert.ok(rows(view).every((r) => !/secret/.test(r)));
});

test("outside a repo it searches the folder too", async () => {
  folder(FILES, false);
  const view = await dialog();
  await type(view, "readme");
  assert.match(header(view), /1 match in 1 file(?!s)/);
  assert.match(rows(view)[0], /README\.md/);
});

test("Cc matches case", async () => {
  folder();
  const view = await dialog();
  await type(view, "Needle");
  assert.match(header(view), /3 matches/);
  await view.click("fif-case");
  assert.match(header(view), /1 match in 1 file(?!s)/);
  assert.match(rows(view)[0], /app\.ts/);
});

test("Include hidden files searches dot-folders too", async () => {
  folder();
  const view = await dialog();
  await type(view, "vault");
  assert.match(header(view), /No matches/);
  await view.click("fif-hidden");
  assert.match(rows(view)[0] ?? "", /secret\.md/);
});

test("the preview shows the selected match's file around its line", async () => {
  folder();
  const view = await dialog();
  await type(view, "readme");
  const preview = textOf(find(view.render(), "fif-preview"));
  assert.match(preview, /1 # Workspace/);
  assert.match(preview, /2 A needle in the/);
});

test("Enter opens the match in a viewer at its line, with the search in its find bar", async () => {
  const dir = folder();
  installed("summit-viewer");
  const view = await dialog();
  await type(view, "readme");
  await enter(view);
  assert.deepEqual(world.runs.find((r) => r.name === "pane.split")?.args,
    { direction: "right", mod: "summit-viewer", props: { file: `${dir}/README.md`, on: null, tab: "t1", line: 2, find: "readme" } });
  assert.equal(world.overlays.length, 0);
});

test("a viewer already in the tab is asked to show the match", async () => {
  const dir = folder();
  installed("summit-viewer");
  world.panes.push({ pane: "pv", tab: "t1", space: "s1", terminal: null, cwd: null, mod: "summit-viewer", program: {} });
  const view = await dialog();
  await type(view, "readme");
  await enter(view);
  const asked = world.shared["summit-viewer.open"];
  assert.deepEqual([asked?.file, asked?.line, asked?.find], [`${dir}/README.md`, 2, "readme"]);
  assert.deepEqual(world.runs.map((r) => r.name), ["pane.focus"]);
});

test("without the Viewer, Enter says it's needed and opens nothing", async () => {
  folder();
  const view = await dialog();
  await type(view, "readme");
  await enter(view);
  assert.equal(world.runs.length, 0);
  assert.match(world.notifications[0]?.title ?? "", /Viewer isn't installed/);
});

test("the last search and Cc come back next time", async () => {
  folder();
  let view = await dialog();
  await type(view, "Needle");
  await view.click("fif-case");
  view = await dialog();
  assert.equal(view.view.input.value(), "Needle");
  assert.match(header(view), /1 match in 1 file(?!s)/);
});

// What the recipe review found (#33).
test("one match in one file is said in the singular", async () => {
  folder({ "a.md": "only one hit\n" });
  const view = await dialog();
  await type(view, "hit");
  assert.match(header(view), /1 match in 1 file(?!s)/);
});

test("a search that fails says so, not No matches", async () => {
  const dir = folder();
  world.exec = (cmd) => (cmd === "sh" ? { code: 0, stdout: "GIT\nFAILED\n", stderr: "fatal: bad object" } : { code: 0, stdout: `${dir}\n`, stderr: "" });
  const view = await dialog();
  await type(view, "needle");
  assert.match(header(view), /fatal: bad object/);
  assert.doesNotMatch(header(view), /No matches/);
});

test("a search that times out says so", async () => {
  folder();
  const view = await dialog();
  const real = world.exec;
  world.exec = (cmd, args, o) => { if (cmd === "sh" && args[2] === "find") throw new Error("timed out after 30000 ms"); return real(cmd, args, o); };
  await type(view, "needle");
  assert.match(header(view), /timed out/);
});

test("with no folder it says to focus a terminal, without 'In'", async () => {
  const view = await dialog();
  assert.match(textOf(view.render()), /No folder: focus a terminal first/);
  assert.doesNotMatch(textOf(view.render()), /In No folder/);
});

test("the arrow keys stop at the last row drawn", async () => {
  const many = {}; for (let i = 0; i < 260; i++) many[`f${String(i).padStart(3, "0")}.md`] = "hit\n";
  folder(many);
  const view = await dialog();
  await type(view, "hit");
  view.view.select(400, view.cx);
  assert.equal(view.view.sel, 199);
});

test("Enter while the Viewer check is still running waits for it, then opens", async () => {
  folder();
  installed("summit-viewer");
  const view = await dialog();
  await type(view, "needle");
  view.view.hasViewer = undefined;
  let answer; view.view.viewerCheck = new Promise((r) => { answer = r; });
  view.view.input.handlers.submit({}, view.cx);
  assert.equal(world.notifications.length, 0);
  answer(true); view.view.hasViewer = true; await view.settle();
  assert.equal(world.runs.filter((r) => r.name === "pane.split").length, 1);
  assert.equal(world.notifications.length, 0);
});

test("a test query is taken only when the test switch is on", async () => {
  folder();
  world.files[`${world.home}/data/smoke/summit-find-in-files.json`] = JSON.stringify({ query: "needle", at: Date.now() });
  const view = await dialog();
  assert.equal(view.view.input.value(), "");
});
