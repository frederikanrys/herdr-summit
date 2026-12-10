// A recording stand-in for gpui-kit: every element remembers its id, its children (text or
// elements), its handlers (on_click, on_mouse_down:left, …) and every other call, and returns itself
// so the mods' chains work. Tests read the tree back through index.mjs (find, textOf, click).

export const NODE = Symbol("node");

export function element(kind, extra = {}) {
  const node = { kind, id: null, children: [], handlers: {}, calls: [], tooltip: null, ...extra };
  let proxy;
  const api = {
    id(v) { node.id = v; return proxy; },
    child(c) { if (c !== null && c !== undefined && c !== false) node.children.push(c); return proxy; },
    children(cs) { for (const c of cs ?? []) api.child(c); return proxy; },
    when(cond, fn) { return cond ? (fn(proxy) ?? proxy) : proxy; },
    when_some(v, fn) { return v !== null && v !== undefined ? (fn(proxy, v) ?? proxy) : proxy; },
    tooltip(t) { node.tooltip = typeof t === "string" ? t : null; return proxy; },
  };
  proxy = new Proxy(node, {
    get(_t, prop) {
      if (prop === NODE) return node;
      if (typeof prop === "symbol" || prop === "then") return undefined;
      if (prop in api) return api[prop];
      return (...args) => {
        if (prop.startsWith("on_")) {
          const fn = args.find((a) => typeof a === "function");
          node.handlers[typeof args[0] === "string" ? `${prop}:${args[0]}` : prop] = fn;
        } else node.calls.push([prop, args]);
        return proxy;
      };
    },
  });
  return proxy;
}

// Any object whose methods all return it: for builders the tests don't look into.
export function chain() {
  const p = new Proxy(function () {}, {
    get: (_t, prop) => (typeof prop === "symbol" || prop === "then" ? undefined : () => p),
    apply: () => p,
    construct: () => p,
  });
  return p;
}

export class View {}
export const div = () => element("div");
export const svg = (src) => element("svg", { src });
export const image = (src) => element("image", { src });
export const PathBuilder = chain();

// GPUI's window, as the shell exposes it to mods (window.paint_path draws a built path).
globalThis.window ??= { paint_path: (path, color) => element("path", { path, color }) };
