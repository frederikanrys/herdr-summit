#!/usr/bin/env bash
# Summit's end-to-end test, in a private Herdr (harness/live): every package installed in its order
# (the Viewer first, which the others open files in; then the panels and dialogs; then the layout),
# the summit layout shown, and the main flows across packages on a test workspace: the tab bar's Files
# and Git buttons, a file opened from Files, Go to File and Find in Files into the Viewer with Follow
# revealing each in Files, a diff from the Git panel, and a space group. Scripts can't click or type:
# each package's test hook (on in the private Herdr only) takes those requests from data/smoke/.
ART=${ART:-${TMPDIR:-/tmp}/summit-live/summit}
. "$(dirname "$0")/../../harness/live/lib.sh"

LIVE_SHARED='"summit-viewer.follow": true' start_herdr summit-viewer summit-files summit-git summit-spaces summit-tabs summit-go-to-file summit-find-in-files summit

step "Install"
for m in "$HERDR_APP_HOME"/mods/summit-*/; do
  r=$(herdr-app check "$m" 2>&1 | grep -v '^WARN' | tail -1)
  case $r in "check passed"*) ok "$(basename "$m") loads" ;; *) bad "$(basename "$m"): $r" ;; esac
done
herdr-app do layout.switch --name summit >/dev/null
fx=$(workspace "README.md=# Workspace\\nA needle in the readme.\\n" "src/app/chat-composer.component.ts=export const needle = 1;\\n" \
  "docs/guide.md=Nothing to see.\\n" "docs/deep/nested/inner/file-deep.md=deep\\n" ".vault/secret-notes.md=A needle in the vault.\\n")
printf '# Workspace\nA needle in the readme, changed.\n' > "$fx/README.md"
open_space "$fx"
[ "$(herdr-app status | json 'd.get("layout")')" = summit ] && ok "the summit layout is shown" || bad "the summit layout isn't shown: $(cat "$HERDR_APP_HOME/layout.error" 2>/dev/null)"
expect "the tab bar shows the workspace's space and its one tab" summit-tabs 'str(d.get("space")) + " " + str(len(d.get("tabs", [])))' "live 1"
expect "the Spaces sidebar lists it" summit-spaces '"live" in d.get("loose", [])' True
shot layout; noerr "the layout without errors" layout

# ask <mod> '<json>': a request to that mod's test hook (a click, a menu pick); waits until it's taken.
ask() {
  printf '%s' "$2" > "$HERDR_APP_HOME/data/smoke/$1.tmp"
  mv "$HERDR_APP_HOME/data/smoke/$1.tmp" "$HERDR_APP_HOME/data/smoke/$1.json"
  local i=0; while [ -e "$HERDR_APP_HOME/data/smoke/$1.json" ] && [ $i -lt 20 ]; do draw; sleep 0.25; i=$((i + 1)); done
}
# dialog <mod> <query> [hidden]: Go to File or Find in Files opens on that text and opens the first match.
dialog() {
  python3 -I -c 'import json,sys,time; print(json.dumps({"query": sys.argv[1], "hidden": sys.argv[2] == "hidden", "open": True, "at": int(time.time()*1000)}))' \
    "$2" "${3:-}" > "$HERDR_APP_HOME/data/smoke/$1.json"
  open_mod "$1"
  local i=0; while overlay_open "$1" && [ $i -lt 20 ]; do sleep 0.25; i=$((i + 1)); done
}
# focus_leaves <pane>: waits until the focus is on another pane; prints that pane.
focus_leaves() {
  local i=0 p
  p=$(herdr-app status | json 'd.get("focused_pane") or ""')
  while [ "$p" = "$1" ] && [ $i -lt 20 ]; do draw; sleep 0.25; i=$((i + 1)); p=$(herdr-app status | json 'd.get("focused_pane") or ""'); done
  printf '%s' "$p"
}

step "Files (workspace $fx)"
ask summit-tabs '[{"op": "panel", "id": "files"}]'
expect "the tab bar's Files button opens the Files panel" summit-tabs 'd.get("panel")' files
expect "Files shows the workspace" summit-files 'd.get("cwd") or ""' "$fx"
# As summit-open or a click on its row: data/open/request.json, which Files takes.
mkdir -p "$HERDR_APP_HOME/data/open"
python3 -I -c 'import json,sys,time; print(json.dumps({"file": sys.argv[1], "at": int(time.time()*1000)}))' "$fx/docs/guide.md" > "$HERDR_APP_HOME/data/open/request.tmp"
mv "$HERDR_APP_HOME/data/open/request.tmp" "$HERDR_APP_HOME/data/open/request.json"
viewer=$(focus_leaves "$TERM_PANE")
[ -n "$viewer" ] && [ "$viewer" != "$TERM_PANE" ] && ok "opening docs/guide.md from Files splits a Viewer in beside the terminal" || bad "no Viewer took the focus"
expect "Follow: Files selects the file the Viewer shows" summit-files 'd.get("revealed") or ""' "docs/guide.md"
noerr "a file from Files in the Viewer" files-open

step "Go to File"
dialog summit-go-to-file ccc
expect "ccc opens chat-composer.component.ts in the Viewer" reveal 'd.get("file","")' "$fx/src/app/chat-composer.component.ts"
expect "and Files reveals it two folders deep" summit-files 'd.get("revealed") or ""' "src/app/chat-composer.component.ts"
same "in the same Viewer" "$(herdr-app status | json 'd.get("focused_pane") or ""')" "$viewer"
noerr "Go to File into the Viewer" go-to-file
dialog summit-go-to-file secret hidden
expect "with hidden files, secret opens .vault/secret-notes.md" reveal 'd.get("file","")' "$fx/.vault/secret-notes.md"

step "Find in Files"
dialog summit-find-in-files needle
expect "needle opens its first match in the Viewer" reveal 'd.get("file","") in ("'"$fx"'/README.md", "'"$fx"'/src/app/chat-composer.component.ts")' True
noerr "Find in Files into the Viewer" find-in-files

step "Git"
ask summit-tabs '[{"op": "panel", "id": "graph"}]'
expect "the tab bar's Git button switches the panel to Git" summit-tabs 'd.get("panel")' graph
expect "the Git panel reads the workspace, README.md uncommitted" summit-git 'str(d.get("root")) + " " + " ".join(d.get("files", []))' "$fx README.md"
herdr-app do pane.focus --pane "$TERM_PANE" >/dev/null; sleep 0.5
ask summit-git '[{"op": "open", "path": "README.md"}]'
same "README.md's diff opens in the tab's Viewer" "$(focus_leaves "$TERM_PANE")" "$viewer"
expect "Follow reveals the diffed file in Files" reveal 'd.get("file","")' "$fx/README.md"
expect "the Viewer draws the diff: a hunk, a line removed, a line added" summit-viewer 'str(d.get("kind")) + " " + str(d.get("rows")) + " " + str(d.get("error"))' "diff 4 None"
noerr "a diff from Git in the Viewer" git-diff
ask summit-tabs '[{"op": "panel", "id": "graph"}]'
expect "Git again closes the panel" summit-tabs 'str(d.get("panel"))' None

step "Spaces"
ask summit-spaces '[{"op": "new", "name": "Work", "space": "live"}]'
expect "a group made from the space's menu holds it" summit-spaces '" | ".join(g["name"] + ": " + " ".join(g["spaces"]) for g in d.get("groups", []))' "Work: live"
noerr "a space group" spaces

step "Tabs"
herdr-app do tab.new --space "$SPACE" >/dev/null
expect "a new tab shows in the tab bar" summit-tabs 'len(d.get("tabs", []))' 2
noerr "two tabs" tabs
[ "$(herdr-app status | json 'len(d.get("overlays") or [])')" = 0 ] && ok "no windows left open" || bad "windows left open: $(herdr-app status | json 'd.get("overlays")')"
finish
