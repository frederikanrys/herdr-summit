# harness/live/lib.sh: a private Herdr for a package's live tests. Source it from a test script
# (bash), then call `start_herdr <package…>`; everything is removed when the script exits.
#
#   . "$(dirname "$0")/../../harness/live/lib.sh"
#   start_herdr summit-viewer               # these packages synced into a fresh, private home
#   step "opening a file"; …; expect "what" '<python expr over d>' "<expected>" <state file>
#   finish                                  # prints the result and exits 1 on any failure
#
# The person's own Herdr is never touched: the private app has its own home (HERDR_APP_HOME), its
# own core session (HC_SESSION) and XDG folders, every inherited HERDR_*/HC_* variable is cleared,
# it starts in the background (open -g -n) and is ended with a signal. Updates, telemetry and sounds
# are off; the welcome and "Updated" screens are skipped by seeding the home. After gitview's
# herdr-app/e2e/lib.sh (github.com/ChmaraX/herdr-gitview).
set -u
LIVE_REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
LIVE_FAILS=0
LIVE_BASE=""
LIVE_PID=""
ART=${ART:-${TMPDIR:-/tmp}/summit-live}

ok() { printf '  \342\234\224 %s\n' "$1"; }
bad() { printf '  \342\234\226 %s\n' "$1"; LIVE_FAILS=$((LIVE_FAILS + 1)); }
step() { printf '%s\n' "$*"; }
json() { python3 -I -c 'import json,sys; d=json.load(sys.stdin); print(eval(sys.argv[1]))' "$1"; }
same() { [ "$2" = "$3" ] && ok "$1" || bad "$1: got '$2', expected '$3'"; }

# What a mod wrote to data/smoke-state/<name>.json in the private home (its test hook), read with
# a python expression over d; "" when it isn't there.
state() { local f="$HERDR_APP_HOME/data/smoke-state/$1.json"; [ -f "$f" ] && json "$2" < "$f" || echo ""; }
# Waits (up to 8 s) for a state file to hold a value: expect <what> <state file> <expr> <expected>.
# Makes the window draw while it waits: in the background macOS may not draw it, and mods write
# what they drew from the frame that draws it.
expect() {
  local i=0 v; v=$(state "$2" "$3")
  while [ "$v" != "$4" ] && [ $i -lt 16 ]; do draw; sleep 0.5; i=$((i + 1)); v=$(state "$2" "$3"); done
  same "$1" "$v" "$4"
}
# The private app's errors from files and mods, one per line.
errors() { herdr-app status | json '"\n".join(d.get("errors") or [])'; }
# Fails when the app reports an error it didn't have at start_herdr; saves a screenshot <name>.png.
noerr() {
  shot "$2"
  local now; now=$(errors)
  [ "$now" = "$LIVE_ERRORS" ] && ok "$1" || bad "$1: $(printf '%s\n' "$now" | grep -vxF "$LIVE_ERRORS" | head -3)"
}
# Whether a mod's overlay is open; opens or closes it (mod.open toggles) and waits until it is.
overlay_open() { [ "$(herdr-app status | json "'$1' in (d.get('overlays') or [])")" = True ]; }
open_mod() {
  local i=0; overlay_open "$1" || herdr-app do mod.open --name "$1" >/dev/null
  while ! overlay_open "$1" && [ $i -lt 20 ]; do sleep 0.25; i=$((i + 1)); done
}
close_mod() {
  local i=0; overlay_open "$1" && herdr-app do mod.open --name "$1" >/dev/null
  while overlay_open "$1" && [ $i -lt 20 ]; do sleep 0.25; i=$((i + 1)); done
}
# A screenshot of the private window (its last frame; taking it also makes the app draw).
shot() { herdr-app shot "$ART/$1.png" >/dev/null 2>&1 || true; }
# Makes the private window draw a frame (by taking a screenshot nobody keeps).
draw() { herdr-app shot "$LIVE_BASE/draw.png" >/dev/null 2>&1 || true; }

start_herdr() {
  local app bundle real
  for v in $(env | grep -oE '^(HERDR_[A-Z_]+|HC_[A-Z_]+)=' | tr -d =); do unset "$v"; done
  # Short: the core's socket lives under XDG_STATE_HOME, and macOS allows 103 bytes for its path.
  LIVE_BASE=$(mktemp -d /tmp/sl.XXXX)
  export HERDR_APP_HOME="$LIVE_BASE/home" HC_SESSION="sl$$"
  export XDG_STATE_HOME="$LIVE_BASE/state" XDG_CONFIG_HOME="$LIVE_BASE/config" XDG_DATA_HOME="$LIVE_BASE/data"
  export HERDR_APP_NO_SOUND=1 HERDR_TELEMETRY=0 DO_NOT_TRACK=1 HERDR_RELEASES_URL=http://127.0.0.1:9
  export PATH="$HOME/.local/bin:/opt/homebrew/bin:$PATH"
  mkdir -p "$HERDR_APP_HOME" "$XDG_STATE_HOME" "$XDG_CONFIG_HOME" "$XDG_DATA_HOME" "$ART"
  rm -f "$ART"/*.png
  trap stop_herdr EXIT
  trap 'exit 130' INT TERM

  # A home that starts straight on Herdr's own layout, with the packages under test in it.
  printf '{"frame.welcomed": "finished", "layout": "main"%s}\n' "${LIVE_SHARED:+, $LIVE_SHARED}" > "$HERDR_APP_HOME/shared.json"
  printf '{"zoom": 1, "sounds": {"enabled": false}}\n' > "$HERDR_APP_HOME/settings.json"
  printf '{"state": "windowed", "bounds": [%s]}\n' "${LIVE_BOUNDS:-60, 60, 1280, 820}" > "$HERDR_APP_HOME/window.json"
  # LIVE_HOME=1: the private Herdr's home is LIVE_BASE, so folders show as ~/lighthouse, not /private/tmp/...
  [ -n "${LIVE_HOME:-}" ] && export HOME="$(cd "$LIVE_BASE" && pwd -P)"
  app=$(command -v herdr-app) || { echo "live: no herdr-app" >&2; exit 1; }
  real=$(python3 -I -c 'import os,sys; print(os.path.realpath(sys.argv[1]))' "$app")
  bundle=${real%/Contents/MacOS/*}
  printf '{"last_run": "%s", "presented": []}\n' "$(plutil -extract CFBundleShortVersionString raw "$bundle/Contents/Info.plist" 2>/dev/null)" > "$HERDR_APP_HOME/update-notes.json"
  # Every mod under test with its test hooks on (data/smoke/<mod>.on, not empty): they take requests
  # from scripts and write what they show to data/smoke-state/. Outside a test they don't.
  mkdir -p "$HERDR_APP_HOME/data/smoke"
  for p in "$@"; do for m in "$LIVE_REPO/$p"/mods/*/; do [ -d "$m" ] && echo on > "$HERDR_APP_HOME/data/smoke/$(basename "$m").on"; done; done
  sh "$LIVE_REPO/harness/sync" "$@" >/dev/null || exit 1

  hc server start >/dev/null 2>&1
  # In the background, with this environment passed variable by variable (LaunchServices would
  # otherwise give it launchd's), so the person's frontmost app stays frontmost.
  local envs=() kv p
  while IFS= read -r -d '' kv; do
    case "${kv%%=*}" in _|PWD|OLDPWD|SHLVL|TERM_SESSION_ID|__CF*|XPC_*) continue ;; esac
    envs+=(--env "$kv")
  done < <(env -0)
  # macOS draws a window only while part of it is uncovered, and a window that never drew its first
  # frame doesn't answer. In the background behind a full-screen window it never does: then it's
  # started again in the foreground (it comes to the front once). LIVE_FOREGROUND=1 starts it so.
  if [ -z "${LIVE_FOREGROUND:-}" ]; then
    open -g -n -a "$bundle" --stdout "$LIVE_BASE/app.log" --stderr "$LIVE_BASE/app.log" "${envs[@]}"
    for _ in $(seq 1 50); do
      for p in $(pgrep -f "$real"); do
        ps eww -o command= -p "$p" 2>/dev/null | grep -qF "HERDR_APP_HOME=$HERDR_APP_HOME " && LIVE_PID=$p
      done
      [ -n "$LIVE_PID" ] && break; sleep 0.2
    done
    [ -n "$LIVE_PID" ] || { echo "live: the private Herdr didn't start" >&2; exit 1; }
    if ! answers 15; then
      echo "live: the private window is covered and doesn't draw; starting it in the foreground instead"
      kill "$LIVE_PID" 2>/dev/null; for _ in $(seq 1 25); do kill -0 "$LIVE_PID" 2>/dev/null || break; sleep 0.2; done
      LIVE_PID=""
    fi
  fi
  if [ -z "$LIVE_PID" ]; then
    "$real" >>"$LIVE_BASE/app.log" 2>&1 &
    LIVE_PID=$!
    answers 30 || { echo "live: the private Herdr doesn't answer" >&2; exit 1; }
  fi
  LIVE_ERRORS=$(errors)
  echo "private Herdr: pid $LIVE_PID, home $HERDR_APP_HOME, packages: $*"
}

# Whether the private window answers within <seconds> (`herdr-app status` without an error).
answers() {
  local i=0 n=$(($1 * 2))
  while [ $i -lt $n ]; do
    herdr-app status 2>/dev/null | grep -q '"layout"' && return 0
    sleep 0.5; i=$((i + 1))
  done
  return 1
}

# A test workspace: a git repo in a temporary folder with the given files (path=content …),
# committed; prints its path. Removed with the private home.
workspace() {
  local fx="$LIVE_BASE/workspace" kv
  mkdir -p "$fx"
  for kv in "$@"; do mkdir -p "$fx/$(dirname "${kv%%=*}")"; printf '%b' "${kv#*=}" > "$fx/${kv%%=*}"; done
  git -C "$fx" init -q && git -C "$fx" add -A && git -C "$fx" -c user.name=live -c user.email=live@localhost commit -qm workspace
  (cd "$fx" && pwd -P)
}

# A space on the workspace, selected and with its terminal focused (since herdr-core 0.1.23 a new
# space may not get the focus by itself). Sets SPACE, TAB and TERM_PANE.
open_space() {
  SPACE=$(herdr-app do space.new --name live --folder "$1" | json 'd["space"]')
  local i=0
  herdr-app do space.select --id "$SPACE" >/dev/null
  while [ "$(herdr-app status | json "d.get('space') == '$SPACE' and bool(d.get('focused_pane'))")" != True ] && [ $i -lt 20 ]; do
    sleep 0.5; i=$((i + 1)); herdr-app do space.select --id "$SPACE" >/dev/null
  done
  TERM_PANE=$(herdr-app status | json 'd["focused_pane"]'); TAB=$(herdr-app status | json 'd["tab"]')
}

stop_herdr() {
  set +e
  if [ -n "$LIVE_PID" ] && kill "$LIVE_PID" 2>/dev/null; then
    for _ in $(seq 1 25); do kill -0 "$LIVE_PID" 2>/dev/null || break; sleep 0.2; done
  fi
  for t in $(hc ls --json 2>/dev/null | python3 -I -c 'import json,sys; print(" ".join(t["address"] for t in json.load(sys.stdin)["terminals"] if "/" not in t["address"]))' 2>/dev/null); do
    hc kill "$t" >/dev/null 2>&1
  done
  hc server stop >/dev/null 2>&1
  # A stopped core's holder keeps running: end this run's own (they carry its state folder).
  for p in $(pgrep -f '(hc|herdr-core) (serve|hold)'); do
    ps eww -o command= -p "$p" 2>/dev/null | grep -q "XDG_STATE_HOME=$LIVE_BASE/state " && kill "$p"
  done
  [ -n "$LIVE_BASE" ] && cp "$LIVE_BASE/app.log" "$ART/app.log" 2>/dev/null
  [ -n "$LIVE_BASE" ] && rm -rf "$LIVE_BASE"
}

finish() {
  echo
  [ "$LIVE_FAILS" = 0 ] && { echo "All passed. Screenshots: $ART"; exit 0; }
  echo "FAILED ($LIVE_FAILS). Screenshots and the app's log: $ART"; exit 1
}
