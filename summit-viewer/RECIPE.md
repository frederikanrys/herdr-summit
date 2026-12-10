# Summit Viewer

A Viewer pane beside your terminals. It shows code with syntax colours, renders markdown (Obsidian-style notes too), shows images, and shows diffs from Summit's Git panel that update as you work. Local text files open ready to edit and save by themselves. ⌘F finds in what is shown. ⌘-click a file path in a terminal and it opens here, at the line if the path has one. `summit-open <file>` does the same from a shell. The Viewer works alone. Summit's Files, Go to File, Find in Files and Git packages open their files and diffs in it. macOS only.

![Summit Viewer](preview.png)

## Install

For the installing agent. Before you copy anything, tell the person:

- The mods run programs: `git`, `find`, `sh`, `mkdir`, `open` and `hc read`.
- They read any file the person opens, wherever it is.
- They write the files the person edits, and some state under `~/.config/herdr-app/data/`.
- They make no network calls. Web links in a rendered page open in the default browser through `open`.

Then:

1. Copy `mods/summit-viewer/` and `mods/summit-file-link/` to `~/.config/herdr-app/mods/`. Leave out `RECIPE.md`, `preview.png` and `tests/`.
2. Merge `keys.json` into the person's `~/.config/herdr-app/keys.json`: add `"cmd-f": "summit-viewer.find"` to the `"mod:summit-viewer"` section. Other Summit packages add keys to the same section, so add to it rather than replacing it. Ask before replacing a key the person already uses there.
3. The link handler. On a personal layout, Herdr adds `summit-file-link` to the layout's root `link_handlers` the first time it sees the mod. On a shipped layout (`main`, `terminals`, `win98`), clone it first (`herdr-app do layout.clone '{"name":"main"}'`). Then make sure the clone's root has `"link_handlers": ["summit-file-link"]`, and add it if it is missing.
4. Optional: offer `summit-open` for the shell. Ask the person first, then link it: `ln -s ~/.config/herdr-app/mods/summit-viewer/bin/summit-open ~/.local/bin/summit-open`. It needs `python3`, plus `herdr-app` on the PATH (the app links it into `~/.local/bin`). It works best with summit-files installed (see How it behaves).
5. Run `herdr-app check ~/.config/herdr-app/mods/summit-viewer` and `herdr-app check ~/.config/herdr-app/mods/summit-file-link`. Both must pass.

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
- **Closing with edits that can't be saved**: they are kept in `~/.config/herdr-app/data/viewer-unsaved/<time> <name>`.
- **Read-only files**: files over 400,000 characters show truncated ("… (file truncated)"). Files on other machines are read-only too. Files over 1 MiB, and binary files, show a message instead.

**Preview and source.** For markdown and HTML, ⌘E (or the header button) switches between the source and the rendered page. The choice is kept for later files in that pane and across restarts. A new pane starts in source.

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
- With summit-files installed, other files are handed to the Files panel through `~/.config/herdr-app/data/open/request.json`, as if clicked there, so the tab's Viewer is reused. If no panel takes the request within 1.5 s, the script takes it back.
- Without summit-files, or when no panel took it, it splits a new Viewer in to the right of the focused pane at once.
- It prints where the file went. It exits with 2 on wrong usage and 1 for a missing file.

## Built from

**`mods/summit-viewer/`**: the Viewer pane. `mod.json` is `{"place": "none", "focusable": true}`.

- `main.js` is the view.
- `text.js` holds the pure text logic, with no Herdr imports, so tests run it with plain node:
  - `diffRows`: a unified diff as numbered rows, at most 5,000 rows of 2,000 characters each;
  - `findIn`: matches. It also supports `regex` and `word`, which the bar does not offer;
  - `blocksOf`: markdown cut into top-level blocks, so find can scroll to one;
  - `prepareMarkdown`: the Obsidian clean-up.
- `locate.svg` is Lucide's `locate-fixed` icon (ISC licence).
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
- from `gpui-base`: `Editor`/`EditorState`, `TextView.markdown`/`.html` (with `highlight_range`), `v_virtual_list`, `Scrollbar`, `InputState`/`Input` and the scroll handles;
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
- **Find in rendered markdown** works on the cleaned-up source. It draws one `TextView` per block so the page can scroll to a block. Rendered HTML has no find.
- **`image()` loads only from Herdr's folder**, hence the symlinks. They are never cleaned up. Images on another machine are not shown.
- **Saving on close has at most 250 ms** (Herdr's limit for `close()`). A slow disk can lose the fallback copy.
- **Follow, Files reveals and ⌘-clicks on folders** run `layout.select`/`layout.show` only when the shown layout has the nodes `panel` and `panel-body` (Summit, and clones of Herdr's `main`). On other layouts Files is asked to reveal the file, but the panel isn't brought into view.
- **The EXTERNAL list** (files that open in their app) exists in four copies: `summit-files`, `summit-go-to-file`, `summit-file-link/link.js` and `bin/summit-open`. `harness/tests/shared-copies.test.mjs` keeps them in step.
- **Limits**:
  - files over 1 MiB can't be read (Herdr's limit);
  - only files under 400,000 characters can be edited;
  - diffs show at most 5,000 rows, each cut at 2,000 characters;
  - find stops at 5,000 matches;
  - remote files and diffs are polled every 5 s;
  - the screen scan covers 400 lines and paths up to 240 characters.
- **Not built yet**: find supports regex and whole word in `text.js`, but the bar offers only Match case. A disk change during unsaved edits is noted (`changedOnDisk`) but not shown until the next save stops.
- **Assumptions**:
  - macOS: the `open` command, Finder, and the system font for rendered pages;
  - `git` on the PATH, for diffs and wiki links;
  - `python3` and `herdr-app` on the PATH, for `summit-open`.
- **Test hooks**: when `data/smoke/summit-viewer.on` exists and isn't empty as the pane starts, the Viewer takes `[{"op": "preview", "on": true}]` requests from `data/smoke/summit-viewer.json` (as ⌘E does), and writes what it shows to `data/smoke-state/summit-viewer.json` and its reveals to `data/smoke-state/reveal.json`, for the live tests. Otherwise it does nothing.

## Done when

- `herdr-app check` passes for `mods/summit-viewer` and `mods/summit-file-link`.
- `harness/test summit-viewer` passes:
  - `tests/viewer.test.mjs`: diff rows and their numbers, find with and without Match case, markdown blocks, the Obsidian clean-up;
  - `tests/viewer-view.test.mjs`: the header says "Viewer" or the file's name; there is no Follow button without Files; Follow asks Files to reveal the file and shows the panel; a request for this tab opens the file and one for another tab doesn't; a diff waiting behind a save conflict is named in the strip; on a layout without Summit's panel no layout command runs; an unnamed Viewer pane is renamed "Viewer" and a named one is left alone;
  - `tests/file-link.test.mjs`: a file goes to the tab's Viewer through `summit-viewer.open` (or a split when there is none); a line number goes along; Files reveals the file when installed; a folder is revealed or passed on; the panel is shown only on a layout that has it; a click writes nothing;
  - `tests/summit-open.test.mjs`: without summit-files, `summit-open` splits a Viewer in at once;
  - `tests/live.sh`, in a private Herdr: a code file and a markdown file open with find; the live diff of an uncommitted README draws; a file three folders deep opens; nothing is revealed without Files; Follow reveals the opened file once summit-files is installed.
- By hand:
  - ⌘-click `README.md:3` in a terminal: the Viewer opens beside it with line 3 selected.
  - Type in it: "Editing", then "Saved" a second later.
  - Run `sleep 1; echo more >> README.md` in the terminal and type in the Viewer at once: the save stops and the conflict strip appears.
  - ⌘E renders the markdown.
  - ⌘F, type a word, press Enter: the next match is highlighted.
  - `summit-open` on an image shows it in the Viewer.
