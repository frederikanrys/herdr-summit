// The space tree: which sessions a space lists, what each is called, which one is lit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sessionsOf, topStatus } from "../mods/summit-spaces/model.js";

const claude = { key: "claude", name: "Claude Code", agent: true };
const zsh = { key: "shell", name: "zsh", shell: true };
const space = {
  id: "s1", active: true,
  tabs: [
    { id: "t1", index: 1, name: "Claude Code", named: true, active: true },
    { id: "t2", index: 2, name: "2", named: false, active: false },
    { id: "t3", index: 3, name: "deploy", named: true, active: false },
  ],
};
const panes = [
  { pane: "p1", tab: "t1", terminal: "a1", cwd: "/r", program: claude },
  { pane: "p2", tab: "t2", terminal: "a2", cwd: "/r/web", program: zsh, title: "~/r/web" },
  { pane: "p3", tab: "t3", terminal: "a3", cwd: "/r", program: claude },
];
const agents = [
  { address: "a1", tab: "t1", pane: "p1", program: claude, title: "✳ Fix the login form", status: "working", since: 1 },
  { address: "a3", tab: "t3", pane: "p3", program: claude, title: "✳ Something", status: "blocked", since: 2 },
];

test("an agent in a tab named after its program shows its own title", () => {
  const rows = sessionsOf(space, agents, panes, { tab: "t1", pane: "p1" });
  assert.equal(rows[0].name, "Fix the login form");
});

test("a tab someone named keeps its name", () => {
  const rows = sessionsOf(space, agents, panes, { tab: "t1", pane: "p1" });
  assert.equal(rows.find((r) => r.tab.id === "t3").name, "deploy");
});

test("a tab without an agent shows its terminal, not a path title", () => {
  const row = sessionsOf(space, agents, panes, { tab: "t1", pane: "p1" }).find((r) => r.tab.id === "t2");
  assert.deepEqual([row.kind, row.name, row.detail], ["tab", "zsh", "web"]);
});

test("the focused pane's row is lit; with focus elsewhere, the shown tab's", () => {
  assert.equal(sessionsOf(space, agents, panes, { tab: "t2", pane: "p2" }).find((r) => r.focused).tab.id, "t2");
  assert.equal(sessionsOf(space, agents, panes, { tab: "t1", pane: "viewer" }).find((r) => r.focused).tab.id, "t1");
  assert.equal(sessionsOf({ ...space, active: false }, agents, panes, { tab: "t1", pane: "p1" }).some((r) => r.focused), false);
});

test("a folded space shows its most urgent agent", () => {
  assert.equal(topStatus(sessionsOf(space, agents, panes, {})), "blocked");
});

// Space groups (groups.js): folders above the spaces in none.
import { readFileSync } from "node:fs";
import * as G from "../mods/summit-spaces/groups.js";

const sp = (id, machine = null) => ({ w: { id, machine } });
const ids = (rows) => rows.map((r) => `${r.w.id}${r.group ? `@${r.group}` : ""}`);

test("groups: made, renamed, filled, emptied and deleted; deleting keeps the spaces out of any group", () => {
  let s = G.read(null);
  s = G.create(s, "g1", " Work ");
  s = G.create(s, "g2", "Private");
  s = G.assign(s, "a", "g1");
  s = G.assign(s, "b", "g2");
  s = G.rename(s, "g2", "Home");
  assert.deepEqual(s.groups.map((g) => g.name), ["Work", "Home"]);
  assert.equal(G.groupOf(s, "a").id, "g1");
  s = G.assign(s, "a", null);
  assert.equal(G.groupOf(s, "a"), null);
  s = G.remove(s, "g2");
  assert.deepEqual(s, { groups: [{ id: "g1", name: "Work", machine: null }], of: {} });
});

test("groups: shown first in their order, then the spaces in none; worktrees stay with their repo's space", () => {
  let s = G.create(G.create(G.read(null), "g1", "One"), "g2", "Two");
  s = G.assign(G.assign(G.assign(s, "c", "g1"), "a", "g2"), "d", "g1");
  const rows = [sp("a"), sp("b"), { w: { id: "b-wt", machine: null }, tree: "└─" }, sp("c"), sp("d")];
  assert.deepEqual(ids(G.arrange(rows, s)), ["c@g1", "d@g1", "a@g2", "b", "b-wt"]);
  s = G.assign(s, "b", "g1");
  assert.deepEqual(ids(G.arrange(rows, s)), ["b@g1", "b-wt@g1", "c@g1", "d@g1", "a@g2"]);
  assert.deepEqual(ids(G.arrange(rows, G.moveTo(s, "g2", "g1"))).slice(0, 1), ["a@g2"]);
});

test("groups: a group holds only its machine's spaces, and moves up and down among that machine's groups", () => {
  let s = G.create(G.create(G.create(G.read(null), "g1", "Here"), "r1", "There", "vps"), "g2", "Here too");
  s = G.assign(s, "vps/a", "g1", "vps");
  assert.equal(G.groupOf(s, "vps/a", "vps"), null);
  s = G.assign(s, "vps/a", "r1", "vps");
  assert.deepEqual(ids(G.arrange([sp("x"), sp("vps/a", "vps")], s)), ["x", "vps/a@r1"]);
  assert.deepEqual(G.shift(s, "g2", -1).groups.map((g) => g.id), ["g2", "g1", "r1"]);
  assert.deepEqual(G.shift(s, "g1", -1).groups.map((g) => g.id), ["g1", "r1", "g2"]);
});

test("groups: a closed group calls for you when a space in it is blocked or done", () => {
  assert.equal(G.calling(["idle", "done", "working"]), "done");
  assert.equal(G.calling(["done", "blocked"]), "blocked");
  assert.equal(G.calling(["idle", "working"]), null);
});

test("groups: summit-spaces-menu's copy of groups.js is the same", () => {
  const body = (p) => readFileSync(new URL(p, import.meta.url), "utf8").split("\n").slice(1).join("\n");
  assert.equal(body("../mods/summit-spaces-menu/groups.js"), body("../mods/summit-spaces/groups.js"));
});
