// The summit-viewer's text logic, with no Herdr imports so tests/ can run it with node: diffs as rows,
// find's matches, markdown cut into blocks, and Obsidian-style markdown prepared for TextView.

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


// Obsidian-style markdown TextView doesn't know, turned into markdown it does: frontmatter as a
// property table, callouts (> [!note] Title) as a titled quote, [[wiki links]] as links
// (wiki: URLs, resolved in link()), and <b> <i> <code> <br> as markdown. Code blocks untouched.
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

export function prepareMarkdown(text) {
  let lines = text.split("\n");
  const out = [];
  if (lines[0]?.trim() === "---") {
    const end = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 0) {
      const fm = lines.slice(1, end);
      out.push(...(frontmatterTable(fm) ?? ["```yaml", ...fm, "```", ""]));
      lines = lines.slice(end + 1);
    }
  }
  let fence = null;
  for (let line of lines) {
    const f = line.match(/^\s*(```+|~~~+)/);
    if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; out.push(line); continue; }
    if (fence) { out.push(line); continue; }
    const c = line.match(/^(\s*>\s*)\[!(\w+)\][+-]?\s*(.*)$/);
    if (c) {
      const type = c[2].toLowerCase();
      out.push(`${c[1]}**${CALLOUT[type] ?? "📌"} ${c[3] || type[0].toUpperCase() + type.slice(1)}**`, c[1].trimEnd());
      continue;
    }
    line = line.replace(/(!?)\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]+))?\]\]/g,
      (m, bang, target, heading, alias) => bang ? m : `[${alias ?? target + (heading ?? "")}](wiki:${encodeURIComponent(target.trim())})`);
    line = line.replace(/<\/?(b|strong)>/gi, "**").replace(/<\/?(i|em)>/gi, "*").replace(/<\/?code>/gi, "`").replace(/<br\s*\/?>/gi, "  \n");
    out.push(line);
  }
  return out.join("\n");
}
