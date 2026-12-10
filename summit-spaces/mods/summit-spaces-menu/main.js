// Changed from Herdr's "menu" mod (herdr.dev), Apache License 2.0: see LICENSE-herdr.txt. The changes are Summit's (MIT).
// summit-spaces' menus and its group-name dialog, by props().view:
//   "space" { id }   a space's right-click: Herdr's space items (as mods/menu has them: Rename,
//                    worktrees, Close) with Move to group, Remove from group and New group….
//   "group" { id }   a group's right-click: New space here, Rename, Move up/down, Delete.
//   "name"  { action: "new" | "rename", id?, space?, machine? }   a dialog asking a group's name;
//                    "new" with a space puts that space in the new group.
// Groups are kept in shared "summit-spaces.groups" (mods/summit-spaces/groups.js). ↑/↓ Enter Esc in menus.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { run, props, closeOverlay, openOverlay, theme, spaces, panes, exec, shared, setShared } from "herdr";
import { read, create, rename, remove, assign, shift, groupOf } from "./groups.js";

const state = () => read(shared("summit-spaces.groups"));
const save = (s) => setShared("summit-spaces.groups", s);
const icon = (name) => `mods/workspace-chrome/${name}.svg`;

// Where a space is now: its first terminal's live folder, else where it was made (as mods/menu).
function place(s) {
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  return panes().find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder;
}

// A space's checkout: "main" (a repo's own), "linked" (a worktree), or null (as mods/menu).
async function checkout(folder, on) {
  const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: folder, on });
  const common = await exec("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: folder, on });
  if (top.code !== 0 || common.code !== 0) return null;
  return common.stdout.trim() === `${top.stdout.trim()}/.git` ? "main" : "linked";
}

const worktree = (args) => openOverlay({ mod: "worktree", kind: "dialog", ...(args.action === "open" ? { width: 560, height: 480 } : { width: 440, height: 260 }), props: args });
const askName = (p) => openOverlay({ mod: "summit-spaces-menu", kind: "dialog", width: 380, props: { view: "name", ...p } });

// The menu's items: { label, icon, act, line } (line: a separator above it).
function items(p, git) {
  if (p.view === "space") {
    const w = spaces().find((s) => s.id === p.id);
    if (!w) return [];
    const m = w.machine ?? null, st = state(), mine = groupOf(st, w.id, m);
    const others = st.groups.filter((g) => (g.machine ?? null) === m && g.id !== mine?.id);
    return [
      { label: "Rename", icon: "square-pen", act: () => run("space.rename", { id: w.id }) },
      ...(git ? [
        { label: "New worktree", icon: "git-branch", act: () => worktree({ space: w.id, action: "new" }) },
        { label: "Open worktree", icon: "git-branch", act: () => worktree({ space: w.id, action: "open" }) },
      ] : []),
      ...(git === "linked" ? [{ label: "Remove worktree", icon: "git-branch", act: () => worktree({ space: w.id, action: "remove" }) }] : []),
      ...others.map((g, i) => ({ label: `Move to ${g.name}`, icon: "folder", line: i === 0, act: () => save(assign(state(), w.id, g.id, m)) })),
      ...(mine ? [{ label: `Remove from ${mine.name}`, icon: "minus", line: !others.length, act: () => save(assign(state(), w.id, null, m)) }] : []),
      { label: "New group…", icon: "folder-plus", line: !others.length && !mine, act: () => askName({ action: "new", space: w.id, machine: m }) },
      { label: "Close", icon: "x", line: true, act: () => run("space.close", { id: w.id }) },
    ];
  }
  if (p.view === "group") {
    const st = state(), g = st.groups.find((x) => x.id === p.id);
    if (!g) return [];
    const same = st.groups.filter((x) => (x.machine ?? null) === (g.machine ?? null)), at = same.indexOf(g);
    return [
      { label: "New space here", icon: "plus", act: () => {
        setShared("summit-spaces.groups.pending", { group: g.id, known: spaces().map((s) => s.id), at: Date.now() });
        run("space.new", { machine: g.machine ?? "" });
      } },
      { label: "Rename group…", icon: "square-pen", act: () => askName({ action: "rename", id: g.id }) },
      ...(at > 0 ? [{ label: "Move up", icon: "chevron-left", act: () => save(shift(state(), g.id, -1)) }] : []),
      ...(at < same.length - 1 ? [{ label: "Move down", icon: "chevron-right", act: () => save(shift(state(), g.id, 1)) }] : []),
      { label: "New group…", icon: "folder-plus", act: () => askName({ action: "new", machine: g.machine ?? null }) },
      { label: "Delete group (keeps its spaces)", icon: "x", line: true, act: () => save(remove(state(), g.id)) },
    ];
  }
  return [];
}

export default class SpacesMenu extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.at = 0;
    this.git = null;
    if (p.view === "name") {
      const g = p.action === "rename" ? state().groups.find((x) => x.id === p.id) : null;
      this.input = InputState.new({ placeholder: "Group name", value: g?.name ?? "" });
      if (g) this.input.set_selected_range({ start: 0, end: g.name.length });
      this.input.on("change", (_e, cx) => cx.notify());
      this.input.on("submit", () => this.saveName());
      this.input.focus();
      cx.timer.after(400, () => this.input.focus());
      return;
    }
    this.handle = cx.focus_handle();
    this.handle.focus();
    const w = p.view === "space" && spaces().find((s) => s.id === p.id);
    const folder = w && place(w);
    if (folder) cx.spawn(async (cx) => {
      this.git = await checkout(folder, w.machine).catch(() => null);
      cx.notify();
    });
  }

  saveName() {
    const p = props() ?? {}, name = this.input.value().trim();
    if (!name) return;
    closeOverlay(p.overlay);
    if (p.action === "rename") { save(rename(state(), p.id, name)); return; }
    const id = `g${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
    let s = create(state(), id, name, p.machine ?? null);
    if (p.space) s = assign(s, p.space, id, p.machine ?? null);
    save(s);
  }

  choose(i) {
    const it = items(props() ?? {}, this.git)[i];
    if (!it) return;
    closeOverlay(props()?.overlay);
    it.act();
  }

  renderName(t, p) {
    const button = (id, text, primary, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8)
      .border_1().border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised)
      .text_color(primary ? t.solid_foreground : t.foreground).text_size(12.5).font_medium().cursor_pointer()
      .when(primary && !this.input.value().trim(), (el) => el.opacity(0.5))
      .hover((s) => s.opacity(0.88)).on_click(action).child(text);
    return v_flex().id("group-name").w_full().min_h(0).p(18).bg(t.popover).text_color(t.foreground)
      .on_key_down((e, cx) => { if (e.key === "escape") { closeOverlay(p.overlay); cx.stop_propagation(); } })
      .child(h_flex().items_center()
        .child(div().flex_1().text_size(15).font_semibold().child(p.action === "rename" ? "Rename group" : "New group"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(div().pt(16).pb(7).text_size(11.5).text_color(t.dim).child("Name"))
      .child(Input.new(this.input).h(36).px(10).rounded(9).border_1().border_color(t.accent).bg(t.background).text_size(12.8).text_color(t.foreground))
      .when(Boolean(p.space), (el) => el.child(div().pt(6).text_size(11.5).text_color(t.dim)
        .child(`${spaces().find((s) => s.id === p.space)?.name ?? "The space"} goes in it.`)))
      .child(h_flex().pt(20).gap(8).justify_end()
        .child(button("gn-cancel", "Cancel", false, () => closeOverlay(p.overlay)))
        .child(button("gn-save", p.action === "rename" ? "Rename" : "Create", true, () => this.saveName())));
  }

  render() {
    const t = theme();
    const p = props() ?? {};
    if (p.view === "name") return this.renderName(t, p);
    const list = items(p, this.git);
    return v_flex().id("spaces-menu").track_focus(this.handle).w_full().min_h(0).p(5).bg(t.popover).text_size(12.8)
      .on_key_down((e, cx) => {
        if (!list.length) return;
        if (e.key === "down") this.at = (this.at + 1) % list.length;
        else if (e.key === "up") this.at = (this.at + list.length - 1) % list.length;
        else if (e.key === "enter") this.choose(this.at);
        else if (e.key === "escape") closeOverlay(p.overlay);
        else return;
        cx.notify();
      })
      .children(list.map((it, i) => v_flex()
        .when(i > 0 && Boolean(it.line), (el) => el.child(div().mx(7).my(4).h(1).bg(t.border)))
        .child(h_flex().id(`smi-${i}`).h(31).px(8).gap(9).rounded(7).items_center().text_color(t.foreground)
          .when(i === this.at, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click(() => this.choose(i))
          .child(svg(icon(it.icon)).size(14).flex_none().text_color(t.muted))
          .child(div().flex_1().min_w(0).truncate().child(it.label)))));
  }
}
