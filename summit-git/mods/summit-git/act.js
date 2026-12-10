import { exec, notify, setShared, openOverlay, run, focused, panes, readTextFile, appHome } from "herdr";
import { dialogFor, dialogHeight, doneText } from "./git.js";
import { executeAction } from "./execute.js";

// Runs an action's git commands in order, stopping at the first failure. Every
// graph copy refreshes after, whether or not its folder watch saw the change.
export async function perform(action, values, ctx, { toast = true } = {}) {
  try {
    const result = await executeAction(action, values, ctx, exec);
    if (!result.ok) {
      if (toast) notify({ title: "Couldn't do that", body: result.message, level: "error" });
      return result;
    }
    notify({ title: doneText(action, values), level: "success", timeout: 3000 });
    // A Manygit row that failed in Fetch all reads as fetched again.
    if (action.type === "fetch") setShared("summit-git.fetched", { root: ctx.root, at: Date.now() });
    return { ok: true };
  } catch (e) {
    const message = String(e?.message ?? e);
    if (toast) notify({ title: "Git didn't run", body: message, level: "error" });
    return { ok: false, message };
  } finally {
    setShared("summit-git.changed", Date.now());
  }
}

// Opens the action's dialog; false when it has none and should run at once.
export function openDialog(action, ctx) {
  const spec = dialogFor(action, ctx);
  if (!spec) return false;
  openOverlay({ mod: "summit-git", kind: "dialog", width: 420, height: dialogHeight(spec), props: { role: "dialog", action, ctx } });
  return true;
}

// summit-git: a changed file's diff opens in the viewer pane beside the terminals, the pane
// the Files panel opens files in (one per tab, reused). `diff`: { root, on, path, args, untracked,
// title, live }; the viewer runs `git <args>` in root itself, and follows a live (uncommitted) one.
// The viewer is its own package: without it, a notice and nothing opens (false).
export async function openInViewer(diff) {
  const tab = focused()?.tab ?? null;
  const viewer = await readTextFile(`${appHome()}/mods/summit-viewer/mod.json`).catch(() => null);
  if (!viewer) {
    notify({ title: "Summit Viewer isn't installed", body: `The Git panel opens ${diff.path.split("/").pop()}'s diff in the Viewer, from the summit-viewer package. Install it to see diffs here.`, level: "warning" });
    return false;
  }
  const existing = tab && panes().find((p) => p.mod === "summit-viewer" && p.tab === tab);
  if (existing) {
    setShared("summit-viewer.open", { tab, diff, at: Date.now() });
    run("pane.focus", { pane: existing.pane });
  } else {
    run("pane.split", { direction: "right", mod: "summit-viewer", props: { diff, tab } });
  }
  return true;
}
