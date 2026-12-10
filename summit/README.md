# Summit

The Summit layout for [Herdr](https://herdr.dev): spaces and agents on the left, the terminals under a tab bar, and a side panel with Files or Git. Files open in a Viewer beside the terminal; Shift twice opens Go to File and ⌘⇧F Find in Files. macOS only. Tested on Herdr 0.1.20.

![Summit](preview.png)

## Install

Ask your Herdr agent:

> Add the Herdr layout at https://github.com/frederikanrys/herdr-summit/tree/main/summit

It follows [RECIPE.md](RECIPE.md): it installs every package below from its own recipe (telling you first what each runs), merges their keys into yours, copies the layout and switches to it. Your own layout stays: ⌃⇧L switches back.

| Package | What it adds |
|---|---|
| [summit-viewer](../summit-viewer/) | The Viewer pane, ⌘-click file links, `summit-open` |
| [summit-files](../summit-files/) | The Files panel |
| [summit-git](../summit-git/) | The Git panel |
| [summit-spaces](../summit-spaces/) | Spaces with their sessions and groups |
| [summit-tabs](../summit-tabs/) | The tab bar |
| [summit-go-to-file](../summit-go-to-file/) | Go to File (Shift twice, ⌘⇧O) |
| [summit-find-in-files](../summit-find-in-files/) | Find in Files (⌘⇧F) |

Each package also works on its own layout; see its README.

## Licence

MIT, see [LICENSE](../LICENSE).
