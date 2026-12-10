# Summit

Summit is a Herdr layout and the mods it is made of, shared as packages so that each can be installed through a Herdr agent: the whole window, or one feature on someone's own layout.

## Language

### Herdr's words

**Layout**:
A whole Herdr window, as one `layouts/<name>.json`: where each block sits and what it shows.
_Avoid_: theme, skin

**Mod**:
One panel or feature of a Herdr window, as one `mods/<name>/` folder of JavaScript on Herdr's mod API.
_Avoid_: plugin, extension, widget

**Herdr home**:
The folder Herdr reads its layouts, mods, keys and state from (`~/.config/herdr-app`, or `HERDR_APP_HOME`).
_Avoid_: config folder, profile

**Recipe**:
A package's `RECIPE.md`: the brief an installing agent reads, from which a fresh agent could also rebuild the package.
_Avoid_: install guide, manifest

### Summit's words

**Package**:
A folder of this repo that is installed as one unit: a layout package or a mod package.
_Avoid_: plugin, bundle, module

**Layout package**:
The `summit` package: the Summit layout and a recipe that installs the mod packages it needs. It holds no mods itself.

**Mod package**:
A `summit-<feature>` package: one feature's mods with its README, recipe, keys, preview and tests.

**Helper mod**:
A mod that belongs to another mod of its package and is never placed on its own, such as a menu or a dialog.
_Avoid_: sub-mod, child mod

**Shared key**:
A name in Herdr's shared state through which mods exchange data; Summit's are named after the mod that owns them.
_Avoid_: global, channel

**Contract key**:
A shared key that other mods may rely on, documented and kept stable: `summit-viewer.open`, `summit-viewer.follow`, `summit-files.reveal`.
_Avoid_: API, event

**Sync**:
Copying the repo's packages into a Herdr home while developing (`harness/sync`).
_Avoid_: deploy, install

**Install**:
Adding a package to a Herdr home through a Herdr agent, by its recipe.
_Avoid_: sync, deploy
