// A space's sessions, drawn under its row in the Spaces list: each tab once, as its agents
// (icon, what the agent says it's doing, how long in its state, status) or, with no agent,
// as its terminal (program, title, folder). Tree lines join them to the space. Hovered, a row
// offers to close it. A sub-agent without a pane isn't listed here; the Agents list shows those.

import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { run } from "herdr";
import { age, topStatus } from "./model.js";
export { sessionsOf } from "./model.js";

function icon(p, size, color) {
  if (!p?.icon) return svg("mods/workspace-chrome/terminal.svg").size(size).flex_none().text_color(color);
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

// The agents list's marks: a spinner, a "Needs you" pill, a done dot, an idle ring.
export function mark(t, status, compact = false) {
  if (status === "working") return svg("mods/workspace-chrome/spinner.svg").size(12).mx(1).flex_none().text_color(t.working).spin(900);
  if (status === "blocked" && compact) return div().size(14).flex_none().rounded(4).bg(t.blocked + "26").text_size(10.5).font_bold().text_color(t.blocked).flex().items_center().justify_center().child("!");
  if (status === "blocked") return div().flex_none().px(6).h(18).rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).flex().items_center().child("Needs you");
  if (status === "idle") return div().size(7).mx(3).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
  if (status === "done") return div().size(7).mx(3).flex_none().rounded(4).bg(t.done);
  return div().size(7).mx(3).flex_none();
}

// The count and chevron at a space row's right end; folds or opens its sessions.
export function foldToggle(t, id, list, folded, toggle) {
  const top = folded ? topStatus(list) : null;
  return h_flex().id(`sessions-fold-${id}`).flex_none().h(18).px(4).gap(3).items_center().rounded(4)
    .text_size(11).text_color(t.dim).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
    .tooltip(folded ? "Show sessions" : "Hide sessions")
    // The row selects on mouse up after its own press: a press here must not reach it.
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click((_e, cx) => { cx.stop_propagation(); toggle(cx); })
    .when(top === "blocked" || top === "done", (el) => el.child(mark(t, top, true)))
    .child(String(list.length))
    .child(svg(`mods/workspace-chrome/chevron-${folded ? "right" : "down"}.svg`).size(11));
}

const ARMED_MS = 4000;
const busy = (s) => s.kind === "agent" && (s.status === "working" || s.status === "blocked");

// Closes a session: an agent alone in its tab, or a tab without an agent, closes the tab
// (the space's last tab asks first, as Herdr does); an agent beside other panes closes its pane.
// One that's working or needs you asks for a second click within ARMED_MS.
function close(view, s, cx) {
  if (busy(s) && !(view.armed?.key === s.key && Date.now() - view.armed.at < ARMED_MS)) {
    const armed = (view.armed = { key: s.key, at: Date.now() });
    cx.timer.after(ARMED_MS, (cx) => { if (view.armed === armed) { view.armed = null; cx.notify(); } });
    cx.notify();
    return;
  }
  view.armed = null;
  if (s.kind === "agent" && s.panes > 1) run("pane.close", { pane: s.pane });
  else run("tab.close", { id: s.tab.id });
  cx.notify();
}

function closeButton(t, view, s) {
  const armed = view.armed?.key === s.key;
  return h_flex().id(`session-close-${s.key}`).flex_none().h(18).items_center().justify_center().rounded(5).cursor_pointer()
    .when(armed, (el) => el.px(6).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).child("Close?"))
    .when(!armed, (el) => el.w(18).text_color(t.dim).hover((st) => st.bg(t.hover).text_color(t.foreground))
      .child(svg("mods/pane/close.svg").size(12)))
    .tooltip(armed ? "Click again to close it while it's working" : s.kind === "agent" && s.panes > 1 ? "Close this pane" : "Close this tab")
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click((_e, cx) => { cx.stop_propagation(); close(view, s, cx); });
}

// One session row. `rail`: where the space's tree line runs (px from the list's left edge);
// `last`: its line ends here; `view`: the Spaces view, which keeps the hovered and armed rows.
function row(t, s, rail, last, now, view) {
  const on = s.focused;
  const hovered = view.hoveredSession === s.key || view.armed?.key === s.key;
  return h_flex().id(`session-${s.key}`).relative().h(26).flex_none().pl(rail + 16).pr(8).gap(7).items_center()
    .rounded(8).text_size(12.5).cursor_pointer()
    .when(on, (el) => el.bg(t.raised))
    .hover((st) => st.bg(t.hover))
    .on_hover((over, cx) => {
      if (over) view.hoveredSession = s.key;
      else if (view.hoveredSession === s.key) view.hoveredSession = null;
      cx.notify();
    })
    .tooltip([s.name, s.tab.named ? null : `tab ${s.tab.index}`, s.detail].filter(Boolean).join(" · "))
    .on_click(() => run("pane.focus", { pane: s.pane }))
    // The line down from the space, and its elbow into this row.
    .when(!last, (el) => el.child(div().absolute().left(rail).top(0).bottom(0).border_l(1.5).border_color(t.input)))
    .child(div().absolute().left(rail).top(0).h(13).w(9).border_l(1.5).border_b(1.5).rounded_bl(6).border_color(t.input))
    .child(icon(s.program, 14, s.kind === "agent" ? t.foreground : t.dim))
    .child(div().flex_1().min_w(0).truncate()
      .text_color(on ? t.foreground : s.kind === "agent" && s.status !== "idle" ? t.foreground : t.muted)
      .child(s.name))
    // Hovered, the details make room for the close button; the status stays.
    .when(!hovered && s.kind === "tab" && Boolean(s.detail), (el) => el.child(div().flex_none().max_w(80).truncate().text_size(11).text_color(t.dim).child(s.detail)))
    .when(!hovered && s.kind === "tab" && s.panes > 1, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(`${s.panes} panes`)))
    .when(!hovered && s.kind === "agent" && Boolean(s.since), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(age(now - s.since))))
    .when(hovered, (el) => el.child(closeButton(t, view, s)))
    .when(s.kind === "agent", (el) => el.child(mark(t, s.status)));
}

// The space's row with its sessions under it, as one child of the list (it scrolls by children).
export function withSessions(spaceRow, t, list, rail, view) {
  if (!list.length) return spaceRow;
  const now = Date.now();
  return v_flex().flex_none().child(spaceRow)
    .children(list.map((s, i) => row(t, s, rail, i === list.length - 1, now, view)));
}
