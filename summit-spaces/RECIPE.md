# Summit Spaces

A Spaces list for the sidebar. Each space shows its sessions under it on tree lines: every agent with its title, its time in its state and its status, and every tab without an agent as its program and folder. Spaces can go into groups: folders above the other spaces that open and close with a click and fill when you drag a space onto them. Herdr's own space order (and so ⌃1, ⌃2, …) follows the list. Right-clicking a space or a group opens its menu. It starts from Herdr's own Spaces list, so machine headers, colored avatars, the git branch after a name and worktrees under their repo work as they do there.

![Summit Spaces](preview.png)

## Install

For the agent adding this package to the Herdr home (`~/.config/herdr-app`).

It needs Herdr's shipped `workspace-chrome` and `pane` mods (it draws their icons) and opens Herdr's `worktree` and `machine-add` dialogs. `git` on the PATH gives the branch tail and the worktree items; without it, both are simply absent.

1. **Tell the person first**, before you copy anything:
   - **Programs:**
     - `git`, in each space's folder, on that space's machine: `git rev-parse --path-format=absolute --show-toplevel`, `git rev-parse --path-format=absolute --git-common-dir`, `git symbolic-ref -q HEAD` and `git rev-list --left-right --count HEAD...@{upstream}`. These only read.
     - The space menu, when it opens: `git rev-parse --show-toplevel` and `git rev-parse --path-format=absolute --git-common-dir`.
     - `hc machine ls --json` every 15 s. `hc machine rm` and `hc machine add` only when the person clicks Connect on a rebuilt machine.
   - **Files outside its folder:** it watches local repositories' git folders for changes. It draws icons from Herdr's shipped `workspace-chrome` and `pane` mods. It writes no files.
   - **Network:** it makes no requests itself. Connect pairs a rebuilt machine again through `hc`, as Herdr's own list does.
   - **Test hook:** as the list starts, it reads `data/smoke/summit-spaces.on` in the Herdr home. Only when that file exists and isn't empty does it run `sh` to take requests from `data/smoke/summit-spaces.json`, watch `data/smoke/` and write `data/smoke-state/summit-spaces.json`. An install never creates that file.
2. **Copy** `mods/summit-spaces/` and `mods/summit-spaces-menu/` (relative to the package folder) to `mods/` in the Herdr home.
   - Leave out `gpui-kit.d.ts` and `jsconfig.json`: Herdr writes them itself.
   - Copy nothing else from the package: not `README.md`, `RECIPE.md`, `preview.png` or `tests/`.
   - If either folder exists already: when `mods/summit-spaces/mod.json` has `"title": "Spaces"` and `cloned_from` `spaces`, and `mods/summit-spaces-menu/` holds `groups.js`, it is an earlier copy of this package, so ask before replacing it. Anything else: stop and ask. Never rename the folders: Spaces opens its menu as `summit-spaces-menu`.
3. **Keys:** none. The package has no `keys.json`.
4. **Place.** Neither mod docks by itself (`"place": "none"`). `summit-spaces` takes the place of the Spaces list. `summit-spaces-menu` is never placed: Spaces opens it. Read the shown layout's file first. Note whether `layout.error` exists in the Herdr home before you edit a layout.
   - **The Summit layout:** nothing to place. Its `spaces` block holds `summit-spaces`.
   - **Herdr's `main`:** it is read-only. Clone it with `herdr-app do layout.clone '{"name":"main","as":"my-layout"}'`. Cloning switches the window to the clone, so tell the person first. Then edit the clone as below.
   - **A personal layout:** find the Spaces block: a block whose content is `{ "mod": "spaces" }`, or `{ "mod": "sheet-side", "props": { "part": "spaces" } }` (as in a clone of `main`, where its id is `spaces`). Set its content to `{ "mod": "summit-spaces" }`, with no props.
   - **No Spaces block:** add `{ "id": "summit-spaces", "type": "block", "content": { "mod": "summit-spaces" } }` to the sidebar column, or ask the person where it goes. Check that no other node has that id first.
   - Keep the sidebar column's id `sidebar`: the list draws a narrow rail when that node is under 160 px wide.
   - After editing a layout, `layout.error` must be absent or unchanged.
5. **Check** both mods, with the Herdr home's path for `<Herdr home>`:

   ```sh
   herdr-app check <Herdr home>/mods/summit-spaces
   herdr-app check <Herdr home>/mods/summit-spaces-menu
   ```

   Each passes when it prints `check passed: …` and exits 0. WARN lines after it are expected: "mod called hc" (`init` asks for the machines) and "a reload stranded script tasks that will never settle" (the mod's timers outlive the one-shot check). The check doesn't lay out the mod. It doesn't check that Herdr's shipped mods (`workspace-chrome`, `pane`; always there in a real Herdr) are present.

   If you made a clone of `main`, it is shown already. Otherwise, to show the edited layout, run `herdr-app do layout.switch --name <layout>` with the person's own layout name.

## What you see

Top to bottom, on the theme's `chrome` background, 13 px text:

- **Header**, 31 px: "Spaces" (11.5 px, `dim`) on the left. On the right two 26 px buttons: a folder with a plus (`workspace-chrome/folder-plus.svg`, tooltip "New group") and a plus (`workspace-chrome/plus.svg`, new space). In the narrow rail only the plus shows, centred.
- **The list**, scrolling, 8 px side padding, 14 px at the bottom, scrollbar always shown. Per machine:
  - **Machine header** (only once another machine is known), 26 px, 11 px `dim`: a monitor or server icon, "This computer" or the machine's name, its state when not connected, a `+` (new space there), a 6 px dot (`ansi2` when connected, else `dim`) and a chevron. A machine that needs a login shows "needs a login: run" and `hc machine login <name>` with a Copy button. A rebuilt machine shows "rebuilt ·" and Connect. A ⚠ in `blocked` color means agents stop at logout. A machine with no spaces shows "New space there".
  - **Groups**, in their order. A group's header is 28 px, rounded 8: a chevron (11 px, `dim`), a folder icon (14 px, `muted`; open or closed), the name (12.5 px, semibold, `foreground`) and how many spaces it holds (11 px, `dim`). Its spaces follow, indented 15 px behind a 1 px `border`-colored line. An empty open group shows "Empty: drag a space here" (11.5 px, `dim`).
  - **Spaces in no group**, after a 6 px gap when there are groups.
- **A space's row**, 30 px (28 px for a worktree), rounded 8, `selected` background when shown:
  - An 18 px avatar, rounded 5, with the name's first letter or leading emoji in bold white 10.5 px. Its color is the space's color in shared `space.colors`: `ansi6` `#22a99a`, `ansi3` `#e3814f`, `ansi4` `#5b8def`, `ansi5` `#8b7cf6`, `ansi2` `#3fae6a`, `ansi1` `#d9649a`, or a stored `#rrggbb`.
  - A worktree space sits right under its repo's space, indented 22 px, with a branch icon instead of the avatar.
  - The name, then what's unusual about its git, right-aligned in 11.5 px `dim`: the repo's name and branch ("herdr · spike"), leaving out what the name already says and the branches `main` and `master`; ahead `↑2` in `ansi2`, behind `↓1` in `ansi1`.
  - At the right end, when it has sessions: their count and a chevron (11 px, `dim`).
- **Sessions**, under their space, joined by a 1.5 px tree line in `input` color with a rounded elbow into each row. Each row is 26 px, 12.5 px text:
  - An agent: its program's icon (14 px), its name, how long it has been in its state ("<1m", "4m", "2h", "3d"; 11 px, `dim`) and its status mark.
  - A tab without an agent: its program's icon (`dim`), its name in `muted` (`foreground` when lit), its folder's last part (at most 80 px) and "2 panes" when split.
  - The row with the keyboard has the `raised` background.
- **The narrow rail** (sidebar under 160 px): per space a 32 px cell with its number in Herdr's order and a status glyph at its right; a short line separates each group's spaces. No sessions, no group headers.

How sessions are named: a tab someone named, holding one agent, keeps its name unless it is just the program's name. Otherwise the pane's name, else the agent's own title (without its leading spinner or status glyph, and not a path, an address, the program's name or anything with `@`), else the program's name, else the tab's name. A tab without an agent uses the same order for its focused pane.

## How it behaves

- **Agent statuses**, on session rows: working is a spinner (12 px, `working`, one turn per 900 ms); blocked is a "Needs you" pill (`blocked` text on `blocked` at 15% opacity, 18 px tall); done is a 7 px `done` dot; idle is a 7 px ring in `idle`. Agent names are `foreground` unless idle (`muted`).
- **Folded spaces and closed groups call for you**: when a space's sessions are folded, its count shows a small "!" (blocked) or a `done` dot when one of them is blocked or done. A closed group shows the same mark when one of its spaces is. In the rail, a space's glyph is `●` when blocked or done, `·` otherwise, in that status's color.
- **Clicking a space** that isn't shown shows it (`space.select`) and opens its sessions. Clicking the shown space folds its sessions away, and again opens them. Clicking the count at a row's end does the same for any space. Folds are kept across restarts.
- **Showing a space by any other route** (a key, the agents list) opens its sessions and its group, so the agent it shows is in view. The list scrolls the shown space into view when it changes or the list resizes.
- **Clicking a session** focuses its pane (`pane.focus`). Hovering one replaces its details with a close button (`pane/close.svg`). An agent alone in its tab, or a tab without an agent, closes the tab (`tab.close`; Herdr asks first for a space's last tab). An agent beside other panes closes its pane (`pane.close`). A working or blocked agent asks first: the button becomes "Close?" in `blocked` color for 4 seconds, and a second click closes it.
- **Clicking a group's header** opens or closes it. Closed groups are kept across restarts.
- **Dragging a space** onto another space of the same machine moves it there (`space.move`) and puts it in that space's group, or in none. A 2 px `accent` line shows where it lands (below when moving down, above when moving up); the dragged row fades to half. Dropping it on a group's header puts it in that group (the header turns `selected` with an `accent` border). A space can't be dropped on another machine's rows or groups.
- **Dragging a group** onto another group's header, or onto one of its spaces, moves it to that place. A 2 px `accent` line shows above or below the target.
- **Herdr's order follows the list**: groups first, in their order, each with its spaces, then the spaces in no group, per machine. The list runs `space.move` until Herdr's order matches, so ⌃1… and `space.next` follow the groups.
- **Right-clicking a space** opens a popup (230 px wide): Rename, New worktree and Open worktree (in a repo), Remove worktree (in a linked worktree), then "Move to <group>" for each other group of its machine, "Remove from <group>" when it is in one, "New group…", and Close. Rename and Close run Herdr's own `space.rename` and `space.close` without a name or confirmation, as Herdr's own menu does, so Herdr asks the person.
- **Right-clicking a group** opens its menu: New space here, Rename group…, Move up (not on the first), Move down (not on the last), New group…, Delete group (keeps its spaces). Moves stay among that machine's groups. Deleting leaves its spaces in no group.
- Both menus: 31 px items with a 14 px `muted` icon, separators between sections; ↑/↓ moves the highlight, Enter picks, Esc closes.
- **New group…** (header button or a menu) opens a 380 px dialog: "New group" or "Rename group", a Name field with an `accent` border, Cancel and Create (or Rename). From a space's menu it says "<space> goes in it." and the new group takes that space. Enter saves; an empty name does nothing. The header's button makes a group on this computer; a menu makes it on the space's or group's machine.
- **New space here** makes a space on the group's machine; the first new space within 20 seconds goes into that group, and the group opens.
- **Git** is looked at when a space appears or moves folder, when a command or an agent's turn ends in it, when its machine comes back, when a local repo's git folder changes, and every 60 seconds while the window is in front. A new space waits up to 1.5 s for its git, so a worktree appears under its repo instead of jumping there.
- **Machines** (as in Herdr's own list): a header click folds that machine's spaces; `+` and "New space there" run `space.new` on it; Connect pairs a rebuilt machine again; in the rail, a machine that needs a login opens Settings > Machines.

## Built from

- **`summit-spaces`** (`main.js`, `sessions.js`, `model.js`, `groups.js`, `icons/`). Placed with no props. It is a clone of Herdr's shipped `spaces` mod from Herdr 0.1.20 (`mod.json` keeps `"cloned_from": { "name": "spaces", "version": "0.1.20" }`; Herdr's code is Apache-2.0, see the repo's `LICENSE-herdr.txt`). From Herdr unchanged: machine headers, login and reconnect, avatars and `space.colors`, the git tail and worktree nesting, drag to reorder, the rail and scrolling into view. New here: the sessions (`sessions.js` draws them, `model.js` decides what they are and are called), the groups (`groups.js`), click-to-fold on the shown space, the header's group button and the menus.
- **`summit-spaces-menu`** (`main.js`, `groups.js`): a helper mod, by `props().view`:
  - `{ view: "space", id }`: a space's menu, opened as a popup 230 × at most 420.
  - `{ view: "group", id }`: a group's menu, popup 230 × at most 260.
  - `{ view: "name", action: "new" | "rename", id?, space?, machine? }`: the name dialog, 380 wide. `id` is the group to rename; `space` goes into a new group; `machine` is the new group's machine.
  - Its space items copy Herdr's shipped `menu` mod's space items and their worktree check.
- **`herdr` functions**: `spaces`, `machines`, `panes`, `agents`, `focused`, `layout`, `theme`, `window`, `shared`, `setShared`, `run`, `openOverlay`, `closeOverlay`, `props`, `exec`, `hc`, `watchFolder`, `readTextFile`, `appHome`, `checking`; `localStorage`.
- **Commands**: `space.select`, `space.move`, `space.new` (with `machine`), `space.rename`, `space.close`, `pane.focus`, `pane.close`, `tab.close`, `app.settings` (`section: "machines"`).
- **Overlays it opens**: `summit-spaces-menu` (above), Herdr's `worktree` (`{ space, action }`) and `machine-add`.
- **Shared state**:
  - `summit-spaces.groups`: `{ groups: [{ id, name, machine }], of: { <space id>: <group id> } }`. A group belongs to one machine (`null`: this computer) and holds only that machine's spaces. Group ids are `g` + base-36 time + a random suffix.
  - `summit-spaces.groups.pending`: `{ group, known: [space ids], at }`, left by New space here for Spaces to file the next new space.
  - `space.colors`: Herdr's key, shared with its own sidebar and picker. Spaces gives each new space (not `~`) the least-used of the six colors and drops colors of spaces that are gone.
- **`localStorage`** (per mod): `sessions.folded`, `groups.folded`, `machines.folded`, `machines.reconnecting`.
- **Programs**: `git rev-parse --path-format=absolute --show-toplevel`, `git rev-parse --path-format=absolute --git-common-dir`, `git symbolic-ref -q HEAD`, `git rev-list --left-right --count HEAD...@{upstream}` (at most 6 places at once, two runs each); `hc machine ls --json`, `hc machine rm`, `hc machine add`. The menu runs `git rev-parse --show-toplevel` and `git rev-parse --path-format=absolute --git-common-dir` once when it opens. `sh` runs only for the test hook.
- **Files outside its folder**: `watchFolder` on local repos' git folders. With the test hook on, it reads `data/smoke/summit-spaces.json` and writes `data/smoke-state/summit-spaces.json` in the Herdr home.
- **Art**: `icons/folder.svg` and `icons/folder-open.svg` are Lucide's folder icons (ISC licence), the same files as Summit Files' copies. Every other icon is Herdr's: `mods/workspace-chrome/` (chevrons, plus, folder-plus, square-pen, git-branch, folder, minus, x, terminal, spinner, branch, monitor, server) and `mods/pane/close.svg`. Program icons come from each pane's `program`.

## Watch out

- `groups.js` lives twice, in each mod's folder, because a mod imports only from its own folder. The copies must stay the same except their first comment line; `tests/spaces.test.mjs` compares them from line 2.
- The folder icons must stay byte-identical to `summit-files/mods/summit-files/icons/` (the repo's `harness/tests/shared-copies.test.mjs`).
- Rows select on mouse up after their own press, not `on_click`, because the same press may start a drag. The count toggle and the close button stop the mouse-down so their click doesn't also select or fold the space.
- The order sync runs from `render`: it simulates the whole batch of `space.move` calls so later indexes include earlier moves, and only tries again after 1 s and once every machine it moved spaces on is `ready`. Without that it fights Herdr's echo and loops.
- `space.new` doesn't return the new space's id to a mod, hence the pending key: Spaces' 250 ms timer puts the first unknown space into the group and drops the key after 20 s.
- `assign` refuses a group of another machine; `arrange` keeps a worktree's row with its repo's space, so a worktree follows its repo into a group.
- The rail depends on a layout node with id `sidebar` and a `px` size under 160. On a layout without one, the list is never narrow.
- `space.rename` and `space.close` go without a name or `confirmed`, so Herdr asks the person, as its own menu does.
- Status marks append `26` to theme colors for 15% opacity: theme colors must be `#rrggbb`.
- `herdr-app check` warns "mod called hc": `init` asks for machines. That is expected.
- `of` keeps entries for spaces that are gone; they are ignored.
- Test hooks: only when `data/smoke/summit-spaces.on` exists and isn't empty as the list starts, it takes group requests from `data/smoke/summit-spaces.json` and writes what it shows to `data/smoke-state/summit-spaces.json`. Otherwise it is one read of a missing file.
- macOS only.

## Done when

**After installing** (the installing agent or the person):

- `mods/summit-spaces/` (`main.js`, `sessions.js`, `model.js`, `groups.js`, `icons/`, `mod.json`) and `mods/summit-spaces-menu/` (`main.js`, `groups.js`, `mod.json`) are in the Herdr home.
- No keys were merged: the package has none.
- Both `herdr-app check` runs print `check passed: …` and exit 0.
- `layout.error` in the Herdr home is absent, or unchanged if it was there before.
- In the app, with the layout shown:
  - Each space lists its tabs and agents under it; an agent in an unnamed tab shows its own title, not its program's name.
  - Clicking the shown space folds its sessions; clicking again opens them. Clicking another space shows it with its sessions open.
  - The header's folder button asks a name and makes a group; dragging a space onto its header puts it there; `herdr-app ls` then lists the groups' spaces before the others, in the list's order.
  - Closing a group hides its spaces; showing one of them (`herdr-app do space.select --id <id>`) opens it again. A closed group shows "!" when one of its spaces is blocked.
  - A space's right-click menu lists "Move to <group>" for each other group and "Remove from <group>" for its own; a group's menu moves it up and down and deletes it, leaving its spaces in no group.
  - New space here makes a space that lands in that group.
  - Hovering a working agent's row and clicking close twice closes it; once shows "Close?".

**In the repo** (for maintainers, from the clone's root):

- `harness/test summit-spaces` passes. It runs the repo-wide `harness/tests/shared-copies.test.mjs` first (it also checks that the group folder icons equal Summit Files' copies), then the package's `tests/` with the repo's `harness/`:
  - `tests/spaces.test.mjs`: session naming, the lit row, the group functions, the two `groups.js` copies;
  - `tests/spaces-view.test.mjs`: the list, folding, groups, drags, menus opened, Herdr's order, New space here;
  - `tests/spaces-menu.test.mjs`: both menus and the name dialog;
  - `tests/live.sh`: groups made, renamed, filled, reordered, closed and deleted in a private Herdr, with Herdr's order following.
