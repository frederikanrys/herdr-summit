# Contributing

Thanks for helping. Summit is a set of Herdr packages: each folder `summit-*` is a mod package, `summit/` is the layout that installs them all. Words used here: [GLOSSARY.md](GLOSSARY.md).

## Set up

1. Install [Herdr](https://herdr.dev) on a Mac (Summit is macOS only), and Node 22 or later.
2. Clone the repo and run `git config core.hooksPath .githooks` once. The hooks sync the packages into your Herdr after a pull or checkout, and run the changed packages' unit tests before a push.
3. `harness/sync` copies every package into your Herdr home (`~/.config/herdr-app`). Herdr reloads what changed. It overwrites the Summit mods there: keep your own edits in the clone.

## Make a change

- **Test first.** Write the test that fails without your change, see it fail, then make it pass. Unit tests run a mod's real code against a fake Herdr; live tests run it in a private Herdr that leaves yours alone. How both work: [harness/README.md](harness/README.md).
- `harness/test <package>` runs a package's unit and live tests; `harness/test --changed` those of the packages you touched; `harness/test --unit` all unit tests (what CI runs).
- `herdr-app check <package>/mods/<mod>` must pass for every mod you changed.
- Keep a package's `RECIPE.md` true: an agent installs the package from it alone. When behaviour, files, keys or what a mod runs change, change the recipe in the same pull request. Its format is Herdr's: see "Layouts and mods other people made" in Herdr's `AGENTS.md`.
- Pictures (`preview.png`) come from `harness/pictures`, and the README's clip from `harness/promo`; both build a demo workspace. Never take them from your own window: it shows your files, names and machine.
- On screen, Summit says "Viewer", "Files", "Git" and so on, never a folder name like `summit-viewer`.
- Add a line under "Unreleased" in the package's `CHANGELOG.md`.

## Pull requests

Before you open one, run `harness/test` (unit and live) and say in the pull request that it passed. CI runs only the unit tests, since the live ones need a running Herdr.

## When Herdr releases a new version

Some Summit files are changed copies of Herdr's own mods and layout (see [NOTICE](NOTICE)), and every mod uses Herdr's mod API. After a Herdr release:

1. Read its changelog for changes to the mod API (`herdr.d.ts`, `gpui-kit.d.ts`), the shipped `files`, `spaces`, `tabs` and `menu` mods, and the `main` layout.
2. Update Herdr, then run `harness/test` (unit and live) and `herdr-app check` on every mod.
3. Compare Herdr's new `files`, `spaces` and `tabs` mods and `main` layout with the versions in each Summit file's `cloned_from`. Port the fixes Summit wants, and update `cloned_from`.
4. Release the packages that changed (below), with "Tested on Herdr X" in their changelog entry.

## Releasing

Each package has its own version (in its mods' `mod.json`, its README and its `CHANGELOG.md`) and its own tags. Summit's version is the `summit` layout package's; its recipe lists the lowest version of each package it needs. Per package:

1. CI is green.
2. Its live tests pass in a private Herdr on the latest Herdr release, `herdr-app check` passes for each of its mods, and the layout's end-to-end test passes when one of the layout's packages changed.
3. The version is bumped, "Unreleased" in `CHANGELOG.md` becomes that version and date, and the README says "Requires Herdr ≥ X, tested on Y".
4. Tag `<package>-v<version>` (for example `summit-files-v1.1.0`) and make a GitHub release with the changelog entry.
5. A second Mac installs or updates it through its Herdr agent, as anyone else would.
