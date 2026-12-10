# Summit

A Herdr window laid out like an IDE. On the left, your spaces with their sessions and groups, and your agents below them. In the middle, the shown tab's terminals under a tab bar. On the right, a panel that holds either a Files tree or a Git commit graph, opened from two buttons at the end of the tab bar and remembered per space. Files open in a Viewer pane beside the terminal: code, markdown, images and diffs. Shift twice opens Go to File, ⌘⇧F Find in Files, and ⌘-clicking a path in a terminal opens it in the Viewer. macOS only.

![Summit](preview.png)

## Install

For the agent adding Summit to the Herdr home (`~/.config/herdr-app`). Summit is a layout over seven packages of mods. The layout is the last step: it needs every one of them. macOS only.

1. **Tell the person first**, once, before you copy anything. This list covers every Summit package, so you don't repeat each recipe's own list:
   - **Programs:**
     - `git`. Reads for Files' colours and History, the Git panel, Spaces' branch tail, Go to File and Find in Files (`git grep`). Writes only through actions the person picks: Restore in Files' History, and the Git panel's checkout, branch, tag, merge, rebase, cherry pick, revert, reset, commit, stash, push, pull and fetch.
     - `sh`: Files' small scripts (list a folder, copy, move, create, rename, delete, append an ignore line, claim request files), Find in Files' search (`git grep` or `grep` through `head`), the Viewer's image links (`mkdir`, `ln -sfn`) and the link handler's file tests.
     - `python3 -I`: Go to File's listing and matching.
     - `find`: the Git panel's search for repositories (Manygit) and the Viewer's wiki links.
     - `env`: the Git panel's fetch, pull and push, with Git's login prompts off.
     - `open` and `open -R` (files that open in their app, Reveal in Finder, web links), `pbcopy` (Copy Path), `trash` (Move to Trash), `mkdir`.
     - `hc`: `hc machine ls --json` every 15 s in Spaces; `hc machine rm` and `hc machine add` only when the person clicks Connect on a rebuilt machine; `hc read <terminal>` in the link handler, which reads the clicked terminal's text (the last 400 lines) when the ⌘-clicked text isn't a whole path.
     - For a space on another machine, the `git`, listing and search programs run there.
   - **Files outside the mods' folders:**
     - The folders and files the person shows, opens, searches and edits. Files changes files only when the person asks it to. The Git panel changes them only through the git actions the person picks. The Viewer writes the files the person edits.
     - Watches: the folder Files shows, the folder of the file the Viewer shows, the shown repository and its git folders, the `.git` of each repository Manygit lists, and local repositories' git folders (Spaces).
     - In the Herdr home: Files creates and watches `data/open/`, and takes the `request.json` that `summit-open` writes there. The Viewer writes image symlinks in `data/viewer-images/` (never cleaned up), and edits it can't save in `data/viewer-unsaved/`. Several mods read `mods/summit-viewer/mod.json` or `mods/summit-files/mod.json`, to know what is installed.
     - Go to File writes its file list to `herdr-go-to-file-<hash>.list` in the system's temp folder.
   - **The link handler** (`summit-file-link`) sees every ⌘-click on a file path in a terminal. It opens files in the Viewer and passes the rest on to Herdr.
   - **`summit-open`** (optional, step 2): a shell script that runs `python3 -I`, `mkdir`, `mv`, `rm`, `open`, `herdr-app status` and `herdr-app do pane.split`, and writes `data/open/request.json` in the Herdr home.
   - **Network:** the mods make no web requests. The Git panel's Fetch, Fetch all, Pull, Push and Delete remote branch reach the repository's own remotes through `git`. Open on *host* and web links in a rendered page open the browser. Spaces' Connect pairs a rebuilt machine again through `hc`. summit-git's `update.js` holds an update check against GitHub that is switched off (`CHECK = false`) and never runs.
   - **Test hooks:** Files, Git, Spaces, Tabs, the Viewer, Go to File and Find in Files each read `data/smoke/<mod>.on` in the Herdr home, as they start or as their dialog opens. Only when that file exists and isn't empty do they take requests from `data/smoke/` (Files: `data/open/action.json`) and write `data/smoke-state/`. An install never creates those files.
2. **Install the packages**, each from its own `RECIPE.md`, in this order:
   1. `summit-viewer`: the others open files in it.
   2. `summit-files`, `summit-git`, `summit-spaces`, `summit-tabs`, `summit-go-to-file`, `summit-find-in-files`, in any order.

   Summit 1.0.0 needs each package at version 1.0.0 or later (the `version` in its mods' `mod.json`).

   From each recipe's Install, do the Copy and Keys steps. Step 4 below checks every mod. Skip these under Summit:
   - each recipe's own "Tell the person first": step 1 covers them;
   - every placement step: cloning `main`, adding or changing blocks, summit-viewer's `link_handlers` step (the layout already has `"link_handlers": ["summit-file-link"]`), and summit-spaces' `layout.switch`. This layout already holds every mod.

   summit-viewer's `summit-open` step (its step 6) is optional: ask the person.

   **Keys.** Merge every package's `keys.json` as its recipe says. Several packages add to the same `"mod:summit-viewer"` section. Ask before replacing a key the person already uses: ⌘⇧F, ⌘⇧O and Shift twice are the likely clashes. If they keep their own key, the other way in is Herdr's command palette: it lists "Go to File" and "Find in Files". The key checks under Done when then use the palette. A key declined in one section is left out of the other sections too, so it does one thing everywhere.

   Done when all of these exist under `mods/` in the Herdr home: `summit-viewer`, `summit-file-link`, `summit-files`, `summit-files-menu`, `summit-files-dialog`, `summit-file-history`, `summit-git`, `summit-spaces`, `summit-spaces-menu`, `summit-tabs`, `summit-go-to-file`, `summit-find-in-files`.
3. **Copy the layout:** `layouts/summit.json` and `layouts/summit.svg` (relative to this package's folder) to `layouts/` in the Herdr home. Copy nothing else from this package: not `README.md`, `RECIPE.md`, `preview.png`, `promo.gif` or `tests/`.
   - If `layouts/summit.json` exists already: when its `title` is `"Summit"`, it is an earlier Summit, so ask before replacing it. Anything else: stop and ask. Never rename it.
   - Note whether `layout.error` exists in the Herdr home before you switch.
4. **Check** every mod from step 2: `herdr-app check <Herdr home>/mods/<name>`, with the Herdr home's path for `<Herdr home>`.
   - Each passes when it prints `check passed: …` and exits 0. All must pass.
   - WARN lines after it are expected: "a reload stranded script tasks that will never settle" (a mod's timers outlive the one-shot check) and, for `summit-spaces`, "mod called hc".
   - The check doesn't lay out the mods or the layout. It doesn't check that the sibling packages or Herdr's shipped mods (`workspace-chrome`, `pane`, `agents`, `workspace-status`; always there in a real Herdr) are present.
5. **Switch.** Tell the person the window is about to change, then run `herdr-app do layout.switch --name summit`. `herdr-app status` must then show `"layout": "summit"`, and `layout.error` in the Herdr home must be absent or unchanged.

The person's own layout stays as it was: `ctrl-shift-l` (`layout.switch`, unless the person rebound it) goes back, and deleting `layouts/summit.json` removes Summit's window. The mods stay installed and usable on other layouts.

## What you see

Left to right, top to bottom; colours are theme names, so the window follows the person's theme.

- **Sidebar**, 268px, `chrome`:
  - a 46px brand row (Herdr's `workspace-chrome`), with room for the macOS window buttons at 12, 16;
  - **Spaces** (`summit-spaces`): each space with its sessions; groups as folders above the spaces in none;
  - **Agents** (Herdr's `agents`), sharing the height with Spaces (at least 90px);
  - a 69px footer (`workspace-chrome` with `{footer: true}`): Settings and Add machine.
- **Tab bar**, 42px (`summit-tabs`, `window_drag`): the space's chip, its tabs, `+`, and at the right the Files and Git panel buttons. Dragging the empty bar moves the window.
- **Terminals:** the shown tab's panes, padded 14 by 12px.
- **Panel**, 368px at the right, hidden until a panel button opens it: a stack of Files (`summit-files`) and Git (`summit-git`).
- **Status row**, 28px (Herdr's `workspace-status`).

No system title bar (`"titlebar": "none"`).

## How it behaves

- **Agents.** Working, blocked, done and idle show in Spaces (on the session, and on the space while its sessions are folded), in Agents, and as a mark on the tab. Blocked and done also play Herdr's sounds.
- **Panel buttons.** Files or Git opens the panel with that view; pressing the shown one closes it. Each space remembers its own panel: switching space brings that space's panel back.
- **Files.** A click opens the file in the tab's Viewer (one is split in to the right if there is none). HTML, PDFs and Office files open in their macOS app.
- **Git.** Commits of the space's repo as a graph; a file in a commit or in the uncommitted row opens its diff in the Viewer. Commit… commits for real.
- **Keys** (from the packages' `keys.json`): Shift twice or ⌘⇧O for Go to File, ⌘⇧F for Find in Files, ⌘F inside the Viewer for find. Go to File and Find in Files are also in Herdr's command palette.
- **⌘-click** a file path in a terminal: it opens in the Viewer, at the line if the path has one, and Files reveals it.

## Built from

`layouts/summit.json`, a clone of Herdr's `main` (`cloned_from` 0.1.16):

```
root (row, background canvas, titlebar none, traffic_lights [12,16], link_handlers [summit-file-link], terminal_padding [14,12])
├─ sidebar (column, 268px)
│  ├─ brand (block, 46px, window_drag): workspace-chrome
│  ├─ sidebar-lists (column)
│  │  ├─ spaces (block, weight 1): summit-spaces
│  │  └─ agents (block, weight 1): agents
│  └─ sidebar-footer (block, 69px): workspace-chrome {footer: true}
└─ work (column)
   ├─ tabs (block, 42px, window_drag): summit-tabs
   ├─ work-body (row)
   │  ├─ main (block): { tab: active }, pane header: pane
   │  └─ panel (column, 368px, hidden)
   │     └─ panel-body (stack)
   │        ├─ files (block): summit-files
   │        └─ graph (block): summit-git
   └─ status (block, 28px): workspace-status
```

- The ids `panel`, `panel-body`, `files` and `graph` are what `summit-tabs` shows and selects. The Viewer and the file links use `panel`, `panel-body` and `files` to bring Files into view.
- `panel`, `panel-body` and `files` are also `main`'s ids, so the Viewer and the file links bring Files into view on clones of `main` too. `graph` is Summit's own: `main` has a `changes` block there.
- The `files` block has no `"bare": true`, on purpose: in Summit the Files panel draws its own card.
- `"preview": "layouts/summit.svg"` is the picture Settings shows for the layout.
- Herdr's shipped mods used by the layout: `workspace-chrome`, `agents`, `workspace-status`, and `pane` for the pane headers.

## Watch out

- **The Viewer comes first** because the other packages open files in it. `herdr-app check` passes without it, but files open nowhere ("The Viewer isn't installed") until it's there.
- **Keys are merged, not copied.** Several packages add to the same `"mod:summit-viewer"` section. Ask before replacing a key the person already uses (⌘⇧F, ⌘⇧O and Shift twice are the likely clashes). A declined key leaves Go to File or Find in Files in the command palette.
- **Shipped layouts are read-only.** Summit is a personal layout; never edit Herdr's `main` to get it.
- The panel is hidden on a fresh install; the first press on Files or Git shows it.
- macOS only: `open`, `pbcopy`, `trash` and the window-button spacing assume it.

## Done when

**After installing** (the installing agent or the person):

- The twelve mod folders from Install step 2 are under `mods/` in the Herdr home, and `layouts/summit.json` and `layouts/summit.svg` are under `layouts/`.
- `keys.json` in the Herdr home holds the packages' keys, except those the person declined, and their own keys are still there:
  - `global`: `"shift shift"` and `"cmd-shift-o"` (Go to File), `"cmd-shift-f"` (Find in Files);
  - `mod:summit-viewer`: `"cmd-f"` (find in the Viewer), and the same three.
- `herdr-app check` prints `check passed: …` and exits 0 for all twelve mods.
- `layout.error` in the Herdr home is absent, or unchanged if it was there before.
- `herdr-app status` shows `"layout": "summit"` and no errors from files or mods.
- `herdr-app shot` shows the sidebar with Spaces and Agents, the tab bar with the Files and Git buttons, and the terminals.
- Pressing Files opens the panel with the tree of the shown space's folder; a click on a text file splits a Viewer in beside the terminal.
- Shift twice opens Go to File; ⌘⇧F opens Find in Files. For a key the person declined, open it from the command palette instead.

**In the repo** (for maintainers, from the clone's root):

- `harness/test summit` passes. It runs the repo-wide `harness/tests/shared-copies.test.mjs` first, then `tests/live.sh` with the repo's `harness/`: an end-to-end test in a private Herdr. It installs every package in order, shows the Summit layout, and drives the tab bar's Files and Git buttons, a file opened from Files, Go to File and Find in Files into the Viewer with Follow revealing each in Files, a diff from the Git panel, and a space group.
- `harness/test` with no package runs every package's tests.
