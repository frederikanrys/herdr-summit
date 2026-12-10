# Summit Files

A file tree beside your terminals. It shows the folder of the terminal you are working in and follows you from space to space. Names take their git colour, folders the colour of what changed inside them, and ignored files are dim. Click a file to open it in the Summit Viewer beside the terminal. HTML, PDFs, Office files and the like open in their macOS app. Right-click a row for New File, Cut, Copy, Paste, Rename, Delete, Move to Trash, Copy Path, Add to .gitignore and View History. View History shows a file's or folder's git history as a commit graph in its own window, with each commit's change and a Restore button. Drag a row's icon onto a terminal to type its path there. Drag a row onto a folder to move it. Drop files from Finder to copy them in.

![Summit Files](preview.png)

## Install

For the agent adding this package to the Herdr home (`~/.config/herdr-app`). macOS only.

It needs:

- The `summit-viewer` package, to open files. Without it the tree, menu and history all work, but a click on a viewable file shows the notice "The Viewer isn't installed" and opens nothing. Offer to install it too.
- `git`, `sh`, `open` and `pbcopy` (all on macOS), and a `trash` command for Move to Trash (`/usr/bin/trash` on recent macOS). Without `trash`, Move to Trash shows "Can't move … to the Trash".

1. **Tell the person first**, before you copy anything:
   - **Programs:** `sh`, with small scripts that list a folder, copy, move, create, rename and delete, append an ignore line, and claim request files (and `pbcopy` through it, for Copy Path). `git`: `rev-parse`, `status` and `ls-files` for the colours and the ignore actions; `log`, `show`, `diff` and `status` in the History window; `git show` into the file for Restore. `open` and `open -R`, for files that open in their app and Reveal in Finder. `trash`, for Move to Trash. On a space on another machine, the listing and `git` run there.
   - **Files outside its folder:** it lists and watches the folder it shows. It changes files there only when the person asks it to (new file or folder, paste, move, rename, delete, trash, restore, add to `.gitignore` or `.git/info/exclude`, a drop from Finder). It reads `mods/summit-viewer/mod.json` in the Herdr home, to know whether the Viewer is installed. It creates `data/open/` in the Herdr home and watches it: it takes and removes the `request.json` that summit-viewer's `summit-open` script writes there.
   - **Network:** none.
   - **Test hook:** as the panel starts, it reads `data/smoke/summit-files.on` in the Herdr home. Only when that file exists and isn't empty does it take menu actions from `data/open/action.json` and write `data/smoke-state/summit-files.json`. An install never creates that file.
2. **Copy** the four folders under `mods/` (relative to the package folder) to `mods/` in the Herdr home:
   - `mods/summit-files/`: the panel.
   - `mods/summit-files-menu/` and `mods/summit-files-dialog/`: its helper mods (the right-click menu and the name/delete dialog). Never placed on their own.
   - `mods/summit-file-history/`: the history window, opened from the menu.

   Leave out `gpui-kit.d.ts` and `jsconfig.json`: Herdr writes them itself. Copy nothing else from the package: not `README.md`, `RECIPE.md`, `preview.png` or `tests/`.

   If one of these folders exists already: when it holds the same files as the package's folder of that name (for `summit-files`, a `mod.json` with `cloned_from` `files`, and `icons/`), it is an earlier copy of this package, so ask before replacing it. Anything else: stop and ask. Never rename: the mods open each other by name, draw icons from `mods/summit-files/…`, and other Summit packages look for `mods/summit-files/mod.json`.
3. **Keys:** none. The package has no `keys.json`. Step 4 may offer a key for showing the panel.
4. **Place the panel.** Every mod has `"place": "none"`, so nothing shows up by itself. Check which layout is shown (`herdr-app status`, field `layout`), and read its file. Note whether `layout.error` exists in the Herdr home before you edit a layout.
   - **`summit`** (the Summit layout): the panel is already in it. Nothing to do.
   - **`main`** (Herdr's own, read-only): clone it first with `herdr-app do layout.clone '{"name":"main","as":"my-layout"}'`. Cloning switches the window to the clone, so tell the person first. Then do the next step on `layouts/my-layout.json`.
   - **A clone of `main`**: find the block with id `files` (a child of the stack `panel-body`) and set its content to `{ "mod": "summit-files", "props": { "bare": true } }`. The Files button in the tab bar now opens Summit Files in place of Herdr's own.
   - **Any other personal layout**: ask the person which side they want the panel on. Find the block whose content is `{ "tab": "active" }`. Put this block right after it in the same row, for a panel on the right, or right before it, for a panel on the left. Check first that no other node has the id `summit-files`.

     ```json
     { "id": "summit-files", "type": "block", "size": { "px": 320 }, "min": 220, "max": 700,
       "content": { "mod": "summit-files" } }
     ```

     `herdr-app do layout.toggle --id summit-files` shows and hides it. Offer to bind a key to it: `"layout.toggle:summit-files"` in the `global` section of `keys.json`. Ask before taking a key the person already uses.

   After editing a layout, `layout.error` must be absent or unchanged.
5. **Check** each mod, with the Herdr home's path for `<Herdr home>`:

   ```sh
   herdr-app check <Herdr home>/mods/summit-files
   herdr-app check <Herdr home>/mods/summit-files-menu
   herdr-app check <Herdr home>/mods/summit-files-dialog
   herdr-app check <Herdr home>/mods/summit-file-history
   ```

   Each passes when it prints `check passed: …` and exits 0. WARN lines after it, such as "a reload stranded script tasks that will never settle", are expected: the mod's timers and tasks outlive the one-shot check. The check doesn't lay out the mod. It doesn't check that summit-viewer is present.

## What you see

**The panel**, top to bottom. Without props it draws its own card: radius 10, theme `background`, 1px `border`. With `"bare": true` it draws no card, so the layout's own frame shows through.

- **Header**, 42px high (32px when bare), 14px side padding, gap 8:
  - "Files", semibold 13px (medium 12.5px when bare). A 1px `border` line runs under the header when it isn't bare.
  - The shown folder's name, right-aligned, 12px, `dim`, truncated.
  - The dotfiles pill: 22px high, radius 6, 6px side padding, 11px text. It shows an eye icon (12px) and ".files" on a `chrome` background in `muted` text. When dotfiles are hidden it shows an eye-off icon and ".files hidden" on `selected` in `foreground`.
- **Tree**: fills the rest, scrolls with a scrollbar, 6px padding, 13px text.
  - Folders come first, then files, each group sorted by name. `.git` is never listed.
  - Rows are 28px high with radius 7. Left padding is 8px plus 18px per level of depth, right padding 8px, gap 7. Each row holds:
    1. A 12px chevron in `dim` (right when closed, down when open) for folders, or a 12px blank for files.
    2. A 14px icon in `muted`, or `dim` when the row is dim.
    3. The name, truncated.
    4. On changed files only, the git letter at the right edge, 11px.
  - Git colours (name and letter): modified `M` is `ansi3` (yellow). New untracked `U` and added `A` are `ansi2` (green). Deleted `D` and conflict `!` are `ansi1` (red). A folder takes the most urgent status found inside it (conflict, then modified or deleted, then new) and shows no letter.
  - Dim rows (`dim` text and icon): files git ignores, everything inside an ignored folder, and an item that was cut and waits to be pasted.
  - Row backgrounds: `hover` on hover. `selected` for selected rows, the revealed row, and the row whose menu is open. While a moved row is dragged, the row under the pointer turns `accent` with `accent_foreground` text.
  - Under the rows, in 12px `dim`, one of these messages when it applies: "Loading files…", "No files", "No folder", or the listing error. When a listing is cut short, an 11px `dim` line reads "File list limited to 500 entries per folder and 5,000 total".

**Icons** come from `icons/`, chosen by file name first, then by extension:

| Icon | Used for |
|---|---|
| `folder`, `folder-open` | folders, closed and open |
| `git` | names starting with `.git` (`.gitignore`, …) |
| `book` | names starting with `readme`; `md mdx markdown` |
| `lock` | `*-lock.json`, `*-lock.yaml`; `lock` |
| `file-code` | `js ts tsx jsx mjs cjs mts cts html htm css scss sass less vue svelte java kt kts py rb go rs c h cc cpp hpp cs swift php sql xml groovy gradle lua dart scala r pl ex exs` |
| `file-json` | `json jsonc json5` |
| `file-image` | `png jpg jpeg gif svg webp ico bmp tif tiff heic avif` |
| `file-sheet` | `csv tsv xls xlsx xlsm ods numbers` |
| `file-text` | `txt pdf doc docx rtf odt pages log ppt pptx key odp` |
| `file-terminal` | `sh bash zsh fish ps1 bat cmd` |
| `config` | `yaml yml toml ini conf cfg properties env editorconfig`; also `.env*`, `.*rc`, `Dockerfile`, `Makefile` |
| `file` | everything else |

**The right-click menu** (`summit-files-menu`) is a popup 230px wide. Its height fits its items: 28px per item, 9px per separator, plus 12. It has a `popover` background, 5px padding and 12.8px text. Items are 28px high with radius 6. A disabled item is `dim`. Separators are 1px `border` lines inset by 7px. Items, in order, with separators between groups (never first, last or doubled):

1. New File…, New Folder…
2. Reveal in Finder and Open in Default App (folders on this Mac only), Open in Terminal
3. Cut and Copy (on a row only), then Paste “name” when something is on the clipboard from the same machine, else a disabled Paste
4. Copy Path, Copy Relative Path
5. Inside a git repo only: Add to .gitignore and Add to .git/info/exclude (on a row only), View History
6. On a row only: Rename…, Move to Trash (this Mac only), Delete…
7. Collapse All

**The dialog** (`summit-files-dialog`) is 440 × 214px (200px for Delete). It has a `popover` background and 18px padding.
- Title row: the title in semibold 15px, and "Esc" in 11px `dim` on the right. Titles: "New file in ‹folder›", "New folder in ‹folder›", "Rename ‹name›", "Delete ‹name›?".
- For a name:
  - The label "Name" (11.5px `dim`).
  - A 36px input with radius 9, a `background` fill and an `accent` border (`ansi1` on an error).
  - Under it, the hint "folder/name.md makes the folders too" (not for Rename) or the error in `ansi1`.
- For Delete: "This file is deleted for good. Move to Trash keeps a way back." (for a folder: "This folder and everything in it is deleted for good. …").
- Buttons, right-aligned, 32px high, radius 8, 12.5px medium: Cancel (`raised` with an `input` border), then Create / Rename (`solid` with `solid_foreground` text) or Delete (`ansi1` with white text).

**The History window** (`summit-file-history`) is 900 × 640px, theme `background`, 12.5px text.
- **Header**, 42px: "History" (13px semibold); the file's name (a folder's with a trailing `/`), right-aligned in 12px `dim`; ↻ (reload) and × (close) in `muted`.
- **Graph**: one 24px row per commit. It takes the height its rows need, at most 45% of the window, and scrolls.
  - The graph column has a 12px lane per branch and 6px padding, and is at most 35% of the window's width. Lines are 1.5px, curving where branches fork and merge. Lane colours cycle through `ansi4 ansi2 ansi5 ansi3 ansi6 ansi1 ansi12 ansi10 ansi13 ansi11 ansi14 ansi9`.
  - Each commit is an 8px dot. HEAD's commit is a ring, and its row is tinted with its lane colour.
  - Labels are 18px high, radius 5, in 11px monospace, cut at 28 characters:
    - A branch has a border in its lane colour. The checked-out branch is filled and starts with "✓ ".
    - A local branch and its same-named remote share one label ("main · origin").
    - A remote-only branch has a `muted` border. Tags are `ansi3`. A detached HEAD is filled `accent`.
  - Then come the subject (merges `dim`, HEAD's commit semibold) and the age (62px, `dim`: "now", "5m", "3h", "2d", "Mar 4", "Mar 2024"). When the window is at least 600px wide, the author (120px, `muted`) and the 8-character hash (66px, monospace, `dim`) follow.
  - Uncommitted edits to a tracked file are a top row "Uncommitted changes" in `ansi3`, with a grey ring and a dashed grey line down to the newest commit on HEAD that touched the file.
- **Diff** of the picked commit, in 11px monospace, 20px rows. It scrolls both ways.
  - Each line has its number (30px, `dim`). Added lines are tinted `ansi2`, removed ones `ansi1`, at alpha `18`. Hunk headers are on `raised` in `dim`.
  - For a folder, each changed file starts with its path on `surface` in semibold.
- **Footer**: "‹hash› · ‹date› · ‹author›" (or "Your edits since the last commit") in 11px `dim`. For a file (never a folder) it also has a "Restore this version" (or "Restore last commit") button. After a click it becomes a question with Cancel and Restore (`solid`):
  - "Put ‹name› back as it was in ‹hash› (‹date›)? Uncommitted changes to it are lost; the history itself stays."
  - For the uncommitted row: "Throw away the uncommitted changes to ‹name› and put back the last committed version?"

## How it behaves

**Which folder it shows**
- It shows the folder the focused terminal is in now (its live folder, not where it started). When no terminal is focused, it shows the space's folder.
- Switching spaces shows the new space's folder. Coming back finds the same subfolders open, remembered per folder for as long as the panel runs.
- While a pane without a terminal (the Viewer, say) has the keyboard in the same space, the panel stays where it was. If you switch to another space with such a pane focused, it shows that tab's agent terminal's folder, else its first terminal's, else the space's folder.
- A space on another machine is listed there. Reveal in Finder, Open in Default App, Move to Trash, dropping from Finder, moving rows by dragging, and opening files in their app work only for folders on this Mac. Those actions are left out of the menu or show a warning there.

**Staying current**
- Changes on disk show within a moment, through a watch on the folder (on this Mac).
- Otherwise the panel checks every 10 seconds. After a slow `git status` it waits 5 × that scan's time, at most 60 seconds.
- It checks only while the Herdr window is focused, and catches up when the window is focused again.

**Clicks and keys**
- Click a folder to open it. Click it again to close it and every folder inside it.
- Click a file to select it and open it:
  - **HTML, PDF, Office, iWork, fonts, archives, audio and video** (`html htm pdf doc docx xls xlsx xlsm ppt pptx key pages numbers odt ods odp rtf woff woff2 ttf otf zip gz tgz dmg mp3 mp4 mov wav m4a avi`) open in their macOS app with `open`. If the file is on another machine, a warning "Can't open here" appears instead.
  - **Everything else** goes to the Viewer. If the focused tab already has a `summit-viewer` pane, that pane gets the file and the keyboard. Otherwise a viewer pane splits in on the right. Without the Viewer installed, the notice "The Viewer isn't installed" appears and nothing opens.
- Cmd-click (or Ctrl-click) adds a row to the selection or takes it out. Shift-click selects every row from the last clicked one.
- The dotfiles pill hides or shows every name starting with a dot. The choice is kept.
- Right-click a row for its menu. Right-click empty space for the menu of the shown folder itself, which has no Cut, Copy, Rename or Delete.
- In the menu, ↑/↓ move, Enter picks, Esc closes. Clicking outside closes it too.

**Dragging and dropping**
- Drag a row by its icon onto a terminal: its path is typed there, without Enter. With several rows selected, all their paths are typed.
- Drag a row anywhere else on it (at least 6px) onto a folder row to move it there. A file row means its folder, empty space the shown folder. The selection moves together when the dragged row is part of it.
  - Moving never overwrites. A name already there becomes "name copy.ext", then "name copy 2.ext", and so on.
  - A toast reports "Moved ‹name›" or "Moved N items" into the folder, and the folder opens.
  - Leaving the tree cancels the drag. A folder can't move into itself ("Can't move a folder into itself").
- Drop files or folders from Finder onto a row or empty space: they are copied in, with the same "copy" names, and the originals stay. A toast reports "Copied ‹name›" or "Copied N items".

**Menu actions**
- **New File… / New Folder…** ask for a name in the dialog.
  - A name may include folders below this one (`notes/today.md`). They are made too and opened.
  - New File never replaces a file. New Folder refuses a name that is taken ("Something with that name is already there").
- **Rename…** opens the dialog with the name selected up to its extension, as Finder does (the whole name for a folder).
  - A name with `/` is refused. Changing only the case is allowed.
  - A name that is taken is refused. An unchanged name just closes.
  - Open folders stay open under the new name.
- **Delete…** asks first, then removes the file or folder for good. Toast: "Deleted".
- **Move to Trash** moves it to the Trash without asking. Toast: "Moved to Trash".
- **Cut / Copy** put the item on the panel's clipboard. A cut item is drawn dim until pasted.
- **Paste** copies (or moves, after Cut) into the folder clicked, or into the clicked file's folder. It never overwrites; a taken name becomes "name copy.ext".
  - After a Cut, the clipboard empties.
  - Pasting a cut item into the folder it is already in only empties the clipboard.
  - Pasting a folder into itself is refused ("Can't paste a folder into itself").
- **Reveal in Finder** runs `open -R`. **Open in Default App** runs `open`. **Open in Terminal** opens a terminal below in that folder (`terminal.open {folder, place: "down"}`).
- **Copy Path / Copy Relative Path** put the absolute path, or the path from the shown folder ("." for the folder itself), on the clipboard. Toast: "Copied".
- **Add to .gitignore / Add to .git/info/exclude** append `/‹path from the repo root›`, with a trailing `/` for a folder and special characters escaped, unless the line is already there.
  - The toast says "Added to …" or "Already in …".
  - If git already tracks the file, a warning adds "still tracked: git keeps following it until you run git rm --cached".
- **View History** opens the History window. There is one at a time: a second View History replaces it.
- **Collapse All** closes every folder.
- A failed action shows an error toast "Can't ‹do it›" with the first line of the program's error.

**Revealing a file from elsewhere**
- Other mods ask the panel to show a file by setting the shared key `summit-files.reveal`:
  - the Viewer's Follow and Show in Files;
  - Cmd-clicking a path in a terminal, through `summit-file-link` from the summit-viewer package.
- If the file is inside the shown folder, its folders open one by one, its row becomes the selection, and the tree scrolls to it. If the path has a dot-name in it, dotfiles are shown.
- If the file is outside the folder, the panel stays quiet. The one exception is the Viewer's Show in Files (not Follow), which gets the warning "Not in this folder" for 4 seconds.

**`summit-open` requests**
- The Viewer package's `summit-open <file>` script writes `data/open/request.json` in the Herdr home (`{ "file", "at" }`).
- A running panel takes it by renaming it, so exactly one copy acts on it, and opens the file as a click on its row would. Requests older than 10 seconds are dropped.
- If no panel is running, the script opens the file itself after 1.5 seconds.

**The History window**
- It lists up to 300 commits that touched the file, or anything in the folder. It covers every branch, tag and remote branch plus HEAD, newest first.
- The first row is picked when the window opens. Clicking a row shows that commit's change to the file below; a merge is shown against its first parent.
- ↻ reloads. × or Esc closes. Dragging the header moves the window; everything else clicks.
- Restore writes the file as it was in that commit (or as in HEAD, for the uncommitted row) over the current file, after the yes. Toast: "File restored". The history reloads.
- Messages:
  - "Loading history…"
  - "Not in a git repository"
  - "No commits touch this file." / "No commits touch this folder."
  - "New file: not committed yet, so no history." / "Only new files here: nothing committed yet."
  - In the diff: "Binary file changed", "No change to this file here (a merge that kept it, or a mode change)", "Cannot show this change"
- Renames are not followed: the history ends at the commit that gave the file its name.

## Built from

**`summit-files`** (`main.js`, `mod.json`, `chevron-down.svg`, `chevron-right.svg`, `icons/*.svg`): the panel, a `View`.
- **Props:** `bare: true` drops its card for a layout that frames it.
- **Herdr functions:** `spaces`, `panes`, `focused`, `exec`, `readTextFile`, `watchFolder`, `theme`, `settings`, `window`, `run`, `shared`, `setShared`, `openOverlay`, `appHome`, `notify`, `checking`, `props`.
- **Commands:** `pane.split {direction: "right", mod: "summit-viewer", props: {file, on, tab}}`, `pane.focus {pane}`, `terminal.open {folder, place: "down"}`.
- **Programs:**
  - `sh -c` with small scripts that list a folder (NUL-separated, at most 501 entries, `.git` skipped), paste/move, create, rename, delete, append an ignore line, and claim request files.
  - `git rev-parse --show-toplevel --show-prefix`, then `git --no-optional-locks -c core.fsmonitor=false status --porcelain=v1 -z --no-renames --untracked-files=all` and `git ls-files -z --others --ignored --exclude-standard --directory`.
  - `git rev-parse --git-path info/exclude` and `git ls-files --error-unmatch` for the ignore actions.
  - `open`, `open -R`, `pbcopy` (through `sh`), `trash`.
- **Shared keys:**
  - `summit-files.reveal` (contract key, read: `{file, on, at, from?, follow?}`).
  - `summit-files.menu` (`{panel, abs}`: which row's menu is open).
  - `summit-files.choice` (the pick handed back: `{panel, abs, path, dir, action, name?, at}`).
  - `summit-files.clipboard` (`{mode: "cut" | "copy", abs, name, on, at}`).
  - `summit-file-history.target` (`{file, dir, on, at}`).
  - `summit-viewer.open` (contract key, written: `{tab, file, on, at}`).
- **Storage:** `localStorage` `showHidden`.
- **Files outside its folder:** reads `mods/summit-viewer/mod.json` in the Herdr home to know whether the Viewer is installed. Creates and watches `data/open/` in the Herdr home, and reads, renames and removes `request.json` there.

**`summit-files-menu`** (`main.js`, `mod.json`): the popup.
- **Props:** `items` (`[label, action, disabled?]` or `"-"`) and `target` (`{panel, abs, path, dir}`).
- On a pick it closes itself and sets `summit-files.choice`. Its `close()` clears `summit-files.menu`, so the row loses its highlight however the menu closes.
- **Herdr functions:** `props`, `closeOverlay`, `setShared`, `theme`.

**`summit-files-dialog`** (`main.js`, `mod.json`): the dialog.
- **Props:** `mode` (`new-file`, `new-folder`, `rename`, `delete`), `title`, `value`, `dir`, `target`.
- It checks the name, then hands back `create-file`, `create-folder`, `do-rename` or `do-delete` with `name` through `summit-files.choice`. The panel does the work.
- **Herdr functions:** `props`, `closeOverlay`, `setShared`, `theme`. **gpui-base:** `InputState`, `Input`.

**`summit-file-history`** (`main.js`, `lanes.js`, `LICENSE-lanes.txt`, `mod.json`): the window.
- The panel opens it with `openOverlay({mod: "summit-file-history", kind: "window", key: "summit-file-history", width: 900, height: 640})` after setting `summit-file-history.target`.
- **Herdr functions:** `shared`, `exec`, `theme`, `settings`, `notify`, `props`, `closeOverlay`, `updates`. **gpui-kit:** `PathBuilder`, `window.paint_path`. **gpui-base:** `v_virtual_list`, `Scrollbar`.
- **Programs:**
  - `git log -z --branches --tags --remotes --ignore-missing HEAD --parents --date-order --decorate=full -n300 -- <path>`, plus `git log -1 HEAD -- <path>` and `git status --porcelain=v1 -- <path>`.
  - `git show --diff-merges=first-parent` for a commit's change, `git diff HEAD` for uncommitted edits.
  - Restore: `sh -c 'git show <rev>:<path> > <file>.restoring && mv -f …'`.

**Shipped mods:** none needed. On a clone of `main`, Herdr's `sheet-tabs` Files button shows the panel, because it selects the stack child with id `files`.

**Art:**
- `icons/*.svg`: 24px stroke icons in the Lucide style, tinted with the text colour.
- `chevron-*.svg`: from Herdr's shipped `files` mod (Apache-2.0, see `LICENSE-herdr.txt` at the repo root). The panel began as a clone of that mod (`mod.json` `cloned_from: files 0.1.16`) and follows its 0.1.20 git-status sharing.
- `lanes.js` is copied unchanged from the git-graph mod by Rabeeh T A (v0.3.3), MIT, in `LICENSE-lanes.txt`.

**No network access.**

## Watch out

- **Shared `git status`.** It goes through `globalThis[Symbol.for("herdr.repoStatus.v2")]`, the same cache as Herdr's own Files and Changes panels. A repo is scanned once for all of them. The scan runs with `--no-optional-locks -c core.fsmonitor=false`, so it writes nothing under `.git`; otherwise the folder watch would fire again on every scan.
- **Folder colours.** Porcelain paths are relative to the repo, and the shown folder may sit deep inside it. Strip the `--show-prefix` before matching rows. Ignored folders come back as one `dir/` line, so everything under them is dimmed through the parent. Ignored paths are listed again only after a new status scan.
- **Limits.**
  - Listing: 500 entries per folder, 5,000 rows in all, 40 levels deep.
  - Git marks: the first 5,000 status lines.
  - History: 300 commits, a diff of 5,000 lines, 4,000 characters per line.
  - The tree is a plain scroll area, not a virtual list.
- **Reveal timing.** Opening folders on a reveal runs in `cx.timer.after(1)`, not while drawing. Opening a folder asks for a redraw, and doing that during a draw stopped the chain after the first closed folder.
- **Row drag vs. terminal drag.** The icon is a `drag_paths` handle, which is the native drag onto terminals. A press elsewhere on the row starts the in-panel move.
  - The icon's hit area is computed by hand: x from `(27 + depth·18)·zoom − 3·zoom` to `+17·zoom`. Keep it in step with the row padding.
  - Moves are tracked with per-row `on_mouse_move`/`on_mouse_up`, and leaving the tree cancels the drag. A release over a row also fires that row's click, which `this.dragged` swallows.
- **Several copies.** Each panel copy has a random id. The menu and dialog hand their pick back with that id, so only the copy that opened them acts. Request files are claimed with `mv`, so only one copy opens a `summit-open` request.
- **Missing files read empty.** `readTextFile` of a missing file resolves `null` rather than failing, so the Viewer check looks at the content, not at success. The Viewer is checked on each click, so installing it while Herdr runs is enough.
- **Paste across machines.** Paste is offered only when the clipboard item is on the same machine as the shown folder.
- **Keep the list of app-opened extensions in step** with `summit-open` and `summit-file-link` (summit-viewer) and `summit-go-to-file`.
- **History zoom.** Herdr 0.1.12 and later zoom virtual-list rows and painted paths themselves. The window reads `updates().app.version` and scales by hand only on older versions.
- **Leftovers a fresh build can skip:**
  - A Windows PowerShell listing path (this package is macOS only).
  - A read-only file preview with a ← back button, from Herdr's shipped mod. Nothing opens it any more.
- **Test hooks.** Only when `data/smoke/summit-files.on` in the Herdr home holds something as the panel starts, it also:
  - takes menu actions from `data/open/action.json`;
  - writes what it shows to `data/smoke-state/summit-files.json`.

  Outside the private test Herdr this never happens.

## Done when

**After installing** (the installing agent or the person):

- `mods/summit-files/`, `mods/summit-files-menu/`, `mods/summit-files-dialog/` and `mods/summit-file-history/` are in the Herdr home, each with its `main.js` and `mod.json`.
- No keys were merged from the package (it has none). A toggle key, if the person wanted one, is in `keys.json`'s `global` section.
- `herdr-app check` prints `check passed: …` and exits 0 for all four mods.
- `layout.error` in the Herdr home is absent, or unchanged if it was there before.
- In the app, with the panel placed and a terminal in a git repo focused:
  - the panel shows that folder, folders first, with no `.git`;
  - an edited file is yellow with `M`, a new one green with `U`, and their folders take the colour.
- Switching to another space shows its folder. Switching back shows the first folder with the same subfolders open.
- The pill hides `.env` and other dot-names, and shows them again.
- With summit-viewer installed, clicking `README.md` splits a viewer in on the right. A second file reuses it. Without summit-viewer, the notice "The Viewer isn't installed" appears and nothing opens. A PDF opens in its app either way.
- Copy a file, then Paste on a folder: the file is copied there. A second Paste makes "‹name› copy.‹ext›". Cut and Paste moves the file and empties the clipboard.
- New File `notes/today.md` makes the folder and the file and opens the folder. Rename and Delete ask first in the dialog, then act.
- View History on a file with commits shows them newest first, with uncommitted edits on top. Clicking a commit shows its diff. Restore asks, then puts the file back. A folder's history has no Restore.
- `summit-open <file>` (summit-viewer) opens the file through the panel in the tab's viewer.

**In the repo** (for maintainers, from the clone's root):

- `harness/test --unit summit-files` passes. It runs the repo-wide `harness/tests/shared-copies.test.mjs` first, then 28 unit tests in `tests/files-tree.test.mjs`, `tests/files-menu.test.mjs` and `tests/file-history.test.mjs` with the repo's `harness/`, on real temporary git repos.
- `harness/test summit-files` passes. It also runs `tests/live.sh` in a private Herdr. It checks showing the workspace, following spaces, Follow revealing a file three folders deep, `summit-open` going through Files, and copy, cut and paste.
