# harness/demo.sh: the demo project and the helpers that drive Summit through its test hooks, for
# harness/pictures and harness/promo. Source it after live/lib.sh and start_herdr. The helpers use
# what the caller sets: fx (the demo folder), TERM_PANE (the terminal's pane) and VIEWER.

# The demo project: a small status-page app with a few weeks of history, two branches and a tag.
demo() {
  local d=$LIVE_BASE/lighthouse
  mkdir -p "$d" && cd "$d" || exit 1
  git init -q -b main; git config user.name "Demo"; git config user.email demo@example.com; git config commit.gpgsign false
  commit() { GIT_AUTHOR_DATE="$1" GIT_COMMITTER_DATE="$1" git commit -qam "$2" 2>/dev/null || GIT_AUTHOR_DATE="$1" GIT_COMMITTER_DATE="$1" git commit -qm "$2"; }
  mkdir -p src/app src/api docs/deploy tests .github/workflows
  cat > README.md <<'MD'
# Lighthouse

A small status page for your services: each one checked every minute, its history kept for a week.

## Run it

```sh
npm install
npm run dev
```

## What it shows

- **Services** with their last check and response time
- **Incidents**, open and resolved
- A **badge** to put in your own README

See [docs/architecture.md](docs/architecture.md) for how the checks run.
MD
  printf '{\n  "name": "lighthouse",\n  "version": "0.2.0",\n  "scripts": { "dev": "vite", "test": "vitest" }\n}\n' > package.json
  printf 'export const config = { interval: 60, keep: 7 };\n' > src/config.ts
  git add -A; commit "2026-11-02T10:12:00" "Start the status page"
  cat > src/api/health.ts <<'TS'
export interface Check { service: string; ok: boolean; ms: number; at: Date }

// Asks one service whether it's up, and how long it took to say so.
export async function check(service: string, url: string): Promise<Check> {
  const start = Date.now();
  const response = await fetch(url, { method: "HEAD" });
  return { service, ok: response.ok, ms: Date.now() - start, at: new Date() };
}
TS
  printf 'import { check } from "../src/api/health";\n\ntest("a service that answers is up", async () => {\n  expect((await check("web", "https://example.com")).ok).toBe(true);\n});\n' > tests/health.test.ts
  git add -A; commit "2026-11-04T15:40:00" "Check each service's health"
  cat > src/app/status-board.component.ts <<'TS'
import { Check } from "../api/health";
import { ServiceCard } from "./service-card.component";

// The board: one card per service, the slowest first.
export class StatusBoard {
  constructor(private checks: Check[]) {}

  cards(): ServiceCard[] {
    return [...this.checks].sort((a, b) => b.ms - a.ms).map((c) => new ServiceCard(c));
  }

  get allUp(): boolean {
    return this.checks.every((c) => c.ok);
  }
}
TS
  printf 'import { Check } from "../api/health";\n\nexport class ServiceCard {\n  constructor(readonly check: Check) {}\n  get label() { return `${this.check.service} · ${this.check.ms} ms`; }\n}\n' > src/app/service-card.component.ts
  git add -A; commit "2026-11-09T09:05:00" "Show the services on a board"
  cat > docs/architecture.md <<'MD'
# Architecture

Every minute a worker checks each service with a `HEAD` request and stores the result.
The board reads the last week of checks.

| Part | Where |
|---|---|
| Checks | `src/api/health.ts` |
| Board | `src/app/status-board.component.ts` |
| Settings | `src/config.ts` |
MD
  printf '# Deploy checklist\n\n1. Tests pass\n2. Version bumped\n3. Tag pushed\n' > docs/deploy/checklist.md
  printf 'name: ci\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm test\n' > .github/workflows/ci.yml
  git add -A; commit "2026-11-12T11:30:00" "Document the architecture"
  git tag v0.1.0
  git checkout -q -b feature/dark-mode
  printf ':root { --bg: #0f172a; --fg: #e2e8f0; }\n' > src/app/theme.css
  git add -A; commit "2026-11-14T16:20:00" "Add a dark theme"
  git checkout -q main
  printf 'export const config = { interval: 30, keep: 7 };\n' > src/config.ts
  commit "2026-11-16T10:00:00" "Check every 30 seconds"
  GIT_AUTHOR_DATE="2026-11-18T14:45:00" GIT_COMMITTER_DATE="2026-11-18T14:45:00" git merge -q --no-ff feature/dark-mode -m "Merge the dark theme"
  git checkout -q -b feature/incidents
  printf 'export interface Incident { service: string; since: Date; resolved?: Date }\n' > src/api/incidents.ts
  git add -A; commit "2026-11-24T13:10:00" "Track incidents"
  git checkout -q main
  printf '# Deploy checklist\n\n1. Tests pass\n2. Version bumped\n3. Changelog written\n4. Tag pushed\n' > docs/deploy/checklist.md
  commit "2026-11-27T09:50:00" "Add the changelog to the checklist"
  git tag v0.2.0
  # Uncommitted: a change and a new file.
  python3 -I -c 'import sys; p = sys.argv[1]; s = open(p).read(); open(p, "w").write(s.replace("fetch(url, { method: \"HEAD\" });", "fetch(url, {\n    method: \"HEAD\",\n    signal: AbortSignal.timeout(5000),\n  });"))' src/api/health.ts
  printf '# Notes\n\n- Retry a failed check once before calling it down.\n' > docs/notes.md
  cd - >/dev/null || exit 1
  # The real path (/private/tmp/..., not /tmp/...): Files and the Viewer compare paths by their text.
  (cd "$d" && pwd -P | tr -d '\n')
}

# A shell with a neutral prompt: the folder's name, nothing about the person or the machine.
SHELL_ARGV='["env", "PS1=%1~ %# ", "PROMPT_EOL_MARK=", "zsh", "-f"]'
space() { herdr-app do space.new --name "$1" --folder "$2" --argv "$SHELL_ARGV" | json 'd["space"]'; }

ask() {
  printf '%s' "$2" > "$HERDR_APP_HOME/data/smoke/$1.tmp"; mv "$HERDR_APP_HOME/data/smoke/$1.tmp" "$HERDR_APP_HOME/data/smoke/$1.json"
  local i=0; while [ -e "$HERDR_APP_HOME/data/smoke/$1.json" ] && [ $i -lt 20 ]; do draw; sleep 0.25; i=$((i + 1)); done
}
open_file() { # open_file <path in the demo>: as a click in Files (the request summit-open makes)
  herdr-app do pane.focus --pane "$TERM_PANE" >/dev/null; mkdir -p "$HERDR_APP_HOME/data/open"
  python3 -I -c 'import json,sys,time; print(json.dumps({"file": sys.argv[1], "at": int(time.time()*1000)}))' "$fx/$1" > "$HERDR_APP_HOME/data/open/request.tmp"
  mv "$HERDR_APP_HOME/data/open/request.tmp" "$HERDR_APP_HOME/data/open/request.json"; sleep 2.5
}
panel() { # panel files|graph|none: the tab bar's buttons
  local now; now=$(state summit-tabs 'str(d.get("panel"))')
  case $1 in none) [ "$now" = None ] || ask summit-tabs "[{\"op\": \"panel\", \"id\": \"$now\"}]" ;; *) [ "$now" = "$1" ] || ask summit-tabs "[{\"op\": \"panel\", \"id\": \"$1\"}]" ;; esac
  sleep 1.5
}
dialog() { # dialog <mod> <query>: open on that text, left open for the picture
  python3 -I -c 'import json,sys,time; print(json.dumps({"query": sys.argv[1], "hidden": False, "at": int(time.time()*1000)}))' "$2" > "$HERDR_APP_HOME/data/smoke/$1.json"
  open_mod "$1"; sleep 2.5
}
# The Viewer pane an open made: the pane the focus moved to from the terminal (empty if none did).
viewer_pane() {
  local i=0; VIEWER=$(herdr-app status | json 'd.get("focused_pane") or ""')
  while [ "$VIEWER" = "$TERM_PANE" ] && [ $i -lt 20 ]; do draw; sleep 0.25; i=$((i + 1)); VIEWER=$(herdr-app status | json 'd.get("focused_pane") or ""'); done
  [ "$VIEWER" = "$TERM_PANE" ] && { bad "no Viewer opened"; VIEWER=""; }
}
close_viewer() { [ -n "${VIEWER:-}" ] && [ "$VIEWER" != "$TERM_PANE" ] && herdr-app do pane.close --pane "$VIEWER" >/dev/null 2>&1; VIEWER=""; sleep 0.5; }
