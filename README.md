# Summit

An IntelliJ-style workspace for [Herdr](https://herdr.dev): a Files panel and a viewer beside the terminals, Go to File (Shift twice), Find in Files (⌘⇧F), spaces with their sessions and groups, and a Git panel. One layout, and each feature also installable on its own layout.

![Summit](summit/preview.png)

**New here?** Read [Getting started](summit/README.md): what you need, how to install, a tour of the window, and how to report a problem.

## Install

You need a Mac with Apple Silicon, [Herdr](https://herdr.dev) 0.1.20 or later, and `git` and `python3` (Apple's Command Line Tools: `xcode-select --install`). While this repository is private, accept your invitation to it, and make sure your agent can read it: be signed in with `gh auth login`, or clone the repository and give the agent the folder instead of the link.

The whole window: ask your Herdr agent

> Add the Herdr layout at https://github.com/frederikanrys/herdr-summit/tree/main/summit

One feature on your own layout: ask it to add that package's folder, for example

> Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/summit-go-to-file

The agent follows the package's `RECIPE.md`: it says what the mods run before copying anything, and asks before replacing a key you use. macOS only.

## The packages

| Package | What it is |
|---|---|
| [`summit`](summit/) | The layout: installs every package below |
| [`summit-files`](summit-files/) | Files panel (with its menu, dialog and File History) |
| [`summit-viewer`](summit-viewer/) | Viewer pane, ⌘-click file links, `summit-open` |
| [`summit-go-to-file`](summit-go-to-file/) | Go to File |
| [`summit-find-in-files`](summit-find-in-files/) | Find in Files |
| [`summit-spaces`](summit-spaces/) | Spaces with their sessions and groups |
| [`summit-git`](summit-git/) | Git panel: commit graph, diffs in the viewer, Commit… |
| [`summit-tabs`](summit-tabs/) | The layout's tab bar |

## Working on it

- `harness/sync` copies every package into your Herdr home (`~/.config/herdr-app`); Herdr reloads what changed.
- `harness/test <package>` runs a package's tests; `harness/test --changed` those of the packages you touched; `harness/test` all.
- `git config core.hooksPath .githooks` once per clone: syncs after a pull or checkout, tests the changed packages before a push.
- Words used here: [GLOSSARY.md](GLOSSARY.md).
- How to contribute, test and release: [CONTRIBUTING.md](CONTRIBUTING.md). What each mod runs: [SECURITY.md](SECURITY.md).

## Licence

MIT ([LICENSE](LICENSE)). Files changed from Herdr's own mods stay under Apache-2.0, and the Git panel is a fork of git-graph (MIT): see [NOTICE](NOTICE).
