// A stand-in for gpui-base: layout helpers are recording elements (gpui-kit.mjs); text fields and
// editors keep their text; scroll handles do nothing.
import { element } from "./gpui-kit.mjs";

export const v_flex = () => element("v_flex");
export const h_flex = () => element("h_flex");
// A virtual list draws its rows at once (up to 500), so tests can read them, under the list's own id.
// Rows can't hold handlers: the list takes their clicks (trigger(listId, "on_item_click", rowKey)).
// Its draw callback gets a cx that does nothing: what it starts (loading more) doesn't run.
const quiet = { spawn() {}, notify() {}, timer: { after() {}, every() {} } };
export const v_virtual_list = (...args) => {
  const [id, count, , , draw] = args;
  const list = element("v_virtual_list", { args }).id(id);
  if (typeof draw === "function") list.children(draw({ start: 0, end: Math.min(count, 500) }, quiet));
  return list;
};

// Unknown methods on a state or handle are no-ops, so a mod calling something new doesn't break.
function lenient(obj) {
  return new Proxy(obj, { get: (t, prop) => (prop in t || typeof prop === "symbol" ? t[prop] : () => undefined) });
}

function textState(opts = {}) {
  return lenient({
    text: opts.value ?? "", range: null, handlers: {}, focused: false, opts,
    value() { return this.text; },
    set_value(v) { this.text = String(v); },
    set_selected_range(r) { this.range = r; },
    replace(t) {
      const r = this.range ?? { start: this.text.length, end: this.text.length };
      this.text = this.text.slice(0, r.start) + t + this.text.slice(r.end);
      this.range = null;
    },
    on(event, fn) { this.handlers[event] = fn; },
    focus() { this.focused = true; },
    blur() { this.focused = false; },
    release() {},
  });
}

export const InputState = { new: (opts) => textState(opts) };
export const EditorState = { new: (opts) => textState(opts) };
export const TextareaState = { new: (opts) => textState(opts) };
export const Input = { new: (state) => element("Input", { state }) };
export const Textarea = { new: (state) => element("Textarea", { state }) };
export const Editor = { new: (state) => element("Editor", { state }) };
export const TextView = { markdown: (id, text) => element("TextView", { markdown: text }).id(id) };
export const Scrollbar = new Proxy({}, { get: (_t, name) => (...args) => element(`Scrollbar.${String(name)}`, { args }) });

function scrollHandle() {
  return lenient({
    offset: () => ({ x: 0, y: 0 }), content_size: () => ({ width: 0, height: 0 }), viewport_size: () => ({ width: 0, height: 0 }),
    scroll_to_item() {}, release() {},
  });
}
export const ScrollHandle = { new: scrollHandle };
export const VirtualListScrollHandle = { new: scrollHandle };
