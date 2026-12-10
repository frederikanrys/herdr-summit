# Summit Find in Files

Press ⌘⇧F and search the repo you are working in as you type: every matching line with its file and line number, and a preview of the selected match. Part of [Summit](../), for [Herdr](https://herdr.dev). macOS only. Version 1.0.0. Requires Herdr 0.1.20 or later; tested on 0.1.20.

![Summit Find in Files](preview.png)

## Install

Ask your Herdr agent:

> Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/summit-find-in-files

It follows [RECIPE.md](RECIPE.md): it tells you what the mod runs before copying anything, merges its keys into yours (asking before it replaces one you use), places it and checks it.

## Use

- ⌘⇧F opens it; the arrow keys move through the matches; Enter opens the file in the Summit Viewer at that line.
- Match case and Include hidden files narrow or widen the search.

## Needs

- [Summit Viewer](../summit-viewer/) to open matches.
- `git` (macOS has `grep` and `sh`).

It runs `git grep` or `grep` through `sh`. No network.

## Licence

MIT, see [LICENSE](../LICENSE).
