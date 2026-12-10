// Cmd-click on a file path in a terminal: open it in the tab's viewer the way a click in Files does
// (the tab's viewer pane takes a "summit-viewer.open" request, else one is split in beside the
// terminal), and, when the Files panel (summit-files) is installed, reveal it there too
// ("summit-files.reveal"); a folder is revealed in Files, or left to Herdr without it. Office files, PDFs, HTML and the like pass to Herdr's own opener (their app).
// Herdr's path detection stops at a space, so a click on part of "02 - Areas/…/x.md" is
// matched against the full paths on the terminal's screen (scan.js).
// The last click is written to data/summit-file-link/last-click.json, to see what Herdr sent.

import { exec, run, setShared, appHome, panes, readTextFile } from "herdr";
import { screenFiles } from "./scan.js";

// Keep in step with EXTERNAL in mods/summit-files/main.js and mods/summit-viewer/bin/summit-open.
const EXTERNAL = new Set(["html", "htm", "pdf", "doc", "docx", "xls", "xlsx", "xlsm", "ppt", "pptx", "key", "pages", "numbers", "odt", "ods", "odp", "rtf",
  "woff", "woff2", "ttf", "otf", "zip", "gz", "tgz", "dmg", "mp3", "mp4", "mov", "wav", "m4a", "avi"]);
const extension = (p) => { const n = p.split("/").pop(); return n.includes(".") ? n.split(".").pop().toLowerCase() : ""; };

// "file", "dir" or "" (missing).
async function kindOf(path) {
  const r = await exec("sh", ["-c", '[ -f "$1" ] && echo file || { [ -d "$1" ] && echo dir; }; exit 0', "kind", path]).catch(() => null);
  return r?.stdout.trim() ?? "";
}

function note(entry) {
  exec("sh", ["-c", 'mkdir -p "$1" && printf "%s\\n" "$2" > "$1/last-click.json"', "note", `${appHome()}/data/summit-file-link`, JSON.stringify(entry, null, 1)]).catch(() => {});
}

// A missing file may come back empty rather than as an error: only content counts.
const filesInstalled = () => readTextFile(`${appHome()}/mods/summit-files/mod.json`).then((t) => Boolean(t), () => false);

function openInViewer(path, line, source) {
  const at = Date.now(), goto = line ? { line } : {};
  const viewer = panes().find((p) => p.mod === "summit-viewer" && p.tab === source.tab);
  if (viewer) {
    setShared("summit-viewer.open", { tab: source.tab, file: path, on: null, at, ...goto });
    run("pane.focus", { pane: viewer.pane });
  } else {
    run("pane.split", { direction: "right", pane: source.pane, mod: "summit-viewer", props: { file: path, on: null, tab: source.tab, ...goto } });
  }
}

function reveal(path) {
  run("layout.select", { stack: "panel-body", child: "files" });
  run("layout.show", { id: "panel" });
  setShared("summit-files.reveal", { file: path, on: null, at: Date.now() });
}

export async function handleLink({ link, source }) {
  if (link.kind !== "file" || source.machine) return "pass";
  let path = link.path, kind = path ? await kindOf(path) : "", via = "herdr";
  if (kind === "" && source.cwd) {
    // Part of a path with spaces: the newest full path on screen that holds the clicked text.
    const raw = link.raw.replace(/^file:\/\/(localhost)?/, "").replace(/(:\d+){1,2}$/, "");
    const found = raw ? await screenFiles({ address: source.terminal, cwd: source.cwd }, 50).catch(() => []) : [];
    const hit = found.find((f) => f.label.endsWith(raw)) ?? found.find((f) => f.label.includes(raw));
    if (hit) { path = hit.file; kind = "file"; via = "screen"; }
  }
  note({ at: new Date().toISOString(), raw: link.raw, herdrPath: link.path, resolved: kind ? path : null, kind, via });
  const files = await filesInstalled();
  if (kind === "dir") { if (!files) return "pass"; reveal(path); return "handled"; }
  if (kind !== "file" || EXTERNAL.has(extension(path))) return "pass";
  if (files) reveal(path);
  openInViewer(path, link.line, source);
  return "handled";
}
