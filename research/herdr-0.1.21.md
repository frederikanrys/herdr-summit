# What changed in Herdr 0.1.21 for the mods copied from Herdr's

Question (issue #4): four Summit mods derive from Herdr's shipped ones: `spaces` (`my-spaces`, plus
`my-spaces-menu`), `tabs` (`my-tabs`), `files` (`my-files`) and the shipped `menu`'s pane and space
items (`my-terminal-menu`, `my-spaces-menu`). What do Herdr 0.1.21's notes and its shipped copies
change in those mods and in the APIs they use, and what must Summit bring in or keep working with
before v1?

## How this was checked

Herdr's app source is public: [herdrdev/herdr-app](https://github.com/herdrdev/herdr-app), with tags
`v0.1.20` and `v0.1.21` (0.1.21 released 2026-12-08). The shipped mods, layouts, typings and agent
guide live in its `defaults/` and `api/` folders. So the comparison below is a direct diff of the two
tags ([compare v0.1.20...v0.1.21](https://github.com/herdrdev/herdr-app/compare/v0.1.20...v0.1.21)),
not a reading of the release notes alone. The installed app was 0.1.20; its shipped copies in
`~/.config/herdr-app/mods/{spaces,tabs,files,menu,sheet-tabs}` and its `herdr.d.ts` are byte-identical
to the `v0.1.20` tag, so the tag is a fair stand-in for "what Summit was synced against".

Every Summit override listed here records "synced to 0.1.20" (`my-files`: "0.1.20, partly").

## Release notes for 0.1.21

From [`CHANGELOG.md` at v0.1.21](https://github.com/herdrdev/herdr-app/blob/v0.1.21/CHANGELOG.md)
(same text as the app's cached notes):

- New: overflowing tabs show hidden-tab counts instead of a scrollbar; clicking a count lists the
  hidden tabs.
- New: update modes in Settings > Updates (Automatic, Notify only, Off), `HERDR_APP_NO_UPDATE=1`, and
  `"updates": "off"` in `settings.json`.
- Fixed: scrolling and typing no longer freeze on macOS when terminals or mods draw rapidly (#1755).
- Fixed (macOS): wheel and trackpad scrolling stay smooth in busy full-screen programs.

## Files that changed between the tags

From `git diff --stat v0.1.20 v0.1.21`:

| Area | Changed? |
|---|---|
| `defaults/mods/spaces/` | No |
| `defaults/mods/tabs/` | No |
| `defaults/mods/files/` | No |
| `defaults/mods/menu/` | No |
| `defaults/mods/sheet-tabs/main.js` | Yes, +113 lines: the hidden-tab counts (commits [`29d8995`](https://github.com/herdrdev/herdr-app/commit/29d8995), [`f8838b8`](https://github.com/herdrdev/herdr-app/commit/f8838b8)) |
| `defaults/mods/sheet-side/main.js`, `defaults/mods/workspace-chrome/main.js` | Yes, a few lines: the Settings update dot follows the new update modes ([`678c25f`](https://github.com/herdrdev/herdr-app/commit/678c25f)) |
| `defaults/herdr.d.ts` (and `api/herdr.d.ts`) | Yes: only `updates()` and a comment in `settings()` |
| `api/gpui-kit.d.ts` | No |
| Layout reader and layout docs | No layout code or schema change; `docs/` changed only `commands.md` and `security.md` |
| `defaults/AGENTS.md` | Yes: `app.download_update` and the `updates` setting |
| Everything else | Terminal drawing, update machinery, macOS frame pacing (vendored GPUI patches A5/M11), dependency hygiene |

## Per derived mod

### `my-spaces` (from `spaces`)

- Upstream change 0.1.20 to 0.1.21: none. `defaults/mods/spaces/` is identical at both tags.
- Nothing upstream since its "synced to" (0.1.20).
- APIs it uses: none of the changed ones (`updates()` is not used).
- Related, not yet released: on `master` after 0.1.21, terminal launch moved off the UI thread
  ([`85bad9d`](https://github.com/herdrdev/herdr-app/commit/85bad9d)), and the agent guide now says new
  spaces and tabs are shown at once "unless the person moved to another space, tab, or pane while the
  launch started (use the returned ids rather than assuming focus)"
  ([`18675cb`](https://github.com/herdrdev/herdr-app/commit/18675cb)). `my-spaces`' `fileNewSpace()`
  finds the new space by comparing space ids with the ones known before `space.new`, not by focus, so
  it does not depend on the new space being shown. It does give up after 20 seconds.

### `my-spaces-menu` (from `menu`'s space items)

- Upstream change: none. `defaults/mods/menu/` is identical at both tags.
- Its "New space in this group" records the known space ids in shared `space.groups.pending`, then
  runs `space.new`; see the note on asynchronous launch under `my-spaces`.

### `my-tabs` (from `tabs`)

- Upstream change: none. `defaults/mods/tabs/` is identical at both tags; it still uses a horizontal
  scrollbar (`overflow_x_scrollbar()` with a `ScrollHandle`) for overflowing tabs.
- 0.1.21's headline feature, hidden-tab counts, went only into `sheet-tabs` (the tab bar of the new
  "sheet" look of the `main` layout). The classic `tabs` mod that `my-tabs` copies did not get it.
  Summit's tab bar therefore keeps the scrollbar unless the feature is ported.
- How `sheet-tabs` does it (for a port): each tab slot reports its width with `on_size_change`
  (divided by `settings().zoom`); a 30 ms `cx.timer.after` measures after layout using the scroll
  handle's `offset()` and `viewport_size()`; tabs at least partly out of view on each side get a pill
  `‹ n` / `n ›`; a click opens the same mod as a popup (`openOverlay` with `props: { hidden }`) that
  lists those tabs with arrow keys, Enter and Escape; a 36 px gradient fade
  (`PathBuilder` + `Background.linear_gradient` + `window.paint_path`) covers each clipped edge. The
  scrollbar element is dropped (`overflow_x_scroll()` instead of `Scrollbar.horizontal`). Every API it
  uses is already in the 0.1.20 typings (`gpui-kit.d.ts` did not change), so a port would also run on
  0.1.20.
- APIs it uses: none of the changed ones.

### `my-files` (from `files`)

- Upstream change 0.1.20 to 0.1.21: none. `defaults/mods/files/` is identical at both tags.
- Since its "synced to" ("0.1.20, partly"), the two upstream pieces it chose not to take are still
  not taken and still present upstream: `under()` for joining a path onto a root of `/`, and
  `Editor.font_family(...)/text_size(...)` from `settings()` for the preview (`my-files` sets
  `font_family: settings().font_family, font_size: 12`).
- The shared git-status scan it copied verbatim from upstream (same `globalThis` key, shared with
  Changes) is unchanged upstream, so the shared cache stays compatible.
- APIs it uses: none of the changed ones.

### `my-terminal-menu` (from `menu`'s pane items)

- Upstream change: none. `defaults/mods/menu/` is identical at both tags, so its copied pane items are
  still current.
- The terminal-menu contract (`terminal_menu` on the layout root, `props()` =
  `{tab: "pane", target: {pane, terminal}, overlay}`) did not change.

## API changes in 0.1.21

From the diff of `defaults/herdr.d.ts`, `defaults/AGENTS.md`, `src/commands.rs` and `docs/commands.md`:

- `updates()` gains `app.available`, `app.downloading`, `app.error`, `mode` (`"auto" | "notify" |
  "off"`), `off_because` (`"HERDR_APP_NO_UPDATE" | null`) and `check_failed`. Existing fields stay,
  so code reading `updates().app.version` or `app.ready` keeps working.
- New command `app.download_update` (stage the release in `updates().app.available`).
  `app.check_updates` now also works when automatic checks are off.
- New `settings.json` key `updates`: `"auto"` (default), `"notify"`, `"off"`.
- Shipped `workspace-chrome` and `sheet-side` now show the Settings dot when
  `app.ready || (app.available && !(mode === "auto" && app.downloading))`, instead of only
  `app.ready`. Summit's layout uses `workspace-chrome` as shipped, so it gets this without changes.
- `settings()`: only a comment reflow; no field changed.
- `gpui-kit.d.ts`: unchanged. (The installed copy differs from the repository's only by two
  debug-only style methods, `debug`/`debug_below`, which a release build leaves out.)
- Layout schema: unchanged.
- None of the five Summit mods calls `updates()`, `app.check_updates` or `app.download_update`.

## Summit must bring in / must keep working with

Facts only; what to do about them is for the plan.

1. Nothing must be brought in to stay in step: `spaces`, `tabs`, `files` and `menu` did not change
   from 0.1.20 to 0.1.21, so all five derived mods are as current against 0.1.21 as they were
   against 0.1.20.
2. Optional to bring in: hidden-tab counts exist only in `sheet-tabs`. `my-tabs` keeps the scrollbar
   unless the `sheet-tabs` code is ported; it relies only on APIs that 0.1.20 already has.
3. Must keep working with `updates()`' new shape if any Summit mod (now or later) draws an update
   indicator: the dot condition above, not `app.ready` alone.
4. Must keep working with asynchronous terminal launch (on `master`, not in 0.1.21): `space.new` and
   `tab.new` may not show the new space or tab if the person moved meanwhile. Summit's "new space in
   a group" already matches by id, not focus.
5. Must keep working with the macOS frame-pacing change (#1755): a window that redraws every frame
   no longer starves the main queue; frames now wait behind queued work. Mods that animate natively
   (`.frames`, `.spin`, `.loop`) rather than with timers are unaffected by design.
6. Still open from before 0.1.21 in `my-files`: upstream's `under()` root-`/` fix and the preview
   editor's font from `settings()`.

## Sources

- herdrdev/herdr-app, tags `v0.1.20` and `v0.1.21`:
  https://github.com/herdrdev/herdr-app/compare/v0.1.20...v0.1.21
- `CHANGELOG.md` at v0.1.21: https://github.com/herdrdev/herdr-app/blob/v0.1.21/CHANGELOG.md
- `defaults/herdr.d.ts` at v0.1.21: https://github.com/herdrdev/herdr-app/blob/v0.1.21/defaults/herdr.d.ts
- `defaults/mods/sheet-tabs/main.js` at v0.1.21:
  https://github.com/herdrdev/herdr-app/blob/v0.1.21/defaults/mods/sheet-tabs/main.js
- `defaults/mods/tabs/main.js` at v0.1.21 (unchanged):
  https://github.com/herdrdev/herdr-app/blob/v0.1.21/defaults/mods/tabs/main.js
- `vendor/PATCHES.md` at v0.1.21 (patches A5 and M11):
  https://github.com/herdrdev/herdr-app/blob/v0.1.21/vendor/PATCHES.md
- Commits after v0.1.21 on `master` (unreleased as of 2026-12-10):
  [`85bad9d`](https://github.com/herdrdev/herdr-app/commit/85bad9d),
  [`18675cb`](https://github.com/herdrdev/herdr-app/commit/18675cb)
- The installed 0.1.20 app's shipped copies and Summit's derived copies in `~/.config/herdr-app/mods/`,
  and the overrides table in `~/.config/herdr-app/AGENTS.local.md` (the "synced to" versions).
