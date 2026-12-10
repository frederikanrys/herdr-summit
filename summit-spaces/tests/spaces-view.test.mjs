// The Spaces list as a person sees it: spaces with their sessions, groups as folders above the rest,
// opening and closing a group, dragging a space into one, the shown space opening its group, the
// menus it opens, Herdr's order following the groups, and New space here.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, mount, find, textOf } from "../../harness/fake/index.mjs";

const MOD = new URL("../mods/summit-spaces/main.js", import.meta.url);
beforeEach(() => reset());

const zsh = { key: "shell", name: "zsh", shell: true };
const claude = { key: "claude", name: "Claude Code", agent: true };

// Spaces by name, the first one shown; each has one tab with a shell, and "api" an agent too.
function world_(names, groups = null) {
  world.spaces = names.map((name, i) => ({ id: `s${i + 1}`, name, named: true, active: i === 0, folder: `/w/${name}`, machine: null, status: "idle",
    tabs: [{ id: `t${i + 1}`, index: 1, name: "1", named: false, active: true }] }));
  world.panes = names.map((name, i) => ({ pane: `p${i + 1}`, tab: `t${i + 1}`, space: `s${i + 1}`, terminal: `a${i + 1}`, cwd: `/w/${name}`, program: zsh, status: "idle" }));
  world.panes.push({ pane: "pa", tab: "t1", space: "s1", terminal: "ag", cwd: "/w/api", program: claude, status: "working" });
  world.agents = [{ address: "ag", tab: "t1", pane: "pa", space: "s1", program: claude, title: "✳ Fix the login", status: "working", since: Date.now() }];
  world.focused = { space: "s1", tab: "t1", pane: "p1", terminal: "a1" };
  if (groups) world.shared["summit-spaces.groups"] = groups;
}
const show = (i) => {
  world.spaces = world.spaces.map((s, k) => ({ ...s, active: k === i }));
  world.focused = { space: world.spaces[i].id, tab: `t${i + 1}`, pane: `p${i + 1}`, terminal: `a${i + 1}` };
};
const text = (view) => textOf(view.render());
// A press and release on the same element, as a click on a row or a group's header is handled.
const click = async (view, id) => { await view.trigger(id, "on_mouse_down:left"); await view.trigger(id, "on_mouse_up:left"); };

test("each space is listed with its sessions under it", async () => {
  world_(["api", "web"]);
  const view = await mount(MOD, null);
  assert.ok(find(view.render(), "space-s1") && find(view.render(), "space-s2"));
  assert.match(textOf(find(view.render(), "space-s1")), /api/);
  assert.match(text(view), /Fix the login/);
});

test("clicking the shown space folds its sessions away, and again opens them", async () => {
  world_(["api", "web"]);
  const view = await mount(MOD, null);
  await click(view, "space-s1");
  assert.doesNotMatch(text(view), /Fix the login/);
  await click(view, "space-s1");
  assert.match(text(view), /Fix the login/);
});

test("clicking another space shows it", async () => {
  world_(["api", "web"]);
  const view = await mount(MOD, null);
  await click(view, "space-s2");
  assert.deepEqual(world.runs.find((r) => r.name === "space.select")?.args, { id: "s2" });
});

const TWO = { groups: [{ id: "g1", name: "Work", machine: null }, { id: "g2", name: "Play", machine: null }], of: { s2: "g1", s3: "g2" } };

test("groups come first, with their spaces and a count, then the spaces in none", async () => {
  world_(["api", "web", "docs"], TWO);
  const view = await mount(MOD, null);
  assert.match(textOf(find(view.render(), "group-g1")), /Work\s+1/);
  assert.match(text(view), /Work.*web.*Play.*docs.*api/s);
});

test("Herdr's order follows the groups (so ⌃1… do too)", async () => {
  world_(["api", "web", "docs"], TWO);
  const view = await mount(MOD, null);
  view.render();
  assert.deepEqual(world.runs.filter((r) => r.name === "space.move").map((r) => r.args), [{ id: "s2", index: 1 }, { id: "s3", index: 2 }]);
});

test("a click on a group's header closes it, and another opens it", async () => {
  world_(["api", "web", "docs"], TWO);
  const view = await mount(MOD, null);
  await click(view, "group-g1");
  assert.equal(find(view.render(), "space-s2"), null);
  await click(view, "group-g1");
  assert.ok(find(view.render(), "space-s2"));
});

test("a closed group calls for you when a space in it is blocked", async () => {
  world_(["api", "web", "docs"], TWO);
  const view = await mount(MOD, null);
  await click(view, "group-g1");
  const quiet = textOf(find(view.render(), "group-g1"));
  world.spaces[1].status = "blocked";
  assert.notEqual(textOf(find(view.render(), "group-g1")), quiet);
});

test("showing a space opens its group", async () => {
  world_(["api", "web", "docs"], TWO);
  const view = await mount(MOD, null);
  await click(view, "group-g1");
  assert.equal(find(view.render(), "space-s2"), null);
  show(1);
  assert.ok(find(view.render(), "space-s2"));
});

test("dragging a space onto a group's header puts it in that group", async () => {
  world_(["api", "web", "docs"], TWO);
  const view = await mount(MOD, null);
  await view.trigger("space-s1", "on_mouse_down:left");
  await view.trigger("group-g2", "on_mouse_move");
  await view.trigger("group-g2", "on_mouse_up:left");
  assert.equal(world.shared["summit-spaces.groups"].of.s1, "g2");
});

test("dropping a space among another group's spaces puts it in that group too", async () => {
  world_(["api", "web", "docs"], TWO);
  const view = await mount(MOD, null);
  await view.trigger("space-s1", "on_mouse_down:left");
  await view.trigger("space-s2", "on_mouse_move");
  await view.trigger("space-s2", "on_mouse_up:left");
  assert.equal(world.shared["summit-spaces.groups"].of.s1, "g1");
  assert.ok(world.runs.some((r) => r.name === "space.move" && r.args.id === "s1"));
});

test("dragging a group onto another moves it there", async () => {
  world_(["api", "web", "docs"], TWO);
  const view = await mount(MOD, null);
  await view.trigger("group-g2", "on_mouse_down:left");
  await view.trigger("group-g1", "on_mouse_move");
  await view.trigger("group-g1", "on_mouse_up:left");
  assert.deepEqual(world.shared["summit-spaces.groups"].groups.map((g) => g.name), ["Play", "Work"]);
});

test("right-clicks open the space's and the group's menus; the folder button asks a new group's name", async () => {
  world_(["api", "web"], TWO);
  const view = await mount(MOD, null);
  await view.trigger("space-s1", "on_mouse_down:right");
  await view.trigger("group-g1", "on_mouse_down:right");
  await view.click("group-new");
  assert.deepEqual(world.overlays.map((o) => [o.mod, o.kind, o.props.view, o.props.id ?? o.props.action]),
    [["summit-spaces-menu", "popup", "space", "s1"], ["summit-spaces-menu", "popup", "group", "g1"], ["summit-spaces-menu", "dialog", "name", "new"]]);
});

test("New space here: the next new space goes into that group", async () => {
  world_(["api", "web"], TWO);
  const view = await mount(MOD, null);
  world.shared["summit-spaces.groups.pending"] = { group: "g2", known: ["s1", "s2"], at: Date.now() };
  world.spaces.push({ id: "s9", name: "fresh", active: false, folder: "/w/fresh", machine: null, status: "idle", tabs: [] });
  view.view.checkNew(view.cx);   // what its 250 ms timer does
  assert.equal(world.shared["summit-spaces.groups"].of.s9, "g2");
  assert.equal(world.shared["summit-spaces.groups.pending"], null);
});
