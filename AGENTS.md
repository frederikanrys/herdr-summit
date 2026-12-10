# Summit, for agents working in this repo

Summit is a set of Herdr packages: `summit-*/` are mod packages, `summit/` is the layout that installs them. Herdr's own manual is `~/.config/herdr-app/AGENTS.md` (mods, layouts, keys, recipes); the words used here are in [GLOSSARY.md](GLOSSARY.md).

## Work

- Change the packages here, never their copies in `~/.config/herdr-app/mods/`: `harness/sync` overwrites those.
- Test first: a test that fails without the change, then the change. [harness/README.md](harness/README.md) says how the fake Herdr (unit) and the private Herdr (live) work.
- Done means: `harness/test <package>` passes (unit and live), `herdr-app check` passes for each changed mod, `harness/sync` has run, and the package's `RECIPE.md`, `README.md` and `CHANGELOG.md` ("Unreleased") say what changed.
- Live tests and `harness/pictures` run their own private Herdr. Leave the person's running Herdr alone: no `herdr-app do` or `hc` against it unless they ask.

## Rules that aren't visible in the code

- **On screen,** Summit shows "Viewer", "Files", "Git", never a folder or package name. The layout's title "Summit" is the one exception.
- **Pictures** come from `harness/pictures`, the README's clip from `harness/promo` (a demo workspace with a neutral prompt). Never commit a screenshot of a real window.
- **Recipes** follow Herdr's six sections plus Install, and are written from the real files: an agent with only the package folder must be able to install from it. Every claim in a recipe is checked against the code.
- **Copies:** a few files exist in several packages (icons, `groups.js`, the list of files that open in their app). `harness/tests/shared-copies.test.mjs` keeps them in step; change all of them together.
- **Licences:** Summit's code is MIT. Files changed from Herdr's mods keep Apache-2.0 and say so at the top; the Git panel is a fork of git-graph (MIT). See [NOTICE](NOTICE) before copying in anything new.
- **The plan** is the GitHub issue "Summit map" (#1) and its sub-issues. Each closed ticket gets an "Answer" comment and a line at the top of the map's "Decisions so far".
