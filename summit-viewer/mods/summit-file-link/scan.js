// Files named on a terminal's screen. Used by link.js when a Cmd-click lands on part of a
// path with spaces (Herdr's own detection stops at a space).
import { exec } from "herdr";

// Paths on a terminal's screen that are files on disk, newest first.
// A path may hold spaces and may be wrapped over lines (with or without the space the wrap
// ate), so every stretch of text that ends in an extension and starts at a space or line start
// is a candidate; the longest one that exists wins.
const END = /\.[A-Za-z0-9_]{1,10}(?=$|[\s`'")\]>,;:!?*]|\.(?:\s|$))/g;
const LEAD = /^[@`'"(\[<*]+|^\.\//;
export async function screenFiles(term, limit = 5) {
  const r = await exec("hc", ["read", term.address]).catch(() => null);
  const folder = term.cwd;
  if (!r || r.code !== 0 || !folder) return [];
  const lines = r.stdout.split("\n").slice(-400).map((l) => l.trimEnd());
  const texts = [lines.map((l, i) => (i ? l.trimStart() : l)).join(" "), lines.map((l, i) => (i ? l.trimStart() : l)).join("")];
  const cands = new Set(), order = [];
  for (const text of texts) {
    for (const m of text.matchAll(END)) {
      const end = m.index + m[0].length, group = [];
      for (let s = end - m[0].length - 1; s >= 0 && end - s <= 240; s--) {
        if (s > 0 && !/\s/.test(text[s - 1])) continue;
        const c = text.slice(s, end).replace(LEAD, "");
        if (c && !/^\s/.test(c)) { cands.add(c); group.push(c); }
      }
      order.push({ end: end / text.length, group });
    }
  }
  if (!cands.size) return [];
  const list = [...cands].slice(0, 6000);
  const found = await exec("sh", ["-c", 'cd "$1" 2>/dev/null || exit 0; shift; for p; do case $p in "~/"*) q=$HOME/${p#"~/"};; /*) q=$p;; *) q=$PWD/$p;; esac; [ -f "$q" ] && printf "%s\t%s\n" "$p" "$q"; done; exit 0', "scan", folder, ...list]).catch(() => null);
  if (!found || !found.stdout) return [];
  const abs = new Map(found.stdout.split("\n").filter(Boolean).map((l) => l.split("\t")));
  const best = order
    .map((o) => ({ end: o.end, c: o.group.filter((c) => abs.has(c)).sort((a, b) => b.length - a.length)[0] }))
    .filter((o) => o.c)
    .sort((a, b) => b.end - a.end);
  const seen = new Set(), out = [];
  for (const o of best) {
    const file = abs.get(o.c);
    if (seen.has(file)) continue;
    seen.add(file);
    out.push({ file, label: o.c });
    if (out.length >= limit) break;
  }
  return out;
}
