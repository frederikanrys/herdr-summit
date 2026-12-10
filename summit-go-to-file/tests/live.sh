#!/usr/bin/env bash
# summit-go-to-file's live tests, in a private Herdr (harness/live) with only Go to File and the Viewer
# installed: word-start and name searches, hidden files left out and then included, and a match
# opened in the Viewer. A script can't type: the query goes through data/smoke/summit-go-to-file.json,
# which the dialog takes when it opens, and the result comes back in data/smoke-state/.
ART=${ART:-${TMPDIR:-/tmp}/summit-live/summit-go-to-file}
. "$(dirname "$0")/../../harness/live/lib.sh"

start_herdr summit-go-to-file summit-viewer
fx=$(workspace "README.md=# Workspace\\n" "src/app/chat-composer.component.ts=export const x = 1;\\n" \
  "docs/guide.md=guide\\n" "docs/deep/nested/file-deep.md=deep\\n" ".vault/secret-notes.md=secret\\n")
open_space "$fx"
step "Go to File (workspace $fx)"

# query <text> [hidden] [open]: the dialog opens on that text; with open, Enter on the first match.
query() {
  mkdir -p "$HERDR_APP_HOME/data/smoke"; rm -f "$HERDR_APP_HOME/data/smoke-state/summit-go-to-file.json"
  python3 -I -c 'import json,sys,time; print(json.dumps({"query": sys.argv[1], "hidden": sys.argv[2] == "hidden", "open": sys.argv[3] == "open", "at": int(time.time()*1000)}))' \
    "$1" "${2:-}" "${3:-}" > "$HERDR_APP_HOME/data/smoke/summit-go-to-file.json"
  herdr-app do mod.open --name summit-go-to-file >/dev/null
}
# search <query> <expected matches> [hidden]: checks what the dialog found and drew.
search() {
  query "$1" "${3:-}"
  expect "\"$1\" finds $2 and draws them${3:+ (hidden files included)}" summit-go-to-file "f\"{d.get('query')} {d.get('count')} {d.get('drawn')}\"" "$1 $2 $2"
}
open_dialog() { [ "$(herdr-app status | json "'summit-go-to-file' in (d.get('overlays') or [])")" = True ]; }

search ccc 1                  # word starts: chat-composer.component.ts
noerr "the dialog without errors" ccc
herdr-app do mod.open --name summit-go-to-file >/dev/null; sleep 1    # mod.open toggles: this closes it
open_dialog && bad "the dialog stayed open" || ok "the dialog closes"
search deep 1                 # a name that starts with it: file-deep.md
herdr-app do mod.open --name summit-go-to-file >/dev/null; sleep 1
search secret 0               # .vault/ is hidden: left out by default
herdr-app do mod.open --name summit-go-to-file >/dev/null; sleep 1
search secret 1 hidden        # and found with Include hidden files
herdr-app do mod.open --name summit-go-to-file >/dev/null; sleep 1

step "Opening in the Viewer"
query deep "" open        # closes as it opens the file: no search result to read, the pane shows it
sleep 3
open_dialog && bad "Enter didn't close the dialog" || ok "Enter closes the dialog"
focused=$(herdr-app status | json 'd.get("focused_pane") or ""')
[ -n "$focused" ] && [ "$focused" != "$TERM_PANE" ] && ok "a viewer pane opened beside the terminal, with the focus" || bad "no new pane has the focus ($focused)"
noerr "the file in the Viewer" opened
finish
