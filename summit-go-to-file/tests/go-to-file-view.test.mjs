// The Go to File dialog as a person sees it, on a real repo (git and match.py really run): the count,
// typing, hidden files, opening in the Viewer (a package it needs), recent files, and what it says
// when python3 is missing.
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { world, reset, installed, mount, find, textOf, fireTimers, realPrograms, nodeOf } from "../../harness/fake/index.mjs";

const MOD = new URL("../mods/summit-go-to-file/main.js", import.meta.url);
const SCRIPT = readFileSync(new URL("../mods/summit-go-to-file/match.py", import.meta.url), "utf8");
const made = [];
after(() => {
  for (const d of made) {
    rmSync(d, { recursive: true, force: true });
    // match.py's listing of the repo, in the temp folder (its cache_of)
    rmSync(join(tmpdir(), `herdr-go-to-file-${createHash("sha1").update(join(d, "ws")).digest("hex").slice(0, 16)}.list`), { force: true });
  }
});
beforeEach(() => reset());

// A committed repo with these files, a space on it with its terminal focused, and the dialog's match.py.
function repo(files) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "summit-gtf-")));
  made.push(base);
  const dir = join(base, "ws");
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "pipe" });
  git("init", "-q"); git("add", "-A"); git("-c", "user.name=t", "-c", "user.email=t@localhost", "commit", "-qm", "ws");
  world.home = join(base, "herdr-home");
  world.files[`${world.home}/mods/summit-go-to-file/match.py`] = SCRIPT;
  world.spaces = [{ id: "s1", active: true, folder: dir, machine: null, name: "ws", tabs: [] }];
  world.panes = [{ pane: "p1", tab: "t1", space: "s1", terminal: "term1", cwd: dir, mod: null, program: {} }];
  world.focused = { space: "s1", tab: "t1", pane: "p1", terminal: "term1", cwd: dir };
  return dir;
}

const FILES = {
  "README.md": "# r\n", "src/app/chat-composer.component.ts": "x\n", "docs/deep/file-deep.md": "d\n",
  ".vault/secret-notes.md": "s\n", "report.pdf": "%PDF\n",
};

async function dialog(dir) {
  realPrograms(["git", "python3"]);
  const view = await mount(MOD, { overlay: "overlay-1" });
  world.overlays = [{ mod: "summit-go-to-file" }];
  return view;
}

// Types into the field as a person does: the dialog searches once typing pauses (a timer).
async function type(view, text) {
  view.view.input.set_value(text);
  view.view.input.handlers.change({}, view.cx);
  await fireTimers();
}
const rows = (view) => { const out = []; for (let i = 0; find(view.render(), `gtf-${i}`); i++) out.push(textOf(find(view.render(), `gtf-${i}`))); return out; };

test("it counts the repo's files, hidden ones left out", async () => {
  repo(FILES);
  const view = await dialog();
  assert.match(textOf(view.render()), /4 files/);
  await type(view, "secret");
  assert.deepEqual(rows(view), []);
  assert.match(textOf(find(view.render(), "gtf-rows")), /No matching files/);
});

test("word starts find a file: ccc is chat-composer.component", async () => {
  repo(FILES);
  const view = await dialog();
  await type(view, "ccc");
  assert.equal(rows(view).length, 1);
  // Each highlighted letter is a piece of its own: read the name without the gaps between pieces.
  assert.match(rows(view)[0].replace(/ /g, ""), /chat-composer\.component\.ts/);
});

// The text a row draws in the accent colour: the highlighted letters, piece by piece.
function accented(tree) {
  const n = nodeOf(tree);
  if (!n) return [];
  if (n.calls.some(([c, a]) => c === "text_color" && a[0] === "#accent")) return [textOf(tree)];
  return n.children.flatMap(accented);
}

test("the matched letters are highlighted, in the folder as in the name", async () => {
  repo(FILES);
  const view = await dialog();
  // The slash between folder and name isn't drawn, so its highlight isn't either.
  await type(view, "deep/");
  assert.deepEqual(accented(find(view.render(), "gtf-0")), ["deep"]);
  await type(view, "docs");
  assert.deepEqual(accented(find(view.render(), "gtf-0")), ["docs"]);
  await type(view, "ccc");
  assert.deepEqual(accented(find(view.render(), "gtf-0")), ["c", "c", "c"]);
  await type(view, "readme");
  assert.deepEqual(accented(find(view.render(), "gtf-0")), ["README"]);
});

test("Include hidden files finds what's in dot-folders", async () => {
  repo(FILES);
  const view = await dialog();
  await type(view, "secret");
  await view.click("gtf-hidden");
  assert.match(rows(view)[0] ?? "", /secret ?-notes\.md/);
});

test("Enter opens the chosen file in a viewer beside the terminal, and closes", async () => {
  const dir = repo(FILES);
  installed("summit-viewer");
  const view = await dialog();
  await type(view, "deep");
  await view.view.input.handlers.submit({}, view.cx); await view.settle();
  assert.deepEqual(world.runs.find((r) => r.name === "pane.split")?.args,
    { direction: "right", mod: "summit-viewer", props: { file: `${dir}/docs/deep/file-deep.md`, on: null, tab: "t1" } });
  assert.equal(world.overlays.length, 0);
});

test("a viewer already in the tab gets the file", async () => {
  const dir = repo(FILES);
  installed("summit-viewer");
  world.panes.push({ pane: "pv", tab: "t1", space: "s1", terminal: null, cwd: null, mod: "summit-viewer", program: {} });
  const view = await dialog();
  await type(view, "readme");
  await view.view.input.handlers.submit({}, view.cx); await view.settle();
  assert.equal(world.shared["summit-viewer.open"]?.file, `${dir}/README.md`);
  assert.deepEqual(world.runs.map((r) => r.name), ["pane.focus"]);
});

test("without the Viewer, opening says it's needed and opens nothing", async () => {
  repo(FILES);
  const view = await dialog();
  await type(view, "readme");
  await view.view.input.handlers.submit({}, view.cx); await view.settle();
  assert.equal(world.runs.length, 0);
  assert.match(world.notifications[0]?.title ?? "", /Viewer isn't installed/);
});

test("a PDF opens in its app, Viewer or not", async () => {
  const dir = repo(FILES);
  const view = await dialog();
  await type(view, "report");
  await view.view.input.handlers.submit({}, view.cx); await view.settle();
  assert.deepEqual(world.execs.filter((e) => e.cmd === "open").map((e) => e.args), [[`${dir}/report.pdf`]]);
  assert.equal(world.notifications.length, 0);
});

test("opened files come back as Recently opened when the field is empty", async () => {
  repo(FILES);
  installed("summit-viewer");
  let view = await dialog();
  await type(view, "deep");
  await view.view.input.handlers.submit({}, view.cx); await view.settle();
  view = await dialog();
  assert.match(textOf(view.render()), /Recently opened/);
  assert.match(rows(view)[0] ?? "", /file-deep\.md/);
});

test("without python3 it says what to install, instead of an empty list", async () => {
  repo(FILES);
  world.exec = (cmd) => { if (cmd === "python3") throw new Error("cannot start python3: program not found"); };
  realPrograms(["git"]);
  const view = await mount(MOD, { overlay: "overlay-1" });
  assert.match(textOf(find(view.render(), "gtf-rows")), /needs python3.*xcode-select --install/);
});

// What the recipe review found (#33).
test("a listing that fails says so, not No files here", async () => {
  repo(FILES);
  realPrograms(["git"]);
  const real = world.exec;
  world.exec = (cmd, args, o) => (cmd === "python3" ? { code: 1, stdout: "", stderr: "Traceback …\nPermissionError: [Errno 1] Operation not permitted" } : real(cmd, args, o));
  const view = await mount(MOD, { overlay: "overlay-1" });
  assert.doesNotMatch(textOf(view.render()), /No files here/);
  assert.match(textOf(view.render()), /couldn't list the files.*Operation not permitted/i);
});

test("Enter while the Viewer check is still running waits for it, then opens", async () => {
  repo(FILES);
  installed("summit-viewer");
  const view = await dialog();
  await type(view, "ccc");
  view.view.hasViewer = undefined;
  let answer; view.view.viewerCheck = new Promise((r) => { answer = r; });
  view.view.input.handlers.submit({}, view.cx);
  assert.equal(world.notifications.length, 0);
  answer(true); await view.settle();
  assert.equal(world.runs.filter((r) => r.name === "pane.split").length, 1);
  assert.equal(world.notifications.length, 0);
});

test("a test query is taken only when the test switch is on", async () => {
  repo(FILES);
  world.files[`${world.home}/data/smoke/summit-go-to-file.json`] = JSON.stringify({ query: "ccc", at: Date.now() });
  const view = await dialog();
  assert.equal(view.view.input.value(), "");
});
