// The live tests (tests/live.sh) can't click a row of the graph or type in a dialog. When the file
// data/smoke/summit-git.on is there (not empty) as a graph starts, it takes requests from
// data/smoke/summit-git.json: a list of { op: "open", path } (an uncommitted file's diff, as a click
// on its row does), { op: "commitDialog" } (as Commit… does) and { op: "commit", message } (as that
// dialog's Commit does); and it writes what it shows to data/smoke-state/summit-git.json at draw
// time. Otherwise this does nothing.
import { exec, appHome, readTextFile, watchFolder } from "herdr";
import { perform, openDialog } from "./act.js";

export function listenForTests(graph, cx) {
  const dir = `${appHome()}/data/smoke`;
  cx.spawn(async (cx) => {
    if (!(await readTextFile(`${dir}/summit-git.on`).catch(() => null))) return;
    graph.testing = true;
    cx.notify();
    for (;;) {
      await takeRequests(graph, dir, cx);
      try { await watchFolder(dir); } catch { return; }
    }
  });
}

async function takeRequests(graph, dir, cx) {
  // Taken once: moved aside first, so a request is never run twice.
  const r = await exec("sh", ["-c", 'mv "$1/summit-git.json" "$1/summit-git.taken" 2>/dev/null && cat "$1/summit-git.taken" && rm -f "$1/summit-git.taken"', "take", dir]).catch(() => null);
  if (!r || r.code !== 0 || !r.stdout.trim()) return;
  let ops;
  try { ops = JSON.parse(r.stdout); } catch { return; }
  const staged = () => graph.files.some((f) => f.staged);
  for (const op of Array.isArray(ops) ? ops : [ops]) {
    if (op.op === "open") {
      const commit = graph.commits.find((c) => c.uncommitted), file = graph.files.find((f) => f.path === op.path);
      if (commit && file) graph.openDiff(commit, file, cx);
    } else if (op.op === "commitDialog" && graph.ctx) openDialog({ type: "commit", staged: staged() }, graph.ctx);
    else if (op.op === "commit" && graph.ctx) await perform({ type: "commit", staged: staged() }, { message: op.message, all: !staged() }, graph.ctx);
  }
  cx.notify();
}

// What the graph shows, written when it changes, from the frame that draws it.
export function publishForTests(graph, cx) {
  if (!graph.testing) return;
  const head = graph.commits?.find((c) => !c.uncommitted);
  const text = JSON.stringify({ state: graph.state, root: graph.root, head: head?.subject ?? null,
    uncommitted: Boolean(graph.commits?.[0]?.uncommitted), files: (graph.files ?? []).map((f) => f.path) });
  if (text === graph.published) return;
  graph.published = text;
  cx.timer.after(1, () => exec("sh", ["-c", 'mkdir -p "$(dirname "$2")" && printf %s "$1" > "$2"', "state", text, `${appHome()}/data/smoke-state/summit-git.json`]).catch(() => null));
}
