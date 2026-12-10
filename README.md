# Summit

![Summit in 10 seconds: an agent changes a file, it opens beside the terminal, Git shows what changed, Shift twice finds a file](summit/promo.gif)

**Follow and check what your agents do, without leaving [Herdr](https://herdr.dev).** Summit puts an IDE-style window around your terminals: a Viewer for files and diffs, a Files panel, a Git panel, Go to File (Shift twice), Find in Files (⌘⇧F), and every agent's status in the sidebar. Install the whole layout, or one feature at a time on your own.

**New here?** Read [Getting started](summit/README.md): what you need, how to install, a tour of the window, and how to report a problem.

## Install

You need a Mac with Apple Silicon, [Herdr](https://herdr.dev) 0.1.20 or later, and `git` and `python3` (Apple's Command Line Tools: `xcode-select --install`).

The whole window: ask your Herdr agent

> Add the Herdr layout at https://github.com/frederikanrys/herdr-summit/tree/main/summit

One feature on your own layout: ask it to add that package's folder, for example

> Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/summit-go-to-file

The agent follows the package's `RECIPE.md`: it says what the mods run before copying anything, and asks before replacing a key you use. macOS only.

## The packages

Summit exists for one reason: while agents work in your terminals, you want to read, find and check what they do without leaving Herdr for an editor. Each package covers one part of that. Install the layout for the whole window, or a single package for one feature on your own layout.

### [`summit`](summit/): the layout

**What:** the whole window. Spaces and agents on the left, terminals under a tab bar in the middle, a Files or Git panel on the right, and files opening in a Viewer beside the terminal. Installing it installs every package below.<br>
**Why:** the packages are made to work together. Go to File, Find in Files and Git open their results in the Viewer, the Viewer shows the open file in Files, and the tab bar switches the side panel. One install gives you all of it, arranged like an IDE.

### [`summit-viewer`](summit-viewer/): the Viewer

**What:** a pane beside your terminals with code in syntax colours, rendered markdown (Obsidian notes too), images and live Git diffs. Local text files are ready to edit and save themselves. ⌘-click a file path in a terminal to open it there, at the line if the path has one; `summit-open <file>` does the same from a shell or an agent.<br>
**Why:** agents name files and print paths all day. Reading one, or making a quick fix, shouldn't need another app. The other packages open their files and diffs here, so install this one first.

### [`summit-files`](summit-files/): the Files panel

**What:** a file tree that follows the folder you are working in, with git colours, a right-click menu (new, cut, copy, paste, rename, trash, copy path, add to .gitignore, View History) and drag and drop. Drag a file onto a terminal to type its path.<br>
**Why:** see at a glance what an agent created or changed, and hand files to an agent without typing their paths.

### [`summit-go-to-file`](summit-go-to-file/): Go to File

**What:** press Shift twice (or ⌘⇧O), type a few letters and open the file. Matching works as in IntelliJ: "ccc" finds `chat-composer.component.ts`. With the field empty it lists the files you opened last.<br>
**Why:** the quickest way to a file whose name you half remember, without leaving the keyboard.

### [`summit-find-in-files`](summit-find-in-files/): Find in Files

**What:** ⌘⇧F searches the repo you are working in as you type. It shows every matching line with its file and line number, and a preview of the selected match; Enter opens it in the Viewer.<br>
**Why:** find where something is used, or check what an agent touched, without scrolling through grep output.

### [`summit-spaces`](summit-spaces/): spaces with their sessions

**What:** the sidebar's list of spaces. Under each space are its sessions: agents with their title, time and status, and other tabs with their program and folder. Groups are folders of spaces that you open, close and fill by dragging.<br>
**Why:** with many agents across many repos, you see which one needs you and where it runs, and you keep related spaces together.

### [`summit-git`](summit-git/): the Git panel

**What:** the commit graph of the repo you are working in, with branch, remote and tag labels and a row for uncommitted changes. Click a commit for its details and a file for its diff in the Viewer. A right-click offers Git's everyday actions: checkout, merge, rebase, push, stash, tag, Commit… and more. In a folder that isn't a repo, it lists the repos under it. It is a fork of git-graph.<br>
**Why:** review what an agent committed or left uncommitted, then commit, pull or push, all in the same window.

### [`summit-tabs`](summit-tabs/): the tab bar

**What:** the space's colour chip, its tabs with their program icon and live agent status, a + button, and Files and Git buttons that open the side panel, remembered per space.<br>
**Why:** it holds the window together: one click switches between Files and Git, and each space keeps its choice. It is built for the Summit layout, whose side panel it switches.

## Working on it

- `harness/sync` copies every package into your Herdr home (`~/.config/herdr-app`); Herdr reloads what changed.
- `harness/test <package>` runs a package's tests; `harness/test --changed` those of the packages you touched; `harness/test` all.
- `git config core.hooksPath .githooks` once per clone: syncs after a pull or checkout, tests the changed packages before a push.
- Words used here: [GLOSSARY.md](GLOSSARY.md).
- How to contribute, test and release: [CONTRIBUTING.md](CONTRIBUTING.md). What each mod runs: [SECURITY.md](SECURITY.md).

## Licence

MIT ([LICENSE](LICENSE)). Files changed from Herdr's own mods stay under Apache-2.0, and the Git panel is a fork of git-graph (MIT): see [NOTICE](NOTICE).
