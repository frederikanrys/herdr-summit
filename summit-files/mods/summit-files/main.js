// Changed from Herdr's "files" mod (herdr.dev), Apache License 2.0: see LICENSE-herdr.txt. The changes are Summit's (MIT).
// A lazy file browser for the focused pane's folder, with bounded read-only previews.
// Clicking a file opens it in a viewer pane beside the terminals (mod summit-viewer, from the
// summit-viewer package, which Files needs: without it a notice says so and nothing opens), reusing
// the tab's viewer when there is one; HTML (in the browser), Office files, PDFs and other things only
// an app can show open in their macOS app. `summit-open <file>` asks the same through data/open/request.json.
// Names are colored by git status (folders by what changed inside), ignored files are dim, and a
// right-click opens the summit-files-menu popup: new file/folder, rename and delete (asked in the
// summit-files-dialog dialog), cut/copy/paste (shared "summit-files.clipboard"), reveal, terminal, copy
// path, ignore, history, trash. Cmd/Ctrl-click and Shift-click select several rows; a row (or the
// selection) dragged onto a terminal types its path there, onto a folder moves it there; files
// dropped from Finder are copied into the folder they land on.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, ScrollHandle } from "gpui-base";
import { spaces, panes, focused, exec, readTextFile, watchFolder, theme, settings, window, run, setShared, shared, openOverlay, appHome, notify, checking, props } from "herdr";
// Keep in step with EXTERNAL in mods/summit-viewer/bin/summit-open.
const EXTERNAL = new Set(["html", "htm", "pdf", "doc", "docx", "xls", "xlsx", "xlsm", "ppt", "pptx", "key", "pages", "numbers", "odt", "ods", "odp", "rtf",
  "woff", "woff2", "ttf", "otf", "zip", "gz", "tgz", "dmg", "mp3", "mp4", "mov", "wav", "m4a", "avi"]);
const extension = (name) => { const n = name.split(/[\\/]/).pop(); return n.includes(".") ? n.split(".").pop().toLowerCase() : ""; };

// null while a mod pane (the viewer) has the keyboard in the space the panel already shows: it
// has no folder, so the panel keeps showing where it was instead of jumping to the space's
// folder. In another space (`kept`: the space shown so far), it shows that space's: a terminal's
// in the same tab, an agent's first, else the space's own folder.
function location(keep = true, kept = undefined) {
  const space = spaces().find(s => s.active), f = focused();
  const pane = f?.pane ? panes().find(p => p.pane === f.pane) : null;
  if (keep && pane && pane.terminal === null) {
    if (kept === undefined || kept === space?.id) return null;
    const here = panes().filter(p => p.tab === pane.tab && p.terminal && p.cwd);
    const beside = here.find(p => p.program?.agent) ?? here[0];
    return { cwd: beside?.cwd || space?.folder, on: space?.machine ?? null, space: space?.id };
  }
  const on = f?.pane === null ? (f.terminal?.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  return { cwd: pane?.cwd || f?.cwd || space?.folder, on, space: space?.id };
}
const key = (kept) => { const l = location(true, kept); return l ? JSON.stringify(l) : null; };
// The space the panel shows now, from its context's key.
const spaceOf = (context) => { try { return JSON.parse(context?.key ?? "null")?.space; } catch { return undefined; } };
const LANG = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", toml: "yaml", jsonc: "json", svelte: "html", vue: "html" };
const PER_FOLDER = 500, TOTAL = 5000;

// One `git status` per repo, shared with the shipped Files and Changes panels (same VM, same key),
// as in Herdr's own files mod (0.1.20): slow scans wait longer before the next one, and no scan
// starts while the window isn't focused.
const scans = globalThis[Symbol.for("herdr.repoStatus.v2")] ??= new Map();
async function repoStatus(root, on, { after, visiting, urgent, allowInactive }, cx, current) {
  const repo = JSON.stringify([on, root]), now = Date.now();
  for (const [key, scan] of scans) {
    if (scan.pollAt <= now || (!scan.pollAt && scan.task.is_done())) scans.delete(key);
  }
  while (current()) {
    let scan = scans.get(repo);
    const pending = scan && !scan.pollAt && !scan.task.is_done();
    const reusable = scan?.status?.code === 0 && Date.now() < scan.pollAt
      && (scan.started >= after || (!urgent && Date.now() < scan.watchAt));
    if (!reusable && (!pending || (visiting && scan.started !== undefined && scan.started < after))) {
      if (!allowInactive && window()?.active === false) return null;
      const next = {};
      next.task = cx.spawn(async cx => {
        await cx.sleep(25);
        if (!allowInactive && window()?.active === false) return;
        next.started = Date.now();
        try {
          next.status = await exec("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all"], { cwd: root, on });
        } catch (error) {
          next.error = error;
        } finally {
          const finished = Date.now(), duration = finished - next.started;
          const delay = duration < 500 ? 0 : Math.min(60000, 5 * duration);
          next.watchAt = finished + delay;
          next.pollAt = finished + Math.max(10000, delay);
          if (next.status?.code !== 0 && scans.get(repo) === next) scans.delete(repo);
        }
      });
      scans.set(repo, next);
      scan = next;
    }
    while (current() && !scan.pollAt && !scan.task.is_done()) await cx.sleep(50);
    if (!current()) return null;
    if (!scan.pollAt) continue;
    return scan;
  }
  return null;
}

// Git decorations, as in Zed and VS Code: the name takes its status color, a folder the most
// urgent status of what changed inside it (conflict > modified/deleted > new), ignored ones dim.
const RANK = { conflict: 3, deleted: 2, modified: 2, added: 1, untracked: 1 };
const LETTER = { modified: "M", added: "A", untracked: "U", deleted: "D", conflict: "!" };
function statusOf(xy) {
  if (xy === "??") return "untracked";
  if (xy.includes("U") || xy === "AA" || xy === "DD") return "conflict";
  if (xy.includes("D")) return "deleted";
  return xy[0] === "A" ? "added" : "modified";
}
const statusColor = (t, s) => s === "conflict" || s === "deleted" ? t.ansi1 : s === "modified" ? t.ansi3 : t.ansi2;

// Icons in icons/, by file name first, then extension.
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
function iconFor(name, dir, open) {
  if (dir) return open ? "folder-open" : "folder";
  const lower = name.toLowerCase();
  if (lower.startsWith(".git")) return "git";
  if (lower.startsWith("readme")) return "book";
  if (lower.endsWith("-lock.json") || lower.endsWith("-lock.yaml")) return "lock";
  const icon = ICON_EXT[extension(name)];
  if (icon) return icon;
  if (lower.startsWith(".env") || /^\..*rc$/.test(lower) || lower === "dockerfile" || lower === "makefile") return "config";
  return "file";
}

// Runs where the files are: appends a line to an ignore file unless it's there already.
const APPEND_LINE = 'f=$1; p=$2; mkdir -p "$(dirname "$f")"; if [ -f "$f" ] && grep -qxF -- "$p" "$f"; then echo present; exit 0; fi; ' +
  'if [ -s "$f" ] && [ -n "$(tail -c1 "$f")" ]; then printf "\\n" >> "$f"; fi; printf "%s\\n" "$p" >> "$f"';
// Copies or moves $1 into folder $2 ($3: copy | cut), never over something: "name copy.ext",
// "name copy 2.ext", ... Prints where it went.
const PASTE = 'src=$1; dir=$2; name=${src##*/}; base=$name; ext=""; ' +
  'if [ ! -d "$src" ]; then case "$name" in ?*.*) base=${name%.*}; ext=.${name##*.};; esac; fi; ' +
  'dest=$dir/$name; n=1; while [ -e "$dest" ] || [ -L "$dest" ]; do if [ $n -eq 1 ]; then dest="$dir/$base copy$ext"; else dest="$dir/$base copy $n$ext"; fi; n=$((n+1)); done; ' +
  'if [ "$3" = cut ]; then mv -n -- "$src" "$dest"; else cp -Rp -- "$src" "$dest"; fi && printf %s "$dest"';
// The Viewer (summit-viewer) is a package of its own: asked each time a file opens, so installing it
// while Herdr runs is enough. A missing file reads as empty, not as an error: only content counts.
const viewerInstalled = () => readTextFile(`${appHome()}/mods/summit-viewer/mod.json`).then(t => Boolean(t), () => false);
const parentOf = (p) => p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
const failed = (title, r) => notify({ title, body: (r?.stderr || r?.stdout || "").trim().split("\n")[0] || undefined, level: "error" });

async function directory(path, on) {
  const windowsDirectory = async () => {
    // Windows PowerShell otherwise uses the console code page; exec decodes UTF-8.
    // Links keep directory attributes even when dangling; check their target.
    // Other reparse points (OneDrive's folders) have no LinkType and are folders.
    // PowerShell reads curly single quotes as quotes too, so they're doubled like '.
    const r = await exec("powershell", ["-NoProfile", "-Command", "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); & { param($p) @(Get-ChildItem -LiteralPath $p -Force -ErrorAction Stop | Where-Object Name -ne '.git' | Select-Object -First 501 | ForEach-Object { @{ name=$_.Name; dir=($_.PSIsContainer -and (-not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -or -not $_.LinkType -or ($_.Target -and [IO.Directory]::Exists(([IO.Path]::Combine([IO.Path]::GetDirectoryName($_.FullName), $_.Target[0])))))) } }) | ConvertTo-Json -Compress } '" + path.replace(/['‘’‚‛]/g, "$&$&") + "'"], { on });
    if (r.code !== 0) throw new Error(r.stderr || "Cannot list this folder");
    const result = JSON.parse(r.stdout || "[]");
    return Array.isArray(result) ? result : [result];
  };
  if (!on && window()?.platform === "windows" && !settings()?.wsl) return windowsDirectory();
  const script = 'n=0; for p in "$1"/* "$1"/.[!.]* "$1"/..?*; do [ -e "$p" ] || [ -L "$p" ] || continue; name=${p##*/}; [ "$name" = .git ] && continue; if [ -d "$p" ]; then kind=d; else kind=f; fi; printf "%s\\0%s\\0" "$kind" "$name"; n=$((n+1)); [ "$n" -gt 500 ] && break; done; test -d "$1"';
  let r;
  try { r = await exec("sh", ["-c", script, "files", path], { on }); }
  catch (e) {
    if (on && String(e).includes("cannot start sh: program not found")) return windowsDirectory();
    throw e;
  }
  if (r.code !== 0) throw new Error(r.stderr || "Cannot list this folder");
  const fields = r.stdout.split("\0"), out = [];
  for (let i = 0; i + 1 < fields.length; i += 2) out.push({ name: fields[i + 1], dir: fields[i] === "d" });
  return out;
}

export default class Files extends View {
  init(_props, cx) {
    this.saved = new Map();
    // Selected rows (relative paths) and the row a Shift-click extends from; `order` is the rows as drawn.
    this.sel = new Set(); this.anchor = null; this.order = [];
    // Dragging rows inside the panel to move them: press (where and which row), drag (rows carried), over (row index under the pointer).
    this.press = null; this.drag = null; this.over = null;
    this.entries = new Map(); this.folders = new Set(); this.pending = new Set(); this.clearGit();
    // Dotfiles and dot-folders shown or hidden (the eye in the header), kept in this copy's storage.
    try { this.showHidden = localStorage.getItem("showHidden") !== "0"; } catch { this.showHidden = true; }
    // Names this copy in the menu's shared messages ("summit-files.menu", "summit-files.choice").
    this.id = Math.random().toString(36).slice(2);
    // A file shown from elsewhere (the terminal menu's Open: shared "summit-files.reveal"):
    // its folders open, its row is highlighted and scrolled into view.
    this.scroll = ScrollHandle.new();
    this.revealAt = shared("summit-files.reveal")?.at ?? null;
    this.revealed = null; this.revealIndex = null; this.scrollPending = false;
    this.refresh(cx);
    cx.timer.every(500, cx => this.refreshIfDue(cx));
    if (!checking()) this.listen(cx);
  }

  // Polls every 10 s (longer after slow scans) and follows the folder watch, only while the window
  // is focused; changes made while it wasn't are caught up when it is again.
  refreshIfDue(cx) {
    const active = window()?.active !== false;
    const refocused = active && this.windowActive === false;
    this.windowActive = active;
    if (!this.context) return;
    if (refocused && (this.dirtyAt || !this.watched)) this.catchUp = true;
    if (!active || this.loading) return;
    const now = Date.now();
    if (this.catchUp || (this.dirtyAt && now >= this.watchAt) || now >= this.pollAt) this.refresh(cx, false);
  }

  watch(root, cx) {
    if (this.on || this.watched === root) return;
    this.watched = root;
    const context = this.context;
    cx.spawn(async cx => {
      try {
        while (this.context === context) {
          const paths = await watchFolder(root);
          if (paths.length && this.current(context)) { this.dirtyAt = Date.now() + 1; this.refreshIfDue(cx); }
        }
      }
      catch { if (this.context === context) this.watched = null; }
    });
  }

  current(context) {
    const k = key(spaceOf(this.context));
    return this.context === context && (k === null || k === context.key);
  }

  clearGit() { this.git = null; this.marks = {}; this.dirMarks = {}; this.ignored = new Set(); }

  // Status, folder roll-up and ignored paths, keyed relative to the shown folder (which may sit
  // anywhere inside the repo): porcelain paths are the repo's, so the folder's prefix comes off.
  // Null when no scan could run (the window isn't focused): the old marks stay.
  async loadGit(cwd, on, request, cx, context) {
    const out = { git: null, marks: {}, dirMarks: {}, ignored: new Set(), scan: null };
    const top = await exec("git", ["rev-parse", "--show-toplevel", "--show-prefix"], { cwd, on }).catch(() => null);
    if (top?.code !== 0) return out;
    const [dir, prefix = ""] = top.stdout.split("\n");
    out.git = { top: dir, prefix };
    // Writes nothing under .git (index lock, fsmonitor cookie): the folder watch would refresh again.
    const scan = await repoStatus(dir, on, request, cx, () => this.context === context);
    if (!scan) return null;
    out.scan = scan;
    const status = scan.status;
    if (status?.code === 0) for (const entry of status.stdout.split("\0").filter(Boolean).slice(0, TOTAL)) {
      const full = entry.slice(3);
      if (!full.startsWith(prefix)) continue;
      const path = full.slice(prefix.length), s = statusOf(entry.slice(0, 2));
      out.marks[path] = s;
      for (let d = path.slice(0, Math.max(0, path.lastIndexOf("/"))); d; d = d.slice(0, Math.max(0, d.lastIndexOf("/"))))
        if (!out.dirMarks[d] || RANK[s] > RANK[out.dirMarks[d]]) out.dirMarks[d] = s;
    }
    // Ignored folders come as one "dir/" line, not their contents. Listed again only after a new scan.
    if (this.ignoredFor === scan.started) { out.ignored = this.ignored; return out; }
    out.ignoredFor = scan.started;
    const ignored = await exec("git", ["--no-optional-locks", "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { cwd, on }).catch(() => null);
    if (ignored?.code === 0) for (const p of ignored.stdout.split("\0").filter(Boolean).slice(0, TOTAL)) out.ignored.add(p.replace(/\/$/, ""));
    return out;
  }

  // The right-click menu (mod summit-files-menu): this copy decides what it offers, the menu hands the
  // pick back through shared "summit-files.choice" with this copy's id, and act() runs it.
  menu(path, dir) {
    const abs = path ? `${this.root}/${path}` : this.root, local = !this.on;
    const clip = shared("summit-files.clipboard"), canPaste = Boolean(clip) && (clip.on ?? null) === (this.on ?? null);
    const raw = [
      ["New File…", "new-file"], ["New Folder…", "new-folder"],
      "-", ...(local ? [["Reveal in Finder", "reveal"], ["Open in Default App", "open"]] : []), ["Open in Terminal", "terminal"],
      "-", ...(path ? [["Cut", "cut"], ["Copy", "copy"]] : []), canPaste ? [`Paste “${clip.name}”`, "paste"] : ["Paste", "paste", true],
      "-", ["Copy Path", "copy-path"], ["Copy Relative Path", "copy-relative"],
      ...(this.git ? ["-", ...(path ? [["Add to .gitignore", "gitignore"], ["Add to .git/info/exclude", "exclude"]] : []), ["View History", "history"]] : []),
      ...(path ? ["-", ["Rename…", "rename"], ...(local ? [["Move to Trash", "trash"]] : []), ["Delete…", "delete"]] : []),
      "-", ["Collapse All", "collapse"],
    ];
    // No separator first, last or twice in a row.
    const items = raw.filter((it, i) => it !== "-" || (i > 0 && i < raw.length - 1 && raw[i + 1] !== "-"));
    const seps = items.filter(i => i === "-").length;
    setShared("summit-files.menu", { panel: this.id, abs });
    openOverlay({ mod: "summit-files-menu", kind: "popup", width: 230, height: (items.length - seps) * 28 + seps * 9 + 12,
      props: { items, target: { panel: this.id, abs, path, dir } } });
  }

  async act(c, cx) {
    const { abs, path, dir } = c, on = this.on, root = this.root, name = abs.split("/").pop();
    const folder = dir ? abs : abs.slice(0, abs.lastIndexOf("/")) || "/";
    const copy = async (text) => {
      const r = await exec("sh", ["-c", 'printf %s "$1" | pbcopy', "copy", text]);
      if (r.code === 0) notify({ title: "Copied", body: text, level: "success", timeout: 2000 }); else failed("Can't copy", r);
    };
    switch (c.action) {
      case "reveal": case "open": {
        const r = await exec("open", c.action === "reveal" ? ["-R", abs] : [abs]);
        if (r.code !== 0) failed(`Can't open ${name}`, r);
        return;
      }
      case "terminal": run("terminal.open", { folder, place: "down" }); return;
      case "copy-path": return copy(abs);
      case "copy-relative": return copy(path || ".");
      // A file's or a folder's history opens in its own window (mod summit-file-history; one at a time,
      // a new one replaces it).
      case "history":
        setShared("summit-file-history.target", { file: abs, dir: Boolean(dir), on: on ?? null, at: Date.now() });
        openOverlay({ mod: "summit-file-history", kind: "window", key: "summit-file-history", width: 900, height: 640 });
        return;
      case "gitignore": case "exclude": {
        if (!this.git || !path) return;
        const label = c.action === "exclude" ? ".git/info/exclude" : ".gitignore";
        const pattern = "/" + (this.git.prefix + path).replace(/[\\*?[\]!#]/g, "\\$&") + (dir ? "/" : "");
        let file = `${this.git.top}/.gitignore`;
        if (c.action === "exclude") {
          const r = await exec("git", ["rev-parse", "--path-format=absolute", "--git-path", "info/exclude"], { cwd: root, on });
          if (r.code !== 0) return failed(`Can't find ${label}`, r);
          file = r.stdout.trim();
        }
        const r = await exec("sh", ["-c", APPEND_LINE, "append", file, pattern], { cwd: root, on });
        if (r.code !== 0) return failed(`Can't add to ${label}`, r);
        const tracked = (await exec("git", ["ls-files", "--error-unmatch", "--", path], { cwd: root, on }).catch(() => null))?.code === 0;
        notify({ title: r.stdout.trim() === "present" ? `Already in ${label}` : `Added to ${label}`,
          body: tracked ? `${pattern} · still tracked: git keeps following it until you run git rm --cached` : pattern,
          level: tracked ? "warning" : "success" });
        this.refresh(cx);
        return;
      }
      case "trash": {
        const r = await exec("trash", [abs]);
        if (r.code !== 0) return failed(`Can't move ${name} to the Trash`, r);
        notify({ title: "Moved to Trash", body: name, level: "success", timeout: 3000 });
        this.refresh(cx);
        return;
      }
      case "collapse":
        for (const f of this.folders) this.entries.delete(f);
        this.folders = new Set();
        return;
      case "new-file": case "new-folder": case "rename": case "delete": this.ask(c); return;
      case "cut": case "copy":
        setShared("summit-files.clipboard", { mode: c.action, abs, name, on: on ?? null, at: Date.now() });
        return;
      case "paste": return this.paste(c, cx);
      // What the dialog (mod summit-files-dialog) hands back.
      case "create-file": case "create-folder": {
        const folder = dir ? abs : parentOf(abs), folderRel = dir ? path : parentOf(path);
        const r = await this.sh(c.action === "create-file"
          ? 'mkdir -p -- "$(dirname -- "$1")" && set -C && : > "$1"'
          : 'if [ -e "$1" ]; then echo "Something with that name is already there" >&2; exit 3; fi; mkdir -p -- "$1"', [`${folder}/${c.name}`]);
        if (r.code !== 0) return failed(`Can't create ${c.name}`, r);
        const rel = folderRel ? `${folderRel}/${c.name}` : c.name;
        this.expand(parentOf(rel), cx);
        this.refresh(cx);
        return;
      }
      case "do-rename": {
        if (!path) return;
        const dest = `${parentOf(abs)}/${c.name}`, rel = parentOf(path) ? `${parentOf(path)}/${c.name}` : c.name;
        // A change of case only is the same name to macOS: no "already there" check then.
        const r = await this.sh(c.name.toLowerCase() === name.toLowerCase() ? 'mv -- "$1" "$2"'
          : 'if [ -e "$2" ] || [ -L "$2" ]; then echo "Something with that name is already there" >&2; exit 3; fi; mv -n -- "$1" "$2"', [abs, dest]);
        if (r.code !== 0) return failed(`Can't rename ${name}`, r);
        this.moved(path, rel);
        const clip = shared("summit-files.clipboard");
        if (clip?.abs === abs) setShared("summit-files.clipboard", { ...clip, abs: dest, name: c.name });
        this.refresh(cx);
        return;
      }
      case "do-delete": {
        if (!path) return;
        const r = await this.sh('rm -rf -- "$1"', [abs]);
        if (r.code !== 0) return failed(`Can't delete ${name}`, r);
        this.moved(path, null);
        const clip = shared("summit-files.clipboard");
        if (clip && (clip.abs === abs || clip.abs.startsWith(abs + "/"))) setShared("summit-files.clipboard", null);
        notify({ title: "Deleted", body: name, level: "success", timeout: 3000 });
        this.refresh(cx);
        return;
      }
    }
  }

  sh(script, args) { return exec("sh", ["-c", script, "files", ...args], { on: this.on }); }

  // New file, New folder, Rename, Delete ask first: a dialog that hands back create-file,
  // create-folder, do-rename or do-delete with the name typed.
  ask(c) {
    const name = c.abs.split("/").pop(), where = (c.dir ? c.abs : parentOf(c.abs)).split("/").pop();
    const [title, value] = { "new-file": [`New file in ${where}`, ""], "new-folder": [`New folder in ${where}`, ""],
      rename: [`Rename ${name}`, name], delete: [`Delete ${name}?`, name] }[c.action];
    openOverlay({ mod: "summit-files-dialog", kind: "dialog", width: 440, height: c.action === "delete" ? 200 : 214,
      props: { mode: c.action, title, value, dir: c.dir, target: { panel: this.id, abs: c.abs, path: c.path, dir: c.dir } } });
  }

  async paste(c, cx) {
    const clip = shared("summit-files.clipboard");
    if (!clip || (clip.on ?? null) !== (this.on ?? null)) return;
    const folder = c.dir ? c.abs : parentOf(c.abs), folderRel = c.dir ? c.path : parentOf(c.path);
    if (clip.mode === "cut" && parentOf(clip.abs) === folder) { setShared("summit-files.clipboard", null); return; }
    if (folder === clip.abs || folder.startsWith(clip.abs + "/")) {
      notify({ title: "Can't paste a folder into itself", body: clip.name, level: "warning" });
      return;
    }
    const r = await this.sh(PASTE, [clip.abs, folder, clip.mode]);
    if (r.code !== 0) return failed(`Can't paste ${clip.name}`, r);
    if (clip.mode === "cut") {
      setShared("summit-files.clipboard", null);
      if (clip.abs.startsWith(this.root + "/")) this.moved(clip.abs.slice(this.root.length + 1), null);
    }
    this.expand(folderRel, cx);
    this.refresh(cx);
  }

  // Files and folders dropped from Finder or the desktop are copied into the folder they're
  // dropped on (a file row: its folder; empty space: the shown folder), never over something:
  // "name copy.ext" as Paste does. The originals stay where they were.
  dropped(paths, folderRel, cx) {
    if (!this.root || !paths?.length) return;
    if (this.on) { notify({ title: "Can't drop here", body: `Dropping files works for folders on this Mac; this one is on ${this.on}.`, level: "warning" }); return; }
    const folder = folderRel ? `${this.root}/${folderRel}` : this.root;
    // Rows dragged from this panel are moved; files from outside are copied.
    const inside = (p) => p.startsWith(this.root + "/");
    const internal = paths.filter(inside);
    if (internal.length) {
      cx.spawn(async (cx) => {
        let done = 0;
        for (const src of internal) {
          const name = src.split("/").pop();
          if (parentOf(src) === folder) continue;
          if (folder === src || folder.startsWith(src + "/")) { notify({ title: "Can't move a folder into itself", body: name, level: "warning" }); continue; }
          const r = await exec("sh", ["-c", PASTE, "files", src, folder, "cut"]).catch((e) => ({ code: 1, stderr: String(e) }));
          if (r.code === 0) { done++; this.moved(src.slice(this.root.length + 1), null); } else failed(`Can't move ${name}`, r);
        }
        this.sel = new Set(); this.anchor = null;
        if (done) {
          notify({ title: done === 1 ? `Moved ${internal[0].split("/").pop()}` : `Moved ${done} items`, body: `into ${folder.split("/").pop() || "/"}`, level: "success", timeout: 2500 });
          this.expand(folderRel, cx);
        }
        this.refresh(cx);
        cx.notify();
      });
      paths = paths.filter(p => !inside(p));
      if (!paths.length) return;
    }
    cx.spawn(async (cx) => {
      let done = 0;
      for (const src of paths) {
        if (folder === src || folder.startsWith(src + "/")) { notify({ title: "Can't copy a folder into itself", body: src.split("/").pop(), level: "warning" }); continue; }
        const r = await exec("sh", ["-c", PASTE, "files", src, folder, "copy"]).catch((e) => ({ code: 1, stderr: String(e) }));
        if (r.code === 0) done++; else failed(`Can't copy ${src.split("/").pop()}`, r);
      }
      if (done) {
        notify({ title: done === 1 ? `Copied ${paths[0].split("/").pop()}` : `Copied ${done} items`, body: `into ${folder.split("/").pop()}`, level: "success", timeout: 2500 });
        this.expand(folderRel, cx);
        this.refresh(cx);
      }
      cx.notify();
    });
  }

  // Opens a folder and the ones above it.
  expand(rel, cx) {
    let at = "";
    for (const part of rel ? rel.split("/") : []) {
      at = at ? `${at}/${part}` : part;
      if (!this.folders.has(at)) this.toggle(at, cx);
    }
  }

  // Keeps open folders open after a rename (to), or forgets them after a delete or move (null).
  moved(from, to) {
    const under = (p) => p === from || p.startsWith(from + "/");
    for (const k of [...this.entries.keys()]) if (k && under(k)) this.entries.delete(k);
    this.folders = new Set([...this.folders].flatMap(f => !under(f) ? [f] : to === null ? [] : [to + f.slice(from.length)]));
  }

  async loadFolder(path, context) {
    const { on, cwd: root } = context;
    const entries = await directory(path ? `${root}/${path}` : root, on);
    if (!this.current(context) || (path && !this.folders.has(path))) return;
    const used = [...this.entries.entries()].filter(([p]) => p !== path).reduce((n, [, e]) => n + e.length, 0);
    this.entries.set(path, entries.slice(0, Math.max(0, Math.min(PER_FOLDER, TOTAL - used))).sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name)));
    if (entries.length > PER_FOLDER || used + entries.length > TOTAL) this.limited = true;
  }

  // urgent (an action here, the default): a fresh git scan; false (poll or folder watch): a
  // recent shared one will do.
  refresh(cx, urgent = true) {
    const here = location(true, spaceOf(this.context)) ?? (this.context ? null : location(false)), next = here ? JSON.stringify(here) : this.context?.key ?? null;
    const { cwd, on } = here ?? this.context ?? {};
    if (next !== null && next !== this.context?.key) {
      if (this.context) this.saved.set(this.context.key, { folders: this.folders, file: this.file });
      const saved = this.saved.get(next);
      this.context = { key: next, cwd, on }; this.root = cwd; this.on = on; this.entries = new Map(); this.folders = new Set(saved?.folders);
      this.pending = new Set(); this.sel = new Set(); this.anchor = null; this.clearGit(); this.show(null); this.watched = null; this.error = null; this.limited = false;
      this.loading = false; this.again = false; this.dirtyAt = 0; this.lastStatus = undefined; this.ignoredFor = undefined;
      if (saved?.file) this.show(saved.file, cx);
      this.order = [];
      this.publish();
    }
    const visiting = next !== null && next !== this.lastKey;
    this.lastKey = next;
    const now = Date.now();
    if (!cwd) { this.pollAt = this.watchAt = now + 10000; this.catchUp = false; this.dirtyAt = 0; return; }
    if (this.loading) { if (urgent) this.again = true; return; }
    const context = this.context;
    if (this.catchUp && !this.dirtyAt) this.dirtyAt = now + 1;
    const request = {
      after: visiting || urgent ? now + 1 : this.dirtyAt || (this.lastStatus ?? -1) + 1,
      visiting, urgent: visiting || urgent || this.catchUp, allowInactive: visiting || urgent,
    };
    this.catchUp = false;
    this.pollAt = this.watchAt = now + 10000;
    const dirtyAtListing = this.dirtyAt;
    this.loading = true;
    this.limited = false;
    cx.spawn(async cx => {
      try {
        for (const path of ["", ...this.folders]) {
          if (!this.current(context)) return;
          // An open folder that's gone (renamed, deleted, moved) closes instead of failing the tree.
          try { await this.loadFolder(path, context); }
          catch (e) { if (!path) throw e; this.folders.delete(path); this.entries.delete(path); }
        }
        this.watch(cwd, cx);
        const git = await this.loadGit(cwd, on, request, cx, context);
        if (!this.current(context)) return;
        this.error = null;
        if (!git) return;
        let covered = dirtyAtListing;
        const { scan, ...rest } = git;
        if (scan) {
          this.lastStatus = scan.started; this.pollAt = scan.pollAt; this.watchAt = scan.watchAt;
          covered = Math.min(dirtyAtListing, scan.started);
          if (request.urgent && request.after > scan.started) this.catchUp = true;
        } else this.watchAt = Date.now();
        if (this.dirtyAt <= covered) this.dirtyAt = 0;
        Object.assign(this, rest);
      } catch (e) { if (this.current(context)) this.error = String(e); }
      finally {
        if (this.context === context) {
          this.loading = false;
          if (this.again) { this.again = false; this.refresh(cx); }
          // After an action from data/open/action.json: published by the frame that draws the new listing.
          else if (this.publishAfter) { this.publishAfter = false; this.publishDue = true; }
        }
        cx.notify();
      }
    });
  }

  toggle(path, cx) {
    if (this.folders.has(path)) {
      for (const folder of [...this.folders]) if (folder === path || folder.startsWith(path + "/")) {
        this.folders.delete(folder);
        this.entries.delete(folder);
      }
    } else {
      this.folders.add(path);
      if (!this.entries.has(path) && !this.pending.has(path)) {
        const context = this.context;
        this.pending.add(path);
        cx.spawn(async cx => {
          try { await this.loadFolder(path, context); }
          catch (e) { if (this.current(context)) this.error = String(e); }
          finally { if (this.context === context) this.pending.delete(path); cx.notify(); }
        });
      }
    }
    cx.notify();
  }

  show(path, cx) {
    this.code?.release(); this.code = null; this.file = path; this.fileError = null;
    if (!path || !cx) return;
    const context = this.context, root = this.root, on = this.on;
    cx.spawn(async cx => {
      try {
        const text = await readTextFile(`${root}/${path}`, { on });
        if (this.file !== path || !this.current(context)) return;
        if (text === null) { this.fileError = "This file is no longer available"; return; }
        if (text.includes("\0")) { this.fileError = "Binary file · no text preview"; return; }
        const t = theme(), ext = path.includes(".") ? path.split(".").pop() : "txt";
        this.code = EditorState.new({ language: LANG[ext] ?? ext, readonly: true,
          value: text.length > 400000 ? text.slice(0, 400000) + "\n… (file truncated)" : text,
          font_family: settings().font_family, font_size: 12,
          syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6 } });
      } catch { if (this.file === path && this.current(context)) this.fileError = "Cannot preview this file (binary, too large, or unreadable)"; }
      finally { cx.notify(); }
    });
  }

  // Viewable files go to the tab's viewer pane (reused, else split in on the right);
  // the rest open in their macOS app.
  async openFile(file, on) {
    if (EXTERNAL.has(extension(file))) {
      if (on) { notify({ title: "Can't open here", body: `${file.split("/").pop()} is on ${on}; only files on this Mac open in their app.`, level: "warning" }); return; }
      exec("open", [file]).catch(() => notify({ title: "Can't open file", body: file, level: "error" }));
      return;
    }
    const tab = focused()?.tab ?? null;
    const existing = tab && panes().find(p => p.mod === "summit-viewer" && p.tab === tab);
    if (!existing && !(await viewerInstalled())) {
      notify({ title: "The Viewer isn't installed", body: `Files opens ${file.split("/").pop()} in the Viewer. Install the Viewer to open files here.`, level: "warning" });
      return;
    }
    if (existing) {
      setShared("summit-viewer.open", { tab, file, on, at: Date.now() });
      run("pane.focus", { pane: existing.pane });
    } else {
      run("pane.split", { direction: "right", mod: "summit-viewer", props: { file, on, tab } });
    }
  }

  // Requests from outside, as files in data/open/, each taken once by whoever renames it first, so
  // it runs once even with several copies of this panel (or the script's fallback):
  // - request.json {file, at}: summit-open opening a file, as a click on its row does.
  // - action.json {action, file, dir, at}: a right-click menu action on the row of that absolute path
  //   (copy, cut, paste, …; new-file, rename and the like with `name`, as the dialog hands them back).
  //   The live tests drive the menu through it, since a script can't click. The first copy takes it,
  //   and drops it unless the path is in the folder it shows. Only in a test: when the file
  //   data/smoke/summit-files.on is there (not empty) as the panel starts; then it also writes what
  //   it shows (publish).
  listen(cx) {
    const dir = `${appHome()}/data/open`;
    const take = async (name) => {
      const r = await exec("sh", ["-c", 'mkdir -p "$1" && mv "$1/$2.json" "$1/$2.taken.$3" 2>/dev/null && cat "$1/$2.taken.$3" && rm -f "$1/$2.taken.$3"', "claim", dir, name, this.id]).catch(() => null);
      if (!r || r.code !== 0 || !r.stdout.trim()) return null;
      try { const req = JSON.parse(r.stdout); return Date.now() - (req.at ?? 0) < 10000 ? req : null; } catch { return null; }
    };
    const claim = async (cx) => {
      const open = await take("request");
      if (open?.file) await this.openFile(open.file, null);
      const act = this.testing && this.root && !this.on ? await take("action") : null;
      if (act?.action && (act.file === this.root || act.file?.startsWith(this.root + "/"))) {
        const path = act.file === this.root ? "" : act.file.slice(this.root.length + 1);
        this.publishAfter = true;
        try { await this.act({ ...act, abs: act.file, path, dir: Boolean(act.dir) }, cx); } catch (e) { notify({ title: "That didn't work", body: String(e), level: "error" }); }
        if (!this.loading) this.publishDue = true;
        cx.notify();
      }
    };
    cx.spawn(async (cx) => {
      if (await readTextFile(`${appHome()}/data/smoke/summit-files.on`).catch(() => null)) { this.testing = true; this.publishDue = true; cx.notify(); }
      await claim(cx);
      for (;;) {
        try { await watchFolder(dir); } catch { return; } // the script falls back on its own
        await claim(cx);
      }
    });
  }

  // What the panel shows, for the live tests: data/smoke-state/summit-files.json (written straight to a
  // file: shared.json is saved in the background, too late for a test). Written when the folder
  // changes, when a reveal is drawn and after an action from data/open/action.json: rare, not per frame.
  publish() {
    if (checking() || !this.testing) return;
    const clip = shared("summit-files.clipboard");
    const state = { cwd: this.root ?? null, rows: this.order.map(r => r.path), selected: [...this.sel], revealed: this.revealed,
      clipboard: clip ? { mode: clip.mode, name: clip.name } : null, at: Date.now() };
    exec("sh", ["-c", 'mkdir -p "$(dirname "$2")" && printf %s "$1" > "$2"', "state", JSON.stringify(state), `${appHome()}/data/smoke-state/summit-files.json`]).catch(() => null);
  }

  rows(prefix, depth, out, t, hidden = false) {
    if (out.length >= TOTAL || depth > 40) return out;
    const menu = shared("summit-files.menu"), clip = shared("summit-files.clipboard");
    const cut = clip?.mode === "cut" && (clip.on ?? null) === (this.on ?? null) ? clip.abs : null;
    for (const entry of this.entries.get(prefix) ?? []) {
      if (out.length >= TOTAL) break;
      if (!this.showHidden && entry.name.startsWith(".")) continue;
      const path = prefix ? `${prefix}/${entry.name}` : entry.name, open = this.folders.has(path);
      const status = entry.dir ? this.dirMarks[path] : this.marks[path];
      const isCut = cut === `${this.root}/${path}`, dim = hidden || isCut || this.ignored.has(path);
      const selected = this.sel.has(path), target = this.drag && this.over === out.length;
      const active = (menu?.panel === this.id && menu.abs === `${this.root}/${path}`) || path === this.revealed;
      if (path === this.revealed) this.revealIndex = out.length;
      const index = out.length;
      this.order.push({ path, dir: entry.dir });
      out.push(h_flex().id(`file-${path}`).h(28).flex_none().pl(8 + depth * 18).pr(8).gap(7).items_center().rounded(7).cursor_pointer()
        .when(active || selected, el => el.bg(t.selected)).when(Boolean(target), el => el.bg(t.accent).text_color(t.accent_foreground)).hover(s => s.bg(t.hover))
        .on_click((e, cx) => {
          // A drag released on the row it started on is not a click.
          if (this.dragged) { this.dragged = false; return; }
          this.revealed = null;
          const m = e.modifiers;
          if (m.platform || m.control) {
            // Cmd/Ctrl-click adds or removes a row.
            if (!this.sel.delete(path)) this.sel.add(path);
            this.anchor = path; cx.notify(); return;
          }
          if (m.shift && this.anchor !== null) {
            const a = this.order.findIndex(r => r.path === this.anchor), b = this.order.findIndex(r => r.path === path);
            if (a >= 0 && b >= 0) {
              this.sel = new Set(this.order.slice(Math.min(a, b), Math.max(a, b) + 1).map(r => r.path));
              cx.notify(); return;
            }
          }
          this.sel = new Set([path]); this.anchor = path;
          entry.dir ? this.toggle(path, cx) : this.openFile(`${this.root}/${path}`, this.on);
          cx.notify();
        })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.menu(path, entry.dir); })
        // Drag a row onto a terminal to type its path there (for an agent); drop Finder files on it.
        .on_mouse_down("left", (e) => {
          this.dragged = false; this.drag = null; this.over = null;
          // A press on the icon is the native drag onto a terminal (drag_paths); the rest of the row moves.
          const z = settings().zoom || 1, x = e.local_position?.x, icon = (27 + depth * 18) * z;
          this.press = x !== undefined && x >= icon - 3 * z && x <= icon + 17 * z ? null : { path, x: e.position.x, y: e.position.y };
        })
        // Herdr 0.1.17 has no window-wide mouse events: rows report the pointer while it is over them.
        .on_mouse_move((e, cx) => {
          if (!this.press) return;
          cx.stop_propagation();
          if (!this.drag) {
            if (Math.hypot(e.position.x - this.press.x, e.position.y - this.press.y) < 6) return;
            const p = this.press.path;
            this.drag = this.sel.has(p) && this.sel.size > 1 ? [...this.sel] : [p];
          }
          if (this.over !== index) { this.over = index; cx.notify(); }
        })
        .on_mouse_up("left", (_e, cx) => {
          const drag = this.drag;
          this.press = null; this.drag = null; this.over = null;
          if (!drag) return;
          cx.stop_propagation();
          this.dragged = true;
          this.dropped(drag.map(p => `${this.root}/${p}`), entry.dir ? path : parentOf(path), cx);
          cx.notify();
        })
        .on_drop((e, cx) => { cx.stop_propagation(); this.dropped(e.paths, entry.dir ? path : parentOf(path), cx); })
        .child(entry.dir ? svg(`mods/summit-files/chevron-${open ? "down" : "right"}.svg`).size(12).flex_none().text_color(t.dim) : div().w(12).flex_none())
        .child(div().id(`grip-${path}`).flex_none()
          // The icon is the handle for dragging onto a terminal (types the path); the rest of the row moves it.
          .drag_paths(selected && this.sel.size > 1 ? [...this.sel].map(p => `${this.root}/${p}`) : [`${this.root}/${path}`], { on: this.on })
          .child(svg(`mods/summit-files/icons/${iconFor(entry.name, entry.dir, open)}.svg`).size(14).text_color(dim ? t.dim : t.muted)))
        .child(div().flex_1().min_w(0).truncate().text_color(status && !isCut ? statusColor(t, status) : dim ? t.dim : t.foreground).child(entry.name))
        .when(Boolean(status) && !entry.dir, el => el.child(div().text_size(11).text_color(statusColor(t, status)).child(LETTER[status]))));
      if (entry.dir && open) this.rows(path, depth + 1, out, t, dim);
    }
    return out;
  }

  render(cx) {
    const k = key(spaceOf(this.context));
    if (!this.context || (k !== null && k !== this.context.key)) this.refresh(cx);
    const choice = shared("summit-files.choice");
    if (choice?.panel === this.id && choice.at !== this.handled) {
      this.handled = choice.at;
      cx.spawn(async cx => {
        try { await this.act(choice, cx); } catch (e) { notify({ title: "That didn't work", body: String(e), level: "error" }); }
        cx.notify();
      });
    }
    const reveal = shared("summit-files.reveal");
    if (reveal && reveal.at !== this.revealAt && this.root) {
      this.revealAt = reveal.at;
      if ((reveal.on ?? null) === (this.on ?? null) && reveal.file.startsWith(`${this.root}/`)) {
        const rel = reveal.file.slice(this.root.length + 1);
        if (this.file) this.show(null);
        if (rel.split("/").some(part => part.startsWith("."))) this.showHidden = true;
        // The revealed file becomes the selection: a row picked earlier doesn't stay lit beside it.
        this.revealed = rel; this.scrollPending = true; this.sel = new Set([rel]); this.anchor = rel;
        // After this frame (a timer: an async task starts inside it): opening a folder asks for a
        // redraw, which can't happen while drawing, and that failure stopped the chain after the
        // first closed folder.
        cx.timer.after(1, (cx) => { this.expand(parentOf(rel), cx); cx.notify(); });
      } else if (reveal.from === "summit-viewer" && !reveal.follow) {
        // Asked for from the summit-viewer's Show in Files: say why nothing is selected.
        const body = `${reveal.file.split("/").pop()} isn't under ${this.root.split("/").pop()}, the folder Files shows now.`;
        cx.spawn(async () => notify({ title: "Not in this folder", body, level: "warning", timeout: 4000 }));
      }
    }
    const t = theme();
    this.revealIndex = null; this.order = [];
    const rows = this.file ? [] : this.rows("", 0, [], t);
    if (this.scrollPending && this.revealIndex !== null) { this.scroll.scroll_to_item(this.revealIndex); this.scrollPending = false; this.publishDue = true; }
    // The rows this frame draws (a timer: shared state can't be read for a write while drawing).
    if (this.publishDue) { this.publishDue = false; cx.timer.after(1, () => this.publish()); }
    // bare: no card of its own, for a layout that frames the panel itself (Herdr's sheet look).
    const bare = props()?.bare === true;
    return v_flex().id("files").size_full().min_h(0).overflow_hidden().text_color(t.foreground).text_size(13)
      .when(!bare, el => el.rounded(10).bg(t.background).border_1().border_color(t.border))
      .child(h_flex().h(bare ? 32 : 42).flex_none().px(14).gap(8).items_center()
        .when(bare, el => el.text_size(12.5))
        .when(!bare, el => el.border_b(1).border_color(t.border))
        .when(Boolean(this.file), el => el.child(div().id("files-back").w(20).cursor_pointer().text_color(t.muted).on_click((_e, cx) => { this.show(null); cx.notify(); }).child("←")))
        .child((bare ? div().font_medium() : div().font_semibold()).child("Files"))
        .child(div().flex_1().min_w(0).truncate().text_right().text_size(12).text_color(t.dim).child(this.file ?? this.root?.split(/[\\/]/).pop() ?? ""))
        .when(!this.file, el => el.child(h_flex().id("files-dotfiles").flex_none().h(22).px(6).gap(4).items_center().rounded(6).cursor_pointer()
          .bg(this.showHidden ? t.chrome : t.selected).text_size(11).text_color(this.showHidden ? t.muted : t.foreground).hover(s => s.bg(t.hover))
          .on_click((_e, cx) => {
            this.showHidden = !this.showHidden;
            try { localStorage.setItem("showHidden", this.showHidden ? "1" : "0"); } catch { /* this session only */ }
            cx.notify();
          })
          .child(svg(`mods/summit-files/icons/${this.showHidden ? "eye" : "eye-off"}.svg`).size(12))
          .child(this.showHidden ? ".files" : ".files hidden"))))
      .when(!this.file, el => el.child(v_flex().id("files-tree").flex_1().min_h(0).overflow_y_scrollbar().p(6)
        .on_mouse_down("right", (_e, cx) => { if (this.root) { cx.stop_propagation(); this.menu("", true); } })
        .on_drop((e, cx) => this.dropped(e.paths, "", cx))
        // Moving over empty space below the rows: dropping there moves into the root folder.
        .on_mouse_move((_e, cx) => { if (this.drag && this.over !== null) { this.over = null; cx.notify(); } })
        .on_mouse_up("left", (_e, cx) => {
          const drag = this.drag;
          this.press = null; this.drag = null; this.over = null;
          if (!drag) return;
          this.dropped(drag.map(p => `${this.root}/${p}`), "", cx);
          cx.notify();
        })
        // Leaving the list cancels: a release elsewhere never reaches this panel.
        .on_hover((hovered, cx) => { if (!hovered && (this.press || this.drag)) { this.press = null; this.drag = null; this.over = null; cx.notify(); } })
        .track_scroll(this.scroll)
        .children(rows)
        .when(Boolean(this.error) || !this.entries.get("")?.length, el => el.child(div().p(8).text_size(12).text_color(t.dim).child(this.error || (this.loading ? "Loading files…" : this.root ? "No files" : "No folder"))))
        .when(this.limited, el => el.child(div().p(8).text_size(11).text_color(t.dim).child("File list limited to 500 entries per folder and 5,000 total")))))
      .when(Boolean(this.file), el => el.child(this.code ? Editor.new(this.code).flex_1().min_h(0) : div().p(12).text_color(t.dim).child(this.fileError || "Loading file…")));
  }
}
