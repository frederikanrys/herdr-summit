# Summit Go to File

Press Shift twice (or ⌘⇧O) and a dialog opens over the window with a search field. It lists the files of the repo you are working in. Type a few letters and the best matches show as you type: names that start with the text first, then names that contain it, then names by their word starts, as in IntelliJ ("ccc" finds `chat-composer.component.ts`). With the field empty, it lists the files you opened last in this repo. Enter opens the chosen file in the Viewer beside your terminal. PDFs, Office files and the like open in their macOS app.

![Summit Go to File](preview.png)

## Install

For the agent adding this package to the Herdr home (`~/.config/herdr-app`).

It needs:

- the `summit-viewer` package (same repo) to open files. Without it, Enter shows a notice and opens nothing, except the files that open in their macOS app.
- `python3`. macOS has it with Apple's Command Line Tools; if `python3` is missing, run `xcode-select --install`.
- `git` for repos (also from the Command Line Tools). Without a repo it lists the folder instead.

1. **Tell the person first**, before you copy anything:
   - **Programs:** `git rev-parse --show-toplevel`; `python3 -I -c <match.py>`, which lists the repo with `git ls-files` (or walks the folder outside a repo) and ranks the matches; `open`, for the files that open in their macOS app. For a space on another machine, `git` and `python3` run there.
   - **Files outside its folder:** it reads the repo's file list (or the folder's tree). It reads `mods/summit-viewer/mod.json` in the Herdr home, to know whether the Viewer is installed. It writes the file list to `herdr-go-to-file-<hash>.list` in the system's temp folder, on the machine it lists. That file is overwritten on the next opening and never removed.
   - **Network:** none.
   - **Test hook:** each time the dialog opens, it reads `data/smoke/summit-go-to-file.on` in the Herdr home. Only when that file exists and isn't empty does it read and delete (`rm -f`) `data/smoke/summit-go-to-file.json`, and write `data/smoke-state/summit-go-to-file.json` through `sh`. An install never creates that file.
2. **Copy** `mods/summit-go-to-file/` (relative to the package folder) to `mods/summit-go-to-file/` in the Herdr home.
   - Leave out `gpui-kit.d.ts` and `jsconfig.json`: Herdr writes them itself.
   - Copy nothing else from the package: not `README.md`, `RECIPE.md`, `preview.png`, `tests/` or `keys.json` (step 3 merges it).
   - If `mods/summit-go-to-file/` exists already: when its `mod.json` has `"title": "Go to File"`, it is an earlier copy of this package, so ask before replacing it. Anything else: stop and ask. Never rename the folder: the keys open `summit-go-to-file`, and the dialog reads its own `mods/summit-go-to-file/match.py`.
3. **Keys.** Merge the package's `keys.json` into `keys.json` in the Herdr home. It binds `"shift shift"` (Shift twice) and `"cmd-shift-o"` to `mod.open:summit-go-to-file`, in the section `global` and again in `mod:summit-viewer` (so the keys also work while the Viewer has the keyboard).
   - Add each section that is missing, then each key. Never replace a whole section.
   - If a key is already bound in the same section, ask before replacing it. ⌘⇧O is a common one. On "no", skip that key and tell the person the other way in: Go to File is in the command palette, as "Go to File". A key declined in one section is left out of the other sections too, so it does one thing everywhere.
   - The keys in `mod:summit-viewer` are harmless when the Viewer isn't installed.
4. **Place:** nothing to place. The mod opens as a dialog, by key or from the command palette.
5. **Check:** `herdr-app check <Herdr home>/mods/summit-go-to-file`, with the Herdr home's path for `<Herdr home>`. It passes when it prints `check passed: …` and exits 0. WARN lines after it, such as "a reload stranded script tasks that will never settle", are expected: the mod's timers and tasks outlive the one-shot check. The check doesn't lay out the dialog, run a search or check that summit-viewer is present. Then press Shift twice in the app.

## What you see

A dialog 760 × 560 px (from `mod.json`), on the theme's `popover` color, text 13.5 px. Top to bottom:

- **The search field.** 46 px tall, 10 px from the dialog's top and sides, rounded 8 px, 1 px `border` line on the theme's `background`. Left: a 15 px search icon in `dim`. Middle: the field, text 14.5 px, placeholder "Go to file". Right: the file count in 12 px `dim`, such as "1234 files" (nothing while it has no count).
- **A line under the field** (20 px in from the sides). Left: "Recently opened" in 11.5 px `dim`, only while the field is empty and recent files show. Right: the checkbox **Include hidden files**: a 14 px box rounded 3 px with an `input` border, then the label in 12 px `muted`. Ticked, the box fills with `accent`, shows an 11 px check mark in `accent_foreground`, and the label turns `foreground`. Hovering the label turns it `foreground` too.
- **The list.** Fills the rest, 6 px in from the edges, with a scrollbar. Each row is 32 px tall, rounded 7 px, and shows:
  - a 15 px file icon in `muted`, picked by the file's name and extension (code, JSON, image, sheet, text, script, config, Markdown, lock, git, plain file);
  - the file name in semibold;
  - the folder it is in, relative to the repo, in 12.5 px `dim`, cut off with "…" at its end when long;
  - the letters the typed text matched in `accent`, in the name or the folder: the whole text for a name or folder that holds it, each letter for a match by word starts (`ccc` lights the three c's of `chat-composer.component`). The `/` between folder and name isn't drawn, so neither is its highlight;
  - the repo's folder name on the right, in 12.5 px `dim`, at most 160 px wide.
  The chosen row has the `selected` background; a hovered row gets `hover`.
  With no rows, the list shows one line in 12.5 px `dim` instead (see the states below).
- **A footer**, only when more than 60 files match: "… N more: type more to narrow it down", 11.5 px `dim`.

## How it behaves

**Where it looks.** It takes the folder of the focused terminal. When the focused pane is a mod (such as the Viewer), it takes a terminal in the same tab: an agent's if there is one, else the first. Failing that, it takes the focused folder, then the space's folder. If that folder is in a git repo, it lists the whole repo: tracked files and untracked ones, without git-ignored ones. Outside a repo, it lists the folder and everything under it, skipping `.git` and `node_modules` folders. A space on another machine is listed on that machine.

**The states**, in the list area:

- "Reading files…" while the files are listed.
- "No files here" when there is no folder, the folder is empty, or the listing failed.
- Empty field with recent files: up to 20 files you opened from this dialog in this repo, on this machine, newest first, under "Recently opened". A recent file that no longer exists is left out. A recent hidden file still shows, even with hidden files left out.
- Empty field without recent files: "Type part of a file name".
- Typing: it searches once typing pauses for 90 ms. The previous results stay until the new ones arrive; with none shown, it says "Searching…".
- "No matching files" when nothing matches.
- Without python3: "Go to File needs python3. It comes with Apple's Command Line Tools: run xcode-select --install." For a space on another machine, it says "needs python3 on <machine>".
- Without its `match.py`: "Go to File's match.py is missing: install the summit-go-to-file package again."

**Matching.** Upper and lower case are the same, and spaces around the text are ignored. A file matches in the first way that works, and the ways rank in this order:

1. its name starts with the text (`readme` finds `README.md` first);
2. its name contains the text;
3. its name by word starts: each letter either follows the letter matched before it or starts a later word (`ccc` is `chat-composer.component.ts`, `cct` is `ChatComposerTest.ts`);
4. its path contains the text (`src/app` works; a folder name finds the files in it). The last place in the path that holds it is highlighted: the folder nearest the file;
5. its path by word starts, for two letters or more (`gtfm` is `go-to-file/main.js`).

A word starts at the start of the name, after `-`, `_`, `.`, `/` or a space, at a capital after a lower-case letter (camelCase), and at a digit after a non-digit. Letters scattered inside words don't match: `sess` finds `sessions.js` but not `settings.js`. Within each way, a shorter name (or path) ranks higher, and for a name that contains the text, an earlier match too; ties go A to Z by path. The best 60 rows show.

**Hidden files.** A file is hidden when its name, or the name of any folder on its path, starts with "." (`.gitignore`, `.claude/settings.json`). They are left out until **Include hidden files** is ticked. Ticking it searches again, puts the keyboard back in the field and changes the file count. It is unticked each time the dialog opens.

**Keys and clicks.**

- ↑ and ↓ move the selection, wrapping from the last row to the first and back, and scroll it into view.
- Enter opens the selected row. A click selects a row; a double-click opens it.
- Esc closes the dialog. Shift twice or ⌘⇧O again also closes it (`mod.open` toggles).

**Opening a file.** The dialog closes and remembers the file as recently opened. Then:

- A file of these kinds, on this computer, opens in its macOS app (`open`): html, htm, pdf, doc, docx, xls, xlsx, xlsm, ppt, pptx, key, pages, numbers, odt, ods, odp, rtf, woff, woff2, ttf, otf, zip, gz, tgz, dmg, mp3, mp4, mov, wav, m4a, avi. This works with or without the Viewer.
- When the tab already has a Viewer pane, that Viewer shows the file and gets the focus.
- Otherwise a Viewer opens to the right of the focused pane, showing the file.
- Without the Viewer installed, a warning notice says "The Viewer isn't installed", with "Go to File opens <name> in the Viewer. Install the Viewer to open files here." Nothing opens.

## Built from

**Files.** `mods/summit-go-to-file/`:

- `mod.json`: `{ "place": "none", "title": "Go to File", "overlay": { "kind": "dialog", "width": 760, "height": 560 }, "palette": [{ "title": "Go to File", "command": "mod.open", "args": { "name": "summit-go-to-file" }, "words": "open file search name" }] }`. It is never docked; `mod.open` shows it as a dialog. The `palette` entry puts "Go to File" in Herdr's command palette.
- `main.js`: the dialog, a `View` with an `InputState`/`Input` field and a `ScrollHandle` on the list (both released in `close()`).
- `match.py`: the listing and the matching.
- `icons/*.svg`: the file icons.
- `jsconfig.json`, `gpui-kit.d.ts`: editor help only.

`keys.json` at the package root holds the two keys, in `global` and in `mod:summit-viewer`.

**The `herdr` functions it uses.** `focused()`, `panes()`, `spaces()` (where it opened and on which machine), `theme()`, `props().overlay` and `closeOverlay`, `exec`, `readTextFile`, `appHome()`, `shared`/`setShared`, `run`, `notify`, `checking()`.

**What it does, in order.**

1. `init` finds the folder (see Where it looks), the tab, and the space's `machine`. Under `herdr-app check` (`checking()`) it stops there.
2. In one task, still while the dialog opens:
   - reads `<appHome>/mods/summit-viewer/mod.json`: content means the Viewer is installed;
   - reads its own `<appHome>/mods/summit-go-to-file/match.py` as text;
   - runs `git rev-parse --show-toplevel` in the folder (on the space's machine); the repo's top, else the folder itself, is the root;
   - runs `python3 -I -c <match.py> list <root>` (timeout 60 s) once.
3. Each search runs `python3 -I -c <match.py> find <root> <query> 60 <recent JSON> <0|1>` (timeout 20 s). It answers `{ total, count, rows: [{ path, marks }], recent }`. `marks` are the matched `[start, end)` ranges in the whole path, for the highlight; the dialog cuts them at the last `/` into the name's and the folder's pieces. A sequence number drops answers to older queries.
4. Opening runs `open <file>` for the kinds above. Otherwise it uses the Viewer's contract key: `setShared("summit-viewer.open", { tab, file, on, at: Date.now() })` and `run("pane.focus", { pane })` for a Viewer already in the tab, or `run("pane.split", { direction: "right", mod: "summit-viewer", props: { file, on, tab } })` for a new one.

**`match.py`.**

- `list` runs `git --no-optional-locks ls-files -z --cached --others --exclude-standard` in the root (timeout 20 s). When git fails, it walks the folder instead. It writes the paths, one per line, to `<temp>/herdr-go-to-file-<first 16 hex of sha1(root)>.list` (Python's `tempfile.gettempdir()`, on the machine it runs on), and prints the total.
- `find` reads that list (or lists again if it is missing), drops hidden paths unless asked, scores every path and prints the best rows. Root `-` reads the paths from stdin instead; the tests use this.
- Scores: name starts 5000 − name length; name contains 4000 − name length − position; name by word starts 3000 − name length; path contains 2000 − path length; path by word starts 1000 − path length. Before the word-start tests, a quick check drops paths that don't hold every letter in order. The word-start test is a memoised search that returns the positions of the letters it matched; neighbouring positions become one range.

**Shared state.** It owns `summit-go-to-file.recent`: a list of `{ root, path, on }`, newest first, at most 100 across all repos and machines. It writes the Viewer's contract key `summit-viewer.open`.

**Art.** The file icons in `icons/` are Lucide icons (lucide.dev, ISC licence): `file`, `file-code`, `file-json`, `file-image`, `file-text`, `file-terminal`, `lock`, `file-sheet` (Lucide's `file-spreadsheet`), `config` (`settings-2`), `book` (`book-open`) and `git` (`git-merge`). They are copies of the `summit-files` package's icons. The search icon and the check mark are Herdr's own, from the shipped `workspace-chrome` mod (`mods/workspace-chrome/search.svg`, `check.svg`).

## Watch out

- **Closing the dialog cancels its tasks.** Nothing after `closeOverlay` may `await`. The Viewer check and the reading of `match.py` start when the dialog opens. `open()` waits for the Viewer check only if it hasn't answered yet (Enter pressed at once), then remembers the file, closes, and runs `open`, `setShared`, `run` or `notify`.
- **`readTextFile` of a missing file resolves to empty, not an error.** Check the content, not success, when asking whether the Viewer is installed.
- **Matching runs in Python, not in the mod.** Herdr's JS engine can't score tens of thousands of paths in time, and a draw that runs too long is cut off. `match.py` is passed as text to `python3 -I -c`, so it runs on a space's other machine too. The list is made once per opening; each search only reads the temp file. That file is overwritten on the next opening and never removed.
- **No python3, or a failure.** An `exec` that rejects with "not found", "no such file" or "cannot start" means no python3, and the dialog says so. Any other failure (such as the 60 s listing timeout on a huge folder) shows "Go to File couldn't list the files here" with the last line of the error.
- **The count** is the number of files after the hidden filter. Right after the listing it briefly counts hidden files too, until the first search answers.
- **Kept in step with summit-files** by `harness/tests/shared-copies.test.mjs`: every icon in `icons/` equals Files' icon of that name, the icon table and `iconFor` are the same text as Files', and the list of kinds that open in their app is the same in Files, Go to File, the Viewer's file links and `summit-open`. Change one, change them all.
- **Shift twice** is the key `"shift shift"`: two presses of Shift in a row. Herdr's key docs don't describe this form.
- **Limits:** 60 rows shown; 20 recent files shown, 100 kept; the folder walk outside a repo stops after about 100,000 files; listing times out at 60 s, a search at 20 s, `git ls-files` at 20 s.
- **Not like IntelliJ:** a space in the query is matched as a space, not as a word break.
- **Highlighted pieces are separate elements.** GPUI-kit has no styled text runs, so a name or folder with highlights is a row of `div`s. Only the folder's last piece truncates, so a long folder is cut at its end, after the highlight when that fits.
- **Assumes macOS:** `open` for the app files and `xcode-select` in the python3 message. Files on another machine always go to the Viewer, never to `open`.
- **Test hook (live tests only):** only when `data/smoke/summit-go-to-file.on` holds something, the dialog takes, when it opens, a query from `<appHome>/data/smoke/summit-go-to-file.json` (`{ query, hidden, open, at }`) if it is under 30 s old, deletes it, and writes what it found and drew to `data/smoke-state/summit-go-to-file.json`. It replaces the field's text by selecting it all first: `set_value` alone adds to it.

## Done when

**After installing** (the installing agent or the person):

- `mods/summit-go-to-file/` in the Herdr home holds `main.js`, `match.py`, `mod.json` and `icons/`.
- `keys.json` in the Herdr home binds `"shift shift"` and `"cmd-shift-o"` to `mod.open:summit-go-to-file` in `global` and in `mod:summit-viewer`, except keys the person declined. Their other keys are still there.
- `herdr-app check <Herdr home>/mods/summit-go-to-file` prints `check passed: …` and exits 0.
- No layout was edited, so `layout.error` is as it was.
- In the app: Shift twice (or Go to File in the command palette) opens the dialog with the repo's file count; typing shows highlighted matches; Esc closes it; Enter on a Markdown file opens it in a Viewer to the right.

**In the repo** (for maintainers, from the clone's root):

- `harness/test summit-go-to-file` passes. It runs the repo-wide `harness/tests/shared-copies.test.mjs` first, then the package's `tests/` with the repo's `harness/`:
  - `tests/go-to-file.test.mjs` (matching): a name that starts with the text comes first (`readme`); `gtfm` finds `tests/go-to-file.test.mjs`, then `mods/go-to-file/main.js` and `mod.json`; `ccc` and `cct` match by word starts and camelCase; `tettt` finds nothing and `sess` only `sessions.js`; the marks `[18, 22]` for `sion` in `mods/my-spaces/sessions.js`; `people` marks the folder nearest the file and `digital engagement` a folder with a space; `ccc`, `gtfm` and `chco` mark each matched letter, in the name and across the path; 25,000 paths answer in under 3 s with 60 rows; the order for `tes`; hidden files left out, found with hidden on, and kept in the recent list.
  - `tests/go-to-file-view.test.mjs` (the dialog on a real repo): it counts 4 files with a hidden one left out; `ccc` finds the component; the accent pieces of the first row are `deep` and `docs` in the folder, the three `c`s and `README` in the name; Include hidden files finds `.vault/secret-notes.md`; Enter splits a Viewer to the right with `{ file, on: null, tab }` and closes; a Viewer already in the tab gets the file through `summit-viewer.open` and the focus; without the Viewer, a notice and nothing run; a PDF opens with `open`, Viewer or not; an opened file shows under "Recently opened" next time; without python3 the list says to run `xcode-select --install`.
  - `tests/live.sh` (a private Herdr with this package and the Viewer): `ccc` finds and draws 1; the dialog has no errors and closes; `deep` finds 1; `secret` finds 0, then 1 with hidden files; opening `deep` closes the dialog and focuses a new Viewer pane beside the terminal.
