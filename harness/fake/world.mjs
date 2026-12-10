// The fake world a mod sees in unit tests: Herdr's live data, shared state, files, programs run,
// commands run, overlays and notifications. reset() gives every test a fresh one.

export const HOME = "/home/test/.config/herdr-app";
export const world = {};

function fresh() {
  return {
    props: null,            // what props() returns
    shared: {},             // shared(key) / setShared(key, value)
    files: {},              // path -> text, for readTextFile (and mod.json files: installed mods)
    written: {},            // path -> text, from writeTextFile
    realFiles: [],          // folders whose files readTextFile reads from disk (realFiles())
    home: HOME,
    checking: false,        // what checking() returns
    spaces: [], panes: [], agents: [], machines: [], terminals: [], focused: null,
    layout: { id: "root", type: "row", children: [] },
    settings: { font_family: "JetBrains Mono", zoom: 1, dark: false },
    window: { platform: "macos", visible: true, active: true },
    exec: null,             // (cmd, args, options) => { code, stdout, stderr }, else every program succeeds silently
    execs: [],              // [{ cmd, args, options }] in the order run
    runs: [],               // [{ name, args }] from run()
    overlays: [],           // openOverlay() calls
    notifications: [],      // notify() calls
    commands: [],           // queued for nextCommand()
    storage: new Map(),     // localStorage
    clipboard: null,
    closed: false,          // the view closed its own overlay (props().overlay): later calls are errors
    tasks: [], timers: [], errors: [], notifies: 0,
  };
}

export function reset() {
  for (const k of Object.keys(world)) delete world[k];
  Object.assign(world, fresh());
}

// Marks a mod as installed in the home, as a sibling check (reading its mod.json) sees it.
export function installed(...names) {
  for (const n of names) world.files[`${world.home}/mods/${n}/mod.json`] = "{}";
}

globalThis.localStorage = {
  getItem: (k) => (world.storage.has(k) ? world.storage.get(k) : null),
  setItem: (k, v) => world.storage.set(k, String(v)),
  removeItem: (k) => world.storage.delete(k),
  clear: () => world.storage.clear(),
};

reset();
