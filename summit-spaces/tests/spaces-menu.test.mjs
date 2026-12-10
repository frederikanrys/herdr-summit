// summit-spaces-menu: a space's menu (Herdr's items with Move to, Remove from and New group), a group's
// menu (New space here, Rename, Move up and down, Delete), and the dialog naming a group.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, mount, find, textOf } from "../../harness/fake/index.mjs";

const MOD = new URL("../mods/summit-spaces-menu/main.js", import.meta.url);
beforeEach(() => reset());

function setup(groups) {
  // The spaces' folders aren't repos (a test that needs one answers git itself).
  world.exec = (cmd) => (cmd === "git" ? { code: 128, stdout: "", stderr: "fatal: not a git repository" } : null);
  world.spaces = ["api", "web", "docs"].map((name, i) => ({ id: `s${i + 1}`, name, active: i === 0, folder: `/w/${name}`, machine: null, tabs: [] }));
  world.shared["summit-spaces.groups"] = groups ?? { groups: [{ id: "g1", name: "Work", machine: null }, { id: "g2", name: "Play", machine: null }, { id: "g3", name: "Old", machine: null }], of: { s2: "g1" } };
}
// The menu, opened as Spaces opens it; its items' labels in order.
async function menu(props) {
  world.overlays = [{ mod: "summit-spaces-menu" }];
  const view = await mount(MOD, { ...props, overlay: "overlay-1" });
  const labels = [];
  for (let i = 0; find(view.render(), `smi-${i}`); i++) labels.push(textOf(find(view.render(), `smi-${i}`)));
  return { view, labels, pick: (label) => view.click(`smi-${labels.indexOf(label)}`) };
}
const groups = () => world.shared["summit-spaces.groups"];

test("a space's menu: Herdr's items, and Move to each other group", async () => {
  setup();
  const { labels } = await menu({ view: "space", id: "s1" });
  assert.deepEqual(labels, ["Rename", "Move to Work", "Move to Play", "Move to Old", "New group…", "Close"]);
});

test("a space in a group can leave it, and move to the others", async () => {
  setup();
  const { labels, pick } = await menu({ view: "space", id: "s2" });
  assert.deepEqual(labels, ["Rename", "Move to Play", "Move to Old", "Remove from Work", "New group…", "Close"]);
  await pick("Remove from Work");
  assert.equal(groups().of.s2, undefined);
  assert.equal(world.overlays.length, 0, "the menu closes");
});

test("Move to puts the space in that group", async () => {
  setup();
  const { pick } = await menu({ view: "space", id: "s1" });
  await pick("Move to Play");
  assert.equal(groups().of.s1, "g2");
});

test("in a repo the space's menu offers worktrees, as Herdr's does", async () => {
  setup();
  world.exec = (cmd, args) => (args.includes("--show-toplevel") ? { code: 0, stdout: "/w/api\n", stderr: "" }
    : { code: 0, stdout: "/w/api/.git\n", stderr: "" });
  const { labels } = await menu({ view: "space", id: "s1" });
  assert.ok(labels.includes("New worktree") && labels.includes("Open worktree"));
  assert.ok(!labels.includes("Remove worktree"), "only a worktree can be removed");
});

test("Rename and Close are Herdr's own commands", async () => {
  setup();
  let m = await menu({ view: "space", id: "s1" });
  await m.pick("Rename");
  m = await menu({ view: "space", id: "s1" });
  await m.pick("Close");
  assert.deepEqual(world.runs.map((r) => [r.name, r.args.id]), [["space.rename", "s1"], ["space.close", "s1"]]);
});

test("a group's menu: the first can't move up, the last can't move down", async () => {
  setup();
  assert.deepEqual((await menu({ view: "group", id: "g1" })).labels, ["New space here", "Rename group…", "Move down", "New group…", "Delete group (keeps its spaces)"]);
  assert.deepEqual((await menu({ view: "group", id: "g3" })).labels, ["New space here", "Rename group…", "Move up", "New group…", "Delete group (keeps its spaces)"]);
});

test("Move down and Delete; deleting keeps the spaces, out of any group", async () => {
  setup();
  let m = await menu({ view: "group", id: "g1" });
  await m.pick("Move down");
  assert.deepEqual(groups().groups.map((g) => g.name), ["Play", "Work", "Old"]);
  m = await menu({ view: "group", id: "g1" });
  await m.pick("Delete group (keeps its spaces)");
  assert.deepEqual(groups().groups.map((g) => g.name), ["Play", "Old"]);
  assert.deepEqual(groups().of, {});
  assert.equal(world.spaces.length, 3);
});

test("New space here makes a space and leaves word for Spaces to put it in the group", async () => {
  setup();
  const m = await menu({ view: "group", id: "g2" });
  await m.pick("New space here");
  assert.deepEqual(world.shared["summit-spaces.groups.pending"]?.known, ["s1", "s2", "s3"]);
  assert.equal(world.shared["summit-spaces.groups.pending"]?.group, "g2");
  assert.deepEqual(world.runs.at(-1), { name: "space.new", args: { machine: "" } });
});

test("Rename group asks its name in the dialog", async () => {
  setup();
  const m = await menu({ view: "group", id: "g1" });
  await m.pick("Rename group…");
  assert.deepEqual(world.overlays.at(-1)?.props, { view: "name", action: "rename", id: "g1" });
});

// The name dialog: what's typed, then Create or Rename.
async function nameDialog(props, typed) {
  world.overlays = [{ mod: "summit-spaces-menu" }];
  const view = await mount(MOD, { view: "name", ...props, overlay: "overlay-1" });
  if (typed !== undefined) view.view.input.set_value(typed);
  return view;
}

test("a new group from a space's menu takes that space", async () => {
  setup();
  const view = await nameDialog({ action: "new", space: "s3", machine: null }, "  Notes ");
  assert.match(textOf(view.render()), /docs goes in it/);
  await view.click("gn-save");
  const made = groups().groups.at(-1);
  assert.equal(made.name, "Notes");
  assert.equal(groups().of.s3, made.id);
  assert.equal(world.overlays.length, 0);
});

test("renaming shows the old name; an empty name does nothing", async () => {
  setup();
  const view = await nameDialog({ action: "rename", id: "g1" });
  assert.equal(view.view.input.value(), "Work");
  view.view.input.set_value("   ");
  await view.click("gn-save");
  assert.equal(groups().groups[0].name, "Work");
  assert.equal(world.overlays.length, 1, "still open");
  view.view.input.set_value("Clients");
  await view.click("gn-save");
  assert.equal(groups().groups[0].name, "Clients");
});
