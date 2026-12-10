#!/usr/bin/env bash
# summit-spaces' live tests, in a private Herdr (harness/live) with only summit-spaces installed, on a
# small layout of its own (Spaces as the sidebar, the tab beside it): groups made, renamed, filled,
# reordered, closed and deleted, Herdr's order following them, and showing a space opening its group.
# A script can't right-click or drag: the group actions go through data/smoke/summit-spaces.json
# (the panel takes them when data/smoke/summit-spaces.on is there as it starts).
ART=${ART:-${TMPDIR:-/tmp}/summit-live/summit-spaces}
. "$(dirname "$0")/../../harness/live/lib.sh"

start_herdr summit-spaces
mkdir -p "$HERDR_APP_HOME/data/smoke" "$HERDR_APP_HOME/layouts"
echo on > "$HERDR_APP_HOME/data/smoke/summit-spaces.on"   # with content: an empty file reads as missing
cat > "$HERDR_APP_HOME/layouts/spaces-live.json" <<'JSON'
{ "id": "root", "type": "row", "title": "Spaces live test", "divider": { "width": 1, "color": "border" },
  "children": [
    { "id": "sidebar", "type": "block", "size": { "px": 280 }, "content": { "mod": "summit-spaces" } },
    { "id": "main", "type": "block", "content": { "tab": "active" } } ] }
JSON
herdr-app do layout.switch --name spaces-live >/dev/null
for n in alpha beta gamma; do mkdir -p "$LIVE_BASE/$n"; done
# space <name>: a space on a folder of that name; prints its id.
space() { herdr-app do space.new --name "$1" --folder "$(cd "$LIVE_BASE/$1" && pwd -P)" | json 'd["space"]'; }
alpha=$(space alpha); beta=$(space beta); gamma=$(space gamma)
herdr-app do space.select --id "$alpha" >/dev/null; sleep 1
step "Spaces"
[ "$(herdr-app status | json 'd.get("layout")')" = spaces-live ] && ok "the test layout is shown" || bad "the test layout isn't shown: $(cat "$HERDR_APP_HOME/layout.error" 2>/dev/null)"
expect "it lists the three spaces" summit-spaces '" ".join(n for n in d.get("loose", []) if n in ("alpha","beta","gamma"))' "alpha beta gamma"

# ask '<json list of ops>': what a menu or a drag would do; waits until the panel took it.
ask() {
  printf '%s' "$1" > "$HERDR_APP_HOME/data/smoke/summit-spaces.tmp"
  mv "$HERDR_APP_HOME/data/smoke/summit-spaces.tmp" "$HERDR_APP_HOME/data/smoke/summit-spaces.json"
  local i=0; while [ -e "$HERDR_APP_HOME/data/smoke/summit-spaces.json" ] && [ $i -lt 20 ]; do sleep 0.25; i=$((i + 1)); done
}
# Herdr's own order of the three test spaces (⌃1… and space.next follow it).
order() {
  local i=0 want=$1 got
  got=$(herdr-app ls | json '" ".join(s["name"] for s in d["spaces"] if s["name"] in ("alpha","beta","gamma"))')
  while [ "$got" != "$want" ] && [ $i -lt 16 ]; do draw; sleep 0.5; i=$((i + 1)); got=$(herdr-app ls | json '" ".join(s["name"] for s in d["spaces"] if s["name"] in ("alpha","beta","gamma"))'); done
  printf '%s' "$got"
}
groups() { printf '%s' "f\"{' | '.join(g['name'] + ': ' + ' '.join(g['spaces']) for g in d.get('groups', []))}\""; }

step "Groups"
ask '[{"op": "new", "name": "Work", "space": "beta"}]'
expect "New group from beta's menu: Work holds beta" summit-spaces "$(groups)" "Work: beta"
same "Herdr's order follows: the group first" "$(order "beta alpha gamma")" "beta alpha gamma"
ask '[{"op": "rename", "group": "Work", "name": "Clients"}]'
expect "Rename: Work is Clients" summit-spaces "$(groups)" "Clients: beta"
ask '[{"op": "fill", "group": "Clients", "space": "gamma"}]'
expect "gamma dragged into Clients" summit-spaces "$(groups)" "Clients: beta gamma"
same "Herdr's order: Clients' spaces, then alpha" "$(order "beta gamma alpha")" "beta gamma alpha"
ask '[{"op": "new", "name": "Later"}, {"op": "move", "group": "Later", "by": -1}, {"op": "fill", "group": "Later", "space": "alpha"}]'
expect "a second group, moved up and filled" summit-spaces "$(groups)" "Later: alpha | Clients: beta gamma"
same "Herdr's order: Later's space first now" "$(order "alpha beta gamma")" "alpha beta gamma"
noerr "two groups without errors" groups

step "Closed groups"
ask '[{"op": "fold", "group": "Clients", "folded": true}]'
expect "Clients closed" summit-spaces '[g["folded"] for g in d.get("groups", []) if g["name"] == "Clients"][0]' True
noerr "a closed group" closed
herdr-app do space.select --id "$beta" >/dev/null
expect "showing beta opens Clients" summit-spaces "f\"{d.get('shown')} {[g['folded'] for g in d.get('groups', []) if g['name'] == 'Clients'][0]}\"" "beta False"

step "Deleting a group"
ask '[{"op": "delete", "group": "Clients"}]'
expect "Delete: Clients goes" summit-spaces "$(groups)" "Later: alpha"
same "its spaces stay, in no group" "$(state summit-spaces '" ".join(n for n in d.get("loose", []) if n in ("alpha","beta","gamma"))')" "beta gamma"
noerr "after deleting a group" deleted
finish
