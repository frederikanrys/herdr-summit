// The space tree's model: what's under a space and what each row is called, with no Herdr
// imports so tests/ can run it with node.

// The same title cleaning as Herdr's agents list: drops a leading status glyph or spinner.
export const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[✋⏳]️?(?=\s)|(?!(?:\p{Emoji}️|[#*]⃣))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "").trim();
const base = (path) => (path ?? "").replace(/\/+$/, "").split("/").pop();
const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };

// A terminal's own title when it says something: not a path, user@host, its address or program.
export function telling(title, address, program) {
  const live = clean(title);
  const path = /^[~/]|^[A-Za-z]:\\/.test((title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  return live && live !== address && live !== program?.name && live.toLowerCase() !== program?.key
    && !path && !live.includes("@") ? live : null;
}

export function age(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

// What's under a space, in tab order. `ag`: agents(); `ps`: panes(); `f`: focused(), each read
// once per render. The lit row is the one with the keyboard: in the shown space, the pane
// Herdr focused when the space was selected, else its shown tab's first row.
export function sessionsOf(w, ag, ps, f) {
  const out = [];
  for (const tab of w.tabs ?? []) {
    const inTab = ps.filter((p) => p.tab === tab.id && p.terminal);
    const agents = ag.filter((a) => a.tab === tab.id && a.pane && inTab.some((p) => p.pane === a.pane));
    if (agents.length) {
      for (const a of agents) {
        // As in Herdr's agents list: a tab named after its program ("Claude Code") says less
        // than the agent's own title ("Fix the login form").
        const own = tab.named && agents.length === 1 && tab.name !== a.program?.name;
        const name = own ? tab.name
          : a.pane_name || telling(a.title, a.address, a.program) || a.program?.name || tab.name;
        out.push({ key: a.address, kind: "agent", tab, pane: a.pane, program: a.program, name, status: a.status, since: a.since, panes: inTab.length, focused: w.active && a.pane === f?.pane });
      }
    } else if (inTab.length) {
      const lead = inTab.find((p) => p.focused) ?? inTab[0];
      const name = tab.named ? tab.name : lead.name || telling(lead.title, lead.terminal, lead.program) || lead.program?.name || tab.name;
      out.push({ key: tab.id, kind: "tab", tab, pane: lead.pane, program: lead.program, name, detail: base(lead.cwd), panes: inTab.length, focused: w.active && inTab.some((p) => p.pane === f?.pane) });
    }
  }
  // The keyboard on a pane without a row (a mod pane, a shell beside an agent): its tab's first row.
  if (w.active && !out.some((s) => s.focused)) {
    const shown = out.find((s) => s.tab.id === f?.tab) ?? out.find((s) => s.tab.active);
    if (shown) shown.focused = true;
  }
  return out;
}

// The most urgent status among a space's sessions, for its folded row.
export function topStatus(list) {
  return list.reduce((top, s) => ((RANK[s.status] ?? 0) > (RANK[top] ?? 0) ? s.status : top), null);
}

