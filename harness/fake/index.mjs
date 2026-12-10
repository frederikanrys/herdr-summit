// The fake Herdr for unit tests. Importing this first makes "herdr", "gpui-kit" and "gpui-base"
// resolve to the fakes in this folder (a Node module resolve hook), so a test imports a mod's real
// main.js with its real imports. Then:
//   const view = await mount(new URL("../mods/x/main.js", import.meta.url), props)
//   view.render()                 the tree the view draws now
//   find(tree, "some-id")         an element by id; textOf(el) its text
//   await view.click("some-id")   calls its click handler, as a click would, and lets tasks finish
// reset() before each test gives a fresh world (world.mjs); set world.* to shape what the mod sees.
import { registerHooks } from "node:module";
import { world, reset, installed, HOME } from "./world.mjs";
import { NODE } from "./gpui-kit.mjs";

const FAKES = {
  herdr: new URL("./herdr.mjs", import.meta.url).href,
  "gpui-kit": new URL("./gpui-kit.mjs", import.meta.url).href,
  "gpui-base": new URL("./gpui-base.mjs", import.meta.url).href,
};
registerHooks({
  resolve(specifier, context, next) {
    return FAKES[specifier] ? { url: FAKES[specifier], shortCircuit: true } : next(specifier, context);
  },
});

export { world, reset, installed, HOME };

// The context object Herdr hands a view: spawn runs the task's first part right away, as Herdr
// does; timers are only recorded (fire them from world.timers when a test needs to).
function context() {
  const cx = {
    notify() { world.notifies++; },
    spawn(fn) {
      const task = (async () => fn(cx))().catch((e) => { world.errors.push(e); });
      world.tasks.push(task);
      return task;
    },
    timer: {
      every(ms, fn) { world.timers.push({ ms, fn, every: true }); },
      after(ms, fn) { world.timers.push({ ms, fn }); },
    },
    focus_handle() { return { focused: false, focus() { this.focused = true; }, blur() { this.focused = false; } }; },
    stop_propagation() {},
    write_to_clipboard(text) { world.clipboard = text; },
  };
  return cx;
}

// Lets the view's tasks run until each has finished or waits on something that never comes in a
// test (a watch, the next key command): a few event-loop turns, since the fakes answer at once.
export async function settle() {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
}

export async function mount(url, props = null) {
  world.props = props;
  const { default: View } = await import(url);
  const cx = context();
  const view = new View();
  view.init(props, cx);
  await settle();
  if (world.errors.length) throw world.errors[0];
  return {
    view, cx,
    render: () => view.render(cx),
    async click(id) {
      const el = find(view.render(cx), id);
      if (!el) throw new Error(`nothing with id ${id} to click`);
      const handler = nodeOf(el).handlers.on_click;
      if (!handler) throw new Error(`${id} has no click handler`);
      handler({ click_count: 1 }, cx);
      await settle();
      if (world.errors.length) throw world.errors[0];
    },
    settle,
  };
}

const nodeOf = (x) => (x && typeof x === "object" ? x[NODE] ?? null : null);

export function find(tree, id) {
  const n = nodeOf(tree);
  if (!n) return null;
  if (n.id === id) return tree;
  for (const c of n.children) { const f = find(c, id); if (f) return f; }
  return null;
}

export function textOf(tree) {
  if (tree === null || tree === undefined) return "";
  if (typeof tree === "string" || typeof tree === "number") return String(tree);
  const n = nodeOf(tree);
  if (!n) return "";
  return [n.markdown ?? "", ...n.children.map(textOf)].filter(Boolean).join(" ");
}

export { nodeOf };
