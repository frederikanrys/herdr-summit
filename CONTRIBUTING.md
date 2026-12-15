# Contributing

Thanks for helping. Summit is a set of Herdr packages: each folder `summit-*` is a mod package, `summit/` is the layout that installs them all. Words used here: [GLOSSARY.md](GLOSSARY.md).

## Set up

1. Install [Herdr](https://herdr.dev) on a Mac (Summit is macOS only), and Node 22 or later.
2. Clone the repo and run `git config core.hooksPath .githooks` once. The hooks sync the packages into your Herdr after a pull or checkout, and run the changed packages' unit tests before a push.
3. `harness/sync` copies every package into your Herdr home (`~/.config/herdr-app`). Herdr reloads what changed. It overwrites the Summit mods there: keep your own edits in the clone.

## Make a change

- **Test first.** Write the test that fails without your change, see it fail, then make it pass. Unit tests run a mod's real code against a fake Herdr; live tests run it in a private Herdr that leaves yours alone. How both work: [harness/README.md](harness/README.md).
- `harness/test <package>` runs a package's unit and live tests; `harness/test --changed` those of the packages you touched; `harness/test --unit` all unit tests (what CI runs).
- `herdr-app check` must pass for every mod you changed: `harness/check <package>` runs it on each of a package's mods.
- Keep a package's `RECIPE.md` true: an agent installs the package from it alone. When behaviour, files, keys or what a mod runs change, change the recipe in the same pull request. Its format is Herdr's: see "Layouts and mods other people made" in Herdr's `AGENTS.md`.
- Pictures (`preview.png`) come from `harness/pictures`, and the README's clip from `harness/promo`; both build a demo workspace. Never take them from your own window: it shows your files, names and machine.
- On screen, Summit says "Viewer", "Files", "Git" and so on, never a folder name like `summit-viewer`.
- Add a line under "Unreleased" in the package's `CHANGELOG.md`.

## Pull requests

Before you open one, run `harness/test` (unit and live) and say in the pull request that it passed. CI (`.github/workflows/test.yml`) runs the unit tests, the versions check and `harness/check` with the latest Herdr release; the live tests need a running Herdr, so they stay with you. Merge only once CI is green.

## When Herdr releases a new version

Some Summit files are changed copies of Herdr's own mods and layout (see [NOTICE](NOTICE)), and every mod uses Herdr's mod API. After a Herdr release:

1. Read its changelog for changes to the mod API (`herdr.d.ts`, `gpui-kit.d.ts`), the shipped `files`, `spaces`, `tabs` and `menu` mods, and the `main` layout.
2. Update Herdr, then run `harness/test` (unit and live) and `herdr-app check` on every mod.
3. Compare Herdr's new `files`, `spaces` and `tabs` mods and `main` layout with the versions in each Summit file's `cloned_from`. Port the fixes Summit wants, and update `cloned_from`.
4. Release the packages that changed (below), with "Tested on Herdr X" in their changelog entry.

## Releasing

Each package has its own version (in its mods' `mod.json`, its README and its `CHANGELOG.md`) and its own tags, `<package>-v<version>` (for example `summit-files-v1.1.0`). Summit's version is the `summit` layout package's; its recipe lists the lowest version of each package it needs. `harness/tests/versions.test.mjs` keeps those places in step. Per package:

1. Its live tests pass in a private Herdr on the latest Herdr release, `harness/check <package>` passes, and the layout's end-to-end test passes when one of the layout's packages changed.
2. `harness/bump <package> patch|minor|major` turns "Unreleased" in `CHANGELOG.md` into that version and today's date and writes the version into the mods' `mod.json` and the README. Check the README's "Requires Herdr ≥ X, tested on Y" and the entry's "Tested on Herdr X.", then open a pull request.
3. Once it is merged and CI is green on `main`, CI's release job (`harness/release`) tags the commit `<package>-v<version>` and makes the GitHub release with the changelog entry. It does this for every package whose version has no tag yet, so several packages can be released in one pull request. `harness/release --dry-run` shows what it would release.
4. A second Mac installs or updates it through its Herdr agent, as anyone else would.
