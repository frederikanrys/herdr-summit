# Find in Files

Press ⌘⇧F and a dialog opens over the window. It searches the files of the repo you are working in for a piece of text, as you type. Each matching line shows in a list, with its file name and line number on the right. Below the list you see the selected file around that line, with the matches marked. Move through the list with the arrow keys and press Enter. The dialog closes and the file opens in the tab's Viewer at that line, with the match found there. Git-ignored files and hidden files and folders are left out unless you ask for hidden files.

![Find in Files](preview.png)

## Install

For the agent adding this package to the Herdr home (`~/.config/herdr-app`). macOS only.

It needs the `summit-viewer` package to open matches. Without it, searching works but Enter only shows a notice. It needs `git` on the PATH for repos, and `sh` and `grep` (both part of macOS).

1. **Tell the person first**, before you copy anything:
   - **Programs:** `git rev-parse --show-toplevel`, to find the repo. `sh -c <script>` for each search: it runs `git grep` in a repo, else `grep -r`, through `head`. `sh -c 'printf %s "$HOME"'`, to show the home folder as `~`. For a space on another machine, these run there.
   - **Files outside its folder:** it reads the files it searches and previews. It reads `mods/summit-viewer/mod.json` in the Herdr home, to know whether the Viewer is installed. It draws two icons from Herdr's shipped `workspace-chrome` mod. It writes no files.
   - **Network:** none.
   - **Test hook:** each time the dialog opens, it reads `data/smoke/summit-find-in-files.on` in the Herdr home. Only when that file exists and isn't empty does it read and delete (`rm -f`) `data/smoke/summit-find-in-files.json`, and write `data/smoke-state/summit-find-in-files.json` through `sh`. An install never creates that file.
2. **Copy** `mods/summit-find-in-files/` (relative to the package folder: `main.js`, `mod.json`, `search.js`) to `mods/summit-find-in-files/` in the Herdr home.
   - Leave out `gpui-kit.d.ts` and `jsconfig.json`: Herdr writes them itself.
   - Copy nothing else from the package: not `README.md`, `RECIPE.md`, `preview.png`, `tests/` or `keys.json` (step 3 merges it).
   - If `mods/summit-find-in-files/` exists already: when its `mod.json` has `"title": "Find in Files"`, it is an earlier copy of this package, so ask before replacing it. Anything else: stop and ask. Never rename the folder: the keys and the palette entry open `summit-find-in-files`.
3. **Keys.** Merge the package's `keys.json` into `keys.json` in the Herdr home. It binds ⌘⇧F (`cmd-shift-f`) to `mod.open:summit-find-in-files` in the section `global`, and again in `mod:summit-viewer` so the key also works while the Viewer has the keyboard.
   - Add each section that is missing, then each key. Never replace a whole section.
   - If `cmd-shift-f` is already bound in the same section, ask before replacing it. On "no", skip that key and tell the person the other way in: Find in Files is in the command palette, as "Find in Files". A key declined in one section is left out of the other sections too, so it does one thing everywhere.
   - The key in `mod:summit-viewer` is harmless when the Viewer isn't installed.
4. **Place:** nothing to place. The mod opens as a dialog, by key or from the command palette.
5. **Check:** `herdr-app check <Herdr home>/mods/summit-find-in-files`, with the Herdr home's path for `<Herdr home>`. It passes when it prints `check passed: …` and exits 0. WARN lines after it, such as "a reload stranded script tasks that will never settle", are expected: the mod's timers and tasks outlive the one-shot check. The check doesn't lay out the dialog, run a search or check that summit-viewer and Herdr's shipped `workspace-chrome` (always there in a real Herdr) are present. Then press ⌘⇧F with a terminal focused in a repo.

## What you see

A dialog, 900 × 660 px, in Herdr's dialog frame on the theme's `popover` color. Text is 13 px in the UI font. Code text (rows and preview) uses the terminal font (`settings().font_family`, else JetBrains Mono) at 12.5 px. From top to bottom:

1. **Header** (40 px). "Find in Files" in 14 px semibold. Beside it, in `dim`, the count: empty with no text typed, "Searching…" while a search runs and nothing is listed yet (otherwise the last count stays until the new one is in), "No matches", or "12 matches in 4 files". Past 2000 matches both numbers get a "+" ("2000+ matches in 310+ files"). A search that fails before it starts (the folder is gone) shows the error here.
2. **Search field** (42 px, 12 px in from the sides, 8 px corners, a 1 px `border` line, the theme's `background` fill). A 15 px search icon in `dim`, the text field in 14 px (placeholder "Find in files"), and a **Cc** button at the right: 26 px high, 13 px semibold, tooltip "Match case". When on, Cc has the `selected` fill and `foreground` text; when off, `dim` text.
3. **Where and hidden files** (one line, 11.5 px `dim`). On the left "In ~/code/shop": the folder being searched, with the home folder shown as `~`. If no folder can be found it says "In No folder: focus a terminal first". On the right a checkbox, "Include hidden files" (12 px). Its 14 px box has 3 px corners: `input`-colored border when off, filled with `accent` and a check mark in `accent_foreground` when on.
4. **Results** (a list 230 px high, scrolling, with a scrollbar). One row per matching line, 26 px high with 6 px corners. On the left the line's text (leading spaces trimmed, at most 300 characters, cut at the row's edge). On the right, at most 260 px wide, the file name and the line number in 12 px (`dim`; `foreground` on the selected row). Every occurrence of the search in the line is marked with the theme's `ansi3` (yellow) at 40 % opacity, 2 px corners. The selected row has the `selected` fill; a row under the pointer has `hover`. At most 200 rows are drawn. With more, a line below the list says "Showing the first 200; type more to narrow it down." (11 px, `dim`).
5. **Preview bar** (32 px, a `border` line above and below). The selected match's file name in semibold, then its folder as a full path (with `~`) in 12 px `dim`. Empty when nothing is selected.
6. **Preview** (the rest of the height, scrolling, on `background`). 60 lines of the selected file, starting 12 lines above the match. Each row is 20 px: the line number right-aligned in `dim`, then the line (at most 400 characters) with its matches marked as in the list. The match's own line has the `selected` fill and its number in `foreground`. Before any search it says "Choose a match to see it here."; with no matches it is empty; while the file loads, "Loading…"; a file that can't be read shows "(can't read this file)".

## How it behaves

- **Where it searches.** When the dialog opens it takes the folder of the focused terminal. If the focused pane is a mod pane (the Viewer, which has no folder), it uses a terminal in the same tab, an agent's first. Failing that, the focused folder, then the space's folder. If that folder is in a git repo, it searches the whole repo from its top folder; otherwise just that folder. A space on another machine is searched on that machine.
- **Searching.** The field has the keyboard when the dialog opens. The search starts 220 ms after you stop typing. It looks for the text literally (no patterns), ignoring case unless Cc is on. Binary files are skipped. Results come in the order git grep or grep prints them, one row per matching line, however often the text occurs in it. The first row is selected and its file previewed.
- **Inside a git repo.** Tracked and untracked files are searched; files the repo ignores (`.gitignore` and the like) are not. `.git` is never searched.
- **Outside a repo.** Every file under the folder is searched, except in `.git` and `node_modules` folders.
- **Hidden files.** Files and folders whose name starts with a dot (`.github/`, `.env`, `.gitignore`), at any depth, are left out. Ticking "Include hidden files" searches them too, at once, and gives the keyboard back to the field. The box is off each time the dialog opens.
- **Match case.** Clicking Cc turns it on or off and searches again at once. The marks in the rows and the preview follow it.
- **Choosing.** ↓ and ↑ move the selection by one, Page Down and Page Up by ten, and the list scrolls to keep it in view. Clicking a row selects it; double-clicking opens it. The preview follows the selection. Each file is read once while the dialog is open.
- **Opening.** Enter (or a double-click) closes the dialog and opens the selected match:
  - If the tab already has a Viewer pane, that Viewer shows the file at that line and finds the search there, and gets the focus.
  - Otherwise a new Viewer pane splits to the right of the focused pane, at that line, with the search in its find bar.
  - If the Viewer isn't installed (and none is in the tab), nothing opens. A warning notice says "The Viewer isn't installed": "Find in Files opens README.md in the Viewer. Install the Viewer to open matches here."
- **Closing.** Esc closes the dialog. ⌘⇧F again also closes it (`mod.open` toggles).
- **What it remembers.** The last search text and Cc. Next time the dialog opens with that text selected, so typing replaces it, and it searches it again right away. They live in Herdr's shared state, so they survive a restart. "Include hidden files" is not remembered.

## Built from

- **One mod**, `mods/summit-find-in-files/`:
  - `mod.json`: `{ "place": "none", "title": "Find in Files", "overlay": { "kind": "dialog", "width": 900, "height": 660 }, "palette": [{ "title": "Find in Files", "command": "mod.open", "args": { "name": "summit-find-in-files" }, "words": "search grep text" }] }`. It is never docked; ⌘⇧F opens it with `mod.open`. The `palette` entry puts "Find in Files" in Herdr's command palette.
  - `search.js`: the search as an `sh` script, and the text logic, with no Herdr imports so the unit tests run it with node. `searchScript(limit)`, `parseResults(stdout)` (git's `path:line:column:text` or grep's `./path:line:text`, with the `./` dropped), `spans(text, query, matchCase)` (where the text occurs in a line, at most 50 per line).
  - `main.js`: the dialog view.
- **The search** runs as `sh -c <script> find <root> <text> <case 1|0> <hidden 1|0>` through `exec(..., { on: machine, timeout: 30000 })`. The script `cd`s into the root, prints `GIT` or `GREP` first, then the matches, through `head -n 2001` (one more than the 2000 it keeps, to know there are more):
  - in a repo: `git --no-optional-locks grep -n --column -I --untracked --exclude-standard [-i] -F -e <text> -- .`, plus the pathspecs `':(exclude,glob)**/.*/**' ':(exclude,glob)**/.*'` without hidden files;
  - elsewhere, with hidden files: `grep -rIn [-i] -F --exclude-dir=.git --exclude-dir=node_modules -e <text> .`;
  - elsewhere, without: `grep -rIn [-i] -F --exclude-dir='.*' --exclude='.*' --exclude-dir=node_modules -e <text> -- *`.
- **Other programs:** `git rev-parse --show-toplevel` (the root), `sh -c 'printf %s "$HOME"'` (that machine's home, for `~`).
- **From `herdr`:** `focused`, `panes`, `spaces` (where it opened), `exec`, `readTextFile` (the preview, and whether the Viewer is installed), `shared` / `setShared`, `run`, `notify`, `props` / `closeOverlay`, `theme`, `settings`, `appHome`, `checking`. From `gpui-kit`: `View`, `div`, `svg`. From `gpui-base`: `v_flex`, `h_flex`, `InputState` / `Input` (the field, with its `change` and `submit` events), `ScrollHandle` (keeps the selected row in view).
- **Commands:** `pane.split { direction: "right", mod: "summit-viewer", props: { file, on, tab, line, find } }` for a new Viewer, `pane.focus { pane }` for one already in the tab.
- **Shared state:** `summit-find-in-files.last` = `{ query, case }` (its own). It sets the Viewer's contract key `summit-viewer.open` = `{ tab, file, on, at, line, find }` to send an open Viewer to a match.
- **Files outside its folder:** `<appHome>/mods/summit-viewer/mod.json` (is the Viewer installed?), the files it searches and previews, and two icons from Herdr's shipped `workspace-chrome` mod: `mods/workspace-chrome/search.svg` and `mods/workspace-chrome/check.svg`. It has no art of its own.

## Watch out

- **Closing a dialog cancels its tasks.** Opening a match closes the dialog, so nothing after that may `await`. The Viewer check (`readTextFile` of its `mod.json`) starts when the dialog opens; `open()` waits for it only if it hasn't answered yet (Enter pressed at once), and before `closeOverlay`.
- **`readTextFile` of a missing file resolves empty (`null`), it doesn't fail.** Decide "installed" on the content, not on success.
- **A dialog's `localStorage` starts empty each time it opens.** That's why the last search lives in shared state.
- **`set_value` on the field adds to its text.** To replace the text, select all of it first, then `replace`.
- **macOS grep's `--exclude-dir='.*'` also excludes `.`**, the folder it starts in, so nothing would be found. Without hidden files grep starts from `*` instead; the shell leaves dot names out of `*`. An empty folder skips grep (`[ -n "$(ls)" ]`), as `*` would stay literal there.
- **Errors through `head`.** The search is piped into `head`, whose exit code is the script's. So the script prints a `FAILED` line when git grep or grep exits above 1, and lets their stderr through; the dialog shows its last line. A search that times out (30 s) shows as an error too.
- **Limits:** 2000 matches read, 200 rows drawn (more is too slow for Herdr to draw, and the drawing gets cut off), 50 marks per line, 300 characters per row, 400 per preview line, 60 preview lines from 12 above the match, typing pause 220 ms. The arrow keys stop at the last drawn row.
- **The results list has a fixed height (230 px)** and each row is `w_full()`: a row whose text shrinks to nothing would otherwise give the list no width.
- **`node_modules`** is always left out outside a repo, even with hidden files on. In a repo it's left out only if the repo ignores it.
- **Live-test hook:** only when `data/smoke/summit-find-in-files.on` holds something, the dialog takes, when it opens, a test query from `data/smoke/summit-find-in-files.json` (once, then deletes it; only if under 30 s old) and writes what it found and drew to `data/smoke-state/summit-find-in-files.json`. It exists for `tests/live.sh` only.
- **Assumes:** macOS, `git` on the PATH, Herdr's shipped `workspace-chrome` icons, and the `summit-viewer` package for opening matches.

## Done when

**After installing** (the installing agent or the person):

- `mods/summit-find-in-files/` in the Herdr home holds `main.js`, `mod.json` and `search.js`.
- `keys.json` in the Herdr home binds `cmd-shift-f` to `mod.open:summit-find-in-files` in `global` and in `mod:summit-viewer`, except keys the person declined. Their other keys are still there.
- `herdr-app check <Herdr home>/mods/summit-find-in-files` prints `check passed: …` and exits 0.
- No layout was edited, so `layout.error` is as it was.
- In the app: ⌘⇧F (or Find in Files in the command palette), with a terminal focused in a repo, opens the dialog; typing a word lists matching lines with a count; Enter opens the selected match in a Viewer at that line; Esc closes the dialog.

**In the repo** (for maintainers, from the clone's root):

- `harness/test summit-find-in-files` passes. It runs the repo-wide `harness/tests/shared-copies.test.mjs` first, then the package's `tests/` with the repo's `harness/` (unit tests with the fake Herdr in `harness/fake`, then the live tests):
  - `tests/find-in-files.test.mjs`:
    - git grep output parses to path, line and text, even with colons in the text;
    - plain grep output parses without the leading `./`;
    - matches are marked with and without case;
    - the real search script leaves hidden files out unless asked, with git grep and with grep.
  - `tests/find-in-files-view.test.mjs` (real `sh`, `git` and `grep` on a temporary folder):
    - in a repo, "needle" counts "3 matches in 2 files", and `.vault/` is left out;
    - outside a repo, the folder is searched too;
    - Cc narrows "Needle" from 3 matches to 1;
    - "Include hidden files" finds the match in `.vault/secret.md`;
    - the preview shows the selected match's file around its line;
    - Enter splits a Viewer to the right at the match's line, with the search as `find`, and the dialog closes;
    - a Viewer already in the tab gets `summit-viewer.open` and the focus, and no new pane opens;
    - without the Viewer, Enter shows "The Viewer isn't installed" and runs nothing;
    - the last search and Cc come back the next time the dialog opens.
  - `tests/live.sh`, in a private Herdr with Find in Files and the Viewer installed: searches in a repo (hidden files off and on, match case) and in a plain folder find and draw the right number of rows without errors; the dialog closes; Enter on a match closes it and a Viewer pane opens beside the terminal with the focus.
