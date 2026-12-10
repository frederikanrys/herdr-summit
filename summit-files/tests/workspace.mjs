// A real workspace for Files' unit tests: a committed git repo in a temporary folder, and a fake Herdr
// whose focused terminal is in it. Files lists folders with `sh` and asks `git`, so those really run
// there (harness realPrograms); nothing else does.
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { world, realPrograms, settle } from "../../harness/fake/index.mjs";

const made = [];
process.on("exit", () => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

// workspace({ "README.md": "# Hi\n", "docs/a.md": "a\n" }) → its absolute path. The files are committed.
export function workspace(files) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "summit-files-")));
  made.push(base);
  const dir = join(base, "ws");
  for (const [path, text] of Object.entries(files)) write(dir, path, text);
  const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
  mkdirSync(dir, { recursive: true });
  git("init", "-q"); git("add", "-A"); git("-c", "user.name=test", "-c", "user.email=test@localhost", "commit", "-qm", "workspace");
  world.home = join(base, "herdr-home");
  realPrograms(["sh", "git"]);
  return dir;
}

export function write(dir, path, text) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text);
}

// Herdr's world with one space per folder, the first one shown, its terminal focused.
export function spacesOn(...folders) {
  world.spaces = folders.map((folder, i) => ({ id: `s${i + 1}`, name: `space ${i + 1}`, active: i === 0, folder, machine: null, tabs: [] }));
  world.panes = folders.map((cwd, i) => ({ pane: `p${i + 1}`, tab: `t${i + 1}`, space: `s${i + 1}`, terminal: `term${i + 1}`, cwd, mod: null, program: {} }));
  focus(0);
}

// Shows the space of that folder (by its index) with its terminal focused, as a switch in Herdr does.
export function focus(i) {
  world.spaces = world.spaces.map((s, k) => ({ ...s, active: k === i }));
  const p = world.panes[i];
  world.focused = { space: p.space, tab: p.tab, pane: p.pane, terminal: p.terminal, cwd: p.cwd };
}

// Lets the panel's tasks run until `ready()` holds (listing and git run for real, so it takes a few turns).
export async function until(view, ready, what = "the panel to be ready") {
  for (let i = 0; i < 100; i++) {
    view.render();
    if (ready()) return;
    await settle();
  }
  throw new Error(`timed out waiting for ${what}`);
}
