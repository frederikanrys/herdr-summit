// Find in Files (after IntelliJ's, the common parts), opened with ⌘⇧F as a dialog: searches the
// repo of the terminal you're in (else its folder) for text, honoring .gitignore (git grep; plain
// grep outside a repo), leaving out hidden files and folders (.claude/, .gitignore…) unless
// "Include hidden files" is ticked (off each time it opens). Each matching line is listed with the file and line on the right; below,
// the selected file around that line. ↑/↓ choose, Enter opens it in the tab's viewer at that
// line (mod summit-viewer, a package Find in Files needs: without it, a notice and nothing opens),
// Esc closes. Cc: match case. The last search and Cc are kept for next time.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import { props, closeOverlay, theme, settings, focused, panes, spaces, exec, readTextFile, shared, setShared, run, checking, appHome, notify } from "herdr";
import { spans, parseResults, searchScript } from "./search.js";

const LIMIT = 2000;      // matches read at most
const SHOWN = 200;       // rows drawn at most: more is too slow for Herdr's engine (the draw is cut off)
const CONTEXT = 12;      // preview lines above the match
const PREVIEW = 60;      // preview lines in all
const SEARCH = searchScript(LIMIT);

const base = (p) => p.split("/").pop();
const dirOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const tilde = (p, home) => (home && p.startsWith(home) ? "~" + p.slice(home.length) : p);

// Text with its matches marked, as one row of spans.
function marked(text, ranges, t, mark) {
  const parts = [];
  let at = 0;
  for (const [a, b] of ranges) {
    if (a > at) parts.push(div().child(text.slice(at, a)));
    parts.push(div().bg(mark).rounded(2).child(text.slice(a, b)));
    at = b;
  }
  if (at < text.length) parts.push(div().child(text.slice(at)));
  return parts;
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

export default class FindInFiles extends View {
  init(_props, cx) {
    // Where you were when it opened: the dialog takes the keyboard after this.
    const f = focused(), space = spaces().find((s) => s.active);
    const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
    this.tab = f?.tab ?? null;
    this.on = space?.machine ?? null;
    // A mod pane (the viewer) has no folder: then a terminal's in the same tab, an agent's first.
    const terminalsHere = pane && !pane.terminal ? panes().filter((p) => p.tab === pane.tab && p.terminal && p.cwd) : [];
    const beside = terminalsHere.find((p) => p.program?.agent) ?? terminalsHere[0];
    this.folder = pane?.cwd || beside?.cwd || f?.cwd || space?.folder || null;
    this.root = null;
    this.results = []; this.files = 0; this.more = false; this.searching = false; this.error = null;
    this.sel = 0; this.seq = 0; this.cache = new Map(); this.preview = null;
    this.scroll = ScrollHandle.new();
    // The last search and Cc, in shared state: a dialog's own storage starts empty each time.
    const kept = shared("summit-find-in-files.last") ?? {};
    this.matchCase = kept.case === true;
    this.hidden = false;
    const last = typeof kept.query === "string" ? kept.query : "";
    this.input = InputState.new({ placeholder: "Find in files", value: last });
    this.input.on("change", (_e, cx) => this.schedule(cx));
    this.input.on("submit", (_e, cx) => this.open(cx));
    this.input.focus();
    if (last) this.input.set_selected_range({ start: 0, end: last.length });
    if (checking() || !this.folder) return;
    cx.spawn(async (cx) => {
      // Asked now, not on Enter: open() closes the dialog first, and closing cancels this copy's tasks.
      // A missing file reads as empty, not as an error: only content counts.
      this.viewerCheck ??= readTextFile(`${appHome()}/mods/summit-viewer/mod.json`).then((t) => Boolean(t), () => false);
      this.hasViewer = await this.viewerCheck;
      const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: this.folder, on: this.on }).catch(() => null);
      this.root = top?.code === 0 ? top.stdout.trim() : this.folder;
      const home = await exec("sh", ["-c", "printf %s \"$HOME\""], { on: this.on }).catch(() => null);
      this.home = home?.stdout ?? null;
      const test = await this.takeTestQuery("summit-find-in-files");
      // Replaces what's in the field (a restored search): set_value alone adds to it.
      if (test !== null) { this.smoke = true; this.hidden = test.hidden; this.openFirst = test.open; if (test.case !== null) this.matchCase = test.case; this.input.set_selected_range({ start: 0, end: this.input.value().length }); this.input.replace(test.query); }
      if (this.input.value()) this.search(cx);
      cx.notify();
    });
  }

  // The live tests type through this: a query in data/smoke/<mod>.json ({query, hidden, case, open, at}),
  // taken once (and deleted) if it's under half a minute old; `open` then opens the first match, as
  // Enter does. The result goes to data/smoke-state/<mod>.json: the matches found and the rows
  // actually drawn, so an empty list is seen, not just an empty search.
  async takeTestQuery(mod) {
    const file = `${appHome()}/data/smoke/${mod}.json`;
    if (!(await readTextFile(`${appHome()}/data/smoke/${mod}.on`).catch(() => null))) return null;
    const text = await readTextFile(file).catch(() => null);
    if (!text) return null;
    exec("rm", ["-f", file]).catch(() => null);
    try { const t = JSON.parse(text); return Date.now() - t.at < 30000 ? { query: t.query, hidden: t.hidden === true, case: typeof t.case === "boolean" ? t.case : null, open: t.open === true } : null; } catch { return null; }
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

  remember() {
    setShared("summit-find-in-files.last", { query: this.input.value(), case: this.matchCase });
  }

  // Waits for typing to pause, then searches.
  schedule(cx) {
    const seq = ++this.seq;
    cx.timer.after(220, (cx) => { if (seq === this.seq) this.search(cx); });
    cx.notify();
  }

  search(cx) {
    const query = this.input.value(), root = this.root, seq = this.seq;
    this.remember();
    if (!query || !root) { this.results = []; this.files = 0; this.more = false; this.sel = 0; this.preview = null; cx.notify(); return; }
    this.searching = true;
    cx.spawn(async (cx) => {
      const r = await exec("sh", ["-c", SEARCH, "find", root, query, this.matchCase ? "1" : "0", this.hidden ? "1" : "0"], { on: this.on, timeout: 30000 }).catch((e) => ({ code: 2, stdout: "", stderr: String(e?.message ?? e) }));
      if (seq !== this.seq) return;
      this.searching = false;
      const out = parseResults(r.stdout ?? "");
      this.more = out.length > LIMIT;
      this.results = out.slice(0, LIMIT);
      this.files = new Set(this.results.map((x) => x.path)).size;
      const failed = r.code > 1 || /^FAILED$/m.test(r.stdout ?? "");
      this.error = !this.results.length && failed ? ((r.stderr || "").trim().split("\n").pop() || "The search failed") : null;
      this.sel = 0;
      this.showPreview(cx);
      this.publishTest(cx, "summit-find-in-files", { query, count: this.results.length });
      if (this.openFirst) { this.openFirst = false; this.open(cx); }
      cx.notify();
    });
  }

  select(i, cx) {
    if (!this.results.length) return;
    // Only the first SHOWN rows are drawn: the selection stays on one of them.
    this.sel = Math.max(0, Math.min(Math.min(this.results.length, SHOWN) - 1, i));
    this.scroll.scroll_to_item(this.sel);
    this.showPreview(cx);
  }

  // The selected match's file, read once while the dialog is open.
  showPreview(cx) {
    const hit = this.results[this.sel];
    if (!hit) { this.preview = null; return; }
    const file = `${this.root}/${hit.path}`;
    if (this.cache.has(file)) { this.preview = { file, hit, lines: this.cache.get(file) }; return; }
    this.preview = { file, hit, lines: null };
    cx.spawn(async (cx) => {
      const text = await readTextFile(file, { on: this.on }).catch(() => null);
      const lines = text === null ? ["(can't read this file)"] : text.split("\n");
      this.cache.set(file, lines);
      if (this.preview?.file === file) this.preview = { file, hit: this.results[this.sel], lines };
      cx.notify();
    });
  }

  // In the tab's viewer pane at that line (a new one beside the terminals if there's none).
  open(cx) {
    const hit = this.results[this.sel];
    if (!hit) return;
    const file = `${this.root}/${hit.path}`, query = this.input.value(), tab = this.tab;
    const existing = tab && panes().find((p) => p.mod === "summit-viewer" && p.tab === tab);
    // Enter before the Viewer check answered: wait for it here, while the dialog (and its tasks) still runs.
    if (!existing && this.hasViewer === undefined && this.viewerCheck && cx) {
      cx.spawn(async (cx) => { this.hasViewer = await this.viewerCheck; this.open(cx); });
      return;
    }
    closeOverlay(props()?.overlay);
    if (!existing && !this.hasViewer) {
      notify({ title: "Summit Viewer isn't installed", body: `Find in Files opens ${base(file)} in the Viewer, from the summit-viewer package. Install it to open matches here.`, level: "warning" });
      return;
    }
    if (existing) {
      setShared("summit-viewer.open", { tab, file, on: this.on, at: Date.now(), line: hit.line, find: query });
      run("pane.focus", { pane: existing.pane });
    } else {
      run("pane.split", { direction: "right", mod: "summit-viewer", props: { file, on: this.on, tab, line: hit.line, find: query } });
    }
  }

  render(cx) {
    const t = theme(), mono = settings().font_family ?? "JetBrains Mono";
    const query = this.input.value(), shown = this.results.slice(0, SHOWN), mark = t.ansi3 + "66";
    this.drawn = shown.length;
    this.published(cx);
    const count = !query ? "" : this.searching && !this.results.length ? "Searching…" : this.error ? this.error
      : !this.results.length ? "No matches"
      : `${this.results.length}${this.more ? "+" : ""} ${this.results.length === 1 && !this.more ? "match" : "matches"} in ${this.files}${this.more ? "+" : ""} ${this.files === 1 && !this.more ? "file" : "files"}`;
    const where = this.root ? tilde(this.root, this.home) : this.folder ? "…" : "No folder: focus a terminal first";
    const row = (hit, i) => {
      const text = hit.text.trimStart().slice(0, 300);
      const on = i === this.sel;
      // w_full: a lazy list takes its width from a row, and this one's text may shrink to nothing.
      return h_flex().id(`fif-${i}`).w_full().h(26).flex_none().px(10).gap(12).items_center().rounded(6).cursor_pointer()
        .when(on, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover))
        .on_click((e, cx) => { this.select(i, cx); if (e.click_count === 2) this.open(cx); cx.notify(); })
        .child(h_flex().flex_1().min_w(0).overflow_hidden().whitespace_nowrap().font_family(mono).text_size(12.5)
          .children(marked(text, spans(text, query, this.matchCase), t, mark)))
        .child(h_flex().flex_none().max_w(260).gap(4).text_size(12).text_color(on ? t.foreground : t.dim)
          .child(div().min_w(0).truncate().child(base(hit.path))).child(div().flex_none().child(String(hit.line))));
    };
    const p = this.preview;
    let preview = div().p(12).text_color(t.dim).text_size(12).child(query && !this.results.length ? "" : "Choose a match to see it here.");
    if (p?.lines) {
      const from = Math.max(1, p.hit.line - CONTEXT), to = Math.min(p.lines.length, from + PREVIEW - 1);
      const width = String(to).length * 8 + 12;
      preview = v_flex().py(4).font_family(mono).text_size(12.5).children(p.lines.slice(from - 1, to).map((text, k) => {
        const n = from + k, here = n === p.hit.line;
        return h_flex().h(20).flex_none().whitespace_nowrap().when(here, (el) => el.bg(t.selected))
          .child(div().w(width).flex_none().pr(12).text_right().text_color(here ? t.foreground : t.dim).child(String(n)))
          .child(h_flex().flex_1().min_w(0).overflow_hidden().children(marked(text.slice(0, 400), spans(text.slice(0, 400), query, this.matchCase), t, mark)));
      }));
    } else if (p) preview = div().p(12).text_color(t.dim).text_size(12).child("Loading…");

    return v_flex().id("summit-find-in-files").size_full().min_h(0).bg(t.popover).text_color(t.foreground).text_size(13)
      .on_key_down((e, cx) => {
        if (e.keystroke === "down") this.select(this.sel + 1, cx);
        else if (e.keystroke === "up") this.select(this.sel - 1, cx);
        else if (e.keystroke === "pagedown") this.select(this.sel + 10, cx);
        else if (e.keystroke === "pageup") this.select(this.sel - 10, cx);
        else if (e.keystroke === "escape") closeOverlay(props()?.overlay);
        else return;
        cx.stop_propagation(); cx.notify();
      })
      .child(h_flex().h(40).flex_none().px(16).gap(12).items_center()
        .child(div().font_semibold().text_size(14).child("Find in Files"))
        .child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(count)))
      .child(h_flex().h(42).flex_none().mx(12).px(8).gap(8).items_center().rounded(8).border_1().border_color(t.border).bg(t.background)
        .child(svg("mods/workspace-chrome/search.svg").size(15).flex_none().text_color(t.dim))
        .child(div().flex_1().min_w(0).child(Input.new(this.input).w_full().text_size(14).text_color(t.foreground)))
        .child(div().id("fif-case").flex_none().h(26).px(7).flex().items_center().rounded(5).cursor_pointer().tooltip("Match case")
          .text_size(13).font_semibold().bg(this.matchCase ? t.selected : t.background).text_color(this.matchCase ? t.foreground : t.dim)
          .hover((s) => s.text_color(t.foreground))
          .on_click((_e, cx) => {
            this.matchCase = !this.matchCase;
            this.remember();
            this.seq++; this.search(cx);
          }).child("Cc")))
      .child(h_flex().flex_none().px(18).pt(8).pb(4).gap(12).items_center()
        .child(div().flex_1().min_w(0).text_size(11.5).text_color(t.dim).truncate().child(this.root || this.folder ? `In ${where}` : where))
        .child(checkbox(t, "fif-hidden", "Include hidden files", this.hidden, (cx) => {
          this.hidden = !this.hidden;
          this.seq++; this.search(cx); this.input.focus(); cx.notify();
        })))
      .child(v_flex().id("fif-results").h(230).flex_none().mx(8).overflow_y_scrollbar().track_scroll(this.scroll)
        .children(shown.map(row)))
      .when(this.results.length > SHOWN, (el) => el.child(div().flex_none().px(18).py(2).text_size(11).text_color(t.dim).child(`Showing the first ${SHOWN}; type more to narrow it down.`)))
      .child(h_flex().h(32).flex_none().px(16).gap(8).items_center().border_t(1).border_b(1).border_color(t.border).mt(6)
        .when(Boolean(p), (el) => el.child(div().flex_none().font_semibold().child(base(p.hit.path)))
          .child(div().min_w(0).truncate().text_size(12).text_color(t.dim).child(tilde(`${this.root}/${dirOf(p.hit.path)}`, this.home)))))
      .child(div().id("fif-preview").flex_1().min_h(0).overflow_y_scrollbar().bg(t.background).child(preview));
  }

  async close() {
    this.input?.release(); this.scroll?.release();
  }
}
