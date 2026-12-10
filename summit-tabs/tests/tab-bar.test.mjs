// The tab bar as a person uses it: the shown space's chip, its tabs (names, agents, status, close,
// select, drag, rename, menu), the + menu, and the Files and Git buttons with the side panel each
// space remembers.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { world, reset, mount, find, textOf, nodeOf } from "../../harness/fake/index.mjs";

const MOD = new URL("../mods/summit-tabs/main.js", import.meta.url);

// Summit's layout, as far as the tab bar looks: the sidebar, and the side panel (a stack of Files and Git).
function summitLayout({ panel = "hidden", sidebar = 260 } = {}) {
  return { id: "root", type: "row", children: [
    { id: "sidebar", type: "column", size: { px: sidebar }, children: [] },
    { id: "work", type: "column", children: [{ id: "tabs", type: "block" }, { id: "main", type: "block" }] },
    { id: "panel", type: "column", hidden: panel === "hidden", children: [
      { id: "panel-body", type: "stack", active: panel === "hidden" ? "files" : panel, children: [{ id: "files" }, { id: "graph" }] }] }] };
}

const tab = (id, more = {}) => ({ id, name: id.slice(1), named: false, active: false, status: "idle", zoomed: false, settled: false, ...more });

beforeEach(() => {
  reset();
  world.spaces = [
    { id: "s1", name: "summit", active: true, branch: "main", folder: "/w/summit", machine: null,
      tabs: [tab("t1", { active: true }), tab("t2", { name: "fix login", named: true, status: "blocked" }), tab("t3", { status: "working" })] },
    { id: "s2", name: "notes", active: false, branch: null, folder: "/w/notes", machine: null, tabs: [tab("t4", { active: true })] },
  ];
  world.panes = [
    { pane: "p1", tab: "t1", terminal: "a1", title: "✳ Review the login flow", program: { name: "Claude Code", key: "claude", agent: true, icon: "icons/claude.svg" } },
    { pane: "p2", tab: "t2", terminal: "a2", title: "zsh", program: { name: "zsh", key: "zsh" } },
    { pane: "p3", tab: "t3", terminal: "a3", title: "~/w/summit", program: { name: "Codex", key: "codex", agent: true } },
    { pane: "p4", tab: "t4", terminal: "a4", title: "zsh", program: { name: "zsh", key: "zsh" } },
  ];
  world.layout = summitLayout();
});

const ran = (name) => world.runs.filter((r) => r.name === name).map((r) => r.args ?? {});
const show = (id) => { world.spaces = world.spaces.map((s) => ({ ...s, active: s.id === id })); };

test("the chip shows the shown space's first letter on its sidebar color, and opens the picker", async () => {
  world.shared["space.colors"] = { s1: "ansi3" };
  const view = await mount(MOD);
  const chip = find(view.render(), "space-chip");
  assert.equal(textOf(chip), "S");
  assert.deepEqual(nodeOf(chip).calls.find(([k]) => k === "bg")[1], ["#e3814f"]);
  assert.equal(nodeOf(chip).tooltip, "Space: summit. Click to switch.");
  await view.click("space-chip");
  assert.deepEqual(ran("mod.open"), [{ name: "picker" }]);
});

test("a leading emoji is the chip; a branch other than main is in its tooltip", async () => {
  world.spaces[0] = { ...world.spaces[0], name: "🚀 launch", branch: "feature/rocket" };
  const view = await mount(MOD);
  const chip = find(view.render(), "space-chip");
  assert.equal(textOf(chip), "🚀");
  assert.equal(nodeOf(chip).tooltip, "Space: 🚀 launch · feature/rocket. Click to switch.");
});

test("it lists the shown space's tabs: an agent's live title, a name someone gave, a program's name", async () => {
  const view = await mount(MOD);
  const bar = view.render();
  assert.equal(textOf(find(bar, "tab-t1")), "Review the login flow");
  assert.match(textOf(find(bar, "tab-t2")), /^fix login/);
  assert.equal(textOf(find(bar, "tab-t3")), "Codex", "a path as the title isn't telling: the program's name");
  assert.equal(find(bar, "tab-t4"), null, "another space's tab isn't shown");
});

test("status: a spinner while working, a dot when blocked or done; a zoomed tab says Z", async () => {
  world.spaces[0].tabs[0].zoomed = true;
  const view = await mount(MOD);
  const bar = view.render();
  // What a tab draws: its icons (svg sources) and its fills, all the way down.
  const drawn = (el, out = []) => { const n = nodeOf(el); if (!n) return out;
    if (n.src) out.push(n.src); for (const [k, a] of n.calls) if (k === "bg") out.push(a[0]);
    for (const c of n.children) drawn(c, out); return out; };
  assert.ok(drawn(find(bar, "tab-t3")).includes("mods/workspace-chrome/spinner.svg"));
  assert.ok(drawn(find(bar, "tab-t2")).includes("#blocked"));
  assert.ok(!drawn(find(bar, "tab-t1")).some((d) => /spinner|#blocked|#done/.test(d)), "an idle tab shows neither");
  assert.equal(textOf(find(bar, "tab-t1")), "Review the login flow Z");
});

test("only the shown tab has a close button, and it closes that tab", async () => {
  const view = await mount(MOD);
  assert.ok(find(view.render(), "close-t1"));
  assert.equal(find(view.render(), "close-t2"), null);
  await view.click("close-t1");
  assert.deepEqual(ran("tab.close"), [{ id: "t1" }]);
});

test("a click shows a tab; a double-click renames it; a right-click opens its menu", async () => {
  const view = await mount(MOD);
  await view.trigger("tab-t2", "on_mouse_down:left", { click_count: 1 });
  await view.trigger("tab-t2", "on_mouse_up:left", {});
  assert.deepEqual(ran("tab.select"), [{ id: "t2" }]);
  await view.trigger("tab-t3", "on_mouse_down:left", { click_count: 2 });
  assert.deepEqual(ran("tab.rename"), [{ id: "t3" }]);
  await view.trigger("tab-t3", "on_mouse_down:right", {});
  const menu = world.overlays.at(-1);
  assert.equal(menu.mod, "menu");
  assert.deepEqual(menu.props, { tab: "tab", target: { id: "t3", space: "s1" } });
});

test("dragging a tab onto another moves it to that place (1 = first)", async () => {
  const view = await mount(MOD);
  await view.trigger("tab-t1", "on_mouse_down:left", { click_count: 1 });
  await view.trigger("tab-t3", "on_mouse_up:left", {});
  assert.deepEqual(ran("tab.move"), [{ id: "t1", index: 3 }]);
  assert.deepEqual(ran("tab.select"), []);
});

test("+ opens the new-tab menu", async () => {
  const view = await mount(MOD);
  await view.click("tab-new");
  assert.equal(world.overlays.at(-1).mod, "new-menu");
});

test("Git opens the side panel on the Git panel, and closes it again", async () => {
  const view = await mount(MOD);
  await view.click("panel-graph");
  assert.deepEqual(ran("layout.select"), [{ stack: "panel-body", child: "graph" }]);
  assert.deepEqual(ran("layout.show"), [{ id: "panel" }]);
  world.layout = summitLayout({ panel: "graph" }); // as Herdr shows it
  await view.click("panel-graph");
  assert.deepEqual(ran("layout.hide"), [{ id: "panel" }]);
});

test("Files switches an open Git panel to Files instead of closing it", async () => {
  world.layout = summitLayout({ panel: "graph" });
  const view = await mount(MOD);
  await view.click("panel-files");
  assert.deepEqual(ran("layout.select"), [{ stack: "panel-body", child: "files" }]);
  assert.deepEqual(ran("layout.hide"), []);
});

test("without Files among the welcome's panels there's no Files button; Git is always there", async () => {
  world.shared["workspace.panels"] = ["changes"];
  const view = await mount(MOD);
  assert.equal(find(view.render(), "panel-files"), null);
  assert.equal(find(view.render(), "panel-changes"), null);
  assert.ok(find(view.render(), "panel-graph"));
});

test("each space remembers its side panel: switching shows that space's, or none", async () => {
  world.layout = summitLayout({ panel: "graph" });
  const view = await mount(MOD);
  view.render(); // s1 shows Git
  show("s2"); view.render();
  assert.deepEqual(ran("layout.hide"), [{ id: "panel" }], "s2 never had one: closed");
  world.layout = summitLayout(); view.render();
  show("s1"); view.render();
  assert.deepEqual(ran("layout.select").at(-1), { stack: "panel-body", child: "graph" });
  assert.deepEqual(ran("layout.show").at(-1), { id: "panel" });
  assert.equal(JSON.parse(world.storage.get("panels")).s1, "graph");
});

test("a mouse wheel notch shows the next or previous tab", async () => {
  const view = await mount(MOD);
  view.view.wheel({ delta_lines: { x: 0, y: -1 } });
  view.view.wheel({ delta_lines: { x: 0, y: 1 } });
  assert.deepEqual(world.runs.map((r) => r.name), ["tab.next", "tab.prev"]);
});

test("where the system draws no window buttons, the bar draws them", async () => {
  world.window = { platform: "linux", buttons: true, visible: true };
  const view = await mount(MOD);
  await view.click("minimize"); await view.click("maximize"); await view.click("close-window");
  assert.deepEqual(world.runs.map((r) => r.name), ["window.minimize", "window.maximize", "window.close"]);
});
