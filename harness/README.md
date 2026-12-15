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
- **`mount(url, props)`** creates the view, runs its `init`, lets its tasks run, and returns `render()`, `click(id, modifiers)`, `trigger(id, "on_mouse_down:right", event)` (any recorded handler) and `settle()`.
- **Time:** `cx.sleep` waits one event-loop turn; `cx.timer` only records, and `fireTimers()` runs the one-shot timers set so far.
- **Real files:** `realFiles(dir)` makes `readTextFile` read the files under `dir` from disk.
- **Virtual lists** draw all their rows (up to 500) under the list's own id, so `textOf` reads them. Their rows can't hold handlers: click one with `trigger(listId, "on_item_click", rowKey)`. What the draw callback starts (loading more) doesn't run.
- **Real programs:** `realPrograms(["sh", "git"])` makes those really run in their `cwd`, for a test on a temporary folder or repo (Files lists folders and pastes with `sh`). A shell script naming `open`, `trash` or `pbcopy` never runs (nor those programs), so tests can't touch the desktop or the clipboard.
- **Elements record** their id, text, children and handlers (`fake/gpui-kit.mjs`): `find(tree, id)` finds one, `textOf(el)` reads its text. Styling calls are recorded too, in `nodeOf(el).calls`, but tests should check what a person sees (text, which buttons exist, what a click does), not styles.
- **Closing ends a view's tasks**, as in Herdr: after a view closes its own overlay (`props().overlay`), what it does in that same turn happens, and a `run`, `notify`, `setShared` or `openOverlay` after an `await` becomes a test error (the live test of Go to File found this).
- **As in Herdr**, `readTextFile` of a file that isn't there resolves empty (`null`) rather than failing: check content, not success (the live tests found this).
- **Not faked:** layout and drawing (sizes, scrolling, the editor's own behaviour). Those belong in the live tests.

## `live/`: a private Herdr, for live tests

A package's `tests/live.sh` (bash) sources `harness/live/lib.sh` and runs its scenarios in a second Herdr that has its own home, core session and XDG folders, so yours is never touched, and can run while you work. Everything is removed when the script ends.

```bash
ART=${ART:-${TMPDIR:-/tmp}/summit-live/summit-viewer}      # where screenshots go
. "$(dirname "$0")/../../harness/live/lib.sh"
LIVE_SHARED='"summit-viewer.follow": true' start_herdr summit-viewer   # packages to install; seeded shared state
fx=$(workspace "README.md=# Workspace\n")                 # a committed git repo with these files
open_space "$fx"                                           # a space on it, focused: SPACE, TAB, TERM_PANE
herdr-app do pane.split --pane "$TERM_PANE" --direction right --mod summit-viewer --props '{"file": "…"}'
noerr "the file opens" opened                              # no new errors in the app; screenshot opened.png
expect "Follow reveals it" reveal 'd.get("file","")' "$fx/README.md"   # a mod's data/smoke-state/reveal.json
finish
```

- Every `herdr-app` and `hc` call in the script goes to the private Herdr (the library exports its `HERDR_APP_HOME` and `HC_SESSION`).
- It starts in the background. If its window doesn't answer within 15 s it's started again in the foreground (it comes to the front once); `LIVE_FOREGROUND=1` does that from the start.
- `LIVE_BOUNDS='x, y, width, height'` sets the window (default `60, 60, 1280, 820`). `LIVE_HOME=1` makes the private Herdr's home the run's own folder, so a demo folder shows as `~/lighthouse`, not as a `/private/tmp/…` path.
- Paths stay short (`/tmp/sl.XXXX`): the core's socket lives under the private state folder, and macOS allows 103 bytes for a socket path.
- Since herdr-core 0.1.23 a new space may not get the focus: `open_space` selects it and waits.
- macOS may not draw a window in the background, so `expect` makes it draw (a screenshot) while it waits, and mods write their test state from the frame that draws it.
- `open_mod <mod>` / `close_mod <mod>` open or close a mod's dialog and wait until it is (`mod.open` toggles, so a toggle that hasn't landed yet would flip the next one).
- **Test hooks:** a script can't click, type or drag, so each package that needs it has a test hook: it takes requests from `data/smoke/<mod>.json` (or `data/open/` for Files) and writes what it draws to `data/smoke-state/<mod>.json`. A hook is on only when `data/smoke/<mod>.on` holds something as the mod starts; `start_herdr` writes one for every mod it installs, so outside the private Herdr the hooks do nothing.
- `summit/tests/live.sh` is the end-to-end test: every package installed, the summit layout shown, and the flows across packages.
- What a script can't do: type, hover, drag or select. Check behaviour through `herdr-app do`, state files and screenshots.

## `pictures`, `promo` and `demo.sh`: the pictures and the clip

- `harness/pictures` makes every package's `preview.png`; `harness/promo` makes `summit/promo.gif`, the 10-second clip at the top of the README (an agent changes a file, it opens beside the terminal, Git shows what changed, Shift twice finds a file). Both run a private Herdr on the same demo project, built by `demo.sh`, so nothing of anyone's own shows. Look at what they make before committing it.
- `promo` shoots each moment through the test hooks; `promo.py` adds the captions and fades the shots into the GIF with ffmpeg (`brew install ffmpeg`), and leaves an MP4 of it beside the shots.

## `sync` and `test`

- `harness/sync` copies every package into a Herdr home (`HERDR_APP_HOME`, default `~/.config/herdr-app`).
- `harness/test [--unit] [package…|--changed]` runs the repo-wide checks in `tests/` (the copies packages share, such as Go to File's icons from Files, kept in step, and each package's version agreeing across `mod.json`, README and CHANGELOG), then packages' unit tests and, without `--unit`, their live tests; the pre-push hook runs `--unit --changed`.
- `harness/check [package…]` runs `herdr-app check` on every mod (`HERDR_APP` picks the app). CI runs it with the latest Herdr release, fetched by `ci/install-herdr` with its checksum checked.

## `bump` and `release`: versions and tags

- `harness/bump <package> <patch|minor|major|X.Y.Z>` releases what's under "Unreleased": the CHANGELOG heading gets the version and date, and the version goes into the mods' `mod.json`, the README and, for `summit`, its RECIPE. `versions.mjs` is where these places are read and written.
- `harness/release [--dry-run]` tags each package whose CHANGELOG version has no tag yet (`<package>-v<version>`, annotated, pushed) and makes its GitHub release from the changelog entry. CI runs it on `main` once the tests pass; it refuses a commit that isn't on `origin/main`.
