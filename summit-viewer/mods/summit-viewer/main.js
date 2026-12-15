// A file viewer and editor, opened as a pane beside the terminals.
// Markdown and HTML render (with a Source toggle), images show, everything else readable is
// a read-only code view. "Open" hands the file to its macOS app (the browser for HTML);
// "Finder" shows it selected in a Finder window.
// Files on this Mac under 400,000 characters open ready to edit; for markdown and HTML,
// "Preview" (⌘E) swaps the editor for the rendered draft and "Edit" swaps back (remembered for
// later files). Edits save by themselves a second after typing stops
// (⌘S at once), and also before another file opens or the pane closes. A save writes only if
// the file on disk is still what the edit started from; if an agent changed it meanwhile,
// saving stops and asks: Reload (theirs) or Overwrite (yours). If a closing pane can't save,
// the edits are kept in data/viewer-unsaved/.
// Props: { file: absolute path, on: machine or null, tab: the tab it was opened in }, or
// { diff, tab } for a changed file's diff (from the Git panel, summit-git): diff = { root, on,
// path, args (git's, run in root), untracked, title, live }; a live (uncommitted) diff follows
// the repo. The Files and Git panels reuse this pane for later opens in the same tab by
// setting shared "summit-viewer.open" = { tab, file, on, at } or { tab, diff, at }.
// Follows the file live; relative links in markdown and HTML open in place, with Back.
// Opened at a line ({ line, find } in the props or the request, from Find in Files): code selects
// that line's match; a rendered page opens the find bar on the text instead.
// Editing in the preview (a local markdown file): a task's box, drawn here, ticks it on a click; a
// double-click turns a block into a field with the block's markdown, rendered again on Esc or a
// press elsewhere (emptied, the block goes). They save as typing in the editor does.
// ⌘F finds in what's shown (after IntelliJ's find bar, the common parts): match case; Enter
// and ⇧Enter (or ⌘G, ⇧⌘G) step through and put the keyboard on the match, Esc closes. Code and text select each match; rendered markdown
// highlights them; a diff highlights the lines and scrolls to them.
import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, TextView, Scrollbar, v_virtual_list, InputState, Input, TextareaState, Textarea, VirtualListScrollHandle, ScrollHandle } from "gpui-base";
import { props, shared, setShared, run, theme, settings, readTextFile, writeTextFile, watchFolder, exec, window, checking, appHome, notify, nextCommand, layout, panes } from "herdr";
import { diffRows, findIn, prepareMarkdown, rawBlocks, withoutBlock, toggleTask, preparedBlocks, inPieces } from "./text.js";

const dirname = (p) => p.replace(/[\\/][^\\/]*$/, "") || "/";
const basename = (p) => p.split(/[\\/]/).pop();
const extension = (p) => { const n = basename(p); return n.includes(".") ? n.split(".").pop().toLowerCase() : ""; };
const MARKDOWN = new Set(["md", "markdown", "mdx"]);
const HTML = new Set(["html", "htm"]);
const IMAGE = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico"]);
const LANG = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", toml: "yaml", yml: "yaml", jsonc: "json",
  svelte: "html", vue: "html", htm: "html", md: "markdown", markdown: "markdown", mdx: "markdown", sh: "bash", zsh: "bash" };
const LIMIT = 400000;
const DIFF_ROW = 20;

const diffKey = (d) => d ? JSON.stringify([d.root, d.on, d.path, d.args, d.untracked]) : null;

function kind(file) {
  const ext = extension(file);
  return MARKDOWN.has(ext) ? "markdown" : HTML.has(ext) ? "html" : IMAGE.has(ext) ? "image" : "text";
}

// A note longer than this is previewed as a few large pieces prepared in the background, and edited
// in the source (⌘E) rather than in place: Herdr interrupts a render after about 50 ms of script,
// and preparing and drawing one view per block of a long note takes longer than that.
const LONG = 30000;

function resolve(base, link) {
  const parts = (link.startsWith("/") ? link : `${dirname(base)}/${link}`).split("/");
  const out = [];
  for (const part of parts) {
    if (part === "..") out.pop();
    else if (part !== "." && part !== "") out.push(part);
  }
  return "/" + out.join("/");
}

function openExternally(target) {
  const platform = window()?.platform;
  const [cmd, args] = platform === "macos" ? ["open", [target]] : platform === "windows" ? ["cmd", ["/c", "start", "", target]] : ["xdg-open", [target]];
  return exec(cmd, args).catch(() => {});
}

// The preview's font: Herdr's Geist has no bold or italic face, the system font has both.
const PROSE_FONT = ".AppleSystemUIFont";

function codeState(file, value, editable) {
  const t = theme(), ext = extension(file);
  return EditorState.new({ language: LANG[ext] ?? (ext || "text"), readonly: !editable, value,
    soft_wrap: editable && kind(file) !== "text", font_family: settings().font_family, font_size: editable ? 13 : 12,
    syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6 } });
}

// Summit's Files panel: a "panel" column holding the "panel-body" stack. Other layouts have their
// own ids, so it is shown only where the layout has these.
function hasNode(node, id) { return node?.id === id || (node?.children ?? []).some((c) => hasNode(c, id)); }
function showFilesPanel() {
  const tree = layout();
  if (!hasNode(tree, "panel") || !hasNode(tree, "panel-body")) return;
  run("layout.select", { stack: "panel-body", child: "files" });
  run("layout.show", { id: "panel" });
}

// Herdr titles a mod pane by its folder name ("summit-viewer") unless the pane has a name. Each unnamed
// pane of this mod is named "Viewer" once, after the draw; a name someone gave it stays.
function nameOwnPanes(view, cx, mod, name) {
  if (checking()) return;
  view.panesNamed ??= new Set();
  const unnamed = panes().filter((p) => p.mod === mod && !p.name && !view.panesNamed.has(p.pane));
  if (!unnamed.length) return;
  for (const p of unnamed) view.panesNamed.add(p.pane);
  cx.timer.after(1, () => { for (const p of unnamed) run("pane.rename", { pane: p.pane, name }); });
}

export default class Viewer extends View {
  init(_props, cx) {
    const p = props(); // a pane mod gets its props here, not as init's argument
    this.tab = p?.tab ?? null;
    // Only requests made after this pane opened: an older one was for the pane before it, and
    // a new pane shows what it was opened with.
    this.seen = Date.now();
    this.history = [];
    // In a live test (data/smoke/summit-viewer.on there, not empty) it writes what it asked Files to
    // reveal to data/smoke-state/reveal.json.
    this.testing = checking() ? Promise.resolve(false) : readTextFile(`${appHome()}/data/smoke/summit-viewer.on`).then(Boolean, () => false);
    // And what it draws, to data/smoke-state/summit-viewer.json (see published).
    this.testing.then((on) => { this.testingOn = on; });
    // And takes [{ op: "preview", on }] from data/smoke/summit-viewer.json, as ⌘E does (for pictures).
    if (!checking()) cx.spawn(async (cx) => {
      if (!(await this.testing)) return;
      const dir = `${appHome()}/data/smoke`;
      for (;;) {
        const r = await exec("sh", ["-c", 'mv "$1/summit-viewer.json" "$1/summit-viewer.taken" 2>/dev/null && cat "$1/summit-viewer.taken" && rm -f "$1/summit-viewer.taken"', "take", dir]).catch(() => null);
        let ops = [];
        try { ops = r?.code === 0 && r.stdout.trim() ? JSON.parse(r.stdout) : []; } catch {}
        for (const op of Array.isArray(ops) ? ops : [ops]) if (op?.op === "preview" && Boolean(op.on) !== this.preview) this.togglePreview(cx);
        cx.notify();
        try { await watchFolder(dir); } catch { return; }
      }
    });
    this.handle = cx.focus_handle();
    // Find: the bar's own field, its options (kept for later files), the match it's on.
    this.finding = false; this.findAt = 0;
    try { this.findOpts = { case: Boolean(JSON.parse(localStorage.getItem("find") ?? "{}").case) }; }
    catch { this.findOpts = { case: false }; }
    this.findInput = InputState.new({ placeholder: "Find" });
    this.findInput.on("change", (_e, cx) => { this.findAt = 0; this.jumped = null; this.reveal(); cx.notify(); });
    this.findInput.on("submit", (e, cx) => { this.step(e?.shift ? -1 : 1, cx); cx.notify(); });
    this.diffScroll = VirtualListScrollHandle.new();
    this.previewScroll = ScrollHandle.new();
    // props.find: open with the find bar showing that text.
    if (typeof p?.find === "string") { this.finding = true; this.findInput.set_value(p.find); }
    // Preview or Edit stays as left, for later files and after a restart (this pane's own storage).
    try { this.preview = localStorage.getItem("preview") === "1"; } catch { this.preview = false; }
    if (p?.line) this.goto = { line: p.line, find: p.find ?? "" };
    // Follow needs the Files panel (summit-files): without it, no Follow button and no reveals.
    this.hasFiles = false;
    cx.spawn(async (cx) => {
      // A missing file may come back empty rather than as an error: only content counts.
      this.hasFiles = await readTextFile(`${appHome()}/mods/summit-files/mod.json`).then((t) => Boolean(t), () => false);
      if (this.hasFiles) this.followed(cx);
      cx.notify();
    });
    if (p?.diff) this.openDiff(p.diff, cx, false);
    else this.open(p?.file ?? null, p?.on ?? null, cx, false);
    this.takeRequest(cx);
    if (checking()) return;
    // keys.json "mod:summit-viewer": { "cmd-f": "summit-viewer.find" } reaches here even from inside the editor.
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (/find$/.test(c)) this.openFind(cx);
        else if (c === "focus" && !this.finding) this.handle.focus();
        cx.notify();
      }
    });
    // Remote files can't be watched: poll them gently.
    cx.timer.every(5000, (cx) => {
      if (this.on && this.text !== null) this.load(cx);
      else if (this.diff?.live && this.diff.on) this.loadDiff(cx);
    });
  }

  // A newer open from the Files panel for this tab replaces what is shown.
  takeRequest(cx) {
    const req = shared("summit-viewer.open");
    if (!req || req.tab !== this.tab || !(req.at > this.seen)) return;
    this.seen = req.at;
    if (req.line) this.goto = { line: req.line, find: req.find ?? "" };
    if (req.diff) { if (diffKey(req.diff) !== diffKey(this.diff)) this.goDiff(req.diff, cx, true); }
    else if (req.file !== this.file || this.diff) this.go(req.file, req.on ?? null, cx, true);
    // The same file at another line: no reload, just go there (after this frame).
    else if (this.goto && this.text !== null) cx.spawn(async (cx) => { this.applyGoto(); cx.notify(); });
  }

  // Goes to the line asked for once the file has loaded: selects the match on it (or the line)
  // in code; on a rendered page, opens the find bar on the text. Once per request.
  applyGoto() {
    const g = this.goto;
    if (!g || this.kind === "diff" || this.kind === "image") return;
    this.goto = null;
    const rendered = (this.kind === "markdown" || this.kind === "html") && this.preview;
    if (rendered) {
      if (!g.find) return;
      this.finding = true; this.findInput.set_value(g.find); this.findAt = 0; this.jumped = null; this.reveal();
      return;
    }
    const state = this.draft ?? this.code;
    if (!state) return;
    const value = state.value(), lines = value.split("\n");
    const n = Math.min(Math.max(1, g.line), lines.length);
    let start = 0;
    for (let i = 0; i < n - 1; i++) start += lines[i].length + 1;
    const text = lines[n - 1] ?? "";
    const at = g.find ? text.toLowerCase().indexOf(g.find.toLowerCase()) : -1;
    state.set_selected_range(at >= 0 ? { start: start + at, end: start + at + g.find.length } : { start, end: start + text.length });
    state.focus();
  }

  goDiff(diff, cx, remember) {
    if (this.dirty()) { this.pending = { diff, remember }; this.save(cx); return; }
    this.openDiff(diff, cx, remember);
  }

  // Where it was, for Back: a file, or a diff.
  remember() {
    if (this.diff) this.history.push({ diff: this.diff });
    else if (this.file) this.history.push({ file: this.file, on: this.on });
  }

  // A changed file's diff, read-only; the file's own path stays, for Finder, Open and File.
  openDiff(diff, cx, remember) {
    if (remember) this.remember();
    this.stopEditing();
    this.diff = diff; this.file = `${diff.root}/${diff.path}`; this.on = diff.on ?? null; this.kind = "diff";
    this.text = null; this.raw = null; this.full = null; this.error = null; this.imagePath = null; this.savedOnce = false;
    this.code?.release(); this.code = null; this.rows = null; this.diffText = null;
    this.token = null; this.watch?.cancel(); this.watch = null;
    this.loadDiff(cx);
    if (diff.live && !this.on && !checking()) this.followDiff(cx);
    this.followed(cx);
  }

  loadDiff(cx) {
    const diff = this.diff;
    cx.spawn(async (cx) => {
      let text;
      try {
        if (diff.untracked) {
          const body = await readTextFile(`${diff.root}/${diff.path}`, { on: diff.on ?? null }).catch(() => null);
          text = body === null ? null : body.includes("\0") ? "\0" : `@@ -0,0 +1 @@\n${body.slice(0, LIMIT).split("\n").slice(0, 5000).map((l) => `+${l}`).join("\n")}`;
        } else {
          // Only diffs: the Git panel sends `git diff …` or `git show …` arguments.
          if (!Array.isArray(diff.args) || !diff.args.some((a) => a === "diff" || a === "show")) throw new Error("not a diff");
          const r = await exec("git", diff.args, { cwd: diff.root, on: diff.on ?? null });
          if (r.code !== 0) throw new Error(r.stderr.trim());
          text = r.stdout;
        }
      } catch (e) { text = undefined; if (this.diff === diff) this.error = `Can't show this diff: ${e?.message ?? e}`; }
      if (this.diff !== diff || text === undefined || text === this.diffText) { cx.notify(); return; }
      this.diffText = text; this.error = null;
      this.rows = text === null ? [{ kind: "", text: "This file is no longer there" }]
        : text === "\0" ? [{ kind: "", text: "Binary file · no text diff" }]
        : diffRows(text) ?? [{ kind: "", text: diff.live ? "No changes left in this file" : "No text changes" }];
      this.diffWidth = Math.max(300, ...this.rows.map((r) => r.text.length * 7.3 + 70));
      this.jumped = null; this.reveal();
      cx.notify();
    });
  }

  // An uncommitted diff follows the repo, as an open file follows its folder.
  followDiff(cx) {
    const token = this.token = {}, diff = this.diff;
    cx.spawn(async (cx) => {
      try {
        while (this.token === token) {
          this.watch = watchFolder(diff.root);
          await this.watch;
          if (this.token === token) this.loadDiff(cx);
        }
      } catch { /* watch refused: reopening the diff reloads it */ }
    });
  }

  // Every navigation goes through here: unsaved edits are saved first, then the file opens.
  go(file, on, cx, remember) {
    if (this.dirty()) { this.pending = { file, on, remember }; this.save(cx); return; }
    this.open(file, on, cx, remember);
  }

  open(file, on, cx, remember) {
    if (remember) this.remember();
    this.stopEditing();
    this.diff = null; this.rows = null; this.diffText = null;
    this.file = file; this.on = on; this.kind = file ? kind(file) : null;
    this.text = null; this.raw = null; this.full = null; this.error = null; this.imagePath = null; this.savedOnce = false;
    this.code?.release(); this.code = null;
    this.token = null; this.watch?.cancel(); this.watch = null;
    if (!file) { this.error = "No file"; return; }
    // Follow: Files selects it, whatever kind of file it is (images return early below).
    this.followed(cx);
    if (this.kind === "image" && on) { this.error = "Images on another machine can't be shown here. Open shows it in its app."; return; }
    if (this.kind === "image") { this.linkImage(cx); return; }
    this.load(cx);
    if (!on && !checking()) this.follow(cx);
  }

  // image() only loads from Herdr's own folder: show the file through a symlink in
  // data/viewer-images/, named after a hash of its path so each file keeps its own cache entry.
  linkImage(cx) {
    const file = this.file;
    let h = 5381;
    for (let i = 0; i < file.length; i++) h = ((h * 33) ^ file.charCodeAt(i)) >>> 0;
    const rel = `data/viewer-images/${h.toString(16)}.${extension(file)}`;
    cx.spawn(async (cx) => {
      try {
        const dir = `${appHome()}/data/viewer-images`;
        const r = await exec("sh", ["-c", 'mkdir -p "$1" && ln -sfn "$2" "$3"', "link", dir, file, `${appHome()}/${rel}`]);
        if (this.file !== file) return;
        if (r.code !== 0) this.error = "Cannot show this image. Open shows it in its app.";
        else this.imagePath = rel;
      } catch { if (this.file === file) this.error = "Cannot show this image. Open shows it in its app."; }
      finally { cx.notify(); }
    });
  }

  follow(cx) {
    const token = this.token = {}, file = this.file;
    cx.spawn(async (cx) => {
      try {
        while (this.token === token) {
          this.watch = watchFolder(dirname(file));
          await this.watch;
          if (this.token === token) this.load(cx); // unchanged text is ignored in load
        }
      } catch { /* watch refused: reopening the file reloads it */ }
    });
  }

  load(cx) {
    const file = this.file, on = this.on;
    cx.spawn(async (cx) => {
      try {
        const text = await readTextFile(file, { on });
        if (this.file !== file) return;
        if (this.draft) { this.diskChanged(text); return; }
        if (text === null) { this.error = "This file is no longer available"; this.text = null; this.full = null; return; }
        if (text.includes("\0")) { this.error = "Binary file · no preview here. Open shows it in its app."; return; }
        if (text === this.raw) return;
        this.show(text);
        if (this.editable()) this.startEditing();
        this.applyGoto();
      } catch {
        if (this.file === file) this.error = "Cannot read this file (larger than 1 MiB, or unreadable). Open shows it in its app.";
      } finally { cx.notify(); }
    });
  }

  // raw: the file as last read or written; full: the same when small enough to edit.
  show(text) {
    this.raw = text;
    this.full = text.length > LIMIT ? null : text;
    this.text = this.full ?? text.slice(0, LIMIT) + "\n\n… (file truncated)";
    this.error = null;
    this.code?.release();
    this.code = codeState(this.file, this.text, false);
    this.jumped = null; this.reveal();
  }

  // ---- editing ----

  // Flips between the editor and the rendered draft; back in the editor, typing goes on there.
  togglePreview(cx) {
    this.finishBlock(cx);
    this.preview = !this.preview;
    try { localStorage.setItem("preview", this.preview ? "1" : "0"); } catch { /* remembered for this session only */ }
    if (!this.preview) this.draft?.focus();
  }

  editable() { return !this.on && this.full !== null && !this.error && this.kind !== "image"; }
  dirty() { return Boolean(this.draft) && this.draft.value() !== this.base; }

  startEditing() {
    if (!this.editable() || this.draft) return;
    this.base = this.full;
    this.draft = codeState(this.file, this.base, true);
    this.draft.on("change", (_e, cx) => { this.autosave(cx); cx.notify(); });
    // No focus grab: a file opened from an agent's terminal leaves the keyboard there; a click
    // in the text starts typing.
    this.conflict = null; this.changedOnDisk = false;
  }

  stopEditing() {
    this.dropBlock();
    this.draft?.release(); this.draft = null; this.base = null;
    this.conflict = null; this.changedOnDisk = false; this.pending = null;
  }

  // The file changed on disk while editing: follow it when nothing is unsaved, else say so.
  diskChanged(text) {
    if (text === this.base) { this.changedOnDisk = false; return; }
    if (text === null || text.includes("\0")) { this.changedOnDisk = true; return; }
    if (this.dirty()) { this.changedOnDisk = text !== this.draft.value(); return; }
    this.dropBlock();
    this.base = text; this.draft.set_value(text); this.show(text); this.changedOnDisk = false;
  }

  // A second after the last keystroke; paused while a conflict waits for an answer.
  autosave(cx) {
    const at = this.changedAt = Date.now(), file = this.file;
    cx.timer.after(1000, (cx) => {
      if (this.changedAt === at && this.file === file && this.dirty() && !this.conflict) { this.save(cx); cx.notify(); }
    });
  }

  // Writes only over what the edit started from (or, for Overwrite, what's on disk now).
  save(cx, overwrite = false) {
    if (!this.draft || this.saving) return;
    const file = this.file, value = this.draft.value(), expected = overwrite ? this.conflict.disk : this.base;
    this.saving = true;
    cx.spawn(async (cx) => {
      try {
        await writeTextFile(file, value, expected);
        if (this.file === file) this.saved(value);
      } catch {
        const disk = await readTextFile(file).catch(() => undefined);
        if (this.file !== file) return;
        if (disk === value) this.saved(value);
        else if (disk === undefined) notify({ title: "Can't save", body: basename(file), level: "error" });
        else this.conflict = { disk };
      } finally {
        this.saving = false;
        if (this.file === file) {
          if (this.pending && !this.dirty()) this.openPending(cx);
          else if (this.dirty() && !this.conflict) this.autosave(cx); // typed on while it saved
        }
        cx.notify();
      }
    });
  }

  saved(value) {
    this.base = value; this.conflict = null; this.changedOnDisk = false; this.savedOnce = true;
    this.show(value);
  }

  openPending(cx) {
    const p = this.pending;
    this.pending = null;
    if (p.back) this.history.pop();
    if (p.diff) this.openDiff(p.diff, cx, p.remember);
    else this.open(p.file, p.on, cx, p.remember);
  }

  // Takes what's on disk now, dropping the unsaved edits.
  reload(cx) {
    cx.spawn(async (cx) => {
      const disk = await readTextFile(this.file).catch(() => null);
      if (disk === null) { notify({ title: "This file is no longer there", body: basename(this.file), level: "warning" }); cx.notify(); return; }
      this.base = disk; this.draft.set_value(disk); this.show(disk);
      this.conflict = null; this.changedOnDisk = false;
      if (this.pending) this.openPending(cx);
      cx.notify();
    });
  }

  // ---- editing in the preview ----

  previewEditable() { return Boolean(this.draft) && this.kind === "markdown" && this.preview && this.draft.value().length <= LONG; }

  // The markdown the preview shows now, or null when it shows none.
  previewText() {
    if (this.kind !== "markdown" || !this.preview) return null;
    return this.draft ? this.draft.value() : this.text;
  }

  // This file's long-note pieces (perhaps from a moment ago, while newer ones are prepared), or null.
  longPieces() { return this.long?.file === this.file ? this.long.pieces : null; }

  // A long note's pieces are prepared in a task (no time limit there), started from render; until
  // they're ready the preview keeps showing the pieces it had.
  prepareLong(cx) {
    const text = this.previewText();
    if (text === null || text.length <= LONG || this.long?.text === text || this.longPending === text) return;
    this.longPending = text;
    cx.spawn(async (cx) => {
      // A task's first part runs inside the render that started it: wait a turn before working.
      await cx.sleep(0);
      if (this.longPending !== text) return;
      const pieces = inPieces(preparedBlocks(text, false).list, 8000);
      if (this.longPending !== text) return;
      this.long = { file: this.file, text, pieces }; this.longPending = null;
      this.found = null; this.jumped = null; this.reveal();
      cx.notify();
    });
  }

  // The source's blocks, each prepared to draw, and where its markdown starts in them all joined
  // (what find searches).
  // An editable page also gets each block's task rows (taskRows), to draw boxes that can be clicked.
  // Kept between renders, and each block by its source, so typing in a long note is quick.
  previewBlocks(text) {
    if (text.length > LONG) return this.longPieces() ?? [];
    const editable = this.previewEditable();
    if (this.blockCache?.text === text && this.blockCache.editable === editable) return this.blockCache.list;
    const { list, cache } = preparedBlocks(text, editable, this.blockCache?.cache);
    this.blockCache = { text, editable, list, cache };
    return list;
  }

  // The whole page prepared as one (a read-only preview), kept while the text is the same.
  preparedPage(text) {
    if (this.pageCache?.text !== text) this.pageCache = { text, md: prepareMarkdown(text) };
    return this.pageCache.md;
  }

  // A task's box clicked: `at` is where its "[" is in the source. Saved as typing is.
  toggle(at, cx) {
    const next = this.draft ? toggleTask(this.draft.value(), at) : null;
    if (next === null) return;
    this.draft.set_value(next);
    this.autosave(cx);
  }

  // A double-click on a block: it is edited, with the cursor at the end of the line pressed (from
  // how far down the block the press was).
  editBlockAt(block, e, cx) {
    const lines = this.draft.value().slice(block.a, block.b).replace(/\s+$/, "").split("\n");
    const y = e.local_position?.y, h = e.bounds?.height;
    const i = y >= 0 && h > 0 ? Math.min(lines.length - 1, Math.floor((y / h) * lines.length)) : 0;
    const at = block.a + lines.slice(0, i + 1).join("\n").length;
    this.startBlock(at, at, cx);
  }

  // The block holding source offset `from` becomes a field with its markdown (without its blank
  // lines); [from, to) is selected in it. Typing there changes the draft as it goes.
  startBlock(from, to, cx) {
    this.finishBlock(cx);
    const text = this.draft.value(), blocks = rawBlocks(text);
    const block = blocks.find(([a, b]) => from >= a && from < b) ?? blocks[blocks.length - 1];
    const a = block?.[0] ?? 0, content = block ? text.slice(block[0], block[1]).replace(/\s+$/, "") : "";
    const prefix = text.slice(0, a), suffix = text.slice(a + content.length);
    const state = TextareaState.new({ value: content });
    state.set_auto_grow(1, 40);
    state.on("change", (_e, cx) => {
      if (this.blockEdit?.state !== state) return;
      this.draft.set_value(prefix + state.value() + suffix);
      this.autosave(cx); cx.notify();
    });
    // The press that started it may move the keyboard on as it ends: a blur straight away doesn't count.
    const started = Date.now();
    state.on("blur", (_e, cx) => { if (this.blockEdit?.state === state && Date.now() - started > 300) { this.finishBlock(cx); cx.notify(); } });
    this.blockEdit = { state, a, prefix, suffix };
    state.focus();
    const at = (n) => Math.max(0, Math.min(content.length, n - a));
    state.set_selected_range({ start: at(from), end: at(to ?? from) });
    cx?.timer.after(50, () => { if (this.blockEdit?.state === state) state.focus(); });
  }

  // Back to the rendered page; a block left empty goes, with its blank line.
  finishBlock(cx) {
    const edit = this.blockEdit;
    if (!edit) return;
    this.blockEdit = null;
    if (this.draft && !edit.state.value().trim()) { this.draft.set_value(withoutBlock(edit.prefix, edit.suffix)); this.autosave(cx); }
    cx?.timer.after(1, () => edit.state.release());
  }

  // Ends a block's editing as the draft goes or follows the disk (its text is in the draft already).
  dropBlock() { this.blockEdit?.state.release(); this.blockEdit = null; }

  // [[Note]] or [[folder/Note]]: the first Note.md in the repo (else the file's folder),
  // preferring one whose path ends in the given folders.
  openWiki(target, cx) {
    const file = this.file, on = this.on, ext = /\.[a-z0-9]+$/i.test(target);
    const want = basename(ext ? target : `${target}.md`), suffix = "/" + (ext ? target : `${target}.md`);
    cx.spawn(async (cx) => {
      const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: dirname(file), on }).catch(() => null);
      const root = top?.code === 0 ? top.stdout.trim() : dirname(file);
      const r = await exec("find", [root, "-name", want, "-not", "-path", "*/.git/*", "-not", "-path", "*/node_modules/*"], { on }).catch(() => null);
      const hits = (r?.stdout ?? "").split("\n").filter(Boolean), hit = hits.find((h) => h.endsWith(suffix)) ?? hits[0];
      if (!hit) { notify({ title: `No note called ${target}`, level: "warning" }); return; }
      if (this.file === file) { this.go(hit, on, cx, true); cx.notify(); }
    });
  }

  link(url, cx) {
    if (url.startsWith("wiki:")) { this.openWiki(decodeURIComponent(url.slice(5)), cx); return; }
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !url.startsWith("file:")) { openExternally(url); return; }
    const path = decodeURIComponent(url.replace(/^file:\/\//, "").replace(/[#?].*$/, ""));
    if (!path) return; // an in-page anchor
    if (HTML.has(extension(path))) { openExternally(resolve(this.file, path)); return; }
    this.go(resolve(this.file, path), this.on, cx, true);
    cx.notify();
  }

  back(cx) {
    const prev = this.history[this.history.length - 1];
    if (!prev) return;
    if (this.dirty()) { this.pending = { file: prev.file, on: prev.on, diff: prev.diff, remember: false, back: true }; this.save(cx); cx.notify(); return; }
    this.history.pop();
    if (prev.diff) this.openDiff(prev.diff, cx, false);
    else this.open(prev.file, prev.on, cx, false);
    cx.notify();
  }

  // Unsaved edits are saved when the pane closes; if the file changed on disk meanwhile, they
  // go to data/viewer-unsaved/ instead.
  async close() {
    this.token = null; this.watch?.cancel();
    if (this.dirty() && !checking()) {
      if (!this.conflict && await writeTextFile(this.file, this.draft.value(), this.base).then(() => true, () => false)) { this.draft.release(); this.code?.release(); return; }
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const keep = `${appHome()}/data/viewer-unsaved/${stamp} ${basename(this.file)}`;
      await exec("mkdir", ["-p", `${appHome()}/data/viewer-unsaved`]).catch(() => {});
      await writeTextFile(keep, this.draft.value(), null).catch(() => {});
    }
    this.draft?.release(); this.code?.release(); this.findInput?.release(); this.diffScroll?.release(); this.previewScroll?.release();
  }

  // The summit-viewer's own keyboard focus: a mod only gets keys (its on_key_down, keys.json's
  // "mod:summit-viewer") while the focus is inside it. The code editor takes it when clicked; the
  // header, a rendered page, an image and a diff don't, so a press on them gives it to the viewer.
  grab() {
    return (_e, cx) => { if (!this.finding && !this.blockEdit) this.handle.focus(); };
  }

  // Selects this file in the Files panel (summit-files), as a Cmd-click on a path does (summit-file-link).
  // Files reveals it when it's inside the folder it shows. `follow`: an automatic one, which
  // leaves the panel as it is and says nothing when the file is elsewhere.
  locate(follow = false) {
    if (!this.file) return;
    if (!follow) showFilesPanel();
    setShared("summit-files.reveal", { file: this.file, on: this.on ?? null, at: Date.now(), from: "summit-viewer", follow });
    const file = this.file;
    this.testing.then((on) => on && exec("sh", ["-c", 'mkdir -p "$(dirname "$2")" && printf %s "$1" > "$2"', "state", JSON.stringify({ file }), `${appHome()}/data/smoke-state/reveal.json`]).catch(() => null));
  }

  // Follow in Files: the crosshair toggle, shared by every viewer and kept across restarts.
  following() { return this.hasFiles && shared("summit-viewer.follow") === true; }

  toggleFollow() {
    const on = !this.following();
    setShared("summit-viewer.follow", on);
    if (on) this.locate();
  }

  // After a file or diff opens: with Follow on, Files selects it too. Not while drawing.
  followed(cx) {
    if (this.following() && this.file && !checking()) cx.spawn(async () => this.locate(true));
  }

  // ---- find ----

  openFind(cx) {
    this.finishBlock(cx);
    this.finding = true;
    const v = this.findInput.value();
    this.findInput.focus();
    if (v) this.findInput.set_selected_range({ start: 0, end: v.length });
    this.jumped = null; this.reveal();
  }

  closeFind() {
    this.finding = false; this.jumped = null;
    (this.draft ?? null)?.focus?.();
  }

  setOpt(key) {
    this.findOpts = { ...this.findOpts, [key]: !this.findOpts[key] };
    try { localStorage.setItem("find", JSON.stringify(this.findOpts)); } catch { /* this session only */ }
    this.findAt = 0; this.jumped = null; this.reveal();
  }

  // What find searches now: "code" (the editor's text), "preview" (the rendered markdown's
  // source, as prepared), "diff" (its rows), or null where there's nothing to search.
  findMode() {
    if (this.kind === "diff") return this.rows ? "diff" : null;
    if (this.kind === "image" || (this.error && !this.draft)) return null;
    const rendered = (this.kind === "markdown" || this.kind === "html") && this.preview;
    if (rendered) return this.kind === "markdown" && (this.draft || this.text !== null) ? "preview" : null;
    return this.draft || this.code ? "code" : null;
  }

  // The matches, worked out again only when the text, the query or an option changed.
  matches() {
    if (!this.finding) return [];
    const mode = this.findMode(), query = this.findInput.value();
    let text = "";
    if (mode === "code") text = (this.draft ?? this.code).value();
    else if (mode === "preview") text = this.previewBlocks(this.draft ? this.draft.value() : this.text).map((b) => b.md).join("");
    else if (mode === "diff") text = this.rows.map((r) => r.text).join("\n");
    const key = JSON.stringify([mode, query, this.findOpts]) + text.length;
    if (this.found?.key === key && this.found.text === text) return this.found.list;
    let list = mode ? findIn(text, query, this.findOpts) : [];
    this.findError = !Array.isArray(list);
    if (this.findError) list = [];
    // A diff's matches by row: the row each starts in.
    if (mode === "diff") {
      const starts = [];
      let at = 0;
      for (const r of this.rows) { starts.push(at); at += r.text.length + 1; }
      list = list.map(([a, b]) => { let i = starts.length - 1; while (i > 0 && starts[i] > a) i--; return [a, b, i]; });
    }
    this.found = { key, text, list };
    if (this.findAt >= list.length) this.findAt = 0;
    return list;
  }

  step(dir, cx) {
    const list = this.matches();
    if (!list.length) return;
    this.findAt = (this.findAt + dir + list.length) % list.length;
    this.jumped = null; this.reveal(true);
  }

  // Shows the current match: selects it in the editor, or scrolls the diff to its row. Called
  // from events (typing, Enter, the arrows, a file loading), never while drawing: an editor's
  // selection can't change then. Once per match, so selecting by hand afterwards isn't undone.
  // `focus`: also give the editor the keyboard; it only draws its selection while it has it.
  reveal(focus = false) {
    if (!this.finding) return;
    const m = this.matches()[this.findAt];
    if (!m) return;
    const id = `${this.findMode()}:${this.findAt}:${m[0]}`;
    if (this.jumped === id && !focus) return;
    this.jumped = id;
    const mode = this.findMode();
    if (mode === "code") {
      const state = this.draft ?? this.code;
      state.set_selected_range({ start: m[0], end: m[1] });
      if (focus) state.focus();
    }
    else if (mode === "diff") this.diffScroll.scroll_to_item(m[2], "center");
    else if (mode === "preview") {
      const blocks = this.previewBlocks(this.draft ? this.draft.value() : this.text);
      const k = blocks.findIndex((b) => m[0] >= b.mdStart && m[0] < b.mdStart + b.md.length);
      if (k >= 0) this.previewScroll.scroll_to_item(k);
    }
  }

  findBar(t) {
    const list = this.matches(), mode = this.findMode(), query = this.findInput.value();
    const count = !mode ? "Nothing to search here"
      : !query ? "" : list.length ? `${this.findAt + 1} of ${list.length}${list.length >= 5000 ? "+" : ""}` : "0 results";
    const opt = (key, label, tip) => div().id(`find-${key}`).flex_none().h(24).px(6).flex().items_center().rounded(5).cursor_pointer()
      .text_size(12.5).font_semibold().tooltip(tip)
      .bg(this.findOpts[key] ? t.selected : t.surface).text_color(this.findOpts[key] ? t.foreground : t.dim)
      .hover((s) => s.text_color(t.foreground))
      .on_click((_e, cx) => { this.setOpt(key); cx.notify(); }).child(label);
    const nav = (id, label, tip, dir) => div().id(id).flex_none().size(24).flex().items_center().justify_center().rounded(5)
      .text_size(14).text_color(list.length ? t.muted : t.dim).tooltip(tip)
      .when(list.length > 0, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)))
      .on_click((_e, cx) => { this.step(dir, cx); cx.notify(); }).child(label);
    return h_flex().flex_none().h(38).pl(10).pr(6).gap(4).items_center().border_b(1).border_color(t.border).bg(t.surface)
      .on_key_down((e, cx) => {
        if (e.keystroke === "escape") { this.closeFind(); cx.stop_propagation(); cx.notify(); }
      })
      .child(svg("mods/workspace-chrome/search.svg").size(14).flex_none().text_color(t.dim))
      .child(div().id("find-field").flex_1().min_w(30).h(26).px(6).flex().items_center().cursor_text()
        .child(Input.new(this.findInput).w_full().text_size(13).text_color(this.findError || (query && mode && !list.length) ? t.ansi1 : t.foreground)))
      .child(opt("case", "Cc", "Match case"))
      .child(div().w(1).h(20).mx(6).flex_none().bg(t.border))
      .child(div().flex_shrink(1).min_w(0).truncate().text_size(12.5).text_color(t.dim).child(count))
      .child(nav("find-prev", "↑", "Previous (⇧Enter, ⇧⌘G)", -1))
      .child(nav("find-next", "↓", "Next (Enter, ⌘G)", 1))
      .child(div().id("find-close").flex_none().size(24).ml(4).flex().items_center().justify_center().rounded(5).cursor_pointer()
        .text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip("Close (Esc)")
        .on_click((_e, cx) => { this.closeFind(); cx.notify(); })
        .child(svg("mods/pane/close.svg").size(13)));
  }

  // ---- drawing ----

  rendered(id, text) {
    const area = v_flex().id(`${id}-scroll`).flex_1().min_w(0).min_h(0).overflow_y_scrollbar().px(24).py(16).on_mouse_down("left", this.grab())
      .when(window()?.platform === "macos", (el) => el.font_family(PROSE_FONT));
    if (this.kind !== "markdown") return area.child(TextView.html(id, text).selectable(true).on_link_click((url, cx) => this.link(url, cx)));
    const editable = this.previewEditable();
    const long = text.length > LONG;
    if (!editable && !this.finding && !long) return area.child(this.pageView(id, { md: this.preparedPage(text) }));
    if (long && !this.longPieces()) return area.child(div().text_color(theme().dim).child("Loading…"));
    // One view per block: find highlights its matches and scrolls to a block; an editable page
    // knows which block was double-clicked, and draws the one being edited as a field.
    const t = theme(), list = this.matches(), edit = editable ? this.blockEdit : null;
    const editEnd = edit ? edit.a + edit.state.value().length : -1, views = [];
    let placed = !edit;
    const field = () => { if (!placed) { placed = true; views.push(this.blockEditor(t)); } };
    this.previewBlocks(text).forEach((block, k) => {
      if (edit && block.a >= edit.a && block.a < editEnd) { field(); return; }
      if (edit && block.a >= editEnd) field();
      const a = block.mdStart, b = a + block.md.length, marks = [];
      list.forEach(([s, e], i) => {
        if (e <= a || s >= b) return;
        marks.push([Math.max(s, a) - a, Math.min(e, b) - a, i === this.findAt ? t.ansi3 + "cc" : t.ansi3 + "55"]);
      });
      views.push(this.pageView(`${id}-b${k}`, block, marks));
    });
    field();
    // Separate views lose the space markdown puts between blocks: put it back.
    return area.track_scroll(this.previewScroll).gap(12).children(views);
  }

  // One view of the page: a block of the source, as markdown (seg.md). In an
  // editable preview a double-click edits the block.
  pageView(id, seg, marks = []) {
    if (seg.rows && !this.finding && this.previewEditable()) return this.wrapBlock(id, seg, this.taskView(id, seg));
    let view = TextView.markdown(id, seg.md);
    for (const [s, e, color] of marks) view = view.highlight_range(s, e, color);
    view = view.selectable(true).on_link_click((url, cx) => this.link(url, cx));
    if (!this.previewEditable()) return view;
    return this.wrapBlock(id, seg, view);
  }

  // A block's view in an editable page: a double-click on it (not on a box) edits the block.
  wrapBlock(id, seg, view) {
    return div().id(`${id}-wrap`).w_full()
      .on_mouse_down("left", (e, cx) => {
        if (e.click_count !== 2 || Date.now() - (this.boxPressedAt ?? 0) < 400) return;
        this.editBlockAt(seg, e, cx); cx.stop_propagation(); cx.notify();
      })
      .child(view);
  }

  // A block with tasks: each task a row with its box, drawn here because TextView's own box doesn't
  // report clicks, and its text as markdown; what lies between them as markdown.
  taskView(id, seg) {
    const t = theme();
    const text = (key, md) => TextView.markdown(key, prepareMarkdown(md, { frontmatter: false })).selectable(true).on_link_click((url, cx) => this.link(url, cx));
    return v_flex().w_full().gap(4).children(seg.rows.map((r, i) => r.kind === "md" ? text(`${id}-r${i}`, r.text)
      : h_flex().w_full().items_start().gap(8).pl(r.level * 26)
        .child(this.taskBox(r, t))
        .child(div().flex_1().min_w(0).child(text(`${id}-r${i}`, r.text || " ")))));
  }

  // A box like TextView's (a rounded square; done: filled with the accent and a tick), a bit larger,
  // in a 24px target that lights up under the pointer.
  taskBox(r, t) {
    return div().id(`task-${r.at}`).flex_none().size(24).flex().items_center().justify_center().rounded(5).cursor_pointer()
      .hover((s) => s.bg(t.hover)).tooltip(r.checked ? "Mark as not done" : "Mark as done")
      .on_mouse_down("left", () => { this.boxPressedAt = Date.now(); })
      .on_click((_e, cx) => { this.toggle(r.at, cx); cx.notify(); })
      .child(div().size(17).rounded(4).flex().items_center().justify_center()
        .when(r.checked, (el) => el.bg(t.accent).child(svg("mods/summit-viewer/check.svg").size(12).text_color(t.accent_foreground)))
        .when(!r.checked, (el) => el.border(2).border_color(t.muted)));
  }

  // The field a block is edited in: its markdown, in the terminal's font.
  blockEditor(t) {
    return div().id("viewer-block").w_full().my(6).p(8).rounded(6).border(1).border_color(t.accent).bg(t.surface)
      .font_family(settings().font_family ?? "JetBrains Mono").text_size(13)
      .on_mouse_down_out((_e, cx) => { this.finishBlock(cx); cx.notify(); })
      .on_key_down((e, cx) => {
        if (e.keystroke !== "escape") return;
        this.finishBlock(cx); this.handle.focus(); cx.stop_propagation(); cx.notify();
      })
      .child(Textarea.new(this.blockEdit.state).w_full());
  }

  diffRow({ kind, number, text }, t, hit = null) {
    const mark = (el) => el.when(hit === "match", (e) => e.bg(t.ansi3 + "33")).when(hit === "current", (e) => e.bg(t.ansi3 + "88"));
    if (kind === "@") return mark(div().w_full().px(12).h(DIFF_ROW).flex_none().truncate().bg(t.raised).text_color(t.dim)).child(text);
    return mark(h_flex().w_full().h(DIFF_ROW).flex_none().gap(10).when(kind === "+", (e) => e.bg(t.ansi2 + "18")).when(kind === "-", (e) => e.bg(t.ansi1 + "18")))
      .child(div().w(40).flex_none().text_right().text_color(t.dim).child(number === undefined ? "" : String(number)))
      .child(div().w(10).flex_none().text_color(kind === "+" ? t.ansi2 : kind === "-" ? t.ansi1 : t.dim).child(kind === "+" || kind === "-" ? kind : ""))
      .child(div().flex_1().min_w(0).truncate().child(text));
  }

  diffBody(t) {
    const rows = this.rows;
    if (!rows) return div().p(16).text_color(t.dim).child("Loading diff…");
    // Rows with a find match, and the current one.
    const list = this.finding ? this.matches() : [], hits = new Map();
    for (const [, , row] of list) hits.set(row, "match");
    if (list[this.findAt]) hits.set(list[this.findAt][2], "current");
    return div().id("viewer-diff").flex_1().min_h(0).relative().on_mouse_down("left", this.grab()).font_family(settings().font_family ?? "JetBrains Mono").text_size(12)
      .child(div().id("viewer-diff-x").size_full().overflow_x_scrollbar()
        .child(div().w_full().min_w(this.diffWidth ?? 300).h_full().child(v_virtual_list("viewer-diff", rows.length, DIFF_ROW, (i) => String(i),
          (range) => rows.slice(range.start, range.end).map((r, k) => this.diffRow(r, t, hits.get(range.start + k) ?? null))).track_scroll(this.diffScroll).size_full())))
      .child(Scrollbar.vertical("viewer-diff").viewport_from_layout().absolute().inset_0());
  }

  body(t) {
    if (this.error && !this.draft) return div().p(16).text_color(t.dim).child(this.error);
    if (this.kind === "diff") return this.diffBody(t);
    if (this.kind === "image")
      return this.imagePath ? div().id("viewer-image").flex_1().min_h(0).p(16).overflow_hidden().on_mouse_down("left", this.grab()).child(image(this.imagePath).size_full())
        : div().p(16).text_color(t.dim).child("Loading…");
    // Editing shows one view at a time: the editor, or (markdown, HTML) the draft rendered.
    if (this.draft) {
      if (this.preview && (this.kind === "markdown" || this.kind === "html")) return this.rendered(`viewer-live-${this.file}`, this.draft.value());
      return Editor.new(this.draft).flex_1().min_w(0).min_h(0);
    }
    if (this.text === null) return div().p(16).text_color(t.dim).child("Loading…");
    // Read-only files follow the same mode: Preview renders, Edit shows the source.
    const rendered = (this.kind === "markdown" || this.kind === "html") && this.preview;
    if (!rendered) return this.code ? Editor.new(this.code).flex_1().min_h(0) : div().p(16).text_color(t.dim).child("Loading…");
    return this.rendered(`viewer-${this.file}`, this.text);
  }

  // A strip under the header when saving has stopped: the file changed on disk meanwhile.
  notice(t, button) {
    if (!this.conflict) return null;
    const next = this.pending?.file ?? this.pending?.diff?.path;
    const waiting = next ? ` Answer to open ${basename(next)}.` : "";
    return h_flex().flex_none().px(12).py(6).gap(8).items_center().border_b(1).border_color(t.border).bg(t.surface)
      .child(div().w(3).h(16).flex_none().rounded(2).bg(t.ansi1))
      .child(div().flex_1().min_w(0).text_size(12.5).child((this.conflict.disk === null ? "Not saved: the file was deleted meanwhile." : "Not saved: the file changed on disk meanwhile.") + waiting))
      .child(button("viewer-reload", "Reload (theirs)", (cx) => this.reload(cx)))
      .child(button("viewer-overwrite", "Overwrite (yours)", (cx) => this.save(cx, true), true));
  }

  // In a live test: the file shown, its kind, and for a diff how many rows are drawn (null while loading).
  // Called once the body is drawn: `preview` says a rendered page was drawn (a render that runs out
  // of script time never gets here).
  published(cx, preview) {
    if (!this.testingOn) return;
    const text = JSON.stringify({ file: this.file ?? null, kind: this.kind ?? null, rows: this.kind === "diff" ? this.rows?.length ?? null : null, error: this.error ?? null, preview });
    if (text === this.publishedText) return;
    this.publishedText = text;
    cx.timer.after(1, () => exec("sh", ["-c", 'mkdir -p "$(dirname "$2")" && printf %s "$1" > "$2"', "state", text, `${appHome()}/data/smoke-state/summit-viewer.json`]).catch(() => null));
  }

  render(cx) {
    nameOwnPanes(this, cx, "summit-viewer", "Viewer");
    this.takeRequest(cx);
    this.prepareLong(cx);
    // Typing in a block made the note long: its text is in the draft, the source editor takes over.
    if (this.blockEdit && !this.previewEditable()) this.dropBlock();
    const t = theme(), body = this.body(t);
    const button = (id, label, onClick, primary = false) => div().id(id).flex_none().px(8).py(2).rounded(6).cursor_pointer()
      .text_size(12).text_color(primary ? t.solid_foreground : t.muted).bg(primary ? t.solid : t.chrome).hover((s) => s.opacity(0.85))
      .on_click((_e, cx) => { onClick(cx); cx.notify(); }).child(label);
    const iconButton = (id, icon, tip, onClick) => div().id(id).flex_none().size(24).flex().items_center().justify_center().rounded(6).cursor_pointer()
      .text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip(tip)
      .on_click((_e, cx) => { onClick(cx); cx.notify(); }).child(svg(`mods/summit-viewer/${icon}`).size(14));
    const renderable = this.kind === "markdown" || this.kind === "html", editing = Boolean(this.draft), dirty = this.dirty();
    this.published(cx, renderable && this.preview && !((this.previewText()?.length ?? 0) > LONG && !this.longPieces()));
    const notice = editing ? this.notice(t, button) : null;

    return v_flex().id("summit-viewer").track_focus(this.handle).size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(14)
      .on_key_down((e, cx) => {
        if (e.keystroke === "cmd-f") { this.openFind(cx); cx.stop_propagation(); cx.notify(); }
        else if (e.keystroke === "escape" && this.finding) { this.closeFind(); cx.stop_propagation(); cx.notify(); }
        else if ((e.keystroke === "cmd-g" || e.keystroke === "cmd-shift-g") && this.finding) { this.step(e.keystroke === "cmd-g" ? 1 : -1, cx); cx.stop_propagation(); cx.notify(); }
        else if (e.keystroke === "cmd-s" && editing) { this.save(cx); cx.stop_propagation(); }
        else if (e.keystroke === "cmd-e" && renderable && (editing || (this.text !== null && !this.error))) { this.togglePreview(cx); cx.stop_propagation(); cx.notify(); }
      })
      .child(h_flex().id("viewer-header").h(36).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border).on_mouse_down("left", this.grab())
        // Follow in Files, on the far left: on, every file shown here is selected in Files too.
        .when(this.hasFiles, (el) => el.child(div().id("viewer-follow").flex_none().size(24).flex().items_center().justify_center().rounded(6).cursor_pointer()
          .when(this.following(), (el) => el.bg(t.selected).text_color(t.accent))
          .when(!this.following(), (el) => el.text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground)))
          .tooltip(this.following() ? "Following in Files: click to stop" : "Follow in Files: select each file shown here in the Files panel")
          .on_click((_e, cx) => { this.toggleFollow(); cx.notify(); }).child(svg("mods/summit-viewer/locate.svg").size(14))))
        .when(this.history.length > 0, (el) => el.child(button("viewer-back", "←", (cx) => this.back(cx))))
        .child(h_flex().flex_1().min_w(0).gap(6).items_center()
          // The name keeps its room (up to 60%); a diff's badge and title give way first.
          // A diff's name keeps up to 60% (its title gives way first); a file's name has the whole room.
          .child(div().min_w(0).flex_shrink_0().when(Boolean(this.diff), (el) => el.max_w("60%")).truncate().font_semibold().text_size(13).child(this.file ? basename(this.file) : "Viewer"))
          .when(Boolean(this.diff), (el) => el.child(div().flex_none().px(5).rounded(4).bg(t.raised).text_size(11).text_color(t.muted).child("Diff"))
            .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).tooltip(this.diff.title ?? "").child(this.diff.title ?? "")))
          .when(dirty, (el) => el.child(div().flex_none().text_size(12).text_color(t.ansi3).child("●"))))
        .when(editing, (el) => el
          .child(div().flex_none().text_size(12).text_color(this.conflict ? t.ansi1 : t.dim)
            .child(this.conflict ? "Not saved" : this.saving ? "Saving…" : dirty ? "Editing" : this.savedOnce ? "Saved" : ""))
          .when(renderable, (el) => el.child(button("viewer-swap", this.preview ? "Edit ⌘E" : "Preview ⌘E", (cx) => this.togglePreview(cx))
            .when(this.preview && this.kind === "markdown", (el) => el.tooltip(this.previewEditable()
              ? "Edit the source. In the preview: double-click a block to edit it"
              : "Edit the source (a note this long isn't edited in the preview)")))))
        .when(!editing && renderable && this.text !== null && !this.error, (el) => el.child(button("viewer-toggle", this.preview ? "Source ⌘E" : "Preview ⌘E", (cx) => this.togglePreview(cx))))
        // A diff's own file, in this pane (Back returns to the diff).
        .when(Boolean(this.diff) && !this.diff.untracked, (el) => el.child(button("viewer-file", "File", (cx) => this.go(this.file, this.on, cx, true))))
        // Finder: macOS only (open -R selects the file in a Finder window).
        // Icons, so the file's name keeps its room in a narrow pane.
        .when(Boolean(this.file) && !this.on && window()?.platform === "macos", (el) => el.child(iconButton("viewer-finder", "finder.svg", "Show in Finder", () => exec("open", ["-R", this.file]).catch(() => {}))))
        .when(Boolean(this.file) && !this.on, (el) => el.child(iconButton("viewer-open", "open.svg", "Open in its app", () => openExternally(this.file)))))
      .when(Boolean(notice), (el) => el.child(notice))
      .when(this.finding, (el) => el.child(this.findBar(t)))
      .child(body);
  }
}
