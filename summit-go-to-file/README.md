# Summit Go to File

Press Shift twice (or ⌘⇧O) and type a few letters: the best matching files of the repo you are working in show as you type, as in IntelliJ ("ccc" finds `chat-composer.component.ts`). With the field empty it lists the files you opened last. Part of [Summit](../), for [Herdr](https://herdr.dev). macOS only. Version 1.0.0. Requires Herdr 0.1.20 or later; tested on 0.1.20.

![Summit Go to File](preview.png)

## Install

Ask your Herdr agent:

> Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/summit-go-to-file

It follows [RECIPE.md](RECIPE.md): it tells you what the mod runs before copying anything, merges its keys into yours (asking before it replaces one you use), places it and checks it.

## Use

- Shift twice or ⌘⇧O opens it; Enter opens the file in the Summit Viewer.
- The matched letters light up, in the file name or its folder: type a folder name to find the files in it.
- Include hidden files adds dot folders and ignored files.

## Needs

- [Summit Viewer](../summit-viewer/) to open files.
- `python3` and `git` (macOS has both with the Command Line Tools: `xcode-select --install`).

It runs `git`, `python3`, `open` and `sh`; it writes a file list to the temp folder. No network.

## Licence

MIT, see [LICENSE](../LICENSE).
