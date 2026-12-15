// Go to File (the files part of IntelliJ's Search Everywhere), opened with Shift twice: the
// files of the repo you're working in (git's, untracked ones too, without ignored ones; a plain
// folder's otherwise), matched as you type: name starts, name contains, name by word starts
// (as IntelliJ: "gtfm", "ccc"), path contains, path by word starts. The listing and matching run
// in match.py (python3, on the space's machine): Herdr's JS engine can't match tens of thousands
// of files in time, and a draw that runs too long is cut off. This draws the best 60. Hidden files and
// folders are left out unless "Include hidden files" is ticked (off each time it opens). Empty, it lists the files last opened here. ↑/↓ choose, Enter opens the file
// in the tab's viewer (mod summit-viewer, a package Go to File needs: without it, a notice and nothing
// opens; Office files, PDFs and HTML open in their app), Esc closes.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import { props, closeOverlay, theme, focused, panes, spaces, exec, shared, setShared, run, appHome, checking, readTextFile, notify } from "herdr";

const SHOWN = 60;
const RECENT = 20;
// Keep in step with EXTERNAL in mods/summit-files/main.js, mods/summit-file-link/link.js and mods/summit-viewer/bin/summit-open.
const EXTERNAL = new Set(["html", "htm", "pdf", "doc", "docx", "xls", "xlsx", "xlsm", "ppt", "pptx", "key", "pages", "numbers", "odt", "ods", "odp", "rtf",
  "woff", "woff2", "ttf", "otf", "zip", "gz", "tgz", "dmg", "mp3", "mp4", "mov", "wav", "m4a", "avi"]);

const base = (p) => p.split("/").pop();
const extension = (p) => { const n = base(p); return n.includes(".") ? n.split(".").pop().toLowerCase() : ""; };

// The Files panel's icons for files, copied into icons/ and chosen as Files does: the copies, this table
// and iconFor are kept in step with summit-files by harness/tests/shared-copies.test.mjs.
const ICON_EXT = {};
for (const [icon, exts] of Object.entries({
  "file-code": "js ts tsx jsx mjs cjs mts cts html htm css scss sass less vue svelte java kt kts py rb go rs c h cc cpp hpp cs swift php sql xml groovy gradle lua dart scala r pl ex exs",
  "file-json": "json jsonc json5",
  "file-image": "png jpg jpeg gif svg webp ico bmp tif tiff heic avif",
  "file-sheet": "csv tsv xls xlsx xlsm ods numbers",
  "file-text": "txt pdf doc docx rtf odt pages log ppt pptx key odp",
  "file-terminal": "sh bash zsh fish ps1 bat cmd",
  "config": "yaml yml toml ini conf cfg properties env editorconfig",
  "book": "md mdx markdown",
  "lock": "lock",
})) for (const ext of exts.split(" ")) ICON_EXT[ext] = icon;
function iconFor(name) {
  const lower = name.toLowerCase();
  if (lower.startsWith(".git")) return "git";
  if (lower.startsWith("readme")) return "book";
  if (lower.endsWith("-lock.json") || lower.endsWith("-lock.yaml")) return "lock";
  const icon = ICON_EXT[extension(name)];
  if (icon) return icon;
  if (lower.startsWith(".env") || /^\..*rc$/.test(lower) || lower === "dockerfile" || lower === "makefile") return "config";
  return "file";
}

// A checkbox with its label, drawn like the dialog's other controls.
function checkbox(t, id, label, on, toggle) {
  return h_flex().id(id).flex_none().gap(6).items_center().cursor_pointer().text_size(12)
    .text_color(on ? t.foreground : t.muted).hover((s) => s.text_color(t.foreground))
    .on_click((_e, cx) => toggle(cx))
    .child(div().size(14).flex_none().rounded(3).border_1().border_color(on ? t.accent : t.input).bg(on ? t.accent : t.background)
      .flex().items_center().justify_center()
      .when(on, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(11).text_color(t.accent_foreground))))
    .child(label);
}

export default class GoToFile extends View {
  init(_props, cx) {
    // Where you were when it opened (a mod pane such as the viewer: a terminal in the same tab).
    const f = focused(), space = spaces().find((s) => s.active);
    const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
    const here = pane && !pane.terminal ? panes().filter((p) => p.tab === pane.tab && p.terminal && p.cwd) : [];
    const beside = here.find((p) => p.program?.agent) ?? here[0];
    this.tab = f?.tab ?? null;
    this.on = space?.machine ?? null;
    this.folder = pane?.cwd || beside?.cwd || f?.cwd || space?.folder || null;
    this.root = null; this.total = null; this.hidden = false; this.found = []; this.count = 0; this.recentRows = []; this.sel = 0; this.seq = 0;
    this.scroll = ScrollHandle.new();
    this.input = InputState.new({ placeholder: "Go to file" });
    this.input.on("change", (_e, cx) => {
      // Searches once typing pauses.
      const seq = ++this.seq;
      cx.timer.after(90, (cx) => { if (seq === this.seq) this.search(cx); });
    });
    this.input.on("submit", (_e, cx) => this.open(cx));
    this.input.focus();
    if (checking() || !this.folder) { this.total = 0; return; }
    cx.spawn(async (cx) => {
      // Asked now, not on Enter: open() closes the dialog first, and closing cancels this copy's tasks.
      // A missing file reads as empty, not as an error: only content counts.
      this.viewerCheck ??= readTextFile(`${appHome()}/mods/summit-viewer/mod.json`).then((t) => Boolean(t), () => false);
      this.hasViewer = await this.viewerCheck;
      this.script = await readTextFile(`${appHome()}/mods/summit-go-to-file/match.py`).catch(() => null);
      const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: this.folder, on: this.on }).catch(() => null);
      this.root = top?.code === 0 ? top.stdout.trim() : this.folder;
      // The repo's files, listed once per opening (into a temp file match.py's searches read).
      const r = await this.python(["list", this.root], 60000);
      if (!r && !this.problem) this.problem = `Go to File couldn't list the files here${this.failure ? `: ${this.failure}` : "."}`;
      this.total = r?.total ?? 0;
      const test = await this.takeTestQuery("summit-go-to-file");
      // Replaces what's in the field (a restored search): set_value alone adds to it.
      if (test !== null) { this.smoke = true; this.openFirst = test.open; this.hidden = test.hidden; this.input.set_selected_range({ start: 0, end: this.input.value().length }); this.input.replace(test.query); }
      this.search(cx);
      cx.notify();
    });
  }

  // match.py's answer, or null. When python3 can't start, `problem` says so in the dialog.
  async python(args, timeout = 20000) {
    if (!this.script) { this.problem = "Go to File's match.py is missing: install the summit-go-to-file package again."; return null; }
    const r = await exec("python3", ["-I", "-c", this.script, ...args], { on: this.on, timeout })
      .catch((e) => /not found|no such file|cannot start/i.test(String(e)) ? { code: 127 } : { code: -1, stderr: String(e?.message ?? e) });
    if (r?.code === 127) {
      this.problem = `Go to File needs python3${this.on ? ` on ${this.on}` : ""}. It comes with Apple's Command Line Tools: run xcode-select --install.`;
      return null;
    }
    // What went wrong, in one line (Python's last line names the error), for a listing that fails.
    this.failure = r?.code === 0 ? null : String(r?.stderr ?? "").trim().split("\n").pop() || null;
    try { return r?.code === 0 ? JSON.parse(r.stdout) : null; } catch { this.failure = "match.py's answer couldn't be read"; return null; }
  }

  // The best matches for what's typed; empty, the files recently opened here that still exist.
  search(cx) {
    if (!this.root || this.total === null) return;
    const q = this.input.value().trim(), seq = this.seq;
    const recent = (shared("summit-go-to-file.recent") ?? []).filter((r) => r.root === this.root && (r.on ?? null) === this.on).map((r) => r.path);
    cx.spawn(async (cx) => {
      const r = await this.python(["find", this.root, q, String(SHOWN), JSON.stringify(recent.slice(0, RECENT)), this.hidden ? "1" : "0"]);
      if (seq !== this.seq || !r) return;
      this.total = r.total; this.found = r.rows; this.count = r.count; this.recentRows = r.recent.map((path) => ({ path, marks: null }));
      this.shownFor = q; this.sel = 0; this.scroll.scroll_to_item(0);
      this.publishTest(cx, "summit-go-to-file", { query: q, count: r.count });
      if (this.openFirst && q) { this.openFirst = false; this.open(cx); }
      cx.notify();
    });
  }

  // The live tests type through this: a query in data/smoke/<mod>.json ({query, hidden, open, at}),
  // taken once (and deleted) if it's under half a minute old; `open` then opens the first match, as
  // Enter does. The result goes to data/smoke-state/<mod>.json: the matches found and the rows
  // actually drawn, so an empty list is seen, not just an empty search.
  async takeTestQuery(mod) {
    const file = `${appHome()}/data/smoke/${mod}.json`;
    if (!(await readTextFile(`${appHome()}/data/smoke/${mod}.on`).catch(() => null))) return null;
    const text = await readTextFile(file).catch(() => null);
    if (!text) return null;
    exec("rm", ["-f", file]).catch(() => null);
    try { const t = JSON.parse(text); return Date.now() - t.at < 30000 ? { query: t.query, hidden: t.hidden === true, open: t.open === true } : null; } catch { return null; }
  }

  // Written by the frame that draws the result (see render), so `drawn` is what's on screen.
  publishTest(cx, mod, result) {
    if (this.smoke) { this.due = { mod, result }; cx.notify(); }
  }

  published(cx) {
    if (!this.due) return;
    const { mod, result } = this.due, drawn = this.drawn ?? 0;
    this.due = null;
    cx.timer.after(1, () => exec("sh", ["-c", 'mkdir -p "$(dirname "$2")" && printf %s "$1" > "$2"', "state", JSON.stringify({ ...result, drawn }), `${appHome()}/data/smoke-state/${mod}.json`]).catch(() => null));
  }

  // The rows to show: the matches; empty, the recently opened ones here.
  rows() {
    return this.shownFor ? this.found : this.recentRows;
  }

  move(by, cx) {
    const n = Math.min(this.rows().length, SHOWN);
    if (!n) return;
    this.sel = (this.sel + by + n) % n;
    this.scroll.scroll_to_item(this.sel);
    cx.notify();
  }

  open(cx) {
    const row = this.rows()[this.sel];
    if (!row || !this.root) return;
    const file = `${this.root}/${row.path}`, tab = this.tab, on = this.on;
    // Enter before the Viewer check answered: wait for it here, while the dialog (and its tasks) still runs.
    const viewerFile = on || !EXTERNAL.has(extension(file)), there = tab && panes().some((p) => p.mod === "summit-viewer" && p.tab === tab);
    if (viewerFile && !there && this.hasViewer === undefined && this.viewerCheck && cx) {
      cx.spawn(async (cx) => { this.hasViewer = await this.viewerCheck; this.open(cx); });
      return;
    }
    const recent = (shared("summit-go-to-file.recent") ?? []).filter((r) => !(r.root === this.root && r.path === row.path && (r.on ?? null) === on));
    setShared("summit-go-to-file.recent", [{ root: this.root, path: row.path, on }, ...recent].slice(0, RECENT * 5));
    closeOverlay(props()?.overlay);
    if (!on && EXTERNAL.has(extension(file))) { exec("open", [file]).catch(() => null); return; }
    const existing = tab && panes().find((p) => p.mod === "summit-viewer" && p.tab === tab);
    if (!existing && !this.hasViewer) {
      notify({ title: "The Viewer isn't installed", body: `Go to File opens ${base(file)} in the Viewer. Install the Viewer to open files here.`, level: "warning" });
      return;
    }
    if (existing) {
      setShared("summit-viewer.open", { tab, file, on, at: Date.now() });
      run("pane.focus", { pane: existing.pane });
    } else {
      run("pane.split", { direction: "right", mod: "summit-viewer", props: { file, on, tab } });
    }
  }

  render(cx) {
    const t = theme();
    const rows = this.rows(), shown = rows.slice(0, SHOWN), q = this.input.value().trim();
    if (this.shownFor) { this.drawn = shown.length; this.published(cx); }
    const repo = this.root ? base(this.root) : "";
    if (this.sel >= shown.length) this.sel = 0;
    // The part of the path from `from` to `to`, in pieces: the matched ones (row.marks) in accent.
    const pieces = (row, from, to) => {
      const out = [];
      let at = from;
      for (const [a, b] of row.marks ?? []) {
        const s = Math.max(a, from), e = Math.min(b, to);
        if (s >= e) continue;
        if (s > at) out.push([row.path.slice(at, s), false]);
        out.push([row.path.slice(s, e), true]); at = e;
      }
      if (at < to || !out.length) out.push([row.path.slice(at, to), false]);
      return out;
    };
    const cut = (row) => row.path.lastIndexOf("/");
    const name = (row) => pieces(row, cut(row) + 1, row.path.length)
      .map(([part, hit]) => div().font_semibold().when(hit, (el) => el.text_color(t.accent)).child(part));
    // The folder: one line cut off with "…" at its end, a highlighted folder in accent.
    const folder = (row) => {
      const parts = cut(row) > 0 ? pieces(row, 0, cut(row)) : [["", false]];
      return parts.map(([part, hit], k) => div().child(part).when(hit, (el) => el.text_color(t.accent))
        .when(k === parts.length - 1, (el) => el.min_w(0).truncate()).when(k < parts.length - 1, (el) => el.flex_none()));
    };
    const empty = this.problem ? this.problem : this.total === null ? "Reading files…" : !this.total ? "No files here" : q && this.shownFor !== q ? "Searching…" : q ? "No matching files" : "Type part of a file name";
    return v_flex().id("summit-go-to-file").size_full().min_h(0).bg(t.popover).text_color(t.foreground).text_size(13.5)
      .on_key_down((e, cx) => {
        if (e.keystroke === "down") this.move(1, cx);
        else if (e.keystroke === "up") this.move(-1, cx);
        else if (e.keystroke === "escape") closeOverlay(props()?.overlay);
        else return;
        cx.stop_propagation();
      })
      .child(h_flex().h(46).flex_none().mx(10).mt(10).px(10).gap(9).items_center().rounded(8).border_1().border_color(t.border).bg(t.background)
        .child(svg("mods/workspace-chrome/search.svg").size(15).flex_none().text_color(t.dim))
        .child(div().flex_1().min_w(0).child(Input.new(this.input).w_full().text_size(14.5).text_color(t.foreground)))
        .child(div().flex_none().text_size(12).text_color(t.dim).child(this.total ? `${this.total} files` : "")))
      .child(h_flex().flex_none().px(20).pt(8).pb(2).gap(12).items_center()
        .child(div().flex_1().min_w(0).text_size(11.5).text_color(t.dim).child(!q && shown.length > 0 ? "Recently opened" : ""))
        .child(checkbox(t, "gtf-hidden", "Include hidden files", this.hidden, (cx) => {
          this.hidden = !this.hidden;
          this.seq++; this.search(cx); this.input.focus(); cx.notify();
        })))
      .child(v_flex().id("gtf-rows").flex_1().min_h(0).mx(6).my(6).overflow_y_scrollbar().track_scroll(this.scroll)
        .when(!shown.length, (el) => el.child(div().px(14).py(10).text_color(t.dim).text_size(12.5).child(empty)))
        .children(shown.map((row, i) => h_flex().id(`gtf-${i}`).h(32).flex_none().px(10).gap(9).items_center().rounded(7).cursor_pointer()
          .when(i === this.sel, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover))
          .on_click((e, cx) => { this.sel = i; if (e.click_count === 2) this.open(cx); cx.notify(); })
          .child(svg(`mods/summit-go-to-file/icons/${iconFor(base(row.path))}.svg`).size(15).flex_none().text_color(t.muted))
          .child(h_flex().flex_none().max_w("55%").overflow_hidden().whitespace_nowrap().children(name(row)))
          .child(h_flex().flex_1().min_w(0).overflow_hidden().whitespace_nowrap().text_size(12.5).text_color(t.dim).children(folder(row)))
          .child(div().flex_none().max_w(160).truncate().text_size(12.5).text_color(t.dim).child(repo)))))
      .when(Boolean(this.shownFor) && this.count > SHOWN, (el) => el.child(div().flex_none().px(20).pb(8).text_size(11.5).text_color(t.dim).child(`… ${this.count - SHOWN} more: type more to narrow it down`)));
  }

  async close() {
    this.input?.release(); this.scroll?.release();
  }
}
