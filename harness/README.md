# Harness

What Summit's tests run on. See [Testing strategy per mod](https://github.com/frederikanrys/herdr-summit/issues/10) for the why.

## `fake/`: Herdr without Herdr, for unit tests

Import it first in a test: it makes `herdr`, `gpui-kit` and `gpui-base` resolve to fakes (a Node module resolve hook, Node 22.15+), so the test loads a mod's real `main.js` with its real imports.

```js
import { world, reset, installed, mount, find, textOf } from "../../harness/fake/index.mjs";
const MOD = new URL("../mods/summit-viewer/main.js", import.meta.url);
beforeEach(() => reset());

test("Follow asks Files to reveal the file", async () => {
  installed("summit-files");                       // a sibling mod, as a mod.json in the home
  world.files["/work/notes.md"] = "# Notes\n";      // what readTextFile finds
  const view = await mount(MOD, { tab: "t1", file: "/work/notes.md" });   // props
  await view.click("viewer-follow");                // an element's on_click, by id
  assert.equal(world.shared["summit-files.reveal"].file, "/work/notes.md");
});
```

- **`world`** (`fake/world.mjs`) is what the mod sees and does: `props`, `shared`, `files`, `spaces`, `panes`, `settings`, `window`, `exec` (a handler for programs; every program succeeds silently without one), and what it did: `runs` (commands), `execs`, `overlays`, `notifications`, `written`. `reset()` gives each test a fresh one.
- **`mount(url, props)`** creates the view, runs its `init`, lets its tasks run, and returns `render()`, `click(id)` and `settle()`.
- **Elements record** their id, text, children and handlers (`fake/gpui-kit.mjs`): `find(tree, id)` finds one, `textOf(el)` reads its text. Styling calls are recorded too, in `nodeOf(el).calls`, but tests should check what a person sees (text, which buttons exist, what a click does), not styles.
- **Not faked:** layout and drawing (sizes, scrolling, the editor's own behaviour). Those belong in the live tests.

## `sync` and `test`

- `harness/sync` copies every package into a Herdr home (`HERDR_APP_HOME`, default `~/.config/herdr-app`).
- `harness/test [package…|--changed]` runs packages' tests.
