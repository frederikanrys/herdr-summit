#!/usr/bin/env bash
# summit-files' live tests, in a private Herdr (harness/live) with only summit-files and summit-viewer
# installed, on a small layout of its own (Files on the left, the tab on the right): showing the
# workspace, following space switches, Follow revealing a file three folders deep, summit-open going
# through Files, and copy, cut and paste from the menu (through data/open/action.json: a script can't click).
ART=${ART:-${TMPDIR:-/tmp}/summit-live/summit-files}
. "$(dirname "$0")/../../harness/live/lib.sh"

LIVE_SHARED='"summit-viewer.follow": true' start_herdr summit-files summit-viewer
mkdir -p "$HERDR_APP_HOME/layouts"
cat > "$HERDR_APP_HOME/layouts/files-live.json" <<'JSON'
{ "id": "root", "type": "row", "title": "Files live test", "divider": { "width": 1, "color": "border" },
  "children": [
    { "id": "panel", "type": "block", "size": { "px": 300 }, "content": { "mod": "summit-files" } },
    { "id": "main", "type": "block", "content": { "tab": "active" } } ] }
JSON
herdr-app do layout.switch --name files-live >/dev/null
fx=$(workspace "README.md=# Workspace\\n" "src/app.ts=export const app = 1;\\n" "docs/guide.md=guide\\n" "docs/deep/inner/note.md=deep\\n")
other="$LIVE_BASE/other"; mkdir -p "$other"; printf 'other\n' > "$other/OTHER.md"; other=$(cd "$other" && pwd -P)
open_space "$fx"
step "Files (workspace $fx)"
[ "$(herdr-app status | json 'd.get("layout")')" = files-live ] && ok "the test layout is shown" || bad "the test layout isn't shown: $(cat "$HERDR_APP_HOME/layout.error" 2>/dev/null)"
expect "Files shows the workspace" summit-files 'd.get("cwd") or ""' "$fx"
noerr "the tree without errors" shown

step "Following spaces"
mine=$SPACE
second=$(herdr-app do space.new --name other --folder "$other" | json 'd["space"]')
herdr-app do space.select --id "$second" >/dev/null
expect "switching to another space shows its folder" summit-files 'd.get("cwd") or ""' "$other"
herdr-app do space.select --id "$mine" >/dev/null
expect "and back, the workspace again" summit-files 'd.get("cwd") or ""' "$fx"
herdr-app do pane.focus --pane "$TERM_PANE" >/dev/null; sleep 1

step "Follow"
props=$(python3 -I -c 'import json,sys; print(json.dumps({"file": sys.argv[1], "on": None, "tab": sys.argv[2]}))' "$fx/docs/deep/inner/note.md" "$TAB")
viewer=$(herdr-app do pane.split --pane "$TERM_PANE" --direction right --mod summit-viewer --props "$props" | json 'd.get("pane","")')
expect "the viewer's Follow reveals a file three folders deep" summit-files 'd.get("revealed") or ""' "docs/deep/inner/note.md"
same "its folders are open and its row is drawn" "$(state summit-files '"docs/deep/inner/note.md" in d.get("rows", [])')" True
noerr "the revealed file" revealed

step "summit-open"
out=$("$HERDR_APP_HOME/mods/summit-viewer/bin/summit-open" "$fx/src/app.ts" 2>&1)
same "Files takes the request (no fallback)" "$out" "opened in the viewer: $fx/src/app.ts"
expect "the tab's viewer opens it, and Follow reveals it" summit-files 'd.get("revealed") or ""' "src/app.ts"
same "in the same viewer pane (focused, not a new one)" "$(herdr-app status | json 'd.get("focused_pane")')" "$viewer"
herdr-app do pane.close --pane "$viewer" >/dev/null; herdr-app do pane.focus --pane "$TERM_PANE" >/dev/null; sleep 1

# act <action> <absolute path> [dir]: a pick from the right-click menu on that row.
act() {
  python3 -I -c 'import json,sys,time; print(json.dumps({"action": sys.argv[1], "file": sys.argv[2], "dir": sys.argv[3] == "dir", "at": int(time.time()*1000)}))' \
    "$1" "$2" "${3:-}" > "$HERDR_APP_HOME/data/open/action.tmp"
  mv "$HERDR_APP_HOME/data/open/action.tmp" "$HERDR_APP_HOME/data/open/action.json"
  local i=0; while [ -e "$HERDR_APP_HOME/data/open/action.json" ] && [ $i -lt 20 ]; do sleep 0.25; i=$((i + 1)); done
  sleep 0.5
}
step "Copy, cut and paste"
act copy "$fx/README.md"
expect "Copy puts README.md on the clipboard" summit-files '(d.get("clipboard") or {}).get("name", "")' README.md
act paste "$fx/docs" dir
expect "Paste into docs copies it there, and shows it" summit-files '"docs/README.md" in d.get("rows", [])' True
same "on disk, beside the original" "$([ -f "$fx/docs/README.md" ] && [ -f "$fx/README.md" ] && echo both)" both
act paste "$fx/docs" dir
expect "a second Paste makes \"README copy.md\"" summit-files '"docs/README copy.md" in d.get("rows", [])' True
act cut "$fx/src/app.ts"
act paste "$fx/docs/guide.md"
expect "Cut, then Paste on a file in docs, moves it into docs" summit-files '"docs/app.ts" in d.get("rows", []) and "src/app.ts" not in d.get("rows", [])' True
same "on disk too" "$([ -f "$fx/docs/app.ts" ] && [ ! -e "$fx/src/app.ts" ] && echo moved)" moved
same "and the clipboard is empty after the move" "$(state summit-files 'd.get("clipboard")')" None
noerr "after copy, cut and paste" pasted
finish
