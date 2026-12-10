#!/bin/sh
# Smoke test of the main scenarios in the running Herdr app, in a controlled test workspace: a
# fresh git repo with known files (in a temp folder) and its own temporary space; both are
# removed at the end, and your spaces and repos aren't touched. Every check has an exact answer.
# Fails on any error Herdr reports that wasn't there before. Screenshots go to $out.
#   sh tests/smoke.sh
set -u
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
out=${TMPDIR:-/tmp}/herdr-smoke
rm -rf "$out" "$home/data/smoke-state"; mkdir -p "$out" "$home/data/smoke"
fail=0
ok() { printf '  ✔ %s\n' "$1"; }
bad() { printf '  ✖ %s\n' "$1"; fail=1; }
json() { python3 -I -c "import sys,json; d=json.load(sys.stdin); print($1)"; }
shared() { json "$1" < "$home/shared.json"; }
# What Files, the viewer and the search windows did: they write it to data/smoke-state/ at once.
state() { f="$home/data/smoke-state/$1.json"; [ -f "$f" ] && json "$2" < "$f" || echo ""; }
errors() { herdr-app status | json '"\n".join(d.get("errors") or [])'; }
same() { [ "$2" = "$3" ] && ok "$1" || bad "$1: got '$2', expected '$3'"; }
# Wait (up to 8 s) for a mod's state file to hold a value.
expect() { # expect <what> <state file> <python expression over d> <expected>
  i=0; v=$(state "$2" "$3")
  while [ "$v" != "$4" ] && [ $i -lt 16 ]; do sleep 0.5; i=$((i + 1)); v=$(state "$2" "$3"); done
  same "$1" "$v" "$4"
}
noerr() { e=$(errors | grep -vxF -f "$out/before.txt" || true); [ -z "$e" ] && ok "$1" || bad "$1: $e"; herdr-app shot "$out/$2.png" >/dev/null 2>&1; }
herdr-app status >/dev/null 2>&1 || { echo "Herdr isn't running"; exit 2; }

echo "Mods"
for m in summit-viewer summit-files summit-spaces summit-spaces-menu summit-tabs summit-git summit-find-in-files summit-go-to-file summit-file-link; do
  r=$(herdr-app check "$home/mods/$m" 2>&1 | grep -v '^WARN' | tail -1)
  case $r in "check passed"*) ok "$m" ;; *) bad "$m: $r" ;; esac
done

# The test workspace: known files, one committed change waiting.
fx=$(mktemp -d "${TMPDIR:-/tmp}/herdr-fixture.XXXXXX"); fx=$(cd "$fx" && pwd -P)
mkdir -p "$fx/src/app" "$fx/docs/deep/nested/inner"
printf '# Fixture\nA needle in the readme.\n' > "$fx/README.md"
printf 'export const needle = 1; // needle\n' > "$fx/src/app/chat-composer.component.ts"
printf 'Nothing to see.\n' > "$fx/docs/guide.md"
printf 'deep\n' > "$fx/docs/deep/nested/inner/file-deep.md"
mkdir -p "$fx/.vault"; printf 'A needle in the vault.\n' > "$fx/.vault/secret-notes.md"
git -C "$fx" init -q && git -C "$fx" add -A && git -C "$fx" -c user.name=smoke -c user.email=smoke@localhost commit -qm fixture
printf '# Fixture\nA needle in the readme, changed.\n' > "$fx/README.md"

errors > "$out/before.txt"
mine=$(herdr-app status | json 'd["space"]')
echo "App (test workspace $fx)"
space=$(herdr-app do space.new --name smoke-test --folder "$fx" | json 'd["space"]')
# Since herdr-core 0.1.23 a new space's terminal starts in the background and the space may not
# get the focus: select it, and wait until its terminal pane has it.
herdr-app do space.select --id "$space" >/dev/null
i=0; while [ "$(herdr-app status | json "d.get('space') == '$space' and bool(d.get('focused_pane'))")" != True ] && [ $i -lt 20 ]; do
  sleep 0.5; i=$((i + 1)); herdr-app do space.select --id "$space" >/dev/null
done
sleep 1
term_pane=$(herdr-app status | json 'd["focused_pane"]'); tab=$(herdr-app status | json 'd["tab"]')
herdr-app do layout.select --stack panel-body --child files >/dev/null; herdr-app do layout.show --id panel >/dev/null
sleep 1
expect "Files shows the test workspace" summit-files 'd.get("cwd") or ""' "$fx"

viewer() { # viewer <file|diff> <path> [find]: a viewer pane beside the workspace's terminal
  props=$(python3 -I -c '
import json, sys
kind, tab, root, path = sys.argv[1:5]
p = {"diff": {"root": root, "on": None, "path": path, "title": "Uncommitted", "live": True, "untracked": False,
      "args": ["--no-optional-locks", "diff", "--no-color", "--no-ext-diff", "HEAD", "--", path]}} if kind == "diff" else {"file": f"{root}/{path}", "on": None}
if len(sys.argv) > 5: p["find"] = sys.argv[5]
p["tab"] = tab
print(json.dumps(p))' "$1" "$tab" "$fx" "$2" ${3+"$3"})
  herdr-app do pane.split --pane "$term_pane" --direction right --mod summit-viewer --props "$props" | json 'd.get("pane","")'
}
p=$(viewer file src/app/chat-composer.component.ts needle); sleep 2.5; noerr "viewer: code file with find" viewer-code; herdr-app do pane.close --pane "$p" >/dev/null
p=$(viewer file README.md needle); sleep 2.5; noerr "viewer: markdown with find" viewer-markdown; herdr-app do pane.close --pane "$p" >/dev/null
p=$(viewer diff README.md); sleep 2.5; noerr "viewer: diff of the uncommitted README" viewer-diff; herdr-app do pane.close --pane "$p" >/dev/null

p=$(viewer file docs/deep/nested/inner/file-deep.md); sleep 3
if [ "$(shared 'd.get("summit-viewer.follow") is True')" = True ]; then
  expect "Follow: Files selects a file three folders deep" reveal 'd.get("file","")' "$fx/docs/deep/nested/inner/file-deep.md"
else echo "  - Follow is off: skipped"; fi
noerr "viewer: nested file" files-reveal
# The viewer keeps the keyboard; switching away and back moves Files along each time.
herdr-app do space.select --id "$mine" >/dev/null; sleep 2
expect "space switch with the viewer focused: Files leaves the test workspace" summit-files "'left' if d.get('cwd') and d.get('cwd') != '$fx' else d.get('cwd')" left
herdr-app do space.select --id "$space" >/dev/null; sleep 2
expect "and back: Files shows the test workspace" summit-files 'd.get("cwd") or ""' "$fx"
herdr-app do pane.close --pane "$p" >/dev/null; herdr-app do pane.focus --pane "$term_pane" >/dev/null; sleep 1

search() { # search <mod> <query> <expected matches> [hidden]: types the query, checks matches and rows drawn
  python3 -I -c 'import json,sys,time; print(json.dumps({"query": sys.argv[1], "hidden": sys.argv[2] == "hidden", "at": int(time.time()*1000)}))' "$2" "${4:-}" > "$home/data/smoke/$1.json"
  herdr-app do mod.open --name "$1" >/dev/null; sleep 4
  expect "$1: \"$2\" finds $3 and draws them${4:+ (hidden files included)}" "$1" "f\"{d.get('query')} {d.get('count')} {d.get('drawn')}\"" "$2 $3 $3"
  noerr "$1 without errors" "$1"
  herdr-app do mod.open --name "$1" >/dev/null; sleep 1   # mod.open toggles: this closes it
  [ "$(herdr-app status | json "'$1' in (d.get('overlays') or [])")" = False ] && ok "$1 closes" || bad "$1 stayed open"
}
search summit-go-to-file ccc 1          # word starts: chat-composer.component.ts only
search summit-go-to-file deep 1         # name starts: file-deep.md
search summit-go-to-file secret 0       # .vault/ is hidden: left out by default
search summit-go-to-file secret 1 hidden  # and found with Include hidden files
search summit-find-in-files needle 2    # lines: README.md and the component (two on one line), not .vault/'s
search summit-find-in-files needle 3 hidden  # .vault/secret-notes.md too

herdr-app do space.close --id "$space" --confirmed true >/dev/null; sleep 1
herdr-app do space.select --id "$mine" >/dev/null
rm -rf "$fx" "$home/data/smoke" "$home/data/smoke-state"
[ "$(herdr-app ls | json "any(s['id'] == '$space' for s in d['spaces'])")" = False ] && ok "test workspace removed" || bad "test workspace still open"
[ "$(herdr-app status | json 'len(d.get("overlays") or [])')" = 0 ] && ok "no windows left open" || bad "windows left open"
echo
[ $fail = 0 ] && echo "All passed. Screenshots: $out" || echo "FAILED. Screenshots: $out"
exit $fail
