# Summit

![Summit: an agent changes a file, it opens beside the terminal, Git shows the diff, Shift twice finds a file](summit/promo.gif)

An IDE-style layout for [Herdr](https://herdr.dev): a Viewer, Files, Git, Go to File and Find in Files beside your terminals.

## Install

Needs macOS on Apple Silicon, Herdr 0.1.20 or later, `git` and `python3`. Ask your Herdr agent:

> Add the Herdr layout at https://github.com/frederikanrys/herdr-summit/tree/main/summit

For one package only, give it that package's folder. More: [Getting started](summit/README.md).

## Packages

| Package | |
|---|---|
| [`summit`](summit/) | The layout, with all packages below |
| [`summit-viewer`](summit-viewer/) | Code, markdown, images and diffs in a pane; ⌘-click a path in a terminal to open it |
| [`summit-files`](summit-files/) | File tree with git status |
| [`summit-git`](summit-git/) | Commit graph, diffs and git actions |
| [`summit-go-to-file`](summit-go-to-file/) | Shift twice: open a file by name |
| [`summit-find-in-files`](summit-find-in-files/) | ⌘⇧F: search text in the repo |
| [`summit-spaces`](summit-spaces/) | Spaces with their agents and status |
| [`summit-tabs`](summit-tabs/) | Tab bar with Files and Git buttons |

## Development

`harness/test` runs the tests, `harness/sync` copies the packages into your Herdr. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## Licence

MIT. Files derived from Herdr's mods are Apache-2.0; see [NOTICE](NOTICE).
