// The summit-viewer's text logic, with no Herdr imports so tests/ can run it with node: diffs as rows,
// find's matches, markdown cut into blocks, Obsidian-style markdown prepared for TextView, task rows
// and the edits made in the preview.

// A unified diff as rows: hunk headers, then each line with its number (the new file's, the old
// one's for a removed line). As in the Git panel (summit-git's git.js).
export function diffRows(text) {
  const all = text.replace(/\n$/, "").split("\n"), first = all.findIndex((l) => l.startsWith("@@"));
  if (first < 0) return null;
  let old = 0, next = 0;
  return all.slice(first, first + 5000).map((raw) => {
    const line = raw.length > 2000 ? raw.slice(0, 2000) + "…" : raw;
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (m) { old = +m[1]; next = +m[2]; return { kind: "@", text: line }; }
    const kind = line[0];
    if (kind === "-") return { kind, number: old++, text: line.slice(1) || " " };
    if (kind === "+") return { kind, number: next++, text: line.slice(1) || " " };
    if (kind === " ") { old++; return { kind, number: next++, text: line.slice(1) || " " }; }
    return { kind: "", text: line };
  });
}
// Matches of `query` in `text` as [start, end) UTF-16 offsets, or { error } for a bad regex.
export function findIn(text, query, opts) {
  if (!query) return [];
  let source = opts.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (opts.word) source = `\\b(?:${source})\\b`;
  let re;
  try { re = new RegExp(source, opts.case ? "g" : "gi"); } catch { return { error: true }; }
  const out = [];
  for (let m = re.exec(text); m && out.length < 5000; m = re.exec(text)) {
    if (m[0].length === 0) { re.lastIndex++; continue; }
    out.push([m.index, m.index + m[0].length]);
  }
  return out;
}

// Prepared markdown cut into its top-level blocks, as [start, end) offsets: a blank line outside
// a code fence ends a block, unless the next line is indented (a list item's next paragraph,
// which on its own would turn into a code block). Find draws one TextView per block so the
// page can scroll to the block holding a match.
export function blocksOf(text) {
  const out = [];
  let start = 0, at = 0, fence = null, blank = false;
  for (const line of text.split("\n")) {
    // A new block starts here: outside a fence, after a blank line, not indented.
    if (!fence && blank && line.trim() && !/^\s/.test(line) && at > start) { out.push([start, at]); start = at; }
    const f = line.match(/^\s*(```+|~~~+)/);
    if (f) fence = !fence ? f[1][0] : f[1][0] === fence ? null : fence;
    blank = !fence && !line.trim();
    at += line.length + 1;
  }
  if (start < text.length) out.push([start, text.length]);
  return out;
}


// Obsidian-style markdown TextView doesn't know, turned into markdown it does (prepareMarkdown):
// frontmatter as a property table, callouts (> [!note] Title) as a titled quote, [[wiki links]] as
// links (wiki: URLs, resolved in link()), and <b> <i> <code> <br> as markdown. Code blocks untouched.
const CALLOUT = { note: "📝", info: "ℹ️", tip: "💡", hint: "💡", important: "❗", warning: "⚠️", caution: "⚠️", attention: "⚠️",
  danger: "⛔", error: "⛔", bug: "🐞", success: "✅", check: "✅", done: "✅", question: "❓", help: "❓", faq: "❓",
  example: "📋", quote: "💬", cite: "💬", abstract: "📄", summary: "📄", tldr: "📄", todo: "☑️", failure: "❌", fail: "❌", missing: "❌" };

function frontmatterTable(lines) {
  const rows = [];
  for (const line of lines) {
    const kv = line.match(/^([A-Za-z0-9_][\w .-]*):\s*(.*)$/), item = line.match(/^\s+-\s+(.*)$/);
    if (kv) rows.push([kv[1], kv[2]]);
    else if (item && rows.length) rows[rows.length - 1][1] += (rows[rows.length - 1][1] ? ", " : "") + item[1];
    else if (line.trim()) return null; // not simple key: value YAML
  }
  if (!rows.length) return null;
  const cell = (s) => s.trim().replace(/^["'](.*)["']$/, "$1").replace(/^\[(.*)\]$/, "$1").replace(/\|/g, "\\|") || " ";
  return ["| Property | Value |", "|---|---|", ...rows.map(([k, v]) => `| ${cell(k)} | ${cell(v)} |`), ""];
}

const FRONTMATTER_END = /^(---|\.\.\.)\s*$/;
// Most lines have neither: they skip the regexes (a long note has thousands of lines).
const wikiAndHtml = (line) => !line.includes("[[") && !line.includes("<") ? line : line
  .replace(/(!?)\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]+))?\]\]/g,
    (m, bang, target, heading, alias) => bang ? m : `[${alias ?? target + (heading ?? "")}](wiki:${encodeURIComponent(target.trim())})`)
  .replace(/<\/?(b|strong)>/gi, "**").replace(/<\/?(i|em)>/gi, "*").replace(/<\/?code>/gi, "`").replace(/<br\s*\/?>/gi, "  \n");

const mayFence = (line) => line.includes("```") || line.includes("~~~");

// `frontmatter`: the text may start with YAML frontmatter (a whole file, or its first block).
export function prepareMarkdown(text, { frontmatter = true } = {}) {
  let lines = text.split("\n");
  const out = [];
  if (frontmatter && lines[0]?.trim() === "---") {
    const end = lines.findIndex((l, i) => i > 0 && FRONTMATTER_END.test(l));
    if (end > 0) {
      const fm = lines.slice(1, end);
      out.push(...(frontmatterTable(fm) ?? ["```yaml", ...fm, "```", ""]));
      lines = lines.slice(end + 1);
    }
  }
  let fence = null;
  for (const line of lines) {
    const f = mayFence(line) ? line.match(/^\s*(```+|~~~+)/) : null;
    if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; out.push(line); continue; }
    if (fence) { out.push(line); continue; }
    const c = line.includes("[!") ? line.match(/^(\s*>\s*)\[!(\w+)\][+-]?\s*(.*)$/) : null;
    if (c) {
      const type = c[2].toLowerCase();
      out.push(`${c[1]}**${CALLOUT[type] ?? "📌"} ${c[3] || type[0].toUpperCase() + type.slice(1)}**`, c[1].trimEnd());
      continue;
    }
    out.push(wikiAndHtml(line));
  }
  return out.join("\n");
}

// A file's source cut into blocks, as [start, end) offsets: frontmatter first and whole, then
// blocksOf's blocks.
export function rawBlocks(text) {
  const lines = text.split("\n");
  let skip = 0;
  if (lines[0]?.trim() === "---") {
    const end = lines.findIndex((l, i) => i > 0 && FRONTMATTER_END.test(l));
    if (end > 0) skip = Math.min(text.length, lines.slice(0, end + 1).join("\n").length + 1);
  }
  const rest = blocksOf(text.slice(skip)).map(([a, b]) => [a + skip, b + skip]);
  return skip ? [[0, skip], ...rest] : rest;
}

// A task item: its indent, its marker ("- ", "1. "), its box ([ ], [x] or [X]) and its text.
const TASK = /^(\s*)((?:[-*+]|\d+[.)])\s+)\[([ xX])\](?:\s+(.*))?$/;

// A block's source cut into the rows an editable preview draws: { kind: "task", checked, level, text,
// at } for each task item (`at`: where its "[" is in the file, plus `base`; `text` with the lines that
// carry on under it; `level`: its nesting), and { kind: "md", text } for what lies between. Null
// when the block has no tasks (outside code).
export function taskRows(text, base) {
  if (!/\[[ xX]\]/.test(text)) return null;
  const rows = [], md = [];
  let at = 0, fence = null, tasks = 0;
  const flush = () => { const t = md.join("\n").replace(/\s+$/, ""); if (t) rows.push({ kind: "md", text: t }); md.length = 0; };
  for (const line of text.split("\n")) {
    const start = at;
    at += line.length + 1;
    const f = line.match(/^\s*(```+|~~~+)/);
    if (f) fence = !fence ? f[1][0] : f[1][0] === fence ? null : fence;
    const t = !fence && !f ? line.match(TASK) : null;
    const last = rows[rows.length - 1];
    if (t) {
      flush();
      tasks++;
      rows.push({ kind: "task", checked: t[3] !== " ", indent: t[1].replace(/\t/g, "    ").length, text: t[4] ?? "", at: base + start + t[1].length + t[2].length });
    } else if (!fence && !f && !md.length && last?.kind === "task" && line.trim() && /^\s/.test(line) && !/^\s*(?:[-*+]|\d+[.)])\s/.test(line)
      && line.replace(/\t/g, "    ").match(/^\s*/)[0].length > last.indent) {
      last.text += "\n" + line.trim(); // the item's text carries on
    } else md.push(line);
  }
  flush();
  if (!tasks) return null;
  const indents = [...new Set(rows.filter((r) => r.kind === "task").map((r) => r.indent))].sort((a, b) => a - b);
  return rows.map(({ indent, ...r }) => (r.kind === "task" ? { ...r, level: indents.indexOf(indent) } : r));
}

// The source's blocks, each prepared to draw: { a, b } where it is in the source, `md` its markdown
// for TextView, `mdStart` where that starts in all of them joined (what find searches) and, for an
// editable page, its task `rows` (null without tasks). `cache` is the previous call's: a block whose
// source is unchanged isn't prepared again, so an edit in a long note redoes only its own block.
// Returns the blocks and the cache for the next call (holding only blocks still in the text).
export function preparedBlocks(text, editable, cache = new Map()) {
  const next = new Map();
  let at = 0;
  const list = rawBlocks(text).map(([a, b], k) => {
    const src = text.slice(a, b), key = `${k === 0 ? "f" : "-"}${editable ? "e" : "-"}${src}`;
    const p = cache.get(key) ?? next.get(key)
      ?? { md: prepareMarkdown(src, { frontmatter: k === 0 }), rows: editable ? taskRows(src, 0) : null };
    next.set(key, p);
    const rows = p.rows && p.rows.map((r) => (r.kind === "task" ? { ...r, at: r.at + a } : r));
    const block = { a, b, md: p.md, mdStart: at, rows };
    at += p.md.length;
    return block;
  });
  return { list, cache: next };
}

// Prepared blocks joined into pieces of at least `size` characters of markdown (a long note's
// preview: a few views to draw, still enough for find to scroll to the piece holding a match).
export function inPieces(blocks, size) {
  const out = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (last && last.md.length < size) { last.b = b.b; last.md += b.md; }
    else out.push({ a: b.a, b: b.b, md: b.md, mdStart: b.mdStart, rows: null });
  }
  return out;
}

// Ticks or unticks the box whose "[" is at `at`; null if there's no box there (the file changed).
export function toggleTask(text, at) {
  const box = text.slice(at, at + 3);
  if (!/^\[[ xX]\]$/.test(box)) return null;
  return text.slice(0, at) + (box[1] === " " ? "[x]" : "[ ]") + text.slice(at + 3);
}

// The text around a block that was emptied: the block goes with the blank line after it.
export function withoutBlock(prefix, suffix) {
  if (!suffix.trim()) return prefix.replace(/\n+$/, prefix.trim() ? "\n" : "");
  return prefix + suffix.replace(/^\n+/, "");
}
