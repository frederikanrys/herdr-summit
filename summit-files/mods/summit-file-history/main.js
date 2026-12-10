// One file's or folder's git history as a commit graph, in its own window, drawn as the Git panel (mod
// git-graph) draws a repository: a lane per branch, curves where branches fork and merge, branch
// and tag labels, HEAD as a ring, uncommitted changes as a dashed row on top. The commits are the
// ones that touched the file (or anything in the folder), on every branch, with git's parent rewriting so the lanes stay joined.
// Renames are not followed (git can't rewrite parents across a rename): history before one ends.
//
// The Files panel's "View History" (mod summit-files) sets shared "summit-file-history.target" = { file:
// absolute path, dir: true for a folder, on: machine or null, at } and opens this mod with openOverlay({ kind: "window",
// key: "summit-file-history" }), so a second file replaces the window. The header drags the window; every
// other part stops the press so it clicks instead. Esc or × closes. Clicking a commit shows its
// change to the file below (for a folder, every file it changed there, each under its path);
// "Restore this version" puts a file back as it was there, after a yes. Folders have no Restore.
import { View, div, PathBuilder } from "gpui-kit";
import { v_flex, h_flex, Scrollbar, v_virtual_list } from "gpui-base";
import { shared, exec, theme, settings, notify, props, closeOverlay, updates } from "herdr";
import { layoutLanes } from "./lanes.js";

const READ = ["--no-optional-locks", "-c", "core.fsmonitor=false"];
const LIMIT = 300, ROW = 24, LANE = 12, PAD = 6, UNCOMMITTED = "*";
// Git's pretty fields are NUL-free; -z ends each record with one more NUL.
const FORMAT = "%H%x00%P%x00%an%x00%at%x00%ad%x00%D%x00%s", FIELDS = 7;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dirname = (p) => p.replace(/\/[^/]*$/, "") || "/";
const basename = (p) => p.split("/").pop();
const untab = (text) => text.replace(/[^\t]*\t/g, (s) => s.slice(0, -1).padEnd((s.length - 1) - (s.length - 1) % 4 + 4));
const laneColors = (t) => [t.ansi4, t.ansi2, t.ansi5, t.ansi3, t.ansi6, t.ansi1, t.ansi12, t.ansi10, t.ansi13, t.ansi11, t.ansi14, t.ansi9];

// Herdr 0.1.12 and later zoom a list's rows and its painted lines themselves (as git-graph notes).
let zoomedLists;
const newer = (a, b) => {
  const parts = (v) => String(v).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};
const listsZoom = () => zoomedLists ??= (() => { try { const v = updates()?.app?.version; return Boolean(v) && !newer("0.1.12", v); } catch { return false; } })();

function ago(seconds) {
  const s = Date.now() / 1000 - seconds;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.round(s / 60)}m`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)}d`;
  const d = new Date(seconds * 1000);
  return d.getFullYear() === new Date().getFullYear() ? `${MONTHS[d.getMonth()]} ${d.getDate()}` : `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// `--decorate=full` names: local branches carry a same-named remote ("main · origin").
function labelsOf(text) {
  const refs = [];
  for (let name of text ? text.split(", ") : []) {
    let head = false;
    if (name.startsWith("HEAD -> ")) { head = true; name = name.slice(8); }
    if (name === "HEAD") refs.push({ kind: "head", name: "HEAD" });
    else if (name.startsWith("refs/heads/")) refs.push({ kind: "branch", name: name.slice(11), head });
    else if (name.startsWith("tag: refs/tags/")) refs.push({ kind: "tag", name: name.slice(15) });
    else if (name.startsWith("refs/remotes/") && !name.endsWith("/HEAD")) refs.push({ kind: "remote", name: name.slice(13) });
  }
  const remotes = refs.filter((r) => r.kind === "remote"), paired = new Set(), labels = [];
  for (const r of refs) {
    if (r.kind === "head") labels.push({ kind: "head", text: "HEAD" });
    if (r.kind !== "branch") continue;
    const with_ = remotes.filter((x) => x.name.slice(x.name.indexOf("/") + 1) === r.name);
    with_.forEach((x) => paired.add(x.name));
    labels.push({ kind: "branch", head: r.head, text: [r.name, ...with_.map((x) => x.name.slice(0, x.name.indexOf("/")))].join(" · ") });
  }
  for (const r of remotes) if (!paired.has(r.name)) labels.push({ kind: "remote", text: r.name });
  for (const r of refs) if (r.kind === "tag") labels.push({ kind: "tag", text: r.name });
  return labels.sort((a, b) => Number(Boolean(b.head)) - Number(Boolean(a.head)));
}

function parseLog(stdout) {
  if (!stdout) return [];
  const f = stdout.split("\0");
  if (f.pop() !== "" || f.length % FIELDS !== 0) throw new Error("Unexpected git log output");
  const commits = [];
  for (let i = 0; i < f.length; i += FIELDS) {
    const [hash, parents, author, time, date, refs, subject] = f.slice(i, i + FIELDS);
    const labels = labelsOf(refs);
    commits.push({ key: hash, hash, short: hash.slice(0, 8), parents: parents ? parents.split(" ") : [], author, time: Number(time), date, subject,
      labels, head: labels.some((l) => l.head || l.kind === "head") });
  }
  return commits;
}

// Numbers each diff line once, so a frame only draws the rows on screen (as the Changes panel).
function diffRows(lines) {
  let old = 0, next = 0, header = false;
  return lines.flatMap((line) => {
    // A folder's diff holds several files: each starts with its path, and git's header lines
    // up to its first hunk (index, ---, +++, mode) are left out.
    const file = /^diff --git a\/(.*) b\/(.*)$/.exec(line);
    if (file) { header = true; return [{ kind: "file", text: file[2] }]; }
    if (header && !line.startsWith("@@")) return line.startsWith("Binary") ? [{ kind: "", text: "Binary file changed" }] : [];
    header = false;
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (m) { old = +m[1]; next = +m[2]; return [{ kind: "@", text: line }]; }
    const kind = line[0];
    if (kind === "-") return [{ kind, number: old++, text: untab(line.slice(1)) || " " }];
    if (kind === "+") return [{ kind, number: next++, text: untab(line.slice(1)) || " " }];
    if (kind === " ") { old++; return [{ kind, number: next++, text: untab(line.slice(1)) || " " }]; }
    return [{ kind: "", text: line }];
  });
}

export default class FileHistory extends View {
  init(_props, cx) {
    this.seen = null; this.target = null; this.commits = []; this.graph = { rows: [], width: 1 }; this.rows = []; this.diffWidth = 300;
    this.selected = null; this.confirm = false; this.busy = false; this.error = null; this.loading = false;
    this.width = null; this.height = null;
    this.handle = cx.focus_handle();
    if (props()?.overlay) this.handle.focus();
  }

  dismiss() { const id = props()?.overlay; if (id) closeOverlay(id); }

  // Everything about the file: its repo, its path there, its commits on every branch, whether it has edits.
  load(cx) {
    const target = this.target;
    if (!target) return;
    this.loading = true; this.error = null;
    cx.spawn(async (cx) => {
      try {
        const { file, on, dir: isDir } = target, dir = isDir ? file : dirname(file);
        const top = await exec("git", ["rev-parse", "--show-toplevel", "--show-prefix"], { cwd: dir, on });
        if (top.code !== 0) throw new Error("Not in a git repository");
        const [root, prefix = ""] = top.stdout.split("\n");
        // A folder is its path in the repository ("." for the repository itself).
        const rel = isDir ? prefix.replace(/\/$/, "") || "." : prefix + basename(file), git = (args) => exec("git", [...READ, ...args], { cwd: root, on });
        // --parents rewrites each commit's parents to the nearest ones that touched the file, so the
        // lanes join up; --date-order keeps children before parents, which the lanes need.
        const [log, tip, status] = await Promise.all([
          git(["log", "-z", "--branches", "--tags", "--remotes", "--ignore-missing", "HEAD", "--parents", "--date-order", "--decorate=full",
            `-n${LIMIT}`, "--date=format:%Y-%m-%d %H:%M", `--format=${FORMAT}`, "--", rel]),
          git(["log", "-1", "--format=%H", "HEAD", "--", rel]),
          git(["status", "--porcelain=v1", "--", rel])]);
        if (log.code !== 0) throw new Error(log.stderr.trim() || "git log failed");
        const commits = parseLog(log.stdout);
        // Only tracked changes make the uncommitted row: diff HEAD doesn't show new files.
        const changed = status.code === 0 ? status.stdout.split("\n").filter((l) => l.trim()) : [];
        const dirty = changed.length > 0, untracked = dirty && changed.every((l) => l.startsWith("??"));
        const headTip = tip.code === 0 ? tip.stdout.trim() : "";
        if (this.target !== target) return;
        this.root = root; this.rel = rel;
        // The uncommitted row hangs, dashed, under the newest commit on HEAD that touched the file.
        this.commits = [...(dirty && !untracked ? [{ key: UNCOMMITTED, uncommitted: true, dashed: true, parents: headTip ? [headTip] : [],
          subject: "Uncommitted changes", author: "", labels: [], head: false }] : []), ...commits];
        this.graph = layoutLanes(this.commits);
        if (!this.commits.length) this.error = isDir ? (untracked ? "Only new files here: nothing committed yet." : "No commits touch this folder.")
          : untracked ? "New file: not committed yet, so no history." : "No commits touch this file.";
        if (!this.commits.some((c) => this.same(c, this.selected))) this.select(this.commits[0] ?? null, cx);
      } catch (e) {
        if (this.target === target) { this.error = String(e?.message ?? e); this.commits = []; this.graph = { rows: [], width: 1 }; this.select(null, cx); }
      } finally { if (this.target === target) this.loading = false; cx.notify(); }
    });
  }

  same(a, b) { return Boolean(a && b) && a.key === b.key; }

  select(commit, cx) {
    this.selected = commit; this.confirm = false; this.setLines([]);
    if (!commit) return;
    const root = this.root, on = this.target.on, rel = this.rel;
    cx.spawn(async (cx) => {
      // A merge shows its change against its first parent, as the Git panel does.
      const args = commit.uncommitted
        ? [...READ, "diff", "HEAD", "--no-color", "--no-ext-diff", "--", rel]
        : [...READ, "show", "--format=", "--diff-merges=first-parent", "--no-color", "--no-ext-diff", commit.hash, "--", rel];
      const r = await exec("git", args, { cwd: root, on }).catch((e) => ({ code: 1, stderr: String(e) }));
      if (!this.same(this.selected, commit)) return;
      const all = (r.stdout ?? "").replace(/\n$/, "").split("\n"), first = all.findIndex((l) => l.startsWith("@@"));
      // A file's diff starts at its first hunk; a folder's at its first file, so each file is named.
      const from = this.target.dir ? all.findIndex((l) => l.startsWith("diff --git")) : first;
      this.setLines(r.code !== 0 ? ["Cannot show this change"] : first < 0 && !(this.target.dir && from >= 0)
        ? [all.some((l) => l.startsWith("Binary")) ? "Binary file changed" : `No change to this ${this.target.dir ? "folder" : "file"} here (a merge that kept it, or a mode change)`]
        : all.slice(from, from + 5000).map((l) => l.length > 4000 ? l.slice(0, 4000) + "… (line truncated)" : l));
      cx.notify();
    });
  }

  setLines(lines) {
    this.rows = diffRows(lines);
    this.diffWidth = Math.max(300, ...this.rows.map((row) => (row.text.length + 1) * 7 + 50));
  }

  // The file as it was in that commit, written over the file as it is now.
  restore(cx) {
    const c = this.selected, root = this.root, on = this.target.on, rel = this.rel;
    if (!c || this.busy) return;
    const source = c.uncommitted ? `HEAD:${rel}` : `${c.hash}:${rel}`;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        const r = await exec("sh", ["-c", 'git show "$1" > "$2.restoring" && mv -f "$2.restoring" "$2" || { rm -f "$2.restoring"; exit 1; }', "restore", source, `${root}/${rel}`], { cwd: root, on });
        if (r.code !== 0) throw new Error(r.stderr.trim() || "git show failed");
        notify({ title: "File restored", body: c.uncommitted ? `${basename(rel)}: last committed version` : `${basename(rel)}: version ${c.short} (${c.date})`, level: "success", timeout: 3000 });
        this.selected = null;
      } catch (e) { notify({ title: "Can't restore", body: String(e?.message ?? e), level: "error" }); }
      finally { this.busy = false; this.confirm = false; this.load(cx); cx.notify(); }
    });
  }

  // A row is a whole number of screen pixels; rowH is that in element units (as git-graph).
  rowH() { const z = settings().zoom ?? 1; return Math.max(1, Math.round(ROW * z)) / z; }
  listRow() { return listsZoom() ? this.rowH() : Math.max(1, Math.round(ROW * (settings().zoom ?? 1))); }
  pathScale() { return listsZoom() ? 1 : settings().zoom ?? 1; }
  graphWidth() { return Math.min(Math.max(40, PAD * 2 + this.graph.width * LANE), Math.max(60, (this.width ?? 900) * 0.35)); }

  graphCell(row, commit, colors, t, width) {
    const H = this.rowH(), z = this.pathScale(), x = (lane) => PAD + lane * LANE + LANE / 2, px = (lane) => x(lane) * z, py = (v) => v * H * z;
    const paths = new Map();
    // One stroked path per color: a row is a handful of paints, however many lanes cross it.
    for (const [a, ya, b, yb, c, dashed] of row.segments) {
      const color = dashed ? t.dim : colors[c % colors.length], key = `${color}${dashed ? "-" : ""}`;
      let p = paths.get(key)?.p ?? (dashed ? PathBuilder.stroke(1.5 * z).dash_array([3 * z, 3 * z]) : PathBuilder.stroke(1.5 * z));
      p = p.move_to(px(a), py(ya));
      if (a === b) p = p.line_to(px(b), py(yb));
      else { const mid = (py(ya) + py(yb)) / 2; p = p.cubic_bezier_to(px(b), py(yb), px(a), mid, px(b), mid); }
      paths.set(key, { p, color });
    }
    const color = commit.uncommitted ? t.dim : colors[row.lane % colors.length];
    const dot = div().absolute().left(x(row.lane) - 4).top(H / 2 - 4).size(8).rounded(4);
    return div().relative().flex_none().w(width).h(H).overflow_hidden()
      .children([...paths.values()].map(({ p, color }) => window.paint_path(p.build(), color).absolute().top(0).left(0).size_full()))
      // HEAD is a ring, uncommitted changes a gray one, as in the Git panel.
      .child(commit.head || commit.uncommitted ? dot.bg(t.background).border(2).border_color(color) : dot.bg(color));
  }

  label(l, color, t, mono) {
    const edge = l.kind === "tag" ? t.ansi3 : l.kind === "head" ? t.accent : l.kind === "remote" ? t.muted : color;
    const filled = l.head || l.kind === "head";
    return div().flex_none().h(18).px(5).flex().items_center().rounded(5).border_1().border_color(edge).when(filled, (e) => e.bg(edge))
      .font_family(mono).text_size(11).text_color(filled ? t.background : l.kind === "tag" ? t.ansi3 : t.foreground).when(filled, (e) => e.font_semibold())
      .child(`${l.head ? "✓ " : ""}${l.text.length > 28 ? l.text.slice(0, 27) + "…" : l.text}`);
  }

  row(i, t, colors, mono, gw) {
    const c = this.commits[i], r = this.graph.rows[i], color = colors[r.lane % colors.length];
    const fg = c.uncommitted ? t.ansi3 : c.parents.length > 1 ? t.dim : t.foreground, wide = (this.width ?? 900) >= 600;
    return h_flex().id(`fh-row-${i}`).w_full().h(this.rowH()).flex_none().pr(10).gap(6).items_center().overflow_hidden()
      .when(Boolean(c.head), (e) => e.bg(color + "14")).when(this.same(c, this.selected), (e) => e.bg(t.selected)).hover((s) => s.bg(t.hover))
      .child(this.graphCell(r, c, colors, t, gw))
      .child(h_flex().flex_1().min_w(0).h_full().gap(6).items_center().overflow_hidden()
        .children(c.labels.map((l) => this.label(l, color, t, mono)))
        .child(div().flex_1().min_w(0).truncate().text_color(fg).when(Boolean(c.head), (e) => e.font_semibold()).child(c.subject || "(no message)")))
      .child(div().w(62).flex_none().text_right().truncate().text_color(t.dim).child(c.uncommitted ? "*" : ago(c.time)))
      .when(wide, (e) => e
        .child(div().w(120).flex_none().truncate().text_color(t.muted).child(c.uncommitted ? "*" : c.author))
        .child(div().w(66).flex_none().font_family(mono).text_size(11).text_color(t.dim).child(c.uncommitted ? "*" : c.short)));
  }

  diffRow({ kind, number, text }, t) {
    if (kind === "file") return div().w_full().px(10).h(20).flex_none().flex().items_center().truncate().bg(t.surface).border_t(1).border_color(t.border).text_color(t.foreground).font_semibold().child(text);
    if (kind === "@") return div().w_full().px(12).h(20).flex_none().truncate().bg(t.raised).text_color(t.dim).child(text);
    return h_flex().w_full().h(20).flex_none().gap(10).when(kind === "+", (e) => e.bg(t.ansi2 + "18")).when(kind === "-", (e) => e.bg(t.ansi1 + "18"))
      .child(div().w(30).flex_none().text_right().text_color(t.dim).child(number === undefined ? "" : String(number)))
      .child(div().flex_1().min_w(0).truncate().child(text));
  }

  render(cx) {
    const want = shared("summit-file-history.target");
    if (want?.at && want.at !== this.seen) {
      this.seen = want.at; this.target = { file: want.file, dir: Boolean(want.dir), on: want.on ?? null };
      this.commits = []; this.graph = { rows: [], width: 1 }; this.selected = null; this.setLines([]); this.load(cx);
    }
    const t = theme(), c = this.selected, mono = settings().font_family ?? "JetBrains Mono", colors = laneColors(t), gw = this.graphWidth();
    const stop = (_e, cx) => cx.stop_propagation();
    const button = (id, label, primary, onClick) => div().id(id).flex_none().h(28).px(12).flex().items_center().rounded(7).cursor_pointer()
      .text_size(12).bg(primary ? t.solid : t.raised).text_color(primary ? t.solid_foreground : t.foreground).hover((s) => s.opacity(0.88))
      .on_click((_e, cx) => { onClick(cx); cx.notify(); }).child(label);
    const empty = this.error || (this.loading ? "Loading history…" : !this.target ? "Right-click a file or folder in Files, then View History." : null);
    // The graph takes the rows it needs, at most 45% of the window; the diff takes the rest.
    const listH = Math.max(this.rowH() * 2, Math.min(this.commits.length * this.rowH() + 2, (this.height ?? 600) * 0.45));

    return v_flex().id("summit-file-history").track_focus(this.handle).size_full().min_h(0).overflow_hidden().bg(t.background).text_color(t.foreground).text_size(12.5)
      .on_key_down((e, cx) => { if (e.key === "escape") { this.dismiss(); cx.stop_propagation(); } })
      .on_size_change((size, cx) => { const z = settings().zoom ?? 1; this.width = size.width / z; this.height = size.height / z; cx.notify(); })
      .child(h_flex().h(42).flex_none().px(14).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().text_size(13).font_semibold().child("History"))
        .child(div().flex_1().min_w(0).truncate().text_right().text_size(12).text_color(t.dim).child(this.target ? basename(this.target.file) + (this.target.dir ? "/" : "") : ""))
        .when(Boolean(this.target), (el) => el.child(div().id("fh-refresh").flex_none().px(4).cursor_pointer().text_color(t.muted).hover((s) => s.text_color(t.foreground))
          .on_mouse_down("left", stop).on_click((_e, cx) => { this.load(cx); cx.notify(); }).child("↻")))
        .child(div().id("fh-close").flex_none().px(4).cursor_pointer().text_color(t.muted).hover((s) => s.text_color(t.foreground))
          .on_mouse_down("left", stop).on_click(() => this.dismiss()).child("×")))
      .when(Boolean(empty) && !this.commits.length, (el) => el.child(div().id("fh-empty").p(14).text_color(t.dim).on_mouse_down("left", stop).child(empty)))
      .when(this.commits.length > 0, (el) => el
        // Rows of a virtual list can't hold handlers: the list reports the clicked row's key.
        .child(div().id("fh-graph-box").h(listH).flex_none().relative().border_b(1).border_color(t.border).on_mouse_down("left", stop)
          .child(v_virtual_list("fh-graph", this.commits.length, this.listRow(), (i) => this.commits[i]?.key ?? String(i),
            (range) => Array.from({ length: range.end - range.start }, (_x, k) => this.row(range.start + k, t, colors, mono, gw)))
            .on_item_click((key, cx) => { const k = this.commits.find((x) => x.key === key); if (k) { this.select(k, cx); cx.notify(); } })
            .size_full())
          .child(Scrollbar.vertical("fh-graph").viewport_from_layout().absolute().inset_0()))
        .child(div().id("fh-diff-box").flex_1().min_h(0).relative().on_mouse_down("left", stop).font_family(mono).text_size(11)
          .child(div().id("fh-diff-x").size_full().overflow_x_scrollbar()
            .child(div().w_full().min_w(this.diffWidth).h_full().child(v_virtual_list("fh-diff", this.rows.length, 20, (i) => String(i),
              (range) => this.rows.slice(range.start, range.end).map((row) => this.diffRow(row, t))).size_full())))
          .child(Scrollbar.vertical("fh-diff").viewport_from_layout().absolute().inset_0()))
        .when(Boolean(c), (el) => el.child(this.confirm
          ? v_flex().id("fh-confirm").on_mouse_down("left", stop).flex_none().p(10).gap(8).border_t(1).border_color(t.border).bg(t.surface)
            .child(div().text_size(12).child(c.uncommitted
              ? `Throw away the uncommitted changes to ${basename(this.rel)} and put back the last committed version?`
              : `Put ${basename(this.rel)} back as it was in ${c.short} (${c.date})? Uncommitted changes to it are lost; the history itself stays.`))
            .child(h_flex().gap(8).justify_end()
              .child(button("fh-cancel", "Cancel", false, () => { this.confirm = false; }))
              .child(button("fh-yes", this.busy ? "Restoring…" : "Restore", true, (cx) => this.restore(cx))))
          : h_flex().id("fh-footer").on_mouse_down("left", stop).flex_none().p(10).gap(8).items_center().border_t(1).border_color(t.border)
            .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child(c.uncommitted ? "Your edits since the last commit" : `${c.short} · ${c.date} · ${c.author}`))
            .when(!this.target.dir, (el) => el.child(button("fh-restore", c.uncommitted ? "Restore last commit" : "Restore this version", false, () => { this.confirm = true; }))))));
  }
}
