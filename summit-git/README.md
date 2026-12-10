# Summit Git

A Git panel: the commit graph of the repo you are working in, with branch, remote and tag labels, a row for uncommitted changes, and Git's everyday actions on a right-click. In a folder that isn't a repo it lists the repos under it (Manygit). Part of [Summit](../), for [Herdr](https://herdr.dev). macOS only. Version 1.0.0. Requires Herdr 0.1.20 or later; tested on 0.1.20.

![Summit Git](preview.png)

## Install

Ask your Herdr agent:

> Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/summit-git

It follows [RECIPE.md](RECIPE.md): it tells you what the mod runs before copying anything, merges its keys into yours (asking before it replaces one you use), places it and checks it.

## Use

- Click a commit for its details; click a file to open its diff in the Summit Viewer.
- Right-click a commit, a label or the uncommitted row: checkout, merge, rebase, cherry pick, revert, reset, push, fetch, stash, tag, Commit….
- Fetch, Pull and Push never stop to ask for a login: saved credentials and SSH keys work; anything else fails with git's message.

## Needs

- [Summit Viewer](../summit-viewer/) for diffs.
- `git`.

It runs `git`, `find` and `env`; Fetch, Pull and Push reach your remotes.

## Licence

MIT, see [LICENSE](../LICENSE).
