# Summit Files

A file tree beside your terminals that follows the folder you are working in, with git colours, a right-click menu (new, cut, copy, paste, rename, trash, copy path, add to .gitignore, View History) and drag and drop. Part of [Summit](../), for [Herdr](https://herdr.dev). macOS only. Version 1.0.0. Requires Herdr 0.1.20 or later; tested on 0.1.20.

![Summit Files](preview.png)

## Install

Ask your Herdr agent:

> Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/summit-files

It follows [RECIPE.md](RECIPE.md): it tells you what the mod runs before copying anything, merges its keys into yours (asking before it replaces one you use), places it and checks it.

## Use

- Click a file to open it in the Summit Viewer; HTML, PDFs and Office files open in their app.
- Right-click a row for its menu; View History shows a file's or folder's commits with a Restore button.
- Drag a row's icon onto a terminal to type its path; drop files from Finder to copy them in.

## Needs

- [Summit Viewer](../summit-viewer/) to open files (the install offers it).
- `git`, and `trash` for Move to Trash (on recent macOS).

It runs `sh`, `git`, `open`, `pbcopy` and `trash`. It changes files only when you ask it to. No network.

## Licence

MIT, see [LICENSE](../LICENSE).
