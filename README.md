# Summit

An IntelliJ-style workspace for [Herdr](https://herdr.dev): a Files panel and a viewer beside the terminals, Go to File (Shift twice), Find in Files (⌘⇧F), spaces with their sessions and groups, and a Git panel. One layout, and each feature also installable on its own layout.

**In preparation.** Install instructions, the packages' READMEs and recipes come before the first release.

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
