// The fake Herdr for unit tests. Importing this first makes "herdr", "gpui-kit" and "gpui-base"
// resolve to the fakes in this folder (a Node module resolve hook), so a test imports a mod's real
// main.js with its real imports. Then:
//   const view = await mount(new URL("../mods/x/main.js", import.meta.url), props)
//   view.render()                 the tree the view draws now
//   find(tree, "some-id")         an element by id; textOf(el) its text
//   await view.click("some-id")   calls its click handler, as a click would, and lets tasks finish
// reset() before each test gives a fresh world (world.mjs); set world.* to shape what the mod sees.
import { registerHooks } from "node:module";
import { spawnSync } from "node:child_process";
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
// does, and returns a task that knows when it's done; sleep waits a turn of the event loop, not the
// time asked; timers are only recorded (fireTimers() runs the one-shot ones).
function context() {
  const cx = {
    notify() { world.notifies++; },
    spawn(fn) {
      let done = false;
      const task = (async () => fn(cx))().catch((e) => { world.errors.push(e); }).finally(() => { done = true; });
      task.is_done = () => done;
      world.tasks.push(task);
      return task;
    },
    sleep: () => new Promise((r) => setImmediate(r)),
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

// Runs the one-shot timers set so far (cx.timer.after), as if their time had come, then lets tasks run.
export async function fireTimers() {
  const due = world.timers.filter((t) => !t.every);
  world.timers = world.timers.filter((t) => t.every);
  for (const t of due) t.fn(context());
  await settle();
  if (world.errors.length) throw world.errors[0];
}

// Makes these programs really run (in their cwd), for a test on a real folder or repo: realPrograms(["sh", "git"]).
// The rest still succeed silently, unless world.exec answers them. A shell script that names one of
// `never` (default: open, trash, pbcopy) is never run, so a test can't touch the desktop or the clipboard.
const SHELLS = new Set(["sh", "bash", "zsh"]);
export function realPrograms(names, never = ["open", "trash", "pbcopy"]) {
  const allowed = new Set(names), before = world.exec;
  const risky = (cmd, args) => never.includes(cmd) || (SHELLS.has(cmd) && args.some((a) => never.some((n) => new RegExp(`(^|[^\\w-])${n}([^\\w-]|$)`).test(a))));
  world.exec = (cmd, args, options) => {
    if (!allowed.has(cmd) || risky(cmd, args)) return before?.(cmd, args, options);
    const r = spawnSync(cmd, args, { cwd: options?.cwd, encoding: "utf8" });
    return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? String(r.error ?? "") };
  };
}

// Makes readTextFile read the files under these folders from disk (a test's temporary folder).
export function realFiles(...dirs) { world.realFiles.push(...dirs); }

export async function mount(url, props = null) {
  world.props = props; world.closed = false;
  const { default: View } = await import(url);
  const cx = context();
  const view = new View();
  view.init(props, cx);
  await settle();
  if (world.errors.length) throw world.errors[0];
  return {
    view, cx,
    render: () => view.render(cx),
    // A left click; modifiers: { platform, shift, control, alt } for a Cmd- or Shift-click.
    click(id, modifiers = {}) {
      return this.trigger(id, "on_click", { click_count: 1, modifiers: { shift: false, alt: false, control: false, platform: false, ...modifiers }, position: { x: 0, y: 0 } });
    },
    // Any handler the element recorded, by its name ("on_mouse_down:right", "on_item_click", …), with
    // what it receives first (default: a mouse event at 0,0 with no modifiers), then cx.
    async trigger(id, handlerName, event = { position: { x: 0, y: 0 }, modifiers: { shift: false, alt: false, control: false, platform: false } }) {
      const el = find(view.render(cx), id);
      if (!el) throw new Error(`nothing with id ${id}`);
      const handler = nodeOf(el).handlers[handlerName];
      if (!handler) throw new Error(`${id} has no ${handlerName} handler`);
      handler(event, cx);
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
