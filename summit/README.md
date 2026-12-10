# Summit: getting started

Summit turns [Herdr](https://herdr.dev) into a window you may know from an IDE such as IntelliJ:
- your spaces and agents on the left;
- your terminals in the middle, under a tab bar;
- a Files or Git panel on the right;
- files open in a Viewer beside the terminal.

Shift twice finds a file by name, and ⌘⇧F finds text in your files.

![Summit](preview.png)

## Before you start

- **A Mac with Apple Silicon.** Summit is macOS only.
- **Herdr 0.1.20 or later**, from [herdr.dev](https://herdr.dev), with an agent you can run in it (you'll ask it to install Summit).
- **`git` and `python3`.** Both come with Apple's Command Line Tools. If `git --version` offers to install them, say yes, or run `xcode-select --install`.
- **While the repository is private:**
  - Accept the invitation to `frederikanrys/herdr-summit` that you got by email or on GitHub.
  - Your agent must be able to read the repository. Either be signed in to GitHub on your Mac (`gh auth login`), or clone it yourself: `git clone https://github.com/frederikanrys/herdr-summit`.

## Install

Open a terminal in Herdr, start your agent and ask:

> Add the Herdr layout at https://github.com/frederikanrys/herdr-summit/tree/main/summit

If you cloned the repository, give the folder instead: "Add the Herdr layout in ~/herdr-summit/summit".

The agent then:
- tells you what the mods run on your Mac, before it copies anything (also in [SECURITY.md](../SECURITY.md));
- installs the seven packages and the layout;
- adds Summit's keys to yours. It asks before it replaces a key you already use: say no to keep yours, and use the command palette instead ("Go to File", "Find in Files");
- checks every mod and switches the window to Summit.

**Your own layout stays.** Switch back and forth with Herdr's layout switch: Settings → Look, or "layout" in the command palette.

## A tour of the window

![Files and the Viewer](../summit-files/preview.png)

### Left: spaces and agents

- Each **space** lists its sessions below it: every agent with what it's doing, how long, and its status, and every other tab with its program and folder.
- An agent that **needs you** shows "Needs you". One that **finished** while you looked elsewhere shows a dot.
- **Click** a space to show it; click it again to fold its sessions away. Click a session to go to it.
- **Groups** are folders of spaces. Make one with the folder button at the top of the list or from a space's right-click menu. Drag a space onto a group to put it there.
- **Right-click** a space for Rename, worktrees, Move to group and Close. Right-click a group for New space here, Rename, Move up and down, and Delete (its spaces stay).
- Below the spaces, **Agents** lists every agent across your spaces.

### Top: the tab bar

- The coloured square is the space you're in. Next to it are its tabs: click to show one, drag to reorder, double-click to rename. **+** opens a new tab with a shell or an agent.
- **Files** and **Git** at the right open the side panel. Press the one that's open to close it. Each space remembers its own choice.

### Right: Files

- The folder of the terminal you're working in, with git colours: changed, new and ignored files, and folders coloured by what changed inside them.
- **Click a file** to open it in the Viewer. HTML, PDFs and Office files open in their own app.
- **Right-click** for New File, Cut, Copy, Paste, Rename, Delete, Move to Trash, Copy Path, Add to .gitignore and **View History** (the file's commits, with Restore).
- **Drag** a file's icon onto a terminal to type its path there. Drag a row onto a folder to move it. Drop files from Finder to copy them in.

### Right: Git

![The Git panel](../summit-git/preview.png)

- The commit graph of the repository you're in, with branches, tags and a row on top for your uncommitted changes.
- **Click a commit** for its files; click a file to see its diff in the Viewer.
- **Right-click** a commit, a branch or the uncommitted row for checkout, merge, rebase, cherry pick, revert, reset, push, pull, fetch, stash, tag and **Commit…**.
- In a folder that holds several repositories, the panel lists them all, each with its branch and changes.

### The Viewer

![The Viewer](../summit-viewer/preview.png)

- Code with syntax colours, markdown as a page (Obsidian notes too), images, and diffs that update as you work.
- **Text files open ready to edit**, and save themselves a second after you stop typing. ⌘S saves at once.
- **⌘E** switches markdown between page and source. **⌘F** finds; ⌘G and ⇧⌘G go to the next and previous match; Esc closes find.
- The **crosshair** at the left of its header keeps the Files panel on the file you're looking at.
- **⌘-click a file path in any terminal**, an agent's output included, to open it here, at the line if the path has one.

### Finding things

| Keys | What it does |
|---|---|
| Shift twice, or ⌘⇧O | **Go to File**: type a few letters of a name ("sbc" finds `status-board.component.ts`); with nothing typed, it lists your recent files |
| ⌘⇧F | **Find in Files**: every matching line as you type, with a preview; Enter opens it at that line |
| ⌘F (in the Viewer) | Find in the file shown |

Both dialogs are also in the command palette.

![Go to File](../summit-go-to-file/preview.png)

## Updating

Ask your agent again: "Update Summit from https://github.com/frederikanrys/herdr-summit/tree/main/summit". It finds the earlier copy and asks before replacing it. What changed is in each package's `CHANGELOG.md`.

## Going back

- **For a while:** switch to your own layout. Summit's mods stay installed and do nothing until you switch back.
- **For good:** ask your agent to remove Summit. That means `layouts/summit.json`, the `summit-*` folders under `mods/` in `~/.config/herdr-app`, and Summit's keys in `keys.json`.

## Something wrong, or an idea?

[Open an issue](https://github.com/frederikanrys/herdr-summit/issues/new/choose). The form asks for:
- your Herdr and macOS versions;
- what you did and what happened;
- the output of `herdr-app status`.

A screenshot helps; leave out anything private. For a security problem, use the private report instead (see [SECURITY.md](../SECURITY.md)).

## What's inside

Each part also installs on its own, on your own layout: see its README.

| Package | What it adds |
|---|---|
| [summit-viewer](../summit-viewer/) | The Viewer, ⌘-click file links, and `summit-open` for the shell |
| [summit-files](../summit-files/) | The Files panel |
| [summit-git](../summit-git/) | The Git panel |
| [summit-spaces](../summit-spaces/) | Spaces with their sessions and groups |
| [summit-tabs](../summit-tabs/) | The tab bar |
| [summit-go-to-file](../summit-go-to-file/) | Go to File |
| [summit-find-in-files](../summit-find-in-files/) | Find in Files |

MIT licence, see [LICENSE](../LICENSE). Tested on Herdr 0.1.20.
