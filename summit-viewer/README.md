# Summit Viewer

A Viewer pane beside your terminals: code with syntax colours, rendered markdown (Obsidian notes too), images, and live Git diffs. Local text files open ready to edit and save by themselves. Part of [Summit](../), for [Herdr](https://herdr.dev). macOS only. Version 1.1.0. Requires Herdr 0.1.20 or later; tested on 0.1.20.

![Summit Viewer](preview.png)

## Install

Ask your Herdr agent:

> Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/summit-viewer

It follows [RECIPE.md](RECIPE.md): it tells you what the mod runs before copying anything, merges its keys into yours (asking before it replaces one you use), places it and checks it.

## Use

- ⌘-click a file path in a terminal: it opens here, at the line if the path has one.
- ⌘F finds in what is shown; ⌘E switches a markdown file between its rendered page and its source.
- In the rendered page of a markdown file, click a task's box to tick it, and double-click a paragraph, list or heading to edit its markdown in place (Esc renders it again). Notes over 30,000 characters are edited in the source (⌘E) instead.
- `summit-open <file>` opens a file from a shell or an agent (the install offers to link it).
- Summit's Files, Go to File, Find in Files and Git panels open their files and diffs here.

## Needs

- `git` for diffs, `python3` for `summit-open` (macOS has both with the Command Line Tools).

It runs `git`, `find`, `sh`, `open` and `hc read`. No network.

## Licence

MIT, see [LICENSE](../LICENSE).
