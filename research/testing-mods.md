# How other Herdr packages test their mods

Research for issue #2. The question: how do well-built Herdr packages test their mods, one mod at a time and end to end? How do they stub `herdr` and `gpui-kit` so a mod's `main.js` runs under `node --test`? How do they test against a running Herdr? How does a contributor run only the tests of the mod they changed?

This file records facts and trade-offs. It does not choose a testing strategy for Summit.

## Sources

All read on 2026-12-10 from each repository's default branch:

| Package | Commit | What it is |
|---|---|---|
| [munza/herdr-mods](https://github.com/munza/herdr-mods) | `35425e6` (2026-11-25) | 10 mods and a layout, one folder per mod, `node --test` with no packages |
| [stefanoginella/herdr-powertools](https://github.com/stefanoginella/herdr-powertools) | `f374d28` (2026-12-10) | about 20 mods in `packages/<feature>/mods/<name>/`, tests beside the code, a screenshot sandbox |
| [ChmaraX/herdr-gitview](https://github.com/ChmaraX/herdr-gitview) | `ec167de` (2026-12-07) | a Rust engine plus Herdr app mods; the third example, found through the GitHub topic `herdr-mod` |

Other repositories with the `herdr-mod` topic were skimmed for test files. Most popular ones are Go or Rust tools that drive Herdr from outside (for example `kryptamine/herdr-auto-title`, `DnzzL/herdr-automations`), so their tests say little about testing mods. `ChmaraX/herdr-nvim` shares herdr-gitview's approach (`herdr-app/e2e/herdr-stub.mjs`, a Docker e2e box).

## Summary

All three run mod code under plain `node --test` with no npm packages, and none can run Herdr in ordinary CI. They differ in how they get past the `import ... from "herdr"` and `"gpui-kit"` lines:

| | munza/herdr-mods | herdr-powertools | herdr-gitview |
|---|---|---|---|
| How a mod's code is loaded | Read the files as text, strip `import`/`export`, run them in a `node:vm` context whose globals are the fake Herdr | Same idea, one shared helper: `docs/tests/mod-view.mjs` strips imports and runs one file in `vm.runInNewContext` | Real ES module imports. A `node:module` `registerHooks` resolve hook maps `herdr`, `gpui-kit` and `gpui-base` to in-memory fake modules |
| The fake Herdr | Written per test file: a `world({...})` factory with options for each scenario | Per test: each test passes only the host functions it uses | One `test/stub.mjs` shared by all tests, with a mutable `world` and `reset()` |
| The fake gpui-kit | A `Proxy` element that records children, ids, colors and handlers, so tests find a node by id and call its `on_click` | `View: class {}` plus whatever the test passes | An inert `Proxy` element (records nothing) |
| Where tests live | `<mod>/tests/*.test.cjs` | Beside the code: `packages/<feature>/mods/<name>/*.test.mjs` | `herdr-app/test/*.test.mjs`, one folder for all mods |
| Running one mod's tests | `node --test better-files/tests/*.test.cjs` | `node --test packages/<feature>/mods/*/*.test.mjs`; the pre-push hook runs only changed packages | Not separated by mod (the package is a few mods that work together) |
| CI | Node tests on Ubuntu and macOS | Node tests on Ubuntu and Windows, plus file-consistency checks | Node tests on Ubuntu and Windows, plus install e2e against a stand-in `herdr-app` |
| Against a running Herdr | `herdr-app check` by hand, required by the PR template | `herdr-app check` by hand, plus a sandboxed second Herdr for screenshots | A scripted e2e run in a private Herdr on macOS, a Docker box with the real Linux app, and a manual Windows workflow |

## munza/herdr-mods

### Layout and rules

Each mod is a folder with `mods/<mod>/` (what Herdr loads), `tests/`, `README.md`, `RECIPE.md`, `preview.png` and `sync.sh`. CONTRIBUTING.md:

> **Keep the tooling plain.** Tests are `node --test` with no packages.

> tests/             node --test files, with Herdr's API stubbed

### Stubbing technique 1: glue the mod's files into one `vm` script

The bigger mods (Better Files, Branch PR, Branch Issue, Better Sidebar, Better Tabs, Better Alerts) read their source files in import order, strip the `import` and `export` lines, and run the result in a `node:vm` context. The context's globals are the fake Herdr and gpui-kit, so the stripped `import { exec } from "herdr"` is answered by a global `exec`. From `better-files/tests/files.test.cjs`:

```js
const FILES = ['settings.js', 'files/model.js', /* ... */ 'views/context-menu.js', 'main.js'];
const source = FILES.map((f) => fs.readFileSync(path.join(root, f), 'utf8'))
    .join('\n')
    .replace(/^import\s+[\s\S]*?;$/gm, '')
    .replace(/^export default (\w+);$/m, 'globalThis.Mod = $1;')
    .replace(/^export /gm, '')
  + '\nObject.assign(globalThis, { parseStatus, markKey, /* ... */ });';
```

AGENTS.md lists the cost as a gotcha: a new file must be added to `FILES` in import order, and top-level names must be unique across the mod.

The fake world is a factory with an option for each thing a scenario varies (folder tree, git status, machine, platform, `checking`, overrides for `exec`, `readTextFile`, `watchFolder`). It records what the mod asked for in arrays (`ran`, `execs`, `sent`, `clipboard`, `overlays`):

```js
function world({ spaceFolder = '/repo', tree = TREE, status = ' M b.md\0...', machine = null,
                 platform = 'macos', execOverride, checking = false, /* ... */ } = {}) {
  const ran = [], execs = [], /* ... */;
  const cx = { notify() {...}, spawn(fn) {...}, timer: { every: (_ms, fn) => timers.push(fn), after: ... }, ... };
  const context = {
    View: class {}, div: el, h_flex: el, v_flex: el, /* every gpui-kit/gpui-base name used */
    theme: () => new Proxy({}, { get: (_t, k) => `#${String(k)}` }),
    spaces: () => ..., panes: () => live.panes, shared: (k) => store.get(k), run: (name, args) => { ran.push([name, args]); ... },
    exec: async (bin, args, options) => { execs.push([bin, ...args]); /* canned answers for git, sh, mdfind */ },
    checking: () => checking, /* ... */
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  const mod = new context.Mod();
  mod.init({}, cx);
  ...
}
```

The fake `el()` is a `Proxy` that records children, `id`, colors and handlers, so tests can render, find a node by id, and click it:

```js
const find = (node, id) => (node?.elementId === id ? node : node?.nodes?.map((n) => find(n, id)).find(Boolean));
const click = (h, id, event = { click_count: 1 }) => { const node = find(h.mod.render(), id); ...; node.handlers.click(event, h.cx); };
```

A typical test then reads as a scenario (from the same file):

```js
test('herdr-app check starts no listing, watch, settings task, or timer', () => {
  const h = world({ checking: true });
  assert.deepEqual(h.execs, []);
  assert.deepEqual(h.timers, []);
  assert.doesNotThrow(() => h.mod.render());
});
```

### Stubbing technique 2: import a pure file as a `data:` URL

Files with no Herdr imports (`better-config/mods/better-config/model.js`, `better-search/.../model.js`) are imported whole as a `data:` URL, which also works from a CommonJS test:

```js
const load = () =>
  import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(path.join(root, "mods/better-config/model.js"), "utf8"))}`);
```

`better-changes/tests/changes.test.cjs` uses a third variant: `new Function(stripped source + "return {...}")` for model files, and runs the mod against real Git in temporary repositories.

### The test that keeps schema and defaults in step

Every mod describes its settings once in `mod.schema.json`; the code keeps its defaults in one `DEFAULT_SETTINGS` literal. One test in `better-config/tests/config.test.cjs` walks every folder that has `mods/<name>/mod.json` and checks, for each mod:

- `mod.json` points at `./mod.schema.json`, ships no `settings`, and passes its schema (a small JSON Schema checker in the test file, for the keywords these schemas use);
- every setting has a title, description and a default that fits its type;
- the defaults, nested back into an object, pass the settings schema;
- the code's `DEFAULT_SETTINGS`, found by scanning the mod's `.js` files for `const DEFAULT_SETTINGS = {` and evaluating the balanced object literal, has exactly the same keys and values as the schema's defaults.

```js
test("this repository's mods ship a schema their mod.json passes, with their code's defaults", async () => {
  const mods = fs.readdirSync(repo).filter((dir) => fs.existsSync(path.join(repo, dir, "mods", dir, "mod.json")));
  for (const name of mods) {
    ...
    for (const [key, value] of Object.entries(flatten(code)))
      assert.deepEqual(described[key], value, `${name}: ${key} defaults to ... in code but ... in mod.schema.json`);
    assert.deepEqual(Object.keys(described).sort(), Object.keys(flatten(code)).sort(), `${name}: schema and code know different settings`);
  }
});
```

A new mod is covered without registering it (README.md). The site build separately checks each README's settings table against the schema.

Other cross-file tests: `estro/tests/packaging.test.cjs` checks that every mod the layout names exists or ships with Herdr, every toolbar button points at a real panel and icon, and the layout holds no personal paths; `branch-pr/tests/packaging.test.cjs` and `branch-issue/...` check packaging.

### Per-mod runs, CI and local

- One mod: `node --test better-files/tests/*.test.cjs` (each RECIPE's "Done when" says `node --test tests/*.test.cjs` from the mod folder).
- Everything: `node --test */tests/*.test.cjs site/tests/*.test.cjs` (CONTRIBUTING.md, `.github/workflows/tests.yml`).
- CI (`.github/workflows/tests.yml`) runs the Node tests on `ubuntu-latest` and `macos-latest` with Node 24, plus `gofmt`/`go vet`/`go test` for two Go helpers and `swiftc -typecheck` for a Swift helper. The workflow says why Herdr is not in CI: "The Node tests stub Herdr's API, so they need only Node. `herdr-app check` needs the app and still runs locally."
- Tests that run real shell scripts for another platform skip where its tools are missing (`{ skip: process.platform !== 'win32' }`).
- CI job names are required checks in a ruleset exported to `.github/rulesets/main.json`.

### Against a running Herdr

Only `herdr-app check <mod>/mods/<mod>` and trying it by hand. Each mod's `sync.sh` rsyncs `mods/<mod>/` into `${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/<mod>/` (a symlink loads code but not icons). The PR template has a checkbox for `herdr-app check` and asks, per platform, "in the app / tests only". Better Changes' README notes the check's limit: "`herdr-app check` only draws the empty state, so a mistake in a list or the commit box shows up only in the running panel." No scripted scenarios or screenshot tests were found.

## stefanoginella/herdr-powertools

### Layout and rules

Mods live in `packages/<feature>/mods/<name>/` with their tests beside the code (`history.test.mjs` next to `history.js`). Most tests import pure modules directly (`import * as H from "./history.js"`), so logic is split out of `main.js` into files with no Herdr imports. CONTRIBUTING.md: "A bug fix should come with a test when the logic can run under `node`."

### Stubbing technique: one shared helper, the host passed per test

`docs/tests/mod-view.mjs` is the whole harness (about 25 lines):

```js
const sourceOf = url => readFileSync(url, "utf8").replace(/^import .*;$/gm, "");

export function functionsFrom(moduleURL, host, names) {
  const source = sourceOf(moduleURL).replace(/^export (?:default )?/gm, "");
  return runInNewContext(source + "\n({" + names.join(", ") + "})", host, { filename: moduleURL.pathname });
}

export function view(moduleURL, host = {}) {
  const source = sourceOf(moduleURL)
    .replace("export default class ", "const Mod = class ")
    .replace(/^export /gm, "");
  return runInNewContext(source + "\nnew Mod()", { View: class {}, ...host }, { filename: moduleURL.pathname });
}

export function events() {
  const jobs = [];
  const cx = { notify() {}, spawn(fn) { jobs.push(fn(cx)); }, sleep(ms = 0) { return new Promise(resolve => setTimeout(resolve, ms)); } };
  return { cx, async settle() { while (jobs.length) await Promise.all(jobs.splice(0)); } };
}
```

Its header: "Test imports supply only the services the interaction uses. No owner's app state or CLI is read." Because the `import` lines are removed, anything the mod imported from a sibling file must be passed in the host too (for example `{ H, alias: {} }`). From `packages/back-and-forward/mods/back-and-forward/history.test.mjs`:

```js
const host = {
  H, alias: {}, checking: () => false, focused: () => focus(), layout: layoutTree, spaces: () => ALL,
  // The mod runs in its own realm: copy its arguments into this one to compare them.
  run: (command, args) => commands.push([command, JSON.parse(JSON.stringify(args))]),
  props: () => null, nextCommand: () => new Promise(() => {}),
  localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
};
const m = view(new URL("./main.js", import.meta.url), host);
m.init(null, cx);
```

Tests then call the view's methods (`m.go(-1, cx)`) and assert on the recorded `run` commands and timers, rather than rendering and clicking. Several tests run real programs against temporary folders: Git fixtures (`git-panel`, `git-diff`), real `sh` scripts (`file-explorer/sh.test.mjs`), and ripgrep (`go-to-file`).

### Per-mod runs, CI and local

- One package: `node --test packages/<feature>/mods/*/*.test.mjs` (CONTRIBUTING.md).
- Everything: `node --test packages/*/mods/*/*.test.mjs` (CI).
- A `pre-push` hook (`.githooks/pre-push`, turned on with `git config core.hooksPath .githooks`) finds the packages the pushed commits change and runs only their tests:

```sh
changed=$(pushed_files | sed -n 's|^packages/\([^/]*\)/.*|\1|p' | sort -u)
for pkg in $changed; do
  tests=$(git ls-files "packages/$pkg/*.test.mjs")
  ...
  out=$(unset $(git rev-parse --local-env-vars); node --test $tests 2>&1) || { ...; fail "the tests of $pkg fail"; }
done
```

  It unsets Git's own variables first, because in a linked worktree a hook gets `GIT_DIR` and the tests' fixture `git init`/`commit` would otherwise run against the repository itself. The hook also checks that the Herdr home holds what the checkout does (`python3 docs/sync-mods.py --check`), that helper files copied between mods are still identical (`docs/check-shared.py`), and that gallery images are current.
- CI (`.github/workflows/checks.yml`) runs all tests on `ubuntu-latest` and `windows-latest` (Node LTS, ripgrep installed), plus the shared-helper and gallery checks. Its header: "The hook's sync check and `herdr-app check` need Herdr itself, so they stay on the contributor's machine."
- `python3 docs/sync-mods.py [--watch] [--home <dir>]` copies the mods into a Herdr home (copies, not symlinks: "Herdr does not reload a mod it reaches through a link"). `--home` plus `HERDR_APP_HOME` tests in a separate app home.

### Against a running Herdr

- By hand: sync, `herdr-app check ~/.config/herdr-app/mods/<name>`, `herdr-app status`, then use it. CONTRIBUTING.md: "The check loads a mod but doesn't click, drag or type in it, so nothing replaces using it."
- A screenshot sandbox, `docs/screenshots/` (macOS only, about ten minutes for a full `retake.sh`). It is for the README pictures, not a test suite, but it is the most complete scripted driving of a real Herdr among the three:
  - `lib.sh` points every `herdr-app` and `hc` call at a second Herdr: `HOME`, `HERDR_APP_HOME`, `HC_SESSION`, `XDG_*` under `/var/tmp/herdr-app-demo`, with `HERDR_TELEMETRY=0` and stubs first on `PATH`.
  - `build.sh` builds that home from nothing: stub `docker`, `ddev` and `gh` scripts that answer from JSON files, six made-up projects, a copy of the repository with branches and uncommitted changes. It also `sed`s the copied mods so `window()?.visible` and `app()?.active` read as true, because a minimized sandbox window is reported as not visible and the mods would then read nothing.
  - `launch.sh` starts the app with `env -i` and only the sandbox variables.
  - A `stage` mod (`docs/screenshots/stage/main.js`), put only in the sandbox, reads `stage.json` from the app home and runs its steps: `{ shared: [key, value] }`, `{ overlay: {...} }`, `{ run: [command, args] }`. Shell helpers `h` (`herdr-app do`), `req` (stage, then draw) and `shot` (`herdr-app shot`) drive it.
  - Stand-in agents (`agents/run.sh`) print a fixed screen and report a status with OSC 7501.
  - What cannot be driven from a shell is listed: "typing, hovering, dragging and selecting."
  - Known traps (README): a background window draws nothing, and a mod takes a request in shared state only when it draws, so `draw` forces frames with `herdr-app shot`; requests older than about ten seconds are dropped; pointer hover marks stay in shots.
- When Herdr updates, a `.claude/skills/herdr-update` skill and its log `checks.md` list what was tried by hand and what was not.

## ChmaraX/herdr-gitview (third example)

### Stubbing technique: a module resolve hook

`herdr-app/test/stub.mjs` is imported first by every test. It registers a synchronous `node:module` hook that answers `herdr`, `gpui-kit` and `gpui-base` with fake modules, so the mods' files load unchanged, with their real imports and exports:

```js
import { registerHooks } from "node:module";

export const world = { shared: {}, spaces: [], panes: [], focused: null, props: null, runs: [], ... };
globalThis.__gvWorld = world;
export function reset({ spaces = [], panes = [], focused = null, props = null, layout = null, platform = "macos" } = {}) { ... }

const HERDR = `
const w = globalThis.__gvWorld;
export const shared = (k) => w.shared[k];
export const run = (name, args) => { w.runs.push([name, args ?? null]); };
export const exec = async (...args) => { if (w.exec) return w.exec(...args); throw new Error("no exec in unit tests"); };
...`;
const GPUI = `
const el = () => new Proxy({}, { get: (t, k) => (k === "when" ? (c, f) => (c ? f(el()) : el()) : () => el()) });
export const div = factory, svg = factory, h_flex = factory, v_flex = factory; ...
export class View {}`;
const url = (src) => `data:text/javascript,${encodeURIComponent(src)}`;
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "herdr") return { url: url(HERDR), shortCircuit: true };
    if (spec === "gpui-kit" || spec === "gpui-base") return { url: url(GPUI), shortCircuit: true };
    return next(spec, ctx);
  },
});
```

A test then imports the mod's own file:

```js
import { world, reset } from "./stub.mjs";
const { panelRule, listPlacement } = await import("../mods/gitview/placement.js");
```

`module.registerHooks` is a newer Node API (synchronous in-thread hooks, added in Node 22.15 and 23.5, still marked release candidate in the [Node docs](https://nodejs.org/api/module.html#moduleregisterhooksoptions)); gitview's CI uses Node 22. A dynamic `import()` after the stub is needed, because static imports are resolved before the hook is registered.

### Per-mod runs, CI and local

All mod tests are in one folder, `node --test herdr-app/test/*.test.mjs`, named by feature (`panel.test.mjs`, `diffview.test.mjs`), not by mod. CI (`.github/workflows/ci.yml`) runs them on Ubuntu and Windows next to `cargo test`, plus an `install-e2e` job on Ubuntu, macOS and Windows that installs into a private app home against a stand-in `herdr-app` and `hc` (`examples/herdr_app_stub.rs`), and a few Windows jobs for the TUI plugin.

### Against a running Herdr

- `herdr-app/e2e/run.sh` (macOS, trusted code only): runs the unit tests first, then sources `lib.sh`, which starts a private Herdr with its own `HERDR_APP_HOME`, `HC_SESSION` and `XDG_*`, unsets every inherited `HERDR_*`/`HC_*` variable, points `HERDR_RELEASES_URL` at a dead port so nothing updates, pre-seeds `shared.json`, `settings.json` and `update-notes.json` to skip the welcome and "Updated" screens, and launches the app in the background (`open -g -n`). The script builds a scratch Git repo, a dummy agent and a fake second machine, then drives features three ways: `herdr-app do` for app commands; mod commands added for scripts (`gitview.click:<path>`, `gitview.button:stage:<path>`, handled in `mods/gitview/keys.js` along the same code path as the mouse); and `keys.py`, which posts key events to the private app's process only. It asserts on Git, terminal text (`hc read`), `herdr-app status`, and the mods' shared state and trace files, with `PASS`/`FAIL`/`SKIP` lines, `until_` polling, and one `herdr-app shot` screenshot per step into an artifacts folder; it kills the app and its terminals at the end.
- `tests/box/` (Docker, Linux, offline): the real Linux Herdr app and herdr-core on Xvfb with real X input, plus the Rust toolchain. `box test <name>` runs all tests; `box scene <name> <scene.sh> --run before|after` runs a scene script and films the app's frames. Its README says code from someone else's pull request runs only in the box, never on the maintainer's machine.
- `.github/workflows/windows-real-app.yml`: run by hand; installs the official herdr-core and app on a hosted Windows runner, installs gitview, opens the panel on a change, stages it, and uploads screenshots. Described as "best effort".
- AGENTS.md: "New tests check what a user sees, end to end. A bug fix gets a regression test only where the scene and the existing tests leave a gap."

## Common facts across the three

- No package runs a real Herdr in its required CI. `herdr-app check` and the running app stay local (gitview's Docker box and manual Windows workflow are the exceptions, both outside the required checks).
- munza and powertools pass `checking` in their fake host, and munza tests the guard directly: under `herdr-app check` a mod starts no `exec`, watch or timer. gitview's stub has no `checking`, and its tests import the mods' logic files, not `main.js`.
- All three record commands instead of running them: `run`, `exec`, `setShared`, `openOverlay` push into arrays the test asserts on.
- Stripping `import` lines (munza, powertools) means a mod's sibling imports must be glued in or passed in by hand; a resolve hook (gitview) keeps the real module graph, but needs a newer Node and one global fake.
- Values passed from a `vm` context are objects of another realm, so tests copy them (`JSON.parse(JSON.stringify(args))`) before `deepEqual`.
- Each scripted run against a live app uses its own app home and core session (`HERDR_APP_HOME`, `HC_SESSION`, `XDG_*`), never the person's own, and turns off telemetry, sound and updates.
- Shared state is the bridge for scripts: munza and gitview add mod commands (`<mod>.<command>`) that scripts reach through `herdr-app do`; powertools stages requests through a dedicated mod.
- A background or minimized Herdr window draws nothing, and mods that pause while the window is hidden or inactive read nothing; both scripted setups work around this (forced `herdr-app shot` frames, `sed` on the copied mods, or `E2E_FOREGROUND=1`).

## Options this suggests for Summit

Summit today has `tests/*.test.mjs` for pure logic files with no Herdr imports, run together, and one `smoke.sh` that drives the person's own running Herdr through `herdr-app do`, a temporary Git fixture and state files the mods write to `data/smoke-state/`. These are the options the three packages show, with their trade-offs. None is chosen here.

### Where tests live, and running one mod's tests

1. **A `tests/` folder per mod** (munza): `mods/<mod>/` plus `<mod>/tests/`. One mod: `node --test <mod>/tests/*.test.cjs`. Clear ownership; needs the repo laid out by mod rather than as a Herdr home.
2. **Tests beside the code** (powertools): `mods/<name>/*.test.mjs`. One mod: `node --test mods/<name>/*.test.mjs`; a glob runs all. The test files then sit in the mod folder that gets copied into Herdr, unless the sync excludes them (powertools copies with rsync).
3. **One test folder, named by feature** (gitview, and Summit now). Simple, but no built-in way to run one mod's tests except a name filter (`node --test --test-name-pattern`).
4. **Changed-only runs**: a pre-push hook or CI step that maps changed paths to mods and runs only those tests (powertools). Fast feedback; the full suite still has to run somewhere (powertools runs all in CI).

### Loading `main.js` under Node

1. **Strip imports and run in `node:vm`** with globals as the fake host (munza, powertools). Works on any Node version and in CommonJS; the test can see top-level functions. Costs: sibling imports must be glued in order or passed in; top-level names must be unique; the fake must supply every gpui-kit name used; cross-realm values need copying.
2. **A resolve hook** that maps `herdr` and `gpui-kit` to fake modules (gitview). The mod loads as real ES modules with its real imports; one shared fake. Costs: Node 22.15+ and an API not yet marked stable; tests import the mod dynamically after the stub; one global `world` must be reset per test.
3. **Keep moving logic into files with no Herdr imports** and test those directly (powertools for most tests, Summit now). Cheapest and most stable; does not cover the view or the glue in `main.js`.

### What the fake gpui-kit records

- An inert element (gitview) is enough to check that `render()` does not throw and to test methods.
- A recording element (munza) lets a test render, find a node by id, check its text or colors, and call its click handler, which tests the view without the app.

### Cross-mod consistency tests

- A schema-and-defaults test like munza's applies if Summit mods describe settings in `mod.schema.json` and code defaults in one `DEFAULT_SETTINGS`.
- Packaging tests (munza's `estro`): every mod a layout names exists, every icon path exists, nothing personal in shipped files. Useful before the repo is public.
- A shared-helper check (powertools' `check-shared.py`): files copied between mods stay identical.

### Against a running Herdr

1. **`herdr-app check` per mod, locally**, as a required step in the PR template (all three). Cheap; only loads the mod and draws its first state.
2. **A scripted scenario against a private Herdr** (gitview's `e2e/run.sh`, powertools' sandbox): its own `HERDR_APP_HOME`, `HC_SESSION` and `XDG_*`, a temporary fixture, assertions on `herdr-app status`, `hc read` and shared state, screenshots with `herdr-app shot`. This is what Summit's `smoke.sh` does, except that `smoke.sh` runs in the person's own Herdr home. A private instance isolates the run and allows one scenario script per mod; it costs setup (starting and stopping a second app, seeding its home, working around a hidden window drawing nothing).
3. **Script-only mod commands** (`<mod>.click:<path>`, gitview) or a staging mod (powertools) let a script reach UI paths that `herdr-app do` cannot. Costs: test-only code paths in the mods.
4. **A container with the real Linux app** (gitview's box): runs untrusted pull requests away from the person's machine and could run in CI. The heaviest setup by far.

### CI

- All three run the Node tests in CI on at least two operating systems and keep anything that needs Herdr local. If Summit's mods run real shell commands, tests that need a given platform's tools skip elsewhere (munza) or CI installs them (powertools installs ripgrep).
