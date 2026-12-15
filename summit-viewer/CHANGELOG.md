# Changelog

Versions follow [semver](https://semver.org). Tested on Herdr 0.1.20.

## Unreleased

- Long notes preview without stopping: a markdown file over 30,000 characters is drawn in a few large pieces, prepared in the background ("Loading…" for a moment), and edited in the source (⌘E) rather than in place; before, its preview could stop with "This view could not be re-rendered … interrupted". Shorter notes are prepared faster too, and an edit in the preview prepares only its own block again.

## 1.1.0 - 2026-12-11

Tested on Herdr 0.1.20.

- Edit in the preview of a local markdown file: click a task's box to tick it, double-click a block to edit its markdown in place (Esc or a click elsewhere renders it again; emptied, the block goes).

## 1.0.0 - 2026-12-10

- First release. The Viewer pane (code, markdown, images, live diffs, editing with autosave, find), ⌘-click file links and `summit-open`.
