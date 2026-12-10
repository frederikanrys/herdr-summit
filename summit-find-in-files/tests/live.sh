#!/usr/bin/env bash
# summit-find-in-files' live tests, in a private Herdr (harness/live) with only Find in Files and the
# Viewer installed: a search in a repo and in a plain folder, match case, hidden files, and a match
# opened in the Viewer. A script can't type: the query goes through data/smoke/summit-find-in-files.json,
# which the dialog takes when it opens, and the result comes back in data/smoke-state/.
ART=${ART:-${TMPDIR:-/tmp}/summit-live/summit-find-in-files}
. "$(dirname "$0")/../../harness/live/lib.sh"

start_herdr summit-find-in-files summit-viewer
fx=$(workspace "README.md=# Workspace\\nA needle in the readme.\\n" "src/app.ts=export const Needle = 1; // needle\\n" \
  ".vault/secret.md=A needle in the vault.\\n")
plain="$LIVE_BASE/plain"; mkdir -p "$plain/notes"; printf 'a needle outside any repo\n' > "$plain/notes/today.md"; plain=$(cd "$plain" && pwd -P)
open_space "$fx"
step "Find in Files (workspace $fx)"

# query <text> [hidden] [case] [open]: the dialog opens on that text; with open, Enter on the first match.
query() {
  mkdir -p "$HERDR_APP_HOME/data/smoke"; rm -f "$HERDR_APP_HOME/data/smoke-state/summit-find-in-files.json"
  python3 -I -c 'import json,sys,time; print(json.dumps({"query": sys.argv[1], "hidden": sys.argv[2] == "hidden", "case": sys.argv[3] == "case", "open": sys.argv[4] == "open", "at": int(time.time()*1000)}))' \
    "$1" "${2:-}" "${3:-}" "${4:-}" > "$HERDR_APP_HOME/data/smoke/summit-find-in-files.json"
  open_mod summit-find-in-files
}
# search <text> <expected matching lines> [hidden] [case]: checks what the dialog found and drew; then closes it.
search() {
  query "$1" "${3:-}" "${4:-}"
  expect "\"$1\" finds $2 lines and draws them${3:+ (hidden files included)}${4:+ (match case)}" summit-find-in-files "f\"{d.get('query')} {d.get('count')} {d.get('drawn')}\"" "$1 $2 $2"
  noerr "\"$1\" without errors" "$1${3:+-hidden}${4:+-case}"
  close_mod summit-find-in-files
}

search needle 2               # README.md and app.ts (one line), not .vault/
search needle 3 hidden        # .vault/secret.md too
search Needle 1 "" case       # app.ts only
overlay_open summit-find-in-files && bad "the dialog stayed open" || ok "the dialog closes"

step "Outside a repo"
other=$(herdr-app do space.new --name plain --folder "$plain" | json 'd["space"]')
herdr-app do space.select --id "$other" >/dev/null; sleep 2
search needle 1               # notes/today.md, by plain grep
herdr-app do space.select --id "$SPACE" >/dev/null; sleep 1
herdr-app do pane.focus --pane "$TERM_PANE" >/dev/null; sleep 1

step "Opening a match in the Viewer"
query readme "" "" open       # closes as it opens the match: no search result to read, the pane shows it
sleep 3
overlay_open summit-find-in-files && bad "Enter didn't close the dialog" || ok "Enter closes the dialog"
focused=$(herdr-app status | json 'd.get("focused_pane") or ""')
[ -n "$focused" ] && [ "$focused" != "$TERM_PANE" ] && ok "a viewer pane opened beside the terminal, with the focus" || bad "no new pane has the focus ($focused)"
noerr "the match in the Viewer" opened
finish
