// Changed from Herdr's "prompt" and "confirm" mods (herdr.dev), Apache License 2.0: see LICENSE-herdr.txt. The changes are Summit's (MIT).
// The Files panel's questions (mod summit-files): a name for New file, New folder and Rename, or a
// yes for Delete. Opened as a dialog with props { mode: "new-file" | "new-folder" | "rename" |
// "delete", title, value, dir, target: { panel, abs, path, dir } }. The panel does the work: the
// answer goes back as shared "summit-files.choice" = { ...target, action, name, at }.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { props, closeOverlay, setShared, theme } from "herdr";

const ACTION = { "new-file": "create-file", "new-folder": "create-folder", rename: "do-rename", delete: "do-delete" };
const BUTTON = { "new-file": "Create", "new-folder": "Create", rename: "Rename", delete: "Delete" };

// New file and folder may name a path below the folder (notes/today.md); Rename only a name.
function problem(mode, name) {
  if (!name.trim()) return "Type a name";
  const parts = name.split("/");
  if (mode === "rename" && parts.length > 1) return "A name can't contain /";
  if (parts.some((p) => p === "" || p === "." || p === "..")) return "Use a name, or folder/name, inside this folder";
  return null;
}

export default class FilesDialog extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.handle = cx.focus_handle();
    this.error = null;
    if (p.mode === "delete") { this.handle.focus(); return; }
    this.text = p.value ?? "";
    this.input = InputState.new({ value: this.text });
    // Rename selects the name without its extension, as Finder does.
    const dot = p.dir ? -1 : this.text.lastIndexOf(".");
    if (this.text) this.input.set_selected_range({ start: 0, end: dot > 0 ? dot : this.text.length });
    this.input.on("change", (_e, cx) => { this.text = this.input.value(); this.error = null; cx.notify(); });
    this.input.on("submit", (_e, cx) => { this.submit(); cx?.notify?.(); });
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
  }

  submit() {
    const p = props();
    if (p.mode !== "delete") {
      this.error = problem(p.mode, this.text);
      if (this.error) return;
      if (p.mode === "rename" && this.text === p.value) { closeOverlay(p.overlay); return; }
    }
    closeOverlay(p.overlay);
    setShared("summit-files.choice", { ...p.target, action: ACTION[p.mode], name: this.text ?? null, at: Date.now() });
  }

  render() {
    const t = theme(), p = props() ?? {}, del = p.mode === "delete";
    const button = (id, text, bg, fg, border, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8)
      .border_1().border_color(border).bg(bg).text_color(fg).text_size(12.5).font_medium().cursor_pointer()
      .hover((s) => s.opacity(0.88)).on_click(action).child(text);
    return v_flex().id("summit-files-dialog").track_focus(this.handle)
      .on_key_down((e, cx) => {
        if (e.key === "escape") closeOverlay(props().overlay);
        else if (e.key === "enter" && del) this.submit();
        else return;
        cx.stop_propagation();
      })
      .size_full().min_h(0).p(18).bg(t.popover).text_color(t.foreground)
      .child(h_flex().items_center().gap(8)
        .child(div().flex_1().min_w(0).truncate().text_size(15).font_semibold().child(p.title ?? ""))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .when(del, (el) => el.child(div().pt(12).flex_1().min_h(0).text_size(13).text_color(t.muted)
        .child(p.dir ? "This folder and everything in it is deleted for good. Move to Trash keeps a way back."
          : "This file is deleted for good. Move to Trash keeps a way back.")))
      .when(!del, (el) => el
        .child(div().pt(16).pb(7).text_size(11.5).text_color(t.dim).child("Name"))
        .child(Input.new(this.input).h(36).px(10).rounded(9).border_1().border_color(this.error ? t.ansi1 : t.accent).bg(t.background).text_size(12.8).text_color(t.foreground))
        .child(div().pt(6).h(22).text_size(11.5).text_color(this.error ? t.ansi1 : t.dim)
          .child(this.error ?? (p.mode === "rename" ? "" : "folder/name.md makes the folders too"))))
      .child(h_flex().pt(14).gap(8).justify_end()
        .child(button("fd-cancel", "Cancel", t.raised, t.foreground, t.input, () => closeOverlay(props().overlay)))
        .child(del ? button("fd-ok", BUTTON[p.mode] ?? "OK", t.ansi1, "#ffffff", t.ansi1, () => this.submit())
          : button("fd-ok", BUTTON[p.mode] ?? "OK", t.solid, t.solid_foreground, t.solid, (_e, cx) => { this.submit(); cx.notify(); })));
  }
}
