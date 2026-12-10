# Summit Tabs

The tab bar across the top of the Summit layout. On the left is a small colored square for the space you are in, with its first letter or emoji. Next come that space's tabs as rounded pills. Each shows its program's icon, a name that follows the agent's live title, and a spinner or dot when the agent is working or needs you. On the right are a + button for a new tab, and Files and Git buttons that open the side panel. Each space remembers which panel it had open.

![Summit Tabs](preview.png)

## Install

For the agent adding this package to the Herdr home (`~/.config/herdr-app`). Summit Tabs belongs to the Summit layout. Installing the `summit` package installs it, and that layout's `tabs` block already shows it. On its own it fits only a clone of Herdr's `main` (step 4).

1. **Tell the person first**, before you copy anything:
   - **Programs:** none in normal use.
   - **Files outside its folder:** it draws icons from Herdr's shipped mods (`mods/files/file.svg`, `mods/pane/close.svg`, `mods/workspace-chrome/spinner.svg`) and from summit-git (`mods/summit-git/icons/graph.svg`). It writes no files.
   - **Test hook:** as the bar starts, it reads `data/smoke/summit-tabs.on` in the Herdr home. Only when that file exists and isn't empty does it run `sh` to take requests from `data/smoke/summit-tabs.json`, watch `data/smoke/` and write `data/smoke-state/summit-tabs.json`. An install never creates that file.
   - **Network:** none.
2. **Copy** `mods/summit-tabs/` (relative to the package folder) to `mods/summit-tabs/` in the Herdr home.
   - Leave out `gpui-kit.d.ts` and `jsconfig.json`: Herdr writes them itself.
   - Copy nothing else from the package: not `README.md`, `RECIPE.md`, `preview.png` or `tests/`.
   - If `mods/summit-tabs/` exists already: when its `mod.json` has `"title": "Tabs"` and `cloned_from` `tabs`, it is an earlier copy of this package, so ask before replacing it. Anything else: stop and ask. Never rename the folder: the Summit layout names the mod `summit-tabs`.
3. **Keys:** none. The package has no `keys.json`.
4. **Place.** Read the shown layout's file first. Note whether `layout.error` exists in the Herdr home before you edit a layout.
   - **The Summit layout:** nothing to place. Its `tabs` block holds `summit-tabs`.
   - **Herdr's `main`:** it is read-only. Clone it with `herdr-app do layout.clone '{"name":"main","as":"my-layout"}'`. Cloning switches the window to the clone, so tell the person first. Then go on as for a clone of `main`.
   - **A clone of `main`** (its `cloned_from.name` is `main`): Summit Tabs can replace the tab bar. Ask the person first, then:
     - Set the `content` of the block with id `tabs` to `{ "mod": "summit-tabs" }`. Keep its `"window_drag": true`.
     - The Files and Git buttons need the nodes `panel` (a column), `panel-body` (a stack inside it), and `panel-body`'s children `files` and `graph`. A clone of `main` has `panel`, `panel-body` and `files`, but no `graph`.
     - Install summit-files and summit-git from their recipes. Summit Files' recipe sets the `files` block to `{ "mod": "summit-files", "props": { "bare": true } }`.
     - Add `{ "id": "graph", "type": "block", "content": { "mod": "summit-git" } }` to `panel-body`'s `children`.
     - Without summit-git, the Git button has no icon and opens an empty panel.
   - **Any other layout:** tell the person that Summit Tabs is meant for the Summit layout, and ask before going on.
   - The colour chip reads the shared key `space.colors`. summit-spaces fills it, and so do Herdr's own Spaces lists. A space without an entry gets `ansi6`.
   - After editing a layout, `layout.error` must be absent or unchanged.
5. **Check:** `herdr-app check <Herdr home>/mods/summit-tabs`, with the Herdr home's path for `<Herdr home>`. It passes when it prints `check passed: …` and exits 0. WARN lines after it, such as "a reload stranded script tasks that will never settle", are expected: the mod's timers and tasks outlive the one-shot check. The check doesn't lay out the mod. It doesn't check that summit-files, summit-git or Herdr's shipped mods (`files`, `pane`, `workspace-chrome`; always there in a real Herdr) are present.

## What you see

The bar fills its block: 42px high in Summit, across the work column, from the sidebar's edge to the window's right edge. Its background is the theme's `chrome`, with a 1px `border` line along the bottom. Contents are centered vertically, 3px apart, with 10px padding on each side. From left to right:

- **Space chip.** A 24px square with 6px corners. It is filled with the space's sidebar color and shows its first letter in upper case (12px, bold, white). A name that starts with an emoji shows the emoji. A 1px by 18px `border` line with 5px on each side separates it from the tabs.
- **Tabs.** The shown space's tabs, in order, in a strip that scrolls sideways when they don't fit. Each pill is 29px high with 7px corners, 10px side padding, 7px between its parts, and 12.8px text. The shown tab has a `raised` fill, a 1px `border` outline and `foreground` text. The others blend into the bar (`chrome` fill and outline, `muted` text). A pill holds, in order:
  - the program's icon at 14px, if it has one (a one-color icon is tinted `muted`);
  - its name, cut with an ellipsis past 170px;
  - its status mark, if any;
  - on the shown tab only, a 12px close cross in `dim`.
- **+** A 26px square with 6px corners and `dim` text.
- **Files** and **Git.** 26px high, 8px side padding, 6px corners, 12px text, a 14px icon then the label. The one whose panel is open has a `selected` fill and `foreground` text. Otherwise they have a `chrome` fill and `muted` text. Files shows only when Files is among the panels chosen in Herdr's welcome (or before the welcome has saved a choice). Git is always there.

The tab's name:

- A name the person gave stays.
- An unnamed tab, or one named after its program, takes the agent's live title (its status glyph removed). It keeps the program's name when the title says nothing: empty, the terminal's address, the program's own name, a path, or something with `@` (user@host).
- A tab without an agent shows its program's name, or "Terminal".

The tab's program is its first agent's, else its first pane's.

## How it behaves

**Status.** A tab shows the most urgent status of its agents:

- working: a 12px ring spinner in the theme's `working` color, turning once every 900ms;
- blocked: a 6px dot in `blocked`;
- done (finished while you weren't looking): a 6px dot in `done`;
- idle: nothing.

A tab with a zoomed pane has " Z" after its name.

**The space chip.** Hovering dims it slightly and shows a tooltip: "Space: <name>. Click to switch." When the space's git branch is not main or master and differs from its name, the branch follows the name: "Space: 🚀 launch · feature/rocket. Click to switch." A click opens Herdr's picker, the list of spaces and tabs to go to. A second click closes it.

**Tabs.**

- A click shows the tab.
- A double-click asks for a new name.
- A right-click opens Herdr's tab menu: Rename, New tab, Close.
- Pressing on one tab and releasing on another moves the pressed tab to the other one's place. There is no drag preview.
- The close cross closes the tab.
- Hovering a tab gives it the `hover` fill.
- When the shown tab changes, or a tab before it grows (a rename, a status mark), the strip scrolls just enough to keep the shown tab in view.

**The wheel.** Over the bar, the wheel goes through the tabs: down for the next tab, up for the previous one.

- A mouse wheel moves one tab per notch.
- A touchpad or smooth-scrolling wheel moves one tab after about 20px of movement, then one per 60px more. It moves at most one tab every 100ms.
- A pause of 250ms, or a change of direction, starts counting again.

**+** opens Herdr's new-tab menu (a 250 by 512px popup) to start a shell or an agent.

**Files and Git.**

- When the side panel is closed, either button opens it on that panel.
- When it is open on that button's panel, the button closes it.
- When it is open on the other panel, the button switches to its own.

Hovering a button gives it the `hover` fill.

**The side panel each space remembers.**

- Each space keeps its own side panel: Files, Git, or closed.
- Switching spaces shows that space's panel, or closes the panel if the space never had one open.
- Opening, switching or closing the panel by any means (these buttons, a key, a command) is recorded for the shown space.
- The choice is kept across restarts.
- The first time the bar sees a space, the panel is left as it is.

**The window.** The bar's empty parts drag the window, and a double-click on them maximizes it. The chip, the tabs and the buttons don't drag. With the sidebar hidden, the bar starts after the macOS window buttons.

## Built from

**The mod.** One mod, `mods/summit-tabs/`:

- `main.js`: a single `View`.
- `mod.json`: `{ "place": "none", "title": "Tabs" }`, plus `cloned_from` (`tabs`, 0.1.20).
- `win-min.svg`, `win-max.svg`, `win-restore.svg`, `win-close.svg`: 16px stroked icons for window buttons on Windows (see Watch out).

**The layout it expects.** Summit's `layouts/summit.json` provides these nodes:

- `tabs`: the block holding this mod, 42px, `window_drag: true`;
- `sidebar`: read for its `size.px` and `hidden`;
- `panel`: a column, hidden at first;
- `panel-body`: a stack inside `panel`, with children `files` (`summit-files`) and `graph` (`summit-git`);
- root `titlebar: "none"` and `traffic_lights` (`[12, 16]` in Summit).

The mod finds nodes by id in `layout()`.

**Herdr functions.** From `herdr`:

- data: `spaces`, `panes`, `layout`, `window`, `settings`, `theme`, `shared`;
- actions: `run`, `openOverlay`;
- the test hook only: `exec`, `appHome`, `readTextFile`, `watchFolder`, `checking`.

From `gpui-kit` and `gpui-base`: `div`, `svg`, `image`, `h_flex`, `ScrollHandle`.

**Commands.**

| What | Command |
|---|---|
| Show a tab | `tab.select {id}` |
| Rename | `tab.rename {id}` (no name: Herdr asks) |
| Close | `tab.close {id}` |
| Move by dragging | `tab.move {id, index}` (index is 1-based: the target's position + 1) |
| Wheel | `tab.next`, `tab.prev` |
| Open the side panel | `layout.select {stack: "panel-body", child}` then `layout.show {id: "panel"}` |
| Close the side panel | `layout.hide {id: "panel"}` |
| Chip | `mod.open {name: "picker"}` |
| Window buttons | `window.minimize`, `window.maximize`, `window.close` |

**Overlays.**

- Herdr's `menu` as a popup, 200px wide, with props `{ tab: "tab", target: { id, space } }`.
- Herdr's `new-menu` as a popup, 250 by 512px.

**Shipped assets.**

- `mods/files/file.svg` (Files button);
- `mods/pane/close.svg` (tab close, and the window close button off Windows);
- `mods/workspace-chrome/spinner.svg` (working).

**From summit-git.** `mods/summit-git/icons/graph.svg` (Git button). If summit-git is missing, the Git button has no icon and its panel is empty.

**Shared state it reads.**

- `space.colors`: per space id, a theme color name or `#rrggbb`. summit-spaces fills it, and Herdr's picker uses it too.
  - The six palette names map to the same fixed colors the sidebar uses: `ansi6` #22a99a, `ansi3` #e3814f, `ansi4` #5b8def, `ansi5` #8b7cf6, `ansi2` #3fae6a, `ansi1` #d9649a.
  - Any other name is looked up in `theme()`.
  - A space with no entry is `ansi6`.
- `workspace.panels`: the panels chosen in Herdr's welcome.
  - The Files button shows when this includes `files`. Unset counts as `["files"]`.
  - `changes` is ignored: Summit has no Changes panel, and the Git panel shows and commits uncommitted changes.
  - `graph` is always allowed.

**localStorage.** `panels` holds a JSON object from space id to `"files"`, `"graph"` or `null` (closed).

**From Herdr's `tabs` mod.** Most of this mod is Herdr's shipped `tabs` mod (0.1.20):

- the tab names, the status marks and the scroll-into-view;
- clicks, drag, rename, menu and close;
- the wheel and the window buttons;
- the window-button padding;
- the per-space panel memory.

Summit added:

- the space chip and its divider;
- Git in place of Changes, and the `workspace.panels` default `["files"]`;
- Files and Git toggling through one function (shared with the test hook);
- the test hook;
- its own copies of the window-button icons.

## Watch out

- **The panel memory fights the layout if done naively.** A switch to another space runs `layout.select`/`layout.show` (or `layout.hide`). The layout only reports the change a render or two later. Until then (up to 1s), a panel state that differs from the wanted one must not be recorded as the space's choice. Otherwise the old space's panel is saved over the new space's.
- **The first space seen is left alone.** On start, a space with no record keeps the panel as it is, so a restart doesn't close a panel the layout restored.
- **Remembered choices are checked against what is allowed.** A remembered `files` is ignored, and the panel closed, when Files isn't among the welcome's panels.
- **Stop the press on every control.** The `tabs` block has `window_drag: true`. The chip, each tab, the close cross and each button stop the left mouse-down, or pressing them would drag the window.
- **Tab clicks act on mouse-up.** This is what makes the drag work: the press records the tab, and the release decides between `tab.select` and `tab.move`. The bar's own mouse-up clears the press.
- **Scrolling to the shown tab.** This needs `on_size_change` on the strip and on the tabs up to the shown one, as well as the change of shown tab. A name or status mark that changes width otherwise pushes the shown tab out of view.
- **Window-button padding.** The bar's left padding is `max(10, (traffic_lights[0] + 64) / zoom - sidebar px)`, with sidebar px taken as 0 when the sidebar is hidden. This only applies on macOS with `titlebar: "none"`, outside full screen. With Summit's 268px sidebar it is 10px. With the sidebar hidden, the bar clears the window buttons.
- **Window buttons.** These only draw where the system draws none (`window().buttons`): never on macOS, Summit's platform. They are inherited from Herdr's mod: `−`, `□` and the close cross off Windows, and the `win-*.svg` icons on Windows.
- **Every tab is listed.** This includes tabs put away with `tab.settle`, which Summit doesn't use. `tab.next`/`tab.prev` skip them.
- **Spaces are never forgotten.** `panels` keeps the entries of spaces that have closed.
- **Test hook.** When `data/smoke/summit-tabs.on` exists and is not empty as the bar starts, it does two things:
  - it takes `[{ "op": "panel", "id": "files" | "graph" }]` requests from `data/smoke/summit-tabs.json`, as clicks on Files or Git;
  - it writes `{ space, tabs, panel, buttons }` to `data/smoke-state/summit-tabs.json`.

  Without that file the hook does nothing. Keep it behind `checking()`.

## Done when

**After installing** (the installing agent or the person):

- `mods/summit-tabs/` in the Herdr home holds `main.js`, `mod.json` and the four `win-*.svg` icons.
- No keys were merged: the package has none.
- `herdr-app check <Herdr home>/mods/summit-tabs` prints `check passed: …` and exits 0.
- `layout.error` in the Herdr home is absent, or unchanged if it was there before.
- In the app, with Summit (or the edited clone of `main`) shown:
  - the bar starts right after the sidebar, with the space's chip, its tabs, `+`, Files and Git;
  - Files opens the panel on Files, Git switches it to Git, and Git again closes it;
  - a new tab shows in the bar;
  - hiding the sidebar moves the chip clear of the window buttons;
  - an agent working in a tab shows the spinner.

**In the repo** (for maintainers, from the clone's root):

- `harness/test summit-tabs` passes. It runs the repo-wide `harness/tests/shared-copies.test.mjs` first, then the unit tests in `tests/tab-bar.test.mjs` with the repo's `harness/`:
  - the chip shows the space's letter on its color, an emoji when the name starts with one, and the branch in its tooltip; a click opens the picker;
  - tabs show an agent's live title, a given name, or the program's name, and only the shown space's tabs;
  - a spinner while working, a dot when blocked or done, nothing when idle, " Z" when zoomed;
  - only the shown tab has a close cross, and it closes that tab;
  - a click selects, a double-click renames, a right-click opens the tab menu with that tab and space;
  - pressing on the first tab and releasing on the third runs `tab.move {index: 3}` and selects nothing;
  - + opens `new-menu`;
  - Git opens the panel on `graph` and closes it again; Files switches an open Git panel to Files;
  - without `files` in `workspace.panels` there is no Files button and no Changes button, but Git is there;
  - switching spaces closes the panel for a space that never had one, and restores Git for the space that had it;
  - a wheel notch runs `tab.next` or `tab.prev`;
  - window buttons appear and work where the system draws none.
- The package has no live test of its own. `harness/test summit` runs `summit/tests/live.sh` in a private Herdr with the Summit layout. Its tab bar steps:
  - the bar shows the workspace's space and its one tab;
  - Files opens the Files panel;
  - Git switches the panel to Git;
  - Git again closes it;
  - a new tab shows in the bar.
