# How multi-package repos write a layout recipe that installs and updates its mods

Research for issue #5. The question: how do repos that ship a layout with several mods, each also installable alone, lay out their folders and write their `RECIPE.md`s? How does the layout recipe install the sibling mods, skip one the person already has, update an earlier install without losing the person's changes and shared state, and merge `keys.json`?

Three repos were read, plus the package manager one of them depends on. Each was read at the commit below, through `gh api`:

| Repo | Commit | Date |
|---|---|---|
| [munza/herdr-mods](https://github.com/munza/herdr-mods/tree/35425e6) (Estro layout) | `35425e6` | 2026-11-25 |
| [stefanoginella/herdr-powertools](https://github.com/stefanoginella/herdr-powertools/tree/f374d28) | `f374d28` | 2026-12-10 |
| [herunan/herdr-over9k](https://github.com/herunan/herdr-over9k/tree/2fde4a4) | `2fde4a4` | 2026-12-02 |
| [manastalukdar/herdr-pkg](https://github.com/manastalukdar/herdr-pkg/tree/d95d384) (used by powertools) | `d95d384` | 2026-12-10 |

Herdr's own rule for adding a shared package (from `~/.config/herdr-app/AGENTS.md`, "Layouts and mods other people made") sets the starting point. A layout package holds `layouts/<name>.json` and the `mods/<name>/` folders it needs. A mod package holds only `mods/<name>/` and maybe a `keys.json`. The installing agent reads the recipe and every file first. It copies without overwriting, renaming the new copy if a name is taken. It merges the package's `keys.json` and asks before replacing a key the person already uses. Then it runs `herdr-app check` on each mod. Herdr's manual says nothing about updating an install, or about a layout that depends on mods published elsewhere. Each repo below fills that gap its own way.

## 1. munza/herdr-mods: the layout recipe points at the sibling mod folders

### Folder tree (abridged)

```text
better-files/              one folder per mod, each a package of its own
  mods/better-files/       what Herdr loads (main.js, mod.json, mod.schema.json, views/ ...)
  tests/
  README.md  RECIPE.md  preview.png  keys.json  sync.sh
better-changes/ better-sidebar/ better-tabs/ better-config/ better-search/ better-icons/ better-alerts/
branch-pr/                 also has helper/ (Go) and helper/install/ (its installer)
branch-issue/              the same
estro/                     the layout package
  RECIPE.md  preview.png
  layouts/estro.json
  mods/better-changes/RECIPE.md     one-file pointer per mod, no code
  mods/better-files/RECIPE.md
  ... (8 pointers)
site/  docs/               the project site, built from the READMEs
```

### How the layout recipe installs the mods

`estro/RECIPE.md`, "Installing it":

> **`mods/` here holds pointers, not mods: don't copy it.** Each `mods/<mod>/RECIPE.md` names the mod's real home in munza/herdr-mods. Two of them need a helper built from source, which copying could never do, and this keeps one copy of each mod.
>
> Copy only `layouts/estro.json`. Then add each mod with its pointer's prompt [...] Do that for `better-files`, `better-changes`, `better-sidebar`, `better-tabs`, `better-config`, `better-search`, `branch-pr` and `branch-issue`, reading each mod's README and telling the person what it can do first. Skip any step in a mod's recipe that places it in a layout, because Estro already does. Where a mod is already installed, update it instead.
>
> Anyone who doesn't want one of them can drop its button and block from the layout.

Each pointer, such as `estro/mods/better-changes/RECIPE.md`, is one prompt:

> This is a pointer, not the mod, so don't copy this folder. To add it, run this prompt:
> > Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/munza/herdr-mods/tree/main/better-changes

The repo [README](https://github.com/munza/herdr-mods/blob/35425e6/README.md) says: "A mod you already have is updated, not installed twice, and an existing layout called `estro` is left alone. Tell the agent to skip any mod you don't want, and it leaves out that mod's button and block."

### How duplicates are avoided

The layout package has no mod code at all. It ships one-line pointer recipes in `estro/mods/<mod>/` and sends the installing agent to each sibling folder. [CONTRIBUTING.md](https://github.com/munza/herdr-mods/blob/35425e6/CONTRIBUTING.md) says a new mod goes in `estro/mods/<mod>/` "if Estro should install it". So the pointer list is kept by hand.

Some helper files are copied between mods, because a mod can import only from its own folder: `syntax.js` (Better Files, Better Changes) and `file-icons.js` (four mods). [AGENTS.md](https://github.com/munza/herdr-mods/blob/35425e6/AGENTS.md) says: "Change one, change them all in the same PR." No script checks this.

### How updates keep the person's changes and shared state

- **Settings live in the installed `mod.json`.** Each mod has a `settings` block there that holds only what the person changed, described by `mod.schema.json`. Copying a new `mod.json` over it wipes those settings. The README's "Settings and updates" section: "Mods with a Go helper update with their installer's `--update`, which keeps your settings. The others update by copying their `mods/<name>/` folder again, after which Better Config offers to restore your settings."
- **Better Config is the safety net.** It keeps a copy of each mod's changed values outside every mod folder, in `~/.config/herdr-mods/better-config/<mod>.json` as `{ version, values }`. When a kept value is missing from `mod.json` or back at its default, it lists the value in a box ticked for restore ([better-config/README.md](https://github.com/munza/herdr-mods/blob/35425e6/better-config/README.md)). Without Better Config installed, the person carries the `settings` block forward by hand ([better-tabs/README.md](https://github.com/munza/herdr-mods/blob/35425e6/better-tabs/README.md), "Update").
- **Developer sync keeps settings.** `better-sidebar/sync.sh` reads the installed `mod.json`'s `settings` with `node`, runs `rsync -a --delete` (skipping `*.d.ts` and `jsconfig.json`), then writes the `settings` back. `better-files/sync.sh` is a plain `rsync --delete` with no settings step. A comment in both says a symlink won't do: "Herdr loads the code through one but not the icons."
- **Shared state is untouched,** because it doesn't live in the mod folder. Better Tabs: "Your toolbar arrangement lives in shared state, not the mod folder, so it stays."
- **The layout is never updated.** The README says an existing `estro` layout is left alone. Nothing describes how to update `layouts/estro.json` itself.
- **Leftover files from old versions** are named in a recipe's Watch out section by hand. For example, Better Files: "Before 1.5.2, picture copies went in `mods/better-files/cache/`; when updating from an older version, delete that folder if it's there."
- Versions: each `mod.json` has a `version` that the maintainer bumps at merge time (CONTRIBUTING).

### How keys are merged

Each mod package that wants keys ships a small `keys.json` next to its `mods/` folder, such as `{"global": {"cmd-shift-e": "better-files.focus"}}`. The layout package has none. The recipes ask the agent to merge only with consent. Better Config's recipe: "Merge `keys.json` into the person's only when they agree: Herdr stops updating the default shortcuts of a `keys.json` that's been edited." The Go installers "don't edit layouts or keys" ([branch-pr/RECIPE.md](https://github.com/munza/herdr-mods/blob/35425e6/branch-pr/RECIPE.md)).

## 2. stefanoginella/herdr-powertools: one copy of each mod, installed by an outside package manager

### Folder tree (abridged)

```text
RECIPE.md  README.md  preview.png      the root is the layout package
keys.json                              the reference keymap (macOS)
keys.windows.json
layouts/herdr-powertools.json
packages/
  file-explorer/
    RECIPE.md  preview.png  keys.json  (generated from the root keys.json)
    mods/file-explorer/
  file-editor/mods/{file-editor,editor-links}/
  hide-names/mods/{hide-names,pane-names,side-names,tabs-names,toast-names}/
  ... 14 packages, 19 mods
docs/
  sync-mods.py        copies packages/*/mods/* and the layout into a Herdr home (dev)
  check-shared.py     checks helper files copied between mods are identical
  gallery.py          writes each package's keys.json and previews from the root
  migrate-mods.py     one-off: renames old mods and the old layout in a home
  install-windows.py  Windows install from a clone, with its own key merge
.githooks/            post-merge, post-checkout, post-rewrite run the sync; pre-push checks
```

### How the layout recipe installs the mods

The root [RECIPE.md](https://github.com/stefanoginella/herdr-powertools/blob/f374d28/RECIPE.md), "Built from", states the order and hands off to the README:

> Install the mod packages under `packages/`, then install `layouts/herdr-powertools.json` and merge the root `keys.json`. Follow the full install in the README. [...] The individual Power Tools recipes under `packages/` describe each part, its dependencies and its acceptance checks.

The [README](https://github.com/stefanoginella/herdr-powertools/blob/f374d28/README.md), "Install and update with herdr-pkg", has a shell script for the full install. It installs [herdr-pkg](https://github.com/manastalukdar/herdr-pkg), a community package manager mod, then runs it once per package and once for the repo root:

```sh
for directory in packages/*/mods; do
  install_package "$repo/${directory%/mods}"
done
install_package "$repo"          # the root: layouts/ and keys.json, no mods/
herdr-app do layout.switch '{"name":"herdr-powertools"}'
```

`install_package` runs `pkg.py --json install <repo/path> --yes` and prints `skipped_keys` as "Shortcut already in use". A single feature installs the same way, from its folder under `packages/`.

**Skipping a mod the person already has.** herdr-pkg's `install` refuses any name already present ("installing never overwrites: a mod or layout name you already have stops it", [herdr-pkg README](https://github.com/manastalukdar/herdr-pkg/blob/d95d384/README.md)). The script runs under `set -e`, and jq raises `error(.reason)` on a failed install, so the full-install script stops at the first package already installed. It does not skip it. Updates of what is installed go through herdr-pkg's Packages dialog ("Update all").

**An optional mod.** Herdr refuses a layout whose blocks name a missing mod, unless the block can be hidden. Powertools uses this on purpose for `spotify-mini`, which works only on macOS. A layout option `spotify_mini` hides its block, so Herdr treats the block as optional and the layout loads without that package ([AGENTS.md](https://github.com/stefanoginella/herdr-powertools/blob/f374d28/AGENTS.md), README "Dependencies and layout placement").

### How duplicates are avoided

Each mod exists once, under `packages/<feature>/mods/<name>/`. The layout package is the repo root, with `layouts/` and `keys.json` but no `mods/`, so it holds no mod code. herdr-pkg finds a package as any folder holding `mods/` or `layouts/` (`find_package` in [pkg.py](https://github.com/manastalukdar/herdr-pkg/blob/d95d384/mods/pkg/pkg.py)), so the root and each `packages/*` folder install separately.

Helper files copied between mods (`alias.js`, `sh.js` and others, ten families) are checked by `docs/check-shared.py` on every push, through the `pre-push` hook and CI. Each package's `keys.json` is generated from the root `keys.json` by `docs/gallery.py`, and `gallery.py --check` fails when one is stale.

During development, `docs/sync-mods.py` copies real files into the home with `rsync`, mirroring deletions and skipping `.*`, `*.d.ts`, `jsconfig.json`, `node_modules` and `__pycache__`. AGENTS.md: "The copies are real files, never symlinks. [...] an edit behind a link happens somewhere else, and the mod keeps its old code (Herdr issue #887)." Git hooks run the sync after a pull, a checkout or a rebase, but not in a linked worktree.

### How updates keep the person's changes and shared state

This is herdr-pkg's work ([README "How it works"](https://github.com/manastalukdar/herdr-pkg/blob/d95d384/README.md)):

- **Records.** `data/pkg/packages.json` in the home stores, for each mod or layout, its repo, folder, installed commit, the git blob hash of every file as installed, and the keys it bound.
- **Three-way merge.** Each file is merged with `git merge-file`, using the installed commit's version, the person's version and the new one. "Files you didn't touch take upstream's; files only you changed stay yours; files both changed merge, and if that conflicts nothing is written". The conflict files go to `data/pkg/conflicts/<name>/`.
- **Safe writes.** The new version is built in `data/pkg/stage/` and checked with `herdr-app check`. A passing build is copied into the existing folder file by file, with a backup in `data/pkg/backup/`. It writes inside the folder rather than replacing it, "because Herdr's hot reload keeps watching the folder it started with".
- **Earlier installs.** `adopt` hashes files installed before herdr-pkg and matches them against upstream commits. A copy that matches no commit is marked modified, so later updates merge into it.
- **Not handled by an update:** "Newly added tools and future shortcut changes are handled separately" (powertools README). `cmd_update` in pkg.py does not touch `keys.json`, and an update brings no new packages.
- **Shared state** is outside the mod folders (`shared.json`, `data/<mod>/`, `localStorage`), so updates don't touch it. Renames are migrated by hand or by script. `docs/migrate-mods.py` renames old mod names in the home's layouts, keys, `data/`, `layouts/.state/`, `shared.json` and the herdr-pkg records. It three-way merges the person's layout edits with `git merge-file`, stops on a conflict, backs everything up and rolls back on failure. The Spaces Sidebar doc says to move `data/space-folders` to `data/spaces-sidebar` by hand.
- In development, Herdr may write into the home's copy of the layout (docking a mod, adding a link handler). `sync-mods.py --check` reports that, and the next sync puts the repo's file back.

### How keys are merged

- **With herdr-pkg:** each package's `keys.json` is compared key by key with the home's. A key that is free, or already bound to the same action, gets bound. A key bound to something else is left alone and reported as skipped ("`key stays X; it wanted Y`"). The bound keys are recorded so that `remove` can unbind them.
- **On Windows:** `docs/install-windows.py` merges `keys.windows.json` the same way: "a key the person already binds keeps its action, and is listed." The old file is kept as `keys.json.bak-powertools`.
- The root `keys.json` is a reference. AGENTS.md: "The keys Herdr reads are the home's `keys.json`, which is the person's." `sync-mods.py --check` lists the shortcuts the home binds differently and fails for none of them.

## 3. herunan/herdr-over9k: one source folder, standalone copies built by a script

### Folder tree (abridged)

```text
install.sh  install.ps1        install, update, uninstall: the layout or one mod
VERSION  CHANGELOG.md
tools/build-mods.py            builds the standalone folders from over9k/mods
tools/release.sh               writes VERSION, commits, tags v1.2.3
over9k/                        the layout package, and the one source of every mod
  RECIPE.md  preview.png  previews/
  keys.json  keys.macos.json
  layouts/over9k.json
  mods/over9k/ over9k-tabs/ over9k-todos/ ... (22 mods, all "place": "none")
over9k-sidebar/                generated: mods/ with 13 mods, keys.json, keys.macos.json
  RECIPE.md  preview.png       hand-written
over9k-todo/                   generated: mods/over9k-todos/
  RECIPE.md
over9k-launcher/ over9k-timeline/ over9k-extensions/ over9k-usage/ over9k-preview/ over9k-switcher/
```

### How the layout recipe installs the mods

The layout package carries full copies of all its mods in `over9k/mods/`, so a plain AGENTS.md install (copy `layouts/` and `mods/`) works as it is. The [layout recipe](https://github.com/herunan/herdr-over9k/blob/2fde4a4/over9k/RECIPE.md) is a brief to rebuild Over9k from scratch. It has no install steps. The README's "Get started" sends people to the installer instead:

```sh
git clone https://github.com/herunan/herdr-over9k.git
cd herdr-over9k
sh install.sh                # the layout; `sh install.sh over9k-todo` for one mod
```

The [README](https://github.com/herunan/herdr-over9k/blob/2fde4a4/README.md) says the two installs are exclusive: "The layout already includes all eight, so install one or the other, not both." The layout and the standalone copies use the same mod names. Only `mod.json` differs: `build-mods.py` sets the standalone copy's `place` and `size` so that it docks itself.

No step skips a mod the person already has. [install.sh](https://github.com/herunan/herdr-over9k/blob/2fde4a4/install.sh) copies every file over the installed one.

### How duplicates are avoided

The code is stored twice in git, but written once. [tools/build-mods.py](https://github.com/herunan/herdr-over9k/blob/2fde4a4/tools/build-mods.py):

> Builds the standalone Over9k mods from the layout's mods (over9k/mods, the one source): each folder at the repo's top (over9k-todo/, ...) gets mods/<name>/ copies, a mod.json that docks it on its own, the scripts it needs and its keys.json. RECIPE.md and preview.png in each folder are written by hand and never touched here [...] Run it after changing anything under over9k/mods

The `SHARES` table maps each standalone package to its mods, a `mod.json` placement patch, extra files borrowed from other mods (`setup.sh`, `claude-info.py`) and its keys. A `SAME` table copies helper files shared between mods (`paths.js`, `chat-mode.js`, `claude-info.py`) from one source mod into the others before building. Nothing in the repo shows a check that the generated folders are up to date.

### How updates keep the person's changes and shared state

- **The installer is also the updater.** `install.sh` without `--uninstall` installs or updates ("settings are kept"). For each mod it copies every file, deletes files in the installed folder that the new version doesn't have, keeps Herdr's generated files (`*.d.ts`, `jsconfig.json`, `*.error`), and keeps one file the mod writes itself (`over9k-new-menu/servers.json`). The person's edits to mod files are overwritten, and files they added to a mod folder are deleted. The recipe warns that "an install deletes files it didn't put in a mod's folder".
- **The layout gets a backup.** If the installed `layouts/over9k.json` differs from the new one, it is copied to `over9k.json.before-update` and then replaced.
- **Settings survive because they aren't in the mod folders.** The options are in Herdr shared state (`setShared("sidebar.options")`, `projects.pinned` in `over9k-options/main.js`) and `localStorage`. To-do lists are in `~/.local/share/over9k`.
- **Updates from inside the app.** The installer writes `~/.local/share/over9k/source.json` with the clone's path, `VERSION`, commit and branch. The sidebar footer fetches the branch's tags every 6 hours and shows "Update available · 1.2.3" with the `CHANGELOG.md` entries. Update runs `git merge --ff-only v1.2.3` and then `install.sh --yes --no-claude`. "If it can't fast-forward (local changes), the card says why" (layout recipe, "Updates"). Without a clone, the person runs the installer again from a newer copy.
- `setup cleanup` on each install removes hooks that earlier versions added.

### How keys are merged

`install.sh` merges with an embedded Python script, choosing `keys.macos.json` on macOS:

- **Over9k's keys win.** A key the person bound to something else is overwritten, and their old action is saved in `keys.over9k-was.json`.
- The first install keeps the person's whole file as `keys.json.before-over9k`.
- **Uninstall** removes only the keys that still have Over9k's action, and puts back the saved old actions.
- Without Python, it prints the bindings for the person to add by hand.

The layout recipe's Watch out section only says "On macOS, merge `keys.macos.json` instead".

## Patterns and trade-offs

### Where the mod code lives

| Pattern | Who | For | Against |
|---|---|---|---|
| **Pointers.** The layout package holds the layout and a one-line pointer recipe per mod. The agent installs each sibling mod by its own recipe. | munza | One copy of each mod in git. Each mod's own install steps (helpers built from source, risk explanations) run unchanged. Already-installed mods are updated instead. | The layout package is not self-contained. A plain "copy `layouts/` and `mods/`" breaks it, so the recipe must say "don't copy `mods/`". The pointer list is kept by hand. Installing means eight agent runs. |
| **Separate packages, layout at the root.** Each mod lives once under `packages/<feature>/mods/`. The root holds only `layouts/` and `keys.json`. A package manager installs each folder. | powertools | One copy in git. The package format is what herdr-pkg and Herdr's AGENTS.md expect. Updates are a real three-way merge. | It depends on a third-party mod and its CLI (Python, `gh`, `jq`). The layout recipe leaves the install sequence to the README. The full-install script stops on any package already installed. |
| **One source, generated copies.** The layout package holds every mod. A build script writes the standalone folders from it. | over9k | Each folder is a complete, copyable package, so a plain AGENTS.md install of the layout works. Standalone `mod.json`s can differ (placement). | The same code is in git twice and the build must be re-run. Standalone and layout installs conflict ("install one or the other, not both"). |

### How an update keeps what the person has

| Mechanism | Who | What it keeps | What it loses |
|---|---|---|---|
| Copy again, plus a restore helper (Better Config keeps changed values outside the mod folder) | munza | settings, after the person ticks them back | settings, until restored (or for good without Better Config); any other edits to mod files |
| Installer `--update` that keeps the `settings` block | munza (Go helper mods), `sync.sh` | settings | other edits to mod files |
| Three-way merge per file, staged and checked before writing, with conflicts left aside | powertools (herdr-pkg) | the person's edits to any file, settings included | nothing silently; a conflict leaves the old version in place |
| Overwrite and delete stale files, with settings kept outside the mod folder and the changed layout backed up | over9k | shared state, `localStorage`, data under `~/.local/share`, one named file | edits to mod files, files added to mod folders, layout edits (left in `.before-update`) |
| `git merge --ff-only` on the clone, then re-run the installer | over9k (in-app Update) | local commits block the update instead of being lost | as above for the home's copies |

Every repo keeps lasting state out of the mod folder, in shared state, `localStorage`, `data/<mod>/` or a folder under the home directory, so that copying a mod again never touches it. munza is the exception for settings, which live in the installed `mod.json` and need the restore step. Renames of mods or of shared keys always needed a separate migration: powertools' `migrate-mods.py`, and the hand moves its docs describe.

Updating while Herdr runs: herdr-pkg writes into the existing folder because Herdr keeps watching the folder it first loaded. All three repos copy real files rather than symlinking. munza and powertools both give the reason: through a link Herdr loads the code but not the icons, or misses the edit.

### Keys

| Policy | Who |
|---|---|
| The person's key wins. A taken key is skipped and reported. Bound keys are recorded so that `remove` can undo them. | powertools (herdr-pkg, `install-windows.py`) |
| The recipe asks the person before merging anything, and the installers never edit keys | munza |
| The package's key wins. The replaced action is saved and restored on uninstall, and the whole old file is backed up. | over9k (`install.sh`) |

All of them ship a separate macOS or Windows keymap where Cmd and Ctrl differ: over9k's `keys.macos.json`, powertools' `keys.windows.json`. A layout package's keys are either the union of its mods' keys (over9k's `over9k/keys.json`, powertools' root `keys.json`, which the per-package files are generated from), or absent with each mod bringing its own (munza). Herdr's manual adds one cost for every policy: any edit to `keys.json` makes the file the person's, and Herdr stops adding new default shortcuts to it.

### Optional mods in a layout

Herdr refuses a layout whose block names a missing mod, unless the block is hidden or a layout option can hide it. munza tells the agent to remove the block and button of a mod the person skips. Powertools declares a layout option that hides the optional block (`spotify_mini`), so the layout loads without that package. Over9k installs every mod with the layout.

## Not found

- None of the three repos updates its layout file by merging. munza leaves an existing `estro` layout alone, over9k replaces it with a backup, and only powertools (through herdr-pkg, which tracks layouts like mods) merges.
- herunan/herdr-over9k has no check that the generated standalone folders match `over9k/mods`. Its tree has no tests folder.
- No repo describes what happens when someone installs a standalone mod and later the layout, or the other way round. Over9k only says not to.
