# Summit Git

A Git panel for Herdr. It shows the history of the repository your focused terminal is in as a commit graph: coloured lanes, branch, remote and tag labels on the commits, and a dashed row on top for uncommitted changes. Click a commit to see its details and changed files. Click a file and its diff opens in the Summit Viewer beside your terminals. Right-click a commit, a label or the uncommitted row for Git's everyday actions: checkout, merge, rebase, cherry pick, revert, reset, push, fetch, stash, tag, and a Commit… dialog. In a folder that isn't a repository, the panel becomes Manygit: a list of the repositories under that folder, each with its branch, uncommitted changes and how it stands against its upstream.

![Summit Git](preview.png)

## Install

For the agent adding this package to the Herdr home (`~/.config/herdr-app`).

It needs:

- the **summit-viewer** package for diffs. Install that too, from its own recipe. Without it, a file click only shows a notice.
- `git` on the PATH (and `find` and `env`, which macOS has).

1. **Tell the person first**, before you copy anything:
   - **Programs:** `git` for everything: reads with `--no-optional-locks`, and the actions the person picks from a menu or dialog (checkout, branch, tag, merge, rebase, cherry pick, revert, reset, commit, stash, push, pull, fetch). `env`, to run fetch, pull and push with Git's login prompts off. `find`, for Manygit's search for repositories. On a space on another machine these run there.
   - **Files outside its folder:** the repositories it shows, through `git` and `find`. It watches the shown repository's folder (and the main `.git` of a linked worktree), and the `.git` folder of each repository Manygit lists. It reads `mods/summit-viewer/mod.json` in the Herdr home, to know whether the Viewer is installed. It writes files only through the git actions the person picks.
   - **Network:** the mod makes no web requests. Fetch, Fetch all, Pull, Push and Delete remote branch reach the repository's own remotes through `git`. Open on *host* opens the browser. `update.js` holds an update check against GitHub, but it is switched off (`CHECK = false`) and never makes a request.
   - **Test hook:** as a graph starts, it reads `data/smoke/summit-git.on` in the Herdr home. Only when that file exists and isn't empty does it run `sh` to take requests from `data/smoke/summit-git.json`, watch `data/smoke/` and write `data/smoke-state/summit-git.json`. An install never creates that file.
2. **Copy** `mods/summit-git/` (relative to the package folder) to `mods/summit-git/` in the Herdr home. Copy the whole folder as it is, icons, licence files and `update.js` included.
   - Leave out `gpui-kit.d.ts` and `jsconfig.json`: Herdr writes them itself.
   - Copy nothing else from the package: not `README.md`, `RECIPE.md`, `preview.png` or `tests/`.
   - If `mods/summit-git/` exists already: when its `mod.json` has `cloned_from` `git-graph` and the folder holds `repos.js` and `testing.js`, it is an earlier copy of this package, so ask before replacing it. Anything else (the upstream Git Graph mod, say): stop and ask. Never rename the folder: the dialogs and menus open the mod as `summit-git`, and the icon paths are `mods/summit-git/icons/…`.
3. **Keys:** none. The package has no `keys.json`.
4. **Place.** The mod has `"place": "none"`, so nothing appears by itself. Note whether `layout.error` exists in the Herdr home before you edit a layout. Ask the person which way they want:
   - **The Summit layout:** nothing to place. Its `graph` block holds `summit-git`, behind the tab bar's Git button.
   - **A panel in their layout.** Herdr's `main` is read-only: clone it first with `herdr-app do layout.clone '{"name":"main","as":"my-layout"}'`. Cloning switches the window to the clone, so tell the person first.
     - Read the layout file. Find the row that holds the block whose content is `{ "tab": "active" }`. (In a clone of `main`, that row has the id `sheet`.)
     - Check that no node in the layout has the id `git`. If one does, pick another id and use it below.
     - Put this block right after the `{ "tab": "active" }` block, in the same row: `{ "id": "git", "type": "block", "size": { "px": 460 }, "content": { "mod": "summit-git" } }`.
     - The person shows and hides it with `herdr-app do layout.toggle --id git`. Offer to bind a key to that in the `global` section of `keys.json`: `"layout.toggle:git"`. Ask before taking a key they already use.
   - **A pane in a tab.** `herdr-app do pane.split --direction right --mod summit-git`. Give `--props '{"folder": "/path/to/repo"}'` to pin it to one folder instead of following the focused terminal.
   - After editing a layout, `layout.error` must be absent or unchanged.
5. **Check:** `herdr-app check <Herdr home>/mods/summit-git`, with the Herdr home's path for `<Herdr home>`. It passes when it prints `check passed: …` and exits 0. WARN lines after it, such as "a reload stranded script tasks that will never settle", are expected: the mod's timers and tasks outlive the one-shot check. The check doesn't lay out the mod. It doesn't check that summit-viewer or Herdr's shipped mods are present.

## What you see

Top to bottom, in Herdr's theme colours, on the theme's `background` with a 1px `border` and the corner radius of the layout's pane frame. Text is 12.5px in the UI font; hashes and labels use the terminal font (JetBrains Mono when none is set).

- **As a pane** (opened with `pane.split`), Herdr's pane header reads "Git": the panel names each unnamed Git pane so, not after its folder `summit-git`. A name the person gives a pane stays.
- **Header, 42px.** "Git" in 13px semibold. Beside it, a pill with the current branch (branch icon), or "detached at 1a2b3c4d" (commit icon), in `accent` on an `accent` tint. On the right, small icon buttons: Fetch (only when the repository has remotes; it reads "Fetching…" while it runs) and Refresh.
- **Toolbar, 34px.** A two-part switch, **All branches** | **Current**, and a **Remotes** checkbox. Both start on All branches and Remotes on.
- **Column headings, 24px, 11px `dim`.** Graph, Description, Date. When the panel is 600px or wider, Author and Commit too. Each column edge is a drag handle.
- **The history, one 24px row per commit, newest first.**
  - Graph: lanes 12px apart, lines 1.5px, a dot of 8px per commit. Lane colours cycle through `ansi4, ansi2, ansi5, ansi3, ansi6, ansi1, ansi12, ansi10, ansi13, ansi11, ansi14, ansi9`. Lines keep their column and bend only where branches fork or merge. HEAD's commit is a ring, not a dot, and its row has a faint tint of its lane colour.
  - Labels, 18px high, 11px mono, radius 5, edged in the lane colour. A branch has a branch icon; the checked-out branch has a check icon and is filled with its lane colour. A remote branch with the same name rides on its local branch's label as a second part (just the remote's name). Other remote branches get their own label with a cloud icon. Tags are edged and written in `ansi3` with a tag icon. A detached HEAD gets a "HEAD" label filled with `accent`. The checked-out label comes first. Names longer than 22 characters end in "…".
  - Description: the subject. HEAD's subject is semibold; merge commits are `dim`.
  - Date: "now", "5m", "3h", "2d", then "Mar 4", or "Mar 2024" for another year. Author (`muted`) and the 8-character hash (`dim`, mono) when wide.
  - With uncommitted changes, the top row reads "Uncommitted changes (N)" in `muted`, with a grey ring and a dashed grey line down to HEAD, and `*` in the other columns.
  - With more history, the last row reads "Load 300 more commits" in `accent`.
- **Details strip, below the list, when a commit is selected.** A 6px grip on its top edge, a 32px bar with "Commit 1a2b3c4d" (or "Uncommitted changes" and a **Commit…** button in `accent`) and a "×". Below it: the subject in semibold, then Commit (the full hash in `accent`), Parents, Author with email, Date ("2026-03-04 14:05 · 2d"), Committer when it differs, and the rest of the message. Then "N files +A −D" and one 24px row per file: its status letter (A in `ansi2`, D and U in `ansi1`, M in `blocked`), its folder in `dim`, its name, and its +/− counts. The file last opened has the `selected` background. By default the strip takes what the history leaves, or 320px under a long history, and always leaves room for three commit rows.
- **Empty states**, centred, with a 46px icon tile: "No folder" (no terminal focused), "Not a git repository" (with how deep it searched, or that the folder is too big to search), "No commits yet", "Can't read the history" with git's error, and "Loading history…".

**Manygit**, in a folder that isn't a repository but holds some:

- The header reads "Manygit" and "N repos", with a **Fetch all** button, Refresh, and a gear.
- One 34px row per repository, sorted by the folder it sits in. With subfolders, 26px `dim` headings ("work/", "./") and the rows under them indent. Each row: the name, then a dot and count of uncommitted files in `blocked`, `↑N` in `ansi2`, `↓N` in `ansi1`, or a word: "not pushed" (`ansi1`, a remote but no upstream), "no remote" (`dim`), "upstream gone" (`ansi1`), "fetch failed" or "error" (`ansi1`). On the right, the newest tag (when Show tags is on) and the branch, or "detached". A failure shows git's message in `ansi1` where the branch goes.
- After opening one, the header shows "‹ Manygit" to go back and a chip with the repository's name. The chip drops the same list down over the graph (at most 260px, scrolling) to switch to another.
- The gear (also shown on "Not a git repository" when the folder was searched) opens a 240×92 popup: **Scan depth** (a number box) and **Show tags** (a checkbox).

**Menus** are popups at the pointer, 268px wide, in `popover`: 30px rows with a 14px icon, groups split by a line. Delete items are `ansi1`.

**Dialogs** are 420px wide, in `popover`: a 15px title with "Esc" on the right, a sentence saying what will happen, then text fields (36px, `accent` border when focused), a choice of modes as radio rows (a dangerous one in `ansi1`), checkboxes, an error line in `ansi1`, and Cancel and the action's button. The action's button is `solid`, or `ansi1` when it destroys something (a delete, a hard reset).

## How it behaves

**What it shows.** The repository of the focused terminal, in the space shown. When a mod pane has the keyboard (the Viewer showing a diff from this panel, say), the panel stays on the repository it last showed in that space. Opened with `props.folder`, it shows that folder only. It follows the Git repository from any subfolder.

**Keeping up.** It watches the repository's folder (and the main `.git` of a linked worktree). A branch, tag or HEAD change reloads the history. Any other edit reloads only the uncommitted row, at most every 1.5 s. A second read that finds nothing new leaves the table as it was. Every 15 s it re-reads spaces on other machines (they can't be watched) and the Manygit list. It also reads the folders of other open panes ahead, one at a time, so switching spaces shows their history at once. After any action, from any copy of the panel, every copy reads again.

**Clicks and keys in the history.**
- Click a commit: its details open below. Click it again, or "×", to close them.
- Double-click a branch label: checks that branch out at once (not the current one). Double-click a remote label: checks out the local branch of that name if there is one, else asks to create a tracking branch.
- Right-click: a label opens that label's menu, the uncommitted row its own, anything else the commit's menu.
- Scrolling to the end, or clicking "Load 300 more commits", loads the next 300.
- **Current** shows only HEAD's history. **All branches** shows local branches, tags and HEAD, plus remote branches while **Remotes** is ticked. Unticking Remotes also hides remote labels.
- Drag a column edge to resize it; double-click it to reset. Drag the details strip's grip to set its height; double-click for the automatic height. Widths and height are shared by every copy of the panel and kept across restarts.
- Esc closes the repository list dropdown, then the details, then goes back to the Manygit list.

**Files and diffs.** Clicking a file in the details opens its diff in the Summit Viewer, in the tab you're in. If that tab has a Viewer pane already, the diff goes there and that pane takes the focus. Otherwise a Viewer pane splits to the right. An uncommitted file's diff is against HEAD and follows the file as it changes; a new (untracked) file opens as its text. A commit's file diff is against the commit's first parent. Without summit-viewer, a warning toast says "The Viewer isn't installed" and nothing opens.

**Menus.** Up and Down move, Enter chooses, Esc closes. An action with no dialog runs from the menu: its row reads "Working…" until git is done.
- **A commit:** Add tag…, Create branch… · Checkout…, Cherry pick…, Revert… · Merge into *current*…, Rebase *current* on this commit…, Reset *current* to this commit… · Copy commit hash, Copy commit subject. On HEAD's own commit, Checkout, Cherry pick, Merge and Rebase are left out.
- **A branch label:** Checkout branch, Rename branch…, Delete branch… · Merge into…, Rebase… on this branch · Push branch… (with remotes) · Copy branch name. The current branch has no Checkout, Delete, Merge or Rebase.
- **A remote label:** Checkout *branch* (or Checkout branch… to create a tracking one) · Merge into… · Delete remote branch… · Copy branch name.
- **A tag:** Delete tag… · Push tag… (with remotes) · Copy tag name.
- **The uncommitted row:** Commit… · Stash uncommitted changes… · Reset uncommitted changes….
- **A Manygit row:** New *agent* tab for up to three installed agents, most picked first (as Herdr's + menu), and New terminal tab, all in that repository · Pull…, Fetch, Push… (or Push and set upstream…), ordered by what the row's ↑/↓ asks for · Commit…, Stash…, Reset… when it has uncommitted files · Open on *host* (the origin's web page), Copy path, Copy branch name. A row still loading or in error has no menu.

**Dialogs.** Enter in a field, or on the dialog, confirms. A name can't be empty, start with "-" or hold spaces. While git runs the button reads "Working…". When git fails, its message (without hints) stays in the dialog so you can fix it; on success the dialog closes and a toast says what happened ("Checked out main", "Pushed main to origin"). Before running, every action except Fetch checks that HEAD and the branch are still what the dialog showed; if not, it asks you to close and look again.
- Checkout commit (detached HEAD warning), Create branch (name, "Check out the new branch"), Add tag (name, optional message for an annotated tag), Rename branch, Delete branch ("Force delete, even if it isn't merged"), Delete remote branch, Delete tag.
- Merge ("Create a merge commit even if it could fast-forward"), Rebase, Cherry pick and Revert (a merge commit uses its first parent).
- Reset: Soft, Mixed (default) or Hard. Reset uncommitted changes: Mixed (default) or Hard.
- Push branch and Push tag: a remote (origin when there is one) and "Set as upstream" (on).
- Commit: a message and "Stage every change first (untracked too)". That box starts ticked when nothing is staged, and unticked when something is, so only the staged changes are committed. With unresolved conflicts it refuses to stage everything.
- Pull: fast-forward only. Stash: an optional message and "Include untracked files" (on).

**Manygit.**
- It searches the folder up to Scan depth levels down (1 to 5, default 3), skipping hidden folders and `node_modules`, `vendor`, `venv`, `__pycache__`, `dist`, `build`, `target`, `site-packages` and `Library`. It never searches `/`, `/root`, a home folder or a folder above one; it says the folder is too big instead.
- Rows read their status eight at a time and update as each answers. A commit, checkout or fetch in a listed repository updates its row.
- Click a row to open its graph. Fetch all fetches every repository with a remote, eight at a time, showing "Fetching 3/12…". It never stops to ask for a password. Failed rows show "fetch failed" and git's words; a toast reports the result.
- Scan depth applies as you type a valid number; anything else turns the box's border `ansi1`. Show tags applies at once. Enter or Esc closes the popup.

## Built from

One mod, `summit-git`, with several roles chosen by `props.role`. `main.js` picks the part:

| Role | File | Opened as | Props |
|---|---|---|---|
| (none): the graph | `graph.js` | a layout block, or `pane.split {mod: "summit-git"}` | `folder` (optional): a fixed folder |
| `menu` | `menu.js` | `openOverlay` popup at the pointer, 268 wide | `target` (what was clicked), `ctx` (the repository) |
| `dialog` | `dialog.js` | `openOverlay` dialog, 420 wide, height from its fields | `action`, `ctx` |
| `settings` | `settings.js` | popup at the pointer, 240×92 | none |
| `update` | `update.js` | dialog, 460×400 | none (unreachable: see Watch out) |

`ctx` is `{ root, on, current, head, branches, remotes }`.

Other files:
- `git.js`: no `herdr` imports, so Node can test it. Git's argument lists, parsing of `git log -z`, `git status`, refs and labels, label widths and hit testing, every menu (`menuFor`), dialog (`dialogFor`), validation, the commands each action runs (`commandsFor`) and its toast text.
- `lanes.js`: lays commits out on lanes and segments.
- `repos.js`: Manygit's search, status parsing, remotes, web URLs and settings.
- `execute.js`: runs an action's commands after the HEAD and branch check.
- `act.js`: `perform` (toasts, shared stamps), `openDialog`, `openInViewer`.
- `testing.js`: the live tests' hook.

**Herdr functions:** `spaces`, `panes`, `focused`, `layout`, `theme`, `settings`, `props`, `shared`, `setShared`, `exec`, `watchFolder`, `readTextFile`, `openOverlay`, `closeOverlay`, `notify`, `run`, `knownAgents`, `updates` (the app version, for list zoom), `home`, `appHome`, `checking`. From gpui-kit and gpui-base: `v_virtual_list` with `on_item_click` and `on_item_secondary_click`, `Scrollbar`, `PathBuilder` and `window.paint_path` for the lanes, `InputState`/`Input`, `TextView`. `cx.open_url` (Open on host) and `cx.write_to_clipboard` (Copy).

**Commands:** `pane.split {direction: "right", mod: "summit-viewer", props: {diff, tab}}` and `pane.focus` to show a diff; `tab.new {folder, name?, argv?}` from a Manygit row.

**Shared keys** (in Herdr's shared state): `summit-git.changed` (a stamp after every action: every copy reads again), `summit-git.columns`, `summit-git.details`, `summit-git.depth`, `summit-git.tags`, `summit-git.fetched`, `summit-git.update`. It writes the Viewer's contract key `summit-viewer.open` = `{ tab, diff, at }`. `diff` is `{ root, on, path, args, untracked, title, live }`, where `args` is the `git diff …` or `git show …` line the Viewer runs. It reads `new-menu.agents`, the agent list Herdr's own + menu keeps, before asking `knownAgents`.

**Programs:** `git` for everything, with `--no-optional-locks` and fsmonitor and index refresh off for reads, so its own reads never wake the folder watch. `find` for Manygit's search. `env` to run Fetch all's `git fetch --quiet` with `GIT_TERMINAL_PROMPT=0`, `GCM_INTERACTIVE=0` and an empty `GIT_ASKPASS`. `sh` only for the test hook. Commands are argument lists, never a shell line; names are checked before they reach git. On a space on another machine, the same commands run there through `exec {on}`.

**Network:** the mod makes no web requests itself. Fetch, Pull, Push and Delete remote branch reach the repository's own remotes through git. Open on *host* opens the browser.

**Files outside its folder:** the repositories it shows, through git and `find`; `mods/summit-viewer/mod.json` in the Herdr home, to see whether the Viewer is installed. It writes none, except the test hook's files (below).

**Art:** 22 SVG icons in `icons/` (24×24, `currentColor` strokes, tinted with `svg()`), drawn after Lucide (ISC, `icons/LICENSE-lucide.txt`). A Manygit row's agent items use the agent's own icon from Herdr.

**Origin:** a fork of the MIT-licensed Git Graph mod for Herdr (`LICENSE-git-graph.txt`; keep it with the mod). Its own update check is off. Manygit follows the manygit tool's behaviour: its states, pruned folders and eight-at-a-time fetch.

## Watch out

- **Virtual list rows can't hold handlers.** Clicks come from the list (`on_item_click`, `on_item_secondary_click`) as the row's key: a commit's hash, `*` for the uncommitted row, `more` for the last row. Which label was pressed is worked out from the press's x and the labels' fixed widths (`LABEL` in `git.js`: 6.6px per character, 5px padding, 13px icon, 6px gaps). Change the label drawing and the hit testing must change with it.
- **Zoom.** Since Herdr 0.1.12 lists zoom their own rows and painted lines; before, they didn't. The graph asks the app version once and scales lines to match. A row is rounded to whole screen pixels, or zoom 0.9 leaves hairline gaps between rows.
- **Don't use `--all` for the history.** It walks other tools' private refs (agent checkpoints, for example) and shows them as orphan commits. Use `--branches --tags [--remotes] --ignore-missing HEAD`.
- **`git status` runs a repository's clean filters**, so folders read ahead skip it; their uncommitted row comes when shown.
- **Closed popups cancel their tasks.** The menu runs an action, then closes itself. A dialog closes only after git answers.
- **Stale actions.** Git has no transaction. The HEAD and branch check catches a change made since the menu opened; it can't stop one made during the action.
- **Limits:** 300 commits per page; 500 files in a commit's details ("and N more"); 500 repositories in Manygit; a scan depth of 1 to 5; 24 folders and 200 commits' details kept in memory.
- **Dead code:** `update.js` (an update check against the upstream project, with `CHECK = false`: no request is ever made, and the "Update Graph" button and the `update` role never show) and the inline diff in `graph.js` (`inlineDiff`, the diff view in `detailsPane`, `diffRows`), since diffs go to the Viewer. A fresh build from this recipe can leave both out. An install copies the folder as it is, `update.js` included.
- **Nothing may ask for a login.** Fetch, Pull and Push run as `env GCM_INTERACTIVE=0 GIT_TERMINAL_PROMPT=0 GIT_ASKPASS= git …` (`NO_PROMPT` in `repos.js`), so a missing login fails with git's message instead of waiting on a prompt no one sees. Saved credentials and SSH keys still work.
- **The test hook** (`testing.js`) runs only when `data/smoke/summit-git.on` in the Herdr home exists and isn't empty as a graph starts. It then takes requests from `data/smoke/summit-git.json` and writes `data/smoke-state/summit-git.json`. It does nothing otherwise.
- `jsconfig.json` and `gpui-kit.d.ts` in the folder are editor aids that Herdr writes. They aren't needed at run time.
- `mods/summit-git/icons/graph.svg` is also used by the `summit-tabs` package's panel button: keep that path.
- macOS only. Remote spaces work through `exec {on}` but are polled every 15 s, not watched.

## Done when

**After installing** (the installing agent or the person):

- `mods/summit-git/` in the Herdr home holds `main.js`, `mod.json`, the other `.js` files and `icons/`.
- No keys were merged from the package (it has none). A toggle key, if the person wanted one, is in `keys.json`'s `global` section.
- `herdr-app check <Herdr home>/mods/summit-git` prints `check passed: …` and exits 0.
- `layout.error` in the Herdr home is absent, or unchanged if it was there before.
- In the app:
  - With the panel on the window and a terminal focused in a repository, the header names the branch and the history shows its commits, newest first, with lanes and labels.
  - Editing a file adds "Uncommitted changes (1)" on top within a couple of seconds, without a click.
  - Clicking that row lists the file; clicking the file opens its diff in a Viewer pane to the right. A second file goes to the same Viewer.
  - Commit… on that row opens the dialog; a message and Commit commit for real, and the panel then shows the commit on top with no uncommitted row. An empty message keeps the dialog open with "Message is empty."
  - Right-clicking a commit, a branch label and the uncommitted row each opens its own menu; Create branch… makes a branch that shows as a label.
  - Without summit-viewer, a file click shows "The Viewer isn't installed" and opens nothing.
  - In a folder holding repositories, the panel shows Manygit's list; a row opens its graph and "‹ Manygit" goes back.

**In the repo** (for maintainers, from the clone's root):

- `harness/test summit-git` passes. It runs the repo-wide `harness/tests/shared-copies.test.mjs` first, then the package's `tests/` with the repo's `harness/`:
  - the unit tests (`tests/git-graph.test.mjs`, `tests/git-panel.test.mjs`) run the real `main.js` on the fake Herdr against real temporary repositories;
  - `tests/live.sh` runs the panel in a private Herdr with summit-viewer: diffs open and are reused, the list follows a new file, Commit… opens its dialog, and a commit empties the list.
