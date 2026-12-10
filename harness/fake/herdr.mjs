// A stand-in for Herdr's "herdr" module, reading and writing the fake world (world.mjs). Every
// function Herdr declares in herdr.d.ts exists here; the ones a test has no use for return an empty
// or harmless value.
import { readFileSync } from "node:fs";
import { world } from "./world.mjs";

const pending = () => { const p = new Promise(() => {}); p.cancel = () => {}; return p; };

// Live data
export const props = () => world.props;
export const spaces = () => world.spaces;
export const panes = () => world.panes;
export const agents = () => world.agents;
export const machines = () => world.machines;
export const terminals = () => world.terminals;
export const focused = () => world.focused;
export const layout = () => world.layout;
export const layoutOptions = () => ({});
export const layouts = () => ["summit"];
export const commands = () => [];
export const keys = () => [];
export const placement = () => null;
export const updates = () => ({ notes: [] });
export const telemetry = () => ({ enabled: false });
export const settings = () => world.settings;
export const window = () => world.window;
export const themes = () => [];
export const fonts = () => [];
// Every colour is its own name ("#accent"), so a test can tell which one was used.
export const theme = () => new Proxy({}, { get: (_t, name) => (typeof name === "string" ? `#${name}` : undefined) });

// Shared state
export const shared = (key) => world.shared[key];
export const setShared = (key, value) => { if (alive(`setShared("${key}")`)) world.shared[key] = value; };

// Acting. As in Herdr, a view that closes its own overlay has its unfinished tasks cancelled: what it
// does in the same turn still happens, anything after an await doesn't, and is recorded as an error.
function alive(what) {
  if (world.closed !== true) return true;
  world.errors.push(new Error(`${what} after the view closed its own overlay: Herdr cancels its tasks then, so this never happens`));
  return false;
}
export const run = (name, args = {}) => { if (alive(`run("${name}")`)) world.runs.push({ name, args }); return null; };
export const openOverlay = (options) => { if (!alive("openOverlay")) return null; world.overlays.push(options); return `overlay-${world.overlays.length}`; };
export const closeOverlay = (id) => {
  world.overlays = world.overlays.filter((_o, i) => `overlay-${i + 1}` !== id);
  if (id && id === world.props?.overlay && !world.closed) { world.closed = "closing"; queueMicrotask(() => { world.closed = true; }); }
};
export const notify = (n) => { if (alive("notify")) world.notifications.push(n); };
export const nextCommand = () => (world.commands.length ? Promise.resolve(world.commands.shift()) : pending());
export const setAgentOrder = () => {};
export const setWindowTitle = () => {};
export const setBadge = () => {};
export const presentUpdateNotes = () => {};

// The machine
export const checking = () => world.checking;
export const appHome = () => world.home;
export const home = () => world.home.replace(/\/\.config\/herdr-app$/, "");
export async function exec(cmd, args = [], options = {}) {
  world.execs.push({ cmd, args, options });
  return (world.exec && (await world.exec(cmd, args, options))) ?? { code: 0, stdout: "", stderr: "" };
}
export const hc = (args) => exec("hc", args);
// As in Herdr: a file that isn't there comes back empty (null), not as an error. With
// world.realFiles (realFiles()), files under those folders are read from disk.
export async function readTextFile(path) {
  if (path in world.files) return world.files[path];
  if (world.realFiles.some((dir) => path.startsWith(dir + "/"))) { try { return readFileSync(path, "utf8"); } catch { return null; } }
  return null;
}
// As Herdr's: with `expected`, the write fails unless the file still holds that text.
export async function writeTextFile(path, text, expected) {
  if (expected !== undefined && expected !== null && world.files[path] !== expected) throw new Error("the file changed on disk");
  world.written[path] = text; world.files[path] = text;
}
export const watchFolder = () => pending();
export const knownAgents = async () => [];
export const pickFolder = async () => null;
export const pickFiles = async () => null;
export const playSound = () => {};
export const terminalRows = () => null;

// Feedback (the app's own form)
export const feedbackPreview = () => null;
export const feedbackPasteImage = async () => null;
export const feedbackPickImages = async () => null;
export const feedbackAttachImages = async () => null;
export const feedbackClearImages = () => {};
export const sendFeedback = async () => null;
