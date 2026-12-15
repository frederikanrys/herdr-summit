#!/usr/bin/env bash
# summit-viewer's live tests, in a private Herdr (harness/live): alone, code, markdown and a diff with
# find, and no reveals; then with summit-files installed, Follow asking Files to reveal what's opened.
ART=${ART:-${TMPDIR:-/tmp}/summit-live/summit-viewer}
. "$(dirname "$0")/../../harness/live/lib.sh"

LIVE_SHARED='"summit-viewer.follow": true' start_herdr summit-viewer
fx=$(workspace "README.md=# Workspace\\nA needle in the readme.\\n" "src/app.ts=export const needle = 1;\\n" "docs/deep/inner/note.md=deep\\n" \
  "docs/todo.md=---\\ntitle: Todo\\n---\\n# Todo\\n\\n- [ ] milk\\n  - [x] semi-skimmed\\n- [x] bread **fresh**\\n- [ ] a longer task that should wrap onto a second line when the pane is narrow enough to need it\\n\\nA paragraph after the list.\\n\\n> [!note] Shop\\n> See [[README]].\\n")
printf '# Workspace\nA needle in the readme, changed.\n' > "$fx/README.md"
open_space "$fx"
step "Viewer (workspace $fx)"

# viewer <file|diff> <path> [find]: a viewer pane beside the workspace's terminal; prints its pane.
viewer() {
  local props
  props=$(python3 -I -c '
import json, sys
kind, tab, root, path = sys.argv[1:5]
p = {"diff": {"root": root, "on": None, "path": path, "title": "Uncommitted", "live": True, "untracked": False,
      "args": ["--no-optional-locks", "diff", "--no-color", "--no-ext-diff", "HEAD", "--", path]}} if kind == "diff" else {"file": f"{root}/{path}", "on": None}
if len(sys.argv) > 5: p["find"] = sys.argv[5]
p["tab"] = tab
print(json.dumps(p))' "$1" "$TAB" "$fx" "$2" ${3+"$3"})
  herdr-app do pane.split --pane "$TERM_PANE" --direction right --mod summit-viewer --props "$props" | json 'd.get("pane","")'
}

p=$(viewer file src/app.ts needle); sleep 2; noerr "code file with find" code; herdr-app do pane.close --pane "$p" >/dev/null
p=$(viewer file README.md needle); sleep 2; noerr "markdown with find" markdown; herdr-app do pane.close --pane "$p" >/dev/null
p=$(viewer file docs/todo.md); sleep 2
printf '[{"op": "preview", "on": true}]' > "$HERDR_APP_HOME/data/smoke/summit-viewer.json"; sleep 2
noerr "a task list in the editable preview" todo-preview
printf '[{"op": "preview", "on": false}]' > "$HERDR_APP_HOME/data/smoke/summit-viewer.json"; sleep 1; herdr-app do pane.close --pane "$p" >/dev/null
# A large note (just under the 400,000 characters that still open ready to edit), like a long
# activity log: the editable preview must draw it without running out of script time.
python3 -I -c '
import sys
week = ["## Week {0}", "", "- **Monday** {0}: met [[Team/Alice]] about the <b>roadmap</b>, see [the plan](plan.md).",
        "  - follow-up with [[Bob|Bob B.]] on licences and the vendor renewal for next year", "- [ ] send the notes to [[Carol]] · {0}/12",
        "- [x] book the room<br>for the review", "", "> [!note] Decision", "> We keep the current setup until the audit is done.", "",
        "Longer paragraph about what happened this week, with `code`, *emphasis* and a link to [[Projects/Big One]]. " * 3, ""]
out, n = [], 0
while sum(len(l) + 1 for l in out) < 380000:
    out += [l.format(n) for l in week]; n += 1
sys.stdout.write("\n".join(out) + "\n")' > "$fx/docs/log.md"
p=$(viewer file docs/log.md); sleep 3
printf '[{"op": "preview", "on": true}]' > "$HERDR_APP_HOME/data/smoke/summit-viewer.json"; sleep 4
expect "a large note draws in the editable preview" summit-viewer 'd.get("preview")' True
noerr "a large note in the editable preview" large-preview
printf '[{"op": "preview", "on": false}]' > "$HERDR_APP_HOME/data/smoke/summit-viewer.json"; sleep 1; herdr-app do pane.close --pane "$p" >/dev/null
p=$(viewer diff README.md); sleep 2; noerr "diff of the uncommitted README" diff; herdr-app do pane.close --pane "$p" >/dev/null
p=$(viewer file docs/deep/inner/note.md); sleep 2
same "without Files, Follow reveals nothing (it's on in the seeded state)" "$(state reveal 'd.get("file","")')" ""
noerr "a file three folders deep" deep; herdr-app do pane.close --pane "$p" >/dev/null

step "With Files installed"
sh "$LIVE_REPO/harness/sync" summit-files >/dev/null; sleep 2
p=$(viewer file docs/deep/inner/note.md); sleep 1
expect "Follow asks Files to reveal the file opened" reveal 'd.get("file","")' "$fx/docs/deep/inner/note.md"
noerr "the viewer with Files beside it" with-files; herdr-app do pane.close --pane "$p" >/dev/null
finish
