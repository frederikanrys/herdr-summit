# Summit Viewer

A Viewer pane beside your terminals. It shows code with syntax colours, renders markdown (Obsidian-style notes too), shows images, and shows diffs from Summit's Git panel that update as you work. Local text files open ready to edit and save by themselves. ⌘F finds in what is shown. ⌘-click a file path in a terminal and it opens here, at the line if the path has one. `summit-open <file>` does the same from a shell. The Viewer works alone. Summit's Files, Go to File, Find in Files and Git packages open their files and diffs in it. macOS only.

![Summit Viewer](preview.png)

## Install

For the agent adding this package to the Herdr home (`~/.config/herdr-app`). macOS only.

It needs `git` on the PATH for diffs and wiki links. The optional `summit-open` script (step 6) needs `python3` and `herdr-app` on the PATH.

1. **Tell the person first**, before you copy anything:
   - **Programs:**
     - `git`: the `git diff` or `git show` arguments the Git panel hands over (they must contain `diff` or `show`), and `git rev-parse --show-toplevel` for wiki links.
     - `find`, to look for a `[[Note]]` under the repository.
     - `sh`: with `mkdir` and `ln -sfn` to link images; and, in the link handler, a test whether a clicked path, or a path found on screen, is a file or a folder.
     - `mkdir`, and `open`: Open in its app, `open -R` for Show in Finder, and web links in a rendered page.
     - `hc read <terminal>`, in the link handler: when the ⌘-clicked text isn't a whole path, it reads the clicked terminal's text (the last 400 lines) to find the full path.
   - **Files outside its folder:**
     - It reads any file the person opens, wherever it is, and `mods/summit-files/mod.json` in the Herdr home, to know whether Files is installed.
     - It writes the files the person edits.
     - It writes a symlink for each image it shows in `data/viewer-images/` in the Herdr home. They are never cleaned up.
     - When a pane closes with edits it can't save, it writes them to `data/viewer-unsaved/` in the Herdr home.
     - It watches the shown file's folder, and the repository of a diff of uncommitted work.
   - **The link handler** sees every ⌘-click on a file path in a terminal. It opens files in the Viewer and passes the rest on to Herdr: files that open in their app, paths that don't exist, folders when Files isn't installed, and clicks in terminals on other machines.
   - **`summit-open`** (only if the person wants it, step 6): it runs `python3 -I`, `mkdir`, `mv`, `rm`, `open`, `herdr-app status` and `herdr-app do pane.split`. With summit-files installed, it writes `data/open/request.json` in the Herdr home.
   - **Network:** none. Web links in a rendered page open in the default browser through `open`.
   - **Test hook:** as a Viewer pane starts, it reads `data/smoke/summit-viewer.on` in the Herdr home. Only when that file exists and isn't empty does it run `sh` to take requests from `data/smoke/summit-viewer.json`, watch `data/smoke/`, and write `data/smoke-state/summit-viewer.json` and `data/smoke-state/reveal.json`. An install never creates that file. The link handler has no test hook.
2. **Copy** `mods/summit-viewer/` and `mods/summit-file-link/` (relative to the package folder) to `mods/` in the Herdr home.
   - Keep `bin/summit-open` executable (`cp -R` does).
   - Leave out `gpui-kit.d.ts` and `jsconfig.json`: Herdr writes them itself.
   - Copy nothing else from the package: not `README.md`, `RECIPE.md`, `preview.png`, `tests/` or `keys.json` (step 3 merges it).
   - If either folder exists already: when `mods/summit-viewer/` holds `text.js` and `bin/summit-open`, and `mods/summit-file-link/` holds `link.js` and `scan.js`, it is an earlier copy of this package, so ask before replacing it. Anything else: stop and ask. Never rename: the other Summit packages open the mod as `summit-viewer`, and layouts name `summit-file-link` in `link_handlers`.
3. **Keys.** Merge the package's `keys.json` into `keys.json` in the Herdr home. It holds one key: `"cmd-f": "summit-viewer.find"` in the section `"mod:summit-viewer"`.
   - Add the section if it is missing. Other Summit packages add keys to the same section, so add to it; never replace it.
   - If `cmd-f` is already bound in that section, ask before replacing it. On "no", skip it and tell the person: ⌘F still opens find after a click on the Viewer's header, page, image or diff, but not from inside the editor's text.
4. **The link handler.**
   - **The Summit layout:** nothing to do. Its root has `"link_handlers": ["summit-file-link"]`.
   - **A personal layout:** Herdr adds `summit-file-link` to the layout's root `link_handlers` the first time it sees the mod. Read the root afterwards. `link_handlers` is an array: if `"summit-file-link"` is missing, append it and keep the others.
   - **A shipped layout** (`main`, `terminals`, `win98`): it is read-only. Clone it first, for example `herdr-app do layout.clone '{"name":"main"}'`. Cloning switches the window to the clone, so tell the person first. Then check the clone's root `link_handlers` as above.
   - Note whether `layout.error` exists in the Herdr home before you edit a layout. After editing, it must be absent or unchanged.
5. **Check** both mods, with the Herdr home's path for `<Herdr home>`:

   ```sh
   herdr-app check <Herdr home>/mods/summit-viewer
   herdr-app check <Herdr home>/mods/summit-file-link
   ```

   Each passes when it prints `check passed: …` and exits 0. WARN lines after it, such as "a reload stranded script tasks that will never settle", are expected: the mod's timers and tasks outlive the one-shot check. The check doesn't lay out the mod. It doesn't check that Herdr's shipped mods (`workspace-chrome`, `pane`; always there in a real Herdr) or summit-files are present.
6. **Optional: `summit-open` for the shell.** Ask the person first. Then link it: `ln -s <Herdr home>/mods/summit-viewer/bin/summit-open ~/.local/bin/summit-open`.
   - A symlink is safe: the script finds nothing through `$0`. It finds the Herdr home from `HERDR_APP_HOME`, else at its default place.
   - `~/.local/bin` must be on the PATH, and so must `python3` and `herdr-app` (the app links `herdr-app` into `~/.local/bin`).
   - It works best with summit-files installed (see How it behaves).

Nothing docks by itself (`"place": "none"`). A Viewer pane opens when:

- the person ⌘-clicks a file path in a terminal;
- they run `summit-open <file>`;
- they open a file from the Files, Go to File, Find in Files or Git panels;
- someone runs `herdr-app do pane.split --direction right --mod summit-viewer --props '{"file":"/abs/path","on":null,"tab":"<tab id>"}'`.

## What you see

One pane, top to bottom, on the theme's `background` with 14px text.

Herdr's pane header above it reads "Viewer": the Viewer names each unnamed Viewer pane so (`pane.rename`), as Herdr would otherwise show the folder name `summit-viewer`. A name the person gives a pane stays.

**Header**, 36px high, with 12px padding at the sides and a `border` line below. From left to right:

- **Follow**: a 24×24 crosshair button (`locate.svg`, 14px). It shows only when summit-files is installed. When on, it has a `selected` background and an `accent` icon. When off, the icon is `dim`.
- **←** (Back): shows once you have followed a link, or gone from a diff to its file.
- **The file's name**: semibold, 13px, with the room the buttons leave; for a diff at most 60% of it. With no file the header says "Viewer".
- **For a diff**: a small "Diff" badge (11px, `muted` on `raised`), then the diff's title (12px, `dim`, with a tooltip). They shrink first when space is short.
- **●**: a dot in `ansi3` when there are unsaved edits.
- **Save state** while editing (12px, `dim`): "Editing", "Saving…", "Saved", or "Not saved" in `ansi1`.
- **Buttons**: 12px text, `muted` on `chrome`, rounded 6, faded on hover.
  - "Preview ⌘E" / "Edit ⌘E": for markdown and HTML you are editing.
  - "Preview ⌘E" / "Source ⌘E": for markdown and HTML you can only read.
  - "File": for a diff of a tracked file.
  - Two 24px icon buttons (`dim`, `hover` behind them), for a file on this Mac: a folder ("Show in Finder") and an arrow out of a box ("Open in its app"). Icons, so the name stays readable in a narrow pane.

**Conflict strip**: shows only when a save stopped because the file changed on disk. It sits under the header on `surface`, with a 3px `ansi1` bar on its left. The message reads "Not saved: the file changed on disk meanwhile." (or "…was deleted meanwhile."). If a file was waiting to open, it adds "Answer to open <name>." Two buttons follow: "Reload (theirs)", and "Overwrite (yours)" in the primary `solid` colours.

**Find bar** (⌘F): 38px high, on `surface`, with a `border` line below. From left to right:

- the search icon;
- the Find field (13px);
- a "Cc" toggle for Match case: `selected` when on, `dim` when off;
- a thin divider;
- the count (12.5px, `dim`): "3 of 12", "0 results", "Nothing to search here", or "5000+" at the cap;
- ↑ and ↓ buttons;
- a close button.

The query turns `ansi1` when nothing matches.

**Body**, filling the rest:

- **Code and text**: a code editor with line numbers, folding and syntax colours. Keywords use `ansi5`, strings `ansi2`, comments `dim`, functions `ansi4`, types `ansi3`, numbers `ansi1` and constants `ansi6`. The font is the person's terminal font: 13px when you can edit, 12px when you can only read. Code scrolls sideways. Markdown and HTML wrap while you edit them.
- **Rendered markdown and HTML**: a selectable page with 24px side padding and 16px top and bottom. It uses the macOS system font, because Geist has no bold or italic. Markdown is cleaned up first:
  - YAML frontmatter becomes a Property | Value table (or a yaml code block when it isn't simple `key: value`).
  - `> [!note] Title` callouts get a bold title with an emoji (📝, 💡, ⚠️, ⛔ … and 📌 for unknown types).
  - `[[Note]]`, `[[Note#Heading]]` and `[[Note|alias]]` become links. `![[embeds]]` are left as they are.
  - `<b>`, `<strong>`, `<i>`, `<em>`, `<code>` and `<br>` become markdown.
- **Images** (png, jpg, jpeg, gif, webp, svg, bmp, ico): shown whole, with 16px padding.
- **Diffs**: one 20px row per line, in a 12px monospace font.
  - Hunk headers sit on `raised` in `dim` text.
  - Each line shows a 40px right-aligned line number and its +/− sign. A removed line shows the old file's number. Other lines show the new file's number.
  - Added rows have a faint `ansi2` background, removed rows a faint `ansi1` one.
  - Long diffs scroll both ways.
- **Messages**, in `dim` text:
  - "Loading…", "Loading diff…", "No file".
  - "This file is no longer available".
  - "Binary file · no preview here. Open shows it in its app."
  - "Cannot read this file (larger than 1 MiB, or unreadable). …"
  - "Images on another machine can't be shown here. …"
  - For diffs: "This file is no longer there", "Binary file · no text diff", "No changes left in this file", "No text changes", "Can't show this diff: <git's error>".

## How it behaves

**Opening.** A pane is opened with a file or a diff, and the tab it belongs to. The other packages and the link handler reuse the tab's Viewer: they set the shared key `summit-viewer.open`, and the Viewer in that tab shows the new file. A tab without a Viewer gets one split in on the right. The Viewer ignores requests made before it opened, and requests meant for other tabs.

**Following the file.** A local file reloads when it changes on disk (a watch on its folder). A file on another machine is checked every 5 s. A diff of uncommitted work follows the repo (a watch on the repo root) and redraws when it changes.

**Editing.** A local text file under 400,000 characters opens ready to edit. The keyboard stays where it was, so a file opened from an agent's terminal doesn't take your typing; click in the text to start.

- **Saving**: an edit saves 1 s after you stop typing, or at once with ⌘S. Unsaved edits are also saved before another file opens, before Back, and when the pane closes.
- **Safe saves**: a save writes only if the file on disk still matches what you started from.
  - If you can't save the file, a "Can't save" toast appears.
  - If an agent changed the file meanwhile, saving stops and the conflict strip asks: Reload (theirs) or Overwrite (yours). A file you asked to open waits for the answer.
- **Disk changes with nothing unsaved**: the editor takes the new text silently.
- **Closing with edits that can't be saved**: they are kept in `data/viewer-unsaved/<time> <name>` in the Herdr home.
- **Read-only files**: files over 400,000 characters show truncated ("… (file truncated)"). Files on other machines are read-only too. Files over 1 MiB, and binary files, show a message instead.

**Preview and source.** For markdown and HTML, ⌘E (or the header button) switches between the source and the rendered page. The choice is kept for later files in that pane and across restarts. A new pane starts in source.

**Editing in the preview.** The rendered page of a markdown file you can edit (local, up to 30,000 characters) takes edits too. Each changes the source and saves as typing in the editor does (1 s later, with the same safe save). The Edit button's tooltip says how.

- **Boxes**: each task item (`- [ ]`, `- [x]`, also `*`, `+`, numbered and nested, not in code) is a row: a box, then its text as markdown. The box is 17px, rounded 4: not done, a 2px `muted` border; done, filled with `accent` and a white tick (`check.svg`, 12px, `accent_foreground`). It sits in a 24px target, rounded 5, with `hover` behind it under the pointer and a tooltip ("Mark as done" / "Mark as not done"). A click ticks or unticks the item in the file. Nested items are indented 26px a level. Lines under an item that carry its text on are drawn with it; anything else in the block is drawn as markdown between the rows.
- **Typing**: a double-click on a block (a paragraph, a list, a heading, a table, a quote, a code block, the frontmatter) turns it into a field with its markdown, in the terminal font, on `surface` with an `accent` border and rounded 6. The cursor is at the end of the line about as far down the block as the press. It grows with its text up to 40 rows. Typing changes the file as it goes. Esc, a press outside the field, or the field losing the keyboard renders it again. A block left empty is removed with its blank line.
- While the find bar is open, and in read-only previews, boxes are `TextView`'s own, which can't be clicked.
- Read-only previews (another machine, a truncated file) and HTML take no edits and are drawn as one page.
- **Long notes**: a markdown preview of more than 30,000 characters takes no edits either (the Edit button's tooltip says to edit the source). It shows "Loading…" (`dim`) while it is prepared in the background, then the page as a few `TextView`s of at least 8,000 characters of markdown each, so find can still scroll to the piece holding a match. While a newer version of the same note is prepared, the last pieces stay on screen. Typing in a block until the note passes 30,000 characters ends that block's editing; the text is in the source.

**Links in a rendered page.**

- Relative links open in place, and ← goes back.
- Links to `.html` files, and web or other URLs, open in their macOS app.
- `[[Note]]` looks for `Note.md` under the git repo's root, or the file's folder when there is no repo. It skips `.git` and `node_modules`, and prefers a path that ends in the folders you wrote. If nothing is found, a toast says "No note called Note".
- In-page `#anchors` do nothing.

**Find.**

- Open the bar with ⌘F. That works even while typing in the editor, thanks to the keys.json binding.
- Enter, ↓ and ⌘G go to the next match. ⇧Enter, ↑ and ⇧⌘G go to the previous one. Esc or × closes the bar and gives the editor back the keyboard.
- Search is case-insensitive unless "Cc" is on. That option is remembered.
- In code, each match is selected and the editor takes the keyboard so the selection shows.
- In rendered markdown, every match is highlighted (`ansi3`, stronger for the current one), and the page scrolls to the current match's block.
- In a diff, rows with a match get an `ansi3` background (stronger for the current one), scrolled to the centre.
- Images and rendered HTML say "Nothing to search here".
- Matches stop at 5,000.

**Opened at a line.** Find in Files and ⌘-clicks on `path:line` pass a line. In code, the Viewer selects that line, or the searched text on it. In rendered markdown it opens the find bar on the searched text, and ignores a line given alone.

**Follow** (only with summit-files installed).

- The crosshair is one switch shared by every Viewer (`summit-viewer.follow`), and it is kept across restarts.
- When on, every file or diff a Viewer opens is selected in the Files panel, if it is inside Files' folder. Nothing is said if it isn't.
- Turning Follow on also shows the Files panel and selects the current file there at once.

**Header buttons.**

- File: opens a diff's file in this pane (← returns to the diff).
- Finder: shows the file selected in a Finder window (`open -R`).
- Open: hands the file to its macOS app (`open`).

**Keyboard focus.** Clicking the header, a rendered page, an image or a diff gives the pane the keyboard, so ⌘F and ⌘E reach it. The pane is `focusable`: `pane.go` can move onto it.

**⌘-click a path in a terminal** (summit-file-link):

- A file opens in the tab's Viewer, at the line if the path has one. If the tab has a Viewer it gets the file and the keyboard. If not, a new Viewer is split in to the right of the clicked terminal.
- With summit-files installed, the file is also revealed in the Files panel.
- A folder is revealed in Files. Without Files, Herdr's usual opener handles it.
- Office files, PDFs, HTML, fonts, archives, audio and video go to Herdr's usual opener (their app). This is the same EXTERNAL list Files uses.
- Clicks in terminals on another machine are left to Herdr.
- Herdr's own path detection stops at a space. So when the clicked text is not a file, the handler reads the terminal's screen and looks for the newest full path that exists and ends with, or contains, the clicked text. Such a path may hold spaces and may wrap over lines.

**`summit-open <file>`** from a shell:

- Office files, PDFs, HTML and the like open in their app.
- With summit-files installed, other files are handed to the Files panel through `data/open/request.json` in the Herdr home, as if clicked there, so the tab's Viewer is reused. If no panel takes the request within 1.5 s, the script takes it back.
- Without summit-files, or when no panel took it, it splits a new Viewer in to the right of the focused pane at once.
- It prints where the file went. It exits with 2 on wrong usage and 1 for a missing file.

## Built from

**`mods/summit-viewer/`**: the Viewer pane. `mod.json` is `{"place": "none", "focusable": true}`.

- `main.js` is the view.
- `text.js` holds the pure text logic, with no Herdr imports, so tests run it with plain node:
  - `diffRows`: a unified diff as numbered rows, at most 5,000 rows of 2,000 characters each;
  - `findIn`: matches. It also supports `regex` and `word`, which the bar does not offer;
  - `blocksOf`: markdown cut into top-level blocks, so find can scroll to one; `rawBlocks`: the same for a file's source, with its frontmatter as one block;
  - `prepareMarkdown`: the Obsidian clean-up (frontmatter only at the start of a file, so blocks after the first are prepared without it);
  - `taskRows`: a block cut into task rows (with where each box is in the file) and the markdown between them;
  - `toggleTask`, `withoutBlock`: a box ticked, and the text around a block emptied in the preview;
  - `preparedBlocks`: the source's blocks prepared to draw, kept by their source between calls so an edit prepares only its own block again; `inPieces`: those blocks joined into pieces of a minimum size (a long note).
- `locate.svg` is Lucide's `locate-fixed` icon and `check.svg` its `check` (ISC licence).
- The find bar also uses two icons from Herdr's shipped mods: `mods/workspace-chrome/search.svg` and `mods/pane/close.svg`.

Its props come in two forms:

- `{ file, on, tab, line?, find? }`. `file` is an absolute path. `on` is a machine name, or null for this Mac. `tab` is the tab it was opened in. `line` and `find` say where to go.
- `{ diff, tab }`. `diff` is `{ root, on, path, args, untracked, title, live }`. `args` are git's arguments, run in `root`. `live` means uncommitted, so the diff follows the repo.

It uses these shared keys:

- It reads `summit-viewer.open`: `{ tab, file, on, at, line?, find? }` or `{ tab, diff, at }`.
- It reads and writes `summit-viewer.follow` (true/false).
- It writes `summit-files.reveal`: `{ file, on, at, from: "summit-viewer", follow }`.

It uses these Herdr parts:

- from `herdr`: `props`, `shared`, `setShared`, `run`, `theme`, `settings`, `readTextFile`, `writeTextFile` (with an expected snapshot), `watchFolder`, `exec`, `window`, `checking`, `appHome`, `notify`, `nextCommand` (`find`, `focus`), and `localStorage` (`preview`, `find`);
- from `gpui-base`: `Editor`/`EditorState`, `TextView.markdown`/`.html` (with `highlight_range` and `on_link_click`), `TextareaState`/`Textarea` (with `set_auto_grow`) for a block edited in place, `v_virtual_list`, `Scrollbar`, `InputState`/`Input` and the scroll handles;
- commands: `layout.select {stack: "panel-body", child: "files"}` and `layout.show {id: "panel"}`, to show Summit's Files panel, only when `layout()` has nodes with those ids.

Programs it runs:

- `git <args>` for diffs. The arguments must contain `diff` or `show`.
- `git rev-parse --show-toplevel` and `find` for wiki links.
- `sh` with `mkdir`/`ln -sfn` for images.
- `mkdir`, `open`, and `open -R` (Finder).

Files outside its folder:

- It reads the files you open, and `mods/summit-files/mod.json`, to know whether Files is installed.
- It writes the files you edit.
- It writes symlinks in `data/viewer-images/`. `image()` only loads from Herdr's folder, so each image is linked there under a hash of its path.
- It writes `data/viewer-unsaved/`.

**`mods/summit-viewer/bin/summit-open`**: a POSIX `sh` script. It runs `python3 -I` for JSON, then `mv`, `open`, `herdr-app status` (for the shown tab) and `herdr-app do pane.split`. Files' side of the handoff lives in the summit-files package.

**`mods/summit-file-link/`**: the terminal link handler. `mod.json` is `{"place": "none", "link_handlers": [{"kind": "file", "pattern": "."}]}`.

- `link.js` exports `handleLink`.
- `scan.js` finds paths with spaces on the screen: it reads the last 400 lines with `hc read <terminal>`, then checks candidates with one `sh` call in the terminal's folder.
- It uses `exec`, `run` (`pane.split`, `pane.focus`, `layout.select`, `layout.show`), `setShared` (`summit-viewer.open`, `summit-files.reveal`), `panes`, `readTextFile` and `appHome`.

**`keys.json`**: `{ "mod:summit-viewer": { "cmd-f": "summit-viewer.find" } }`.

## Watch out

- **⌘F inside the editor** reaches the mod only through the keys.json binding, which arrives as `nextCommand()`. The editor can take ⌘F before the view's own `on_key_down` sees it. ⌘E, ⌘S, ⌘G and Esc go through `on_key_down`.
- **Read props in `init` with `props()`.** A pane mod doesn't get them as `init`'s argument.
- **`readTextFile` of a missing file resolves `null`** instead of failing. Check content, not success. That goes for the "is summit-files installed" check too.
- **Never change an editor's selection while drawing.** Find's `reveal` runs from events (typing, Enter, a file loading), once per match, so a selection made by hand afterwards isn't undone. The editor only draws its selection while it has the keyboard.
- **An editable page is one `TextView` per block** (`rawBlocks`), each in a wrapper. Tried by hand in Herdr 0.1.20: a double-click reaches the wrapper's `on_mouse_down` with `click_count` 2, but the word it selects is **not** reported to `on_selection_change` (only a drag's selection is), so the text can't say where it was pressed. The wrapper says which block was double-clicked, and how far down it (`local_position.y` / `bounds.height`) picks the line. Selecting across blocks is lost with it, and so is the space markdown puts between blocks: the page puts 12px between the views.
- **While a block is edited**, the field takes the place of the views from its start to its end in the source, which moves as you type (blank lines typed in it make no new views).
- **A render has about 50 ms of script.** Measured in Herdr 0.1.20 (not documented): a render that runs longer is interrupted, and the pane shows "This view could not be re-rendered; showing the last version that worked · interrupted" over its last good frame; `herdr-app status` doesn't report it. `init` and tasks have no such limit, but a task's first part runs inside the render that spawned it, so the long-note task starts with `await cx.sleep(0)`. For a 340,000-character note of 989 blocks, preparing the blocks took about 95 ms and building one view per block about 92 ms; hence the 30,000-character line, the per-block cache and the pieces. Lines without `[[`, `<`, `[!` or a fence skip the Obsidian regexes, and blocks without a box skip `taskRows`.
- **The double-click stops its press** (`cx.stop_propagation()`), so the page's `grab` and the root's focus tracking don't take the keyboard from the new field; the field is focused again 50 ms later, and a blur in its first 300 ms is ignored. `on_mouse_down_out` on the field runs in the capture phase and ends the edit on a press elsewhere.
- **Task boxes are drawn by the Viewer.** `TextView` draws its own box for `- [ ]` but doesn't report clicks on it, and a ☐/☑ link in the markdown was too small to hit. So a block with tasks is drawn as rows (`taskRows`): a box element and a `TextView` per item. A press on a box notes the time, so the block's double-click (two quick ticks) doesn't also open the block for editing.
- **Find in rendered markdown** works on the cleaned-up source. It draws one `TextView` per block so the page can scroll to a block. Rendered HTML has no find.
- **`image()` loads only from Herdr's folder**, hence the symlinks. They are never cleaned up. Images on another machine are not shown.
- **Saving on close has at most 250 ms** (Herdr's limit for `close()`). A slow disk can lose the fallback copy.
- **Follow, Files reveals and ⌘-clicks on folders** run `layout.select`/`layout.show` only when the shown layout has the nodes `panel` and `panel-body` (Summit, and clones of Herdr's `main`). On other layouts Files is asked to reveal the file, but the panel isn't brought into view.
- **The EXTERNAL list** (files that open in their app) exists in four copies: `summit-files`, `summit-go-to-file`, `summit-file-link/link.js` and `bin/summit-open`. `harness/tests/shared-copies.test.mjs` keeps them in step.
- **Limits**:
  - files over 1 MiB can't be read (Herdr's limit);
  - only files under 400,000 characters can be edited, and only notes up to 30,000 characters in the preview;
  - diffs show at most 5,000 rows, each cut at 2,000 characters;
  - find stops at 5,000 matches;
  - remote files and diffs are polled every 5 s;
  - the screen scan covers 400 lines and paths up to 240 characters.
- **Not built yet**: find supports regex and whole word in `text.js`, but the bar offers only Match case. A disk change during unsaved edits is noted (`changedOnDisk`) but not shown until the next save stops.
- **Assumptions**:
  - macOS: the `open` command, Finder, and the system font for rendered pages;
  - `git` on the PATH, for diffs and wiki links;
  - `python3` and `herdr-app` on the PATH, for `summit-open`.
- **Test hooks**: when `data/smoke/summit-viewer.on` exists and isn't empty as the pane starts, the Viewer takes `[{"op": "preview", "on": true}]` requests from `data/smoke/summit-viewer.json` (as ⌘E does), and writes what it shows to `data/smoke-state/summit-viewer.json` (after drawing its body, with `preview` true once a rendered page is drawn, not while it says "Loading…") and its reveals to `data/smoke-state/reveal.json`, for the live tests. Otherwise it does nothing.

## Done when

**After installing** (the installing agent or the person):

- `mods/summit-viewer/` (with `main.js`, `text.js`, `mod.json` and an executable `bin/summit-open`) and `mods/summit-file-link/` (with `link.js`, `scan.js` and `mod.json`) are in the Herdr home.
- `keys.json` in the Herdr home has `"cmd-f": "summit-viewer.find"` in its `"mod:summit-viewer"` section, unless the person declined it. Keys other packages put in that section are still there.
- `herdr-app check` prints `check passed: …` and exits 0 for `summit-viewer` and `summit-file-link`.
- The shown layout's root `link_handlers` includes `"summit-file-link"`.
- `layout.error` in the Herdr home is absent, or unchanged if it was there before.
- If the person wanted `summit-open`: `command -v summit-open` finds it, and `summit-open` with no argument prints its usage and exits 2.
- In the app:
  - ⌘-click `README.md:3` in a terminal: the Viewer opens beside it with line 3 selected.
  - Type in it: "Editing", then "Saved" a second later.
  - Run `sleep 1; echo more >> README.md` in the terminal and type in the Viewer at once: the save stops and the conflict strip appears.
  - ⌘E renders the markdown.
  - In a markdown file with `- [ ] task`, rendered: a click on the box fills it and the file has `- [x] task`, and another click unticks it; double-click a paragraph, type, press Esc: the paragraph shows the new text and the file has it.
  - A markdown file over 30,000 characters, rendered: "Loading…" for a moment, then the whole page with no "could not be re-rendered" banner; the Edit button's tooltip says to edit the source.
  - ⌘F, type a word, press Enter: the next match is highlighted.
  - `summit-open` on an image shows it in the Viewer.

**In the repo** (for maintainers, from the clone's root):

- `harness/test summit-viewer` passes. It runs the repo-wide `harness/tests/shared-copies.test.mjs` first (the EXTERNAL list in its four copies), then the package's `tests/` with the repo's `harness/`:
  - `tests/viewer.test.mjs`: diff rows and their numbers, find with and without Match case, markdown blocks, the Obsidian clean-up; task boxes left as written for TextView, task rows (nesting, text carried on, not in code), ticking only a real box, frontmatter as one block, an emptied block going with its blank line, an edit preparing only its own block again;
  - `tests/viewer-view.test.mjs`: the header says "Viewer" or the file's name; there is no Follow button without Files; Follow asks Files to reveal the file and shows the panel; a request for this tab opens the file and one for another tab doesn't; a diff waiting behind a save conflict is named in the strip; on a layout without Summit's panel no layout command runs; an unnamed Viewer pane is renamed "Viewer" and a named one is left alone; in the preview a double-click edits its block in place with the cursor on the line pressed and saves it, an emptied block is removed, a box click ticks the item in the file and another unticks it, a task's text is drawn beside its box, a read-only preview edits nothing, a long note's preview is a few pieces prepared in the background with no boxes or double-click editing, and find counts matches in it;
  - `tests/file-link.test.mjs`: a file goes to the tab's Viewer through `summit-viewer.open` (or a split when there is none); a line number goes along; Files reveals the file when installed; a folder is revealed or passed on; the panel is shown only on a layout that has it; a click writes nothing;
  - `tests/summit-open.test.mjs`: without summit-files, `summit-open` splits a Viewer in at once;
  - `tests/live.sh`, in a private Herdr: a code file and a markdown file open with find; the live diff of an uncommitted README draws; a task list (nested, wrapping) draws its boxes in the editable preview without errors; a 380,000-character note draws in the preview; a file three folders deep opens; nothing is revealed without Files; Follow reveals the opened file once summit-files is installed.
