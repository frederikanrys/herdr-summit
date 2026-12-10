// A real repository for the Git panel's unit tests: committed files in a temporary folder, a fake
// Herdr whose focused terminal is in it, and git really running there (harness realPrograms).
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { world, realPrograms, settle } from "../../harness/fake/index.mjs";

const made = [];
process.on("exit", () => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

// repo({ "README.md": "# Hi\n" }, "first") → its absolute path, with those files in one commit on main.
export function repo(files, subject = "first") {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "summit-git-")));
  made.push(base);
  const dir = join(base, "repo");
  mkdirSync(dir, { recursive: true });
  for (const [path, text] of Object.entries(files)) write(dir, path, text);
  git(dir, "init", "-q", "-b", "main");
  git(dir, "config", "user.name", "test"); git(dir, "config", "user.email", "test@localhost");
  git(dir, "config", "commit.gpgsign", "false");
  git(dir, "add", "-A"); git(dir, "commit", "-qm", subject);
  world.home = join(base, "herdr-home");
  realPrograms(["git"]);
  // One space, its terminal in the repo and focused.
  world.spaces = [{ id: "s1", name: "repo", active: true, folder: dir, machine: null, tabs: [] }];
  world.panes = [{ pane: "p1", tab: "t1", space: "s1", terminal: "term1", cwd: dir, mod: null, program: {} }];
  world.focused = { space: "s1", tab: "t1", pane: "p1", terminal: "term1", cwd: dir };
  return dir;
}

export const git = (dir, ...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe", encoding: "utf8" });

export function write(dir, path, text) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text);
}

// Lets the panel's tasks run until `ready()` holds (git runs for real, so it takes a few turns).
export async function until(view, ready, what = "the panel to be ready") {
  for (let i = 0; i < 100; i++) {
    view.render();
    if (ready()) return;
    await settle();
  }
  throw new Error(`timed out waiting for ${what}`);
}
