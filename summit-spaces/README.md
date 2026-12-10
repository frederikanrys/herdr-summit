# Summit Spaces

A Spaces list for the sidebar: each space with its sessions under it (agents with their title, time and status; other tabs with their program and folder), and groups: folders of spaces you open, close and fill by dragging. Part of [Summit](../), for [Herdr](https://herdr.dev). macOS only. Version 1.0.0. Requires Herdr 0.1.20 or later; tested on 0.1.20.

![Summit Spaces](preview.png)

## Install

Ask your Herdr agent:

> Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/summit-spaces

It follows [RECIPE.md](RECIPE.md): it tells you what the mod runs before copying anything, merges its keys into yours (asking before it replaces one you use), places it and checks it.

## Use

- Click a session to go to it; drag a space onto a group to put it there.
- Right-click a space or a group for its menu. Herdr's own order (⌃1, ⌃2, …) follows the list.

## Needs

- `git` for the branch after a name and the worktree items (optional).

It runs `git` in each space's folder and `hc machine ls` every 15 s. No network.

## Licence

MIT, see [LICENSE](../LICENSE).
