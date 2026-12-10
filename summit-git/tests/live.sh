#!/usr/bin/env bash
# summit-git's live tests, in a private Herdr (harness/live) with summit-git and the Viewer it needs,
# on a small layout of its own (the Git panel beside the tab): the panel on a repo with uncommitted
# changes, a file's diff opening in the Viewer and the next one reusing it, the list following a new
# file, Commit… opening its dialog, and a commit emptying the list.
# A script can't click a graph row or type in a dialog: those go through data/smoke/summit-git.json
# (the panel takes them when data/smoke/summit-git.on is there as it starts).
ART=${ART:-${TMPDIR:-/tmp}/summit-live/summit-git}
. "$(dirname "$0")/../../harness/live/lib.sh"

start_herdr summit-git summit-viewer
mkdir -p "$HERDR_APP_HOME/data/smoke" "$HERDR_APP_HOME/layouts"
echo on > "$HERDR_APP_HOME/data/smoke/summit-git.on"   # with content: an empty file reads as missing
cat > "$HERDR_APP_HOME/layouts/git-live.json" <<'JSON'
{ "id": "root", "type": "row", "title": "Git live test", "divider": { "width": 1, "color": "border" },
  "children": [
    { "id": "git", "type": "block", "size": { "px": 460 }, "content": { "mod": "summit-git" } },
    { "id": "main", "type": "block", "content": { "tab": "active" } } ] }
JSON
fx=$(workspace "README.md=# Workspace\\n" "src/app.js=one\\n")
git -C "$fx" config user.name live; git -C "$fx" config user.email live@localhost; git -C "$fx" config commit.gpgsign false
printf '# Workspace, changed\n' > "$fx/README.md"
printf 'new\n' > "$fx/notes.md"
open_space "$fx"
herdr-app do layout.switch --name git-live >/dev/null
step "Git panel (workspace $fx)"
[ "$(herdr-app status | json 'd.get("layout")')" = git-live ] && ok "the test layout is shown" || bad "the test layout isn't shown: $(cat "$HERDR_APP_HOME/layout.error" 2>/dev/null)"
expect "it reads the workspace's repo" summit-git 'd.get("root")' "$fx"
expect "the last commit and the two uncommitted files" summit-git 'str(d.get("head")) + ": " + " ".join(sorted(d.get("files", [])))' "workspace: README.md notes.md"
shot panel; noerr "the panel on a repo with changes" panel

# ask '<json list of ops>': what a click or the dialog would do; waits until the panel took it.
ask() {
  printf '%s' "$1" > "$HERDR_APP_HOME/data/smoke/summit-git.tmp"
  mv "$HERDR_APP_HOME/data/smoke/summit-git.tmp" "$HERDR_APP_HOME/data/smoke/summit-git.json"
  local i=0; while [ -e "$HERDR_APP_HOME/data/smoke/summit-git.json" ] && [ $i -lt 20 ]; do sleep 0.25; i=$((i + 1)); done
}
# focus_leaves <pane>: waits until the focus is on another pane; prints that pane.
focus_leaves() {
  local i=0 p
  p=$(herdr-app status | json 'd.get("focused_pane") or ""')
  while [ "$p" = "$1" ] && [ $i -lt 20 ]; do draw; sleep 0.25; i=$((i + 1)); p=$(herdr-app status | json 'd.get("focused_pane") or ""'); done
  printf '%s' "$p"
}

step "Diffs in the Viewer"
ask '[{"op": "open", "path": "README.md"}]'
viewer=$(focus_leaves "$TERM_PANE")
[ -n "$viewer" ] && [ "$viewer" != "$TERM_PANE" ] && ok "README.md's diff opens a Viewer beside the terminal" || bad "no Viewer took the focus (still $viewer)"
sleep 1; shot diff; noerr "the README's live diff" diff
printf '# Workspace, changed again\n' > "$fx/README.md"; sleep 2
shot diff-followed; noerr "the open diff after the file changed again" followed
herdr-app do pane.focus --pane "$TERM_PANE" >/dev/null; sleep 0.5
ask '[{"op": "open", "path": "notes.md"}]'
same "the new file's diff goes to the same Viewer" "$(focus_leaves "$TERM_PANE")" "$viewer"
sleep 1; shot untracked; noerr "a new file in the Viewer" untracked

step "The list follows the folder"
printf 'later\n' > "$fx/later.md"
expect "a third file shows up by itself" summit-git '" ".join(sorted(d.get("files", [])))' "README.md later.md notes.md"

step "Commit"
ask '[{"op": "commitDialog"}]'
i=0; while ! overlay_open summit-git && [ $i -lt 20 ]; do sleep 0.25; i=$((i + 1)); done
overlay_open summit-git && ok "Commit… opens the commit dialog" || bad "Commit… opened no dialog"
shot commit-dialog; noerr "the commit dialog" commit-dialog
herdr-app do overlay.close >/dev/null; sleep 0.5
ask '[{"op": "commit", "message": "Live commit"}]'
expect "the commit is on top and nothing is left uncommitted" summit-git '" ".join(str(x) for x in (d.get("head"), d.get("uncommitted"), len(d.get("files", []))))' "Live commit False 0"
same "git agrees" "$(git -C "$fx" log -1 --format=%s) $(git -C "$fx" status --porcelain | wc -l | tr -d ' ')" "Live commit 0"
shot committed; noerr "after the commit" committed
herdr-app do pane.close --pane "$viewer" >/dev/null 2>&1
finish
