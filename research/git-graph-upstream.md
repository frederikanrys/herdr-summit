# Git graph upstream: activity, changes since 0.3.3, and a hook for opening diffs elsewhere

Research for issue #3. Facts and trade-offs only; a later ticket decides.

Upstream: [rabeeh-ta/herdr-git-graph](https://github.com/rabeeh-ta/herdr-git-graph) (MIT).
Read on 2026-12-10, at `main` = [`285dc20`](https://github.com/rabeeh-ta/herdr-git-graph/commit/285dc20).
Sources: the GitHub API (`gh api repos/rabeeh-ta/herdr-git-graph/...`: commits, tags, releases,
issues, pulls, comments) and the files at `v0.3.3` and `main`. Summit's fork is the `my-git-graph`
mod (a `mod.clone` of the installed `git-graph` 0.3.3, then edited), compared file by file below.

## Summary

- Upstream was very active for its first three weeks (created 2026-10-30, five releases by
  2026-11-10, eleven outside pull requests merged, most within a day). Nothing has landed on
  `main` since **2026-11-21**, and five outside pull requests opened 2026-11-10 to 2026-11-23 have
  had no maintainer reply since 2026-11-12.
- Since 0.3.3 there is **no new release**. `main` has four changes past the tag: the pane-radius
  fix (already in the fork), "Copy full commit message", toolbar tooltips, and test/docs tweaks.
- Upstream has **no extension point for diffs**. A click on a file always opens the inline diff,
  and the uncommitted row's buttons call Herdr's Changes panel by layout ids. The only shared keys
  it writes are its own settings and two "something changed" signals, so another mod cannot add
  open-in-viewer from outside: Summit would need a small upstream hook, or a fork.
- The maintainer's written stance is welcoming ("If there's anything you'd like it to do, feel
  free to open a PR and I'll merge it"), with strict contribution rules (below).

## 1. How active upstream is

### Releases and tags

| Tag | Published | Notes |
|---|---|---|
| v0.2.0 | 2026-11-02 | first tag; adds the update check |
| v0.3.0 | 2026-11-03 | Manygit (repositories in a folder), commit from the graph, zoom fix |
| v0.3.1 | 2026-11-05 | All branches walks only refs (#11) |
| v0.3.2 | 2026-11-08 | checkout `--` and status-read fixes (#12, #13) |
| v0.3.3 | 2026-11-10 | resizable commit details strip (#14) |

No release since v0.3.3 (`gh api .../releases`). Repository: created 2026-10-30, last push
2026-11-21, 59 stars, 22 forks, not archived. CI runs `node tests/graph.test.mjs` on every push
and pull request ([`.github/workflows/test.yml`](https://github.com/rabeeh-ta/herdr-git-graph/blob/285dc20/.github/workflows/test.yml)).

### Outside pull requests

| PR | Author | Opened | Outcome | Time to land |
|---|---|---|---|---|
| [#2](https://github.com/rabeeh-ta/herdr-git-graph/pull/2) multi-repo | gabriquaranta | 10-31 | landed rebased in v0.3.0 (commit `3a96081`, closed unmerged) | ~3 days |
| [#3](https://github.com/rabeeh-ta/herdr-git-graph/pull/3) resizable columns | hiking93 | 10-31 | merged | ~36 h |
| [#5](https://github.com/rabeeh-ta/herdr-git-graph/pull/5) validate records | bonobo-d | 11-01 | merged | ~16 h |
| [#6](https://github.com/rabeeh-ta/herdr-git-graph/pull/6) zoom ≠ 1 | aBER0724 | 11-01 | merged | ~15 h |
| [#7](https://github.com/rabeeh-ta/herdr-git-graph/pull/7) stale context | bonobo-d | 11-01 | merged | ~6 h |
| [#9](https://github.com/rabeeh-ta/herdr-git-graph/pull/9) heading room | ssk090 | 11-02 | merged | ~1 h |
| [#11](https://github.com/rabeeh-ta/herdr-git-graph/pull/11) All branches | pitty-bull | 11-04 | merged | ~11 h |
| [#14](https://github.com/rabeeh-ta/herdr-git-graph/pull/14) details strip | enriqueleon80 | 11-09 | merged (plus a maintainer follow-up) | ~17 h |
| [#18](https://github.com/rabeeh-ta/herdr-git-graph/pull/18) pane radius | AllenReder | 11-11 | merged | ~12 h |
| [#22](https://github.com/rabeeh-ta/herdr-git-graph/pull/22) copy full message | SmileMachine | 11-18 | merged | ~3 days |
| [#23](https://github.com/rabeeh-ta/herdr-git-graph/pull/23) toolbar tooltips | SmileMachine | 11-18 | merged | ~3 days |
| [#15](https://github.com/rabeeh-ta/herdr-git-graph/pull/15) Pull, Pull all, background fetch | MrRomo | 11-10 | **open**; maintainer asked for 4 changes on 11-12, author made them the same day; no reply since | 4 weeks waiting |
| [#19](https://github.com/rabeeh-ta/herdr-git-graph/pull/19) repos inside a repo | jenthous | 11-17 | **open**, no reply | 3 weeks |
| [#20](https://github.com/rabeeh-ta/herdr-git-graph/pull/20) wrap diff lines (opt-in setting) | sashasoft90 | 11-17 | **open**, no reply | 3 weeks |
| [#21](https://github.com/rabeeh-ta/herdr-git-graph/pull/21) customize columns | SmileMachine | 11-18 | **open**, no reply | 3 weeks |
| [#24](https://github.com/rabeeh-ta/herdr-git-graph/pull/24) translucent theme fix | rawhsejar | 11-23 | **open**, no reply | 2.5 weeks |

All merges were done by the maintainer (`merged_by: rabeeh-ta`). Merged PRs land as squashed
commits under the contributor's name.

### Issues

- Fixed quickly: [#8](https://github.com/rabeeh-ta/herdr-git-graph/issues/8) (same hour, via #9),
  [#10](https://github.com/rabeeh-ta/herdr-git-graph/issues/10) (~8 h, in v0.3.0),
  [#12](https://github.com/rabeeh-ta/herdr-git-graph/issues/12) and
  [#13](https://github.com/rabeeh-ta/herdr-git-graph/issues/13) (~1.5 days, by the maintainer, v0.3.2),
  [#17](https://github.com/rabeeh-ta/herdr-git-graph/issues/17) (~12 h, via #18).
- Open: [#1](https://github.com/rabeeh-ta/herdr-git-graph/issues/1) (maintainer's own: the top-bar
  button needs cloned copies of Herdr's `main` layout and `tabs` mod; options listed, undecided) and
  [#16](https://github.com/rabeeh-ta/herdr-git-graph/issues/16) (2026-11-11: the panel says "Not a git
  repository" for `~` when the focused pane is a mod pane; the reporter offered a PR; no maintainer
  reply). Summit's fork already fixes #16 (see section 3).
- [#4](https://github.com/rabeeh-ta/herdr-git-graph/issues/4): someone keeps the mod in a public
  config; maintainer: "Totally fine ... that's what the MIT license is for ... If there's anything
  you'd like it to do, feel free to open a PR and I'll merge it."

### Latest activity

Last commit on `main`: 2026-11-21 (`285dc20`, contribution rules). Last maintainer comment on any
issue or PR: 2026-11-12 (review of #15). The maintainer's public GitHub activity continues on other
projects into December, so the repository is quiet rather than abandoned; there is no statement
either way.

### Contribution rules (README "Contributing", added 2026-11-21)

Conventional-commit titles in plain language; a body with problem, fix, and a closing line naming
the model and harness (or "by hand"); before/after images for UI changes (video for motion),
uploaded to GitHub, never committed; one request per PR; `npm test` passes; Herdr version, OS and
zoom stated; `RECIPE.md` updated when behaviour changes
([README](https://github.com/rabeeh-ta/herdr-git-graph/blob/285dc20/README.md#contributing),
[AGENTS.md](https://github.com/rabeeh-ta/herdr-git-graph/blob/285dc20/AGENTS.md)).

## 2. What changed upstream since 0.3.3

`git diff --stat v0.3.3 main`: 9 files, +98/−23.

| Commit | Change | Files | In Summit's fork? |
|---|---|---|---|
| [`0da8862`](https://github.com/rabeeh-ta/herdr-git-graph/commit/0da8862) (#18) | panel corner radius follows the layout's pane frame (`paneFrame(layout())`) instead of a fixed 10 | `graph.js` | **yes**, same code |
| [`bb73ec5`](https://github.com/rabeeh-ta/herdr-git-graph/commit/bb73ec5) (#22) | "Copy full commit message" in a commit's menu (new `copy-message.js`, runs `git show -s --format=%B`) | `copy-message.js`, `git.js`, `menu.js`, tests | no |
| [`dae2ec5`](https://github.com/rabeeh-ta/herdr-git-graph/commit/dae2ec5) (#23) | tooltips and accessibility labels on the header buttons (`iconButton` gains a `label` argument) | `graph.js` | no |
| [`12c1f6b`](https://github.com/rabeeh-ta/herdr-git-graph/commit/12c1f6b) | tests run to the end on Node 23 (`unlinkSync` for a symlink) | tests | n/a (Summit has no copy of upstream's tests) |
| [`285dc20`](https://github.com/rabeeh-ta/herdr-git-graph/commit/285dc20) | contribution rules, `AGENTS.md`, `CLAUDE.md` | docs | n/a |

`mods/git-graph/update.js` still says `VERSION = "0.3.3"` on `main`. To catch up, the fork would
take `copy-message.js` whole and the `#22`/`#23` hunks in `git.js`, `menu.js` and `graph.js`. The
only overlaps with the fork's own edits are import lines in `menu.js` and `graph.js` (both sides
touch them), so the merge is small.

## 3. What the fork changes (against v0.3.3)

Unchanged: `dialog.js`, `execute.js`, `lanes.js`, `main.js`, `repos.js`, `settings.js`, `icons/`.
Changed, not counting the mechanical rename:

- **Rename** (done by Herdr's `mod.clone`): `mod: "git-graph"` → `"my-git-graph"` in five
  `openOverlay` calls and the icon path in `menu.js`. Upstream hard-codes its own name in these
  places ([graph.js:355](https://github.com/rabeeh-ta/herdr-git-graph/blob/285dc20/mods/git-graph/graph.js#L355),
  [menu.js:11](https://github.com/rabeeh-ta/herdr-git-graph/blob/285dc20/mods/git-graph/menu.js#L11), ...);
  Herdr's mod API has no "my own name" call (checked `herdr.d.ts`, 0.1.20). `mod.json` gains
  `cloned_from`.
- **`act.js`** (~17 lines): `showChanges()` (which runs `layout.select {stack: "panel-body", child:
  "changes"}` and `layout.show {id: "panel"}`,
  [act.js:35](https://github.com/rabeeh-ta/herdr-git-graph/blob/285dc20/mods/git-graph/act.js#L35))
  is replaced by `openInViewer(diff)`: if the focused tab has a `viewer` mod pane, it sets shared
  `viewer.open = { tab, diff, at }` and focuses that pane; otherwise `pane.split {direction: "right",
  mod: "viewer", props: { diff, tab }}`. `diff` is `{ root, on, path, args, untracked, title, live }`:
  the viewer runs `git <args>` in `root` itself and follows a live (uncommitted) diff.
- **`graph.js`** (~40 lines of its own):
  - `openDiff()` calls `openInViewer()` and marks the opened file row (`openedFile`, drawn with
    the `selected` colour); upstream's inline diff is kept as `inlineDiff()` but never called.
  - The uncommitted row's header button is **Commit…** (opens the commit dialog) instead of
    **Open Changes**.
  - `location()` remembers where it last read per space (`kept`): when a mod pane (such as the
    viewer) takes the keyboard, the panel stays on the same repository instead of falling back to
    the space's start folder; in another space it uses a terminal in the same tab (an agent's
    first). This is the bug in upstream issue #16, fixed differently from the reporter's sketch.
  - The pane-radius fix, identical to upstream's #18.
- **`git.js` / `menu.js`** (~6 lines): "Show in Changes panel" removed from the uncommitted menu.
- **`update.js`**: `CHECK = false` (no daily release check).

## 4. How upstream opens diffs today, and its extension points

- A file click in commit details runs `openDiff()`, which fills `this.diff` and draws the diff
  inline below the file list ([graph.js:575](https://github.com/rabeeh-ta/herdr-git-graph/blob/285dc20/mods/git-graph/graph.js#L575)).
  There is no branch, setting or shared key around it.
- The uncommitted row offers "Show in Changes panel" (menu) and "Open Changes" (header button),
  both `showChanges()`: they name the `panel-body` stack and `changes` block of Herdr's `main`
  layout. Herdr's shipped `changes` mod takes no props or shared key to open a given file (its only
  prop is `bare`), so "send a diff to Changes" is not possible either.
- What upstream does expose:
  - `props.folder` (open the graph on a given repository as a pane; README "Or open it as a pane").
  - Shared keys it reads as settings: `git-graph.depth`, `git-graph.tags`, `git-graph.columns`,
    `git-graph.details`, `git-graph.update` (with `off: true` = "Stop checking", so the updater can be
    turned off without editing code).
  - Shared keys it writes as signals: `git-graph.changed` (after any action) and `git-graph.fetched`
    ([act.js:16-23](https://github.com/rabeeh-ta/herdr-git-graph/blob/285dc20/mods/git-graph/act.js#L16-L23)).
- Herdr does not let one mod read or change another mod's code at run time, and upstream publishes
  nothing on a file click, so **Summit cannot add open-in-viewer from outside**; it needs a hook in
  upstream's code.
- Precedent: open PR #20 adds an opt-in diff setting the same way (shared `git-graph.wrap`, off by
  default, a row in the gear's popup). The maintainer has not reviewed it yet.

## 5. Candidate hooks upstream could accept

Each is small, off by default, and changes nothing for people who don't use it. One request per PR,
per upstream's rules.

1. **"Open diffs in" (the main one).** A shared setting `git-graph.diffIn` holding a mod name (and
   optionally the same as a block prop, `content.props.diffIn`, so a layout can set it). When it is
   set, `openDiff()` skips the inline diff and instead:
   - writes `setShared("git-graph.diff", { tab, diff: { root, on, path, args, untracked, title, live }, at })`,
   - focuses that mod's pane in the focused tab if one exists, else
     `pane.split {direction: "right", mod: <diffIn>, props: { diff, tab }}`,
   - marks the opened file row.
   About 20 lines in `graph.js`/`act.js`, plus a README/RECIPE note and a test for the `diff` object.
   Generic: any viewer mod can take it. On Summit's side the viewer would read `git-graph.diff` as
   well as its own `viewer.open` (a few lines), and Summit's layout or install would set
   `git-graph.diffIn = "viewer"`. Variant: let the setting also name the shared key to write
   (`{ mod: "viewer", key: "viewer.open" }`), so Summit's viewer needs no change.
2. **Follow the layout for the Changes buttons.** Show "Show in Changes panel" / "Open Changes" only
   when `layout()` has a `changes` block (upstream already walks `layout()` for the pane radius), and
   show "Commit…" in the header otherwise. Helps every layout without Herdr's Changes panel
   (Terminals, Herdr 98, personal ones). About 10 lines. Covers the fork's Commit… button and the
   removed menu item without a Summit-specific switch.
3. **Mod-pane location (issue #16).** Upstream already acknowledges the bug by an open issue; the
   reporter offered a PR. Summit's version (remember the last repository per space while a mod pane
   has the keyboard) could be offered there or left to the reporter. About 15 lines.
4. **One name constant (optional).** Replace the six hard-coded `"git-graph"` strings with one
   `const MOD`. Low value: Herdr's `mod.clone` already rewrites them, and Summit could ship the mod
   under its upstream name.

The updater needs no hook: shared `git-graph.update.off` already turns it off, and with an
unmodified upstream copy the "Update Graph" prompt would be correct rather than misleading.

## 6. What each option costs

| | Keep the fork | Upstream + small extension | Leave the Git panel out |
|---|---|---|---|
| Code Summit carries | ~70 changed lines in 5 files plus the rename, inside a 60 KB `graph.js` | none in the graph; a few lines in Summit's viewer (or none with the key variant); a setting written at install | none |
| Upstream work needed | none | hook 1 merged (hooks 2 and 3 for full parity); each a PR with images, tests and RECIPE notes | none |
| Waiting / risk | none | outside PRs landed in hours to 3 days during Nov 1-21, but five have waited 2.5-4 weeks since; the hook may not land, or land in another shape. Until then Summit ships the fork anyway | none |
| Keeping up | manual: re-apply upstream releases by hand (today: #22, #23; small overlap on import lines); updater stays off, so users only get what Summit ships | upstream's own updater and releases; Summit only re-checks that `git-graph.diff` keeps its shape | users install upstream themselves (herdr.dev or the README) |
| Behaviour users get | today's: diffs in the viewer, Commit…, the mod-pane fix | the same once hooks 1-3 land; with only hook 1, Show in Changes stays and #16 stays unfixed | upstream's inline diff and Changes buttons, or nothing; a Summit layout slot for the panel shows as a missing mod until installed |
| Name / clash | `my-git-graph` (or any Summit name) never clashes with an installed `git-graph` | if shipped as `git-graph` it clashes with a user's own install (README says rename); if Summit depends on the user's install instead, versions can differ | n/a |
| Licence | MIT: keep upstream's notice (the fork has `LICENSE-git-graph.txt`) | MIT notice if bundled; none if depended on | n/a |

## Not found / not checked

- Whether `layout.select` / `layout.show` with ids missing from the active layout fails loudly or
  quietly (not run here; it matters only for hook 2's wording).
- No statement from the maintainer about the quiet period since 2026-11-21, a roadmap, or a
  preference for settings versus props.
