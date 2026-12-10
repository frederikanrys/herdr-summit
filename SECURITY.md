# Security

Herdr mods are trusted code: they run with your rights, can run programs and can reach the network. This page says what Summit's mods do with that, so you can judge them before installing. Each package's `RECIPE.md` has the full list, and the installing agent tells you before it copies anything.

## What each package runs

| Package | Programs | Files outside its folder | Network |
|---|---|---|---|
| summit-viewer | `git`, `find`, `sh`, `mkdir`, `open`, `hc read`; `summit-open` also `python3` and `herdr-app` | reads the files you open; writes the files you edit, unsaved copies and image links under the Herdr home's `data/` | none; links in a page open in your browser |
| summit-files | `sh`, `git`, `open`, `pbcopy`, `trash` | changes files in the shown folder only when you ask (paste, move, rename, delete, trash, restore, add to `.gitignore`); reads and removes requests in `data/open/` | none |
| summit-git | `git`, `find`, `env` | changes your repos only through the Git actions you pick | Fetch, Pull and Push reach your repos' own remotes, never prompting for a login; no web requests |
| summit-spaces | `git` in each space's folder; `hc machine ls` every 15 s; `hc machine rm` / `add` only when you click Connect | watches local repos' git folders | none |
| summit-tabs | none | none | none |
| summit-go-to-file | `git`, `python3`, `open`, `sh`, `rm` | writes a file list to the system's temp folder | none |
| summit-find-in-files | `sh` with `git grep` or `grep` | reads the files it searches | none |

Every mod also has a test hook that reads and writes files under the Herdr home's `data/smoke/` and `data/smoke-state/`. It does nothing unless a marker file `data/smoke/<mod>.on` exists, which only Summit's own test harness creates.

## Reporting a problem

Please don't open a public issue for a security problem. Use GitHub's private vulnerability reporting on this repository (Security → Report a vulnerability).
