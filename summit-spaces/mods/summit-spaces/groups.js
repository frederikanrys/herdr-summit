// Copied to mods/summit-spaces-menu/groups.js (a mod can only import from its own folder); tests/spaces.test.mjs keeps them the same.
// Space groups: folders in the Spaces list, one level above the spaces. Kept in shared state
// "summit-spaces.groups" as { groups: [{ id, name, machine }], of: { spaceId: groupId } }: a group
// belongs to one machine (null: this computer) and holds only that machine's spaces. Every
// function returns a new state; none changes the one it's given. No Herdr imports, so
// tests/ can run them with node.

export function read(raw) {
  const groups = Array.isArray(raw?.groups)
    ? raw.groups.filter((g) => g && typeof g.id === "string" && typeof g.name === "string").map((g) => ({ id: g.id, name: g.name, machine: g.machine ?? null }))
    : [];
  const of = {};
  const ids = new Set(groups.map((g) => g.id));
  for (const [space, group] of Object.entries(raw?.of && typeof raw.of === "object" ? raw.of : {})) if (ids.has(group)) of[space] = group;
  return { groups, of };
}

export function create(state, id, name, machine = null) {
  return { groups: [...state.groups, { id, name: name.trim(), machine: machine ?? null }], of: { ...state.of } };
}

export function rename(state, id, name) {
  return { groups: state.groups.map((g) => (g.id === id ? { ...g, name: name.trim() } : g)), of: { ...state.of } };
}

// Deletes a group; its spaces stay, out of any group.
export function remove(state, id) {
  return { groups: state.groups.filter((g) => g.id !== id), of: Object.fromEntries(Object.entries(state.of).filter(([, g]) => g !== id)) };
}

// Puts a space in a group (null: in none). A group of another machine is refused.
export function assign(state, space, group, machine = null) {
  const of = { ...state.of };
  const g = state.groups.find((x) => x.id === group);
  if (g && (g.machine ?? null) === (machine ?? null)) of[space] = group;
  else if (group === null) delete of[space];
  return { groups: [...state.groups], of };
}

// Moves a group to where `target` is (dragging one group onto another).
export function moveTo(state, id, target) {
  const groups = [...state.groups];
  const from = groups.findIndex((g) => g.id === id), to = groups.findIndex((g) => g.id === target);
  if (from < 0 || to < 0 || from === to) return state;
  groups.splice(to, 0, groups.splice(from, 1)[0]);
  return { groups, of: { ...state.of } };
}

// Moves a group up (-1) or down (+1) among its machine's groups.
export function shift(state, id, by) {
  const g = state.groups.find((x) => x.id === id);
  if (!g) return state;
  const same = state.groups.filter((x) => (x.machine ?? null) === (g.machine ?? null));
  const at = same.indexOf(g), next = same[at + by];
  return next ? moveTo(state, id, next.id) : state;
}

// The group a space is in, if it's there and of the space's machine.
export function groupOf(state, space, machine = null) {
  const g = state.groups.find((x) => x.id === state.of[space]);
  return g && (g.machine ?? null) === (machine ?? null) ? g : null;
}

// The Spaces list's rows (each { w: space, tree }, a worktree's rows right after its repo's),
// in the order shown: per machine, its groups in order with their spaces, then the spaces in
// no group. Each row gets `group` (an id or null); a worktree goes with its repo's space.
export function arrange(rows, state) {
  const blocks = [];
  for (const r of rows) {
    if (r.tree && blocks.length) blocks[blocks.length - 1].push(r);
    else blocks.push([r]);
  }
  const machineOf = (b) => b[0].w.machine ?? null;
  const machines = [...new Set(blocks.map(machineOf))];
  const out = [];
  for (const m of machines) {
    const mine = blocks.filter((b) => machineOf(b) === m);
    const take = (b, group) => b.forEach((r) => out.push({ ...r, group }));
    for (const g of state.groups.filter((x) => (x.machine ?? null) === m)) {
      for (const b of mine) if (state.of[b[0].w.id] === g.id) take(b, g.id);
    }
    for (const b of mine) if (!groupOf(state, b[0].w.id, m)) take(b, null);
  }
  return out;
}

// The most urgent of the spaces' statuses that asks for you: blocked, then done.
export function calling(statuses) {
  return statuses.includes("blocked") ? "blocked" : statuses.includes("done") ? "done" : null;
}
