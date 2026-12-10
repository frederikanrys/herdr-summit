// Changed from Herdr's "menu" and "confirm" mods (herdr.dev), Apache License 2.0: see LICENSE-herdr.txt. The changes are Summit's (MIT).
// The Files panel's right-click menu (mod summit-files), opened as a popup with
// props { items: ([label, action, disabled?] | "-")[], target: { panel, abs, path, dir } }.
// The panel decides the items and runs the action: the pick goes back as shared
// "summit-files.choice" = { ...target, action, at }. ↑/↓ move, Enter runs, Esc closes.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, setShared, theme } from "herdr";

export default class FilesMenu extends View {
  init(_props, cx) {
    this.at = -1;
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  choices() { return (props()?.items ?? []).filter((i) => i !== "-" && !i[2]); }

  choose(item) {
    const p = props();
    closeOverlay(p.overlay);
    setShared("summit-files.choice", { ...p.target, action: item[1], at: Date.now() });
  }

  // However it closes (a pick, Esc, a click beside it), the panel drops the row highlight.
  async close() { setShared("summit-files.menu", null); }

  render() {
    const t = theme(), items = props()?.items ?? [], list = this.choices();
    let n = -1;
    return v_flex().id("summit-files-menu").track_focus(this.handle).w_full().min_h(0).p(5).bg(t.popover).text_size(12.8).text_color(t.foreground)
      .on_key_down((e, cx) => {
        if (e.key === "down") this.at = (this.at + 1) % list.length;
        else if (e.key === "up") this.at = (this.at + list.length - 1) % Math.max(1, list.length);
        else if (e.key === "enter") { if (list[this.at]) this.choose(list[this.at]); }
        else if (e.key === "escape") closeOverlay(props().overlay);
        else return;
        cx.notify();
      })
      .children(items.map((it, i) => {
        if (it === "-") return div().mx(7).my(4).h(1).flex_none().bg(t.border);
        if (it[2]) return h_flex().id(`fm-${i}`).h(28).flex_none().px(9).items_center().text_color(t.dim).child(div().flex_1().truncate().child(it[0]));
        const index = ++n;
        return h_flex().id(`fm-${i}`).h(28).flex_none().px(9).rounded(6).items_center().cursor_pointer()
          .when(index === this.at, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click(() => this.choose(it))
          .child(div().flex_1().truncate().child(it[0]));
      }));
  }
}
