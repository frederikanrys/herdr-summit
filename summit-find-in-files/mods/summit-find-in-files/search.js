// Find in Files' text logic and search script, with no Herdr imports so tests/ can run them with node.

// The search, as an sh script: sh -c <script> find <folder> <text> <match case 1|0> <hidden 1|0>.
// In a repo, git grep (tracked and untracked files, not ignored ones); elsewhere grep -r. Hidden
// files and folders (.claude/, .vault/, .gitignore…) are left out unless hidden is 1; .git never
// is searched. macOS grep's --exclude-dir='.*' also leaves out ".", the folder it starts in, so without
// hidden files grep starts from `*` (the shell leaves hidden names out of it). Prints GIT or GREP, then at most `limit + 1` matching lines;
// a search that fails (status above 1) adds a line FAILED and leaves git's or grep's message on stderr.
export function searchScript(limit) {
  return `cd "$1" || exit 2
{ if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo GIT
  if [ "$4" = 1 ]; then
    git --no-optional-locks grep -n --column -I --untracked --exclude-standard $([ "$3" = 1 ] || echo -i) -F -e "$2" -- .
  else
    git --no-optional-locks grep -n --column -I --untracked --exclude-standard $([ "$3" = 1 ] || echo -i) -F -e "$2" -- . ':(exclude,glob)**/.*/**' ':(exclude,glob)**/.*'
  fi
else
  echo GREP
  if [ "$4" = 1 ]; then
    grep -rIn $([ "$3" = 1 ] || echo -i) -F --exclude-dir=.git --exclude-dir=node_modules -e "$2" .
  else
    [ -n "$(ls)" ] && grep -rIn $([ "$3" = 1 ] || echo -i) -F --exclude-dir='.*' --exclude='.*' --exclude-dir=node_modules -e "$2" -- *
  fi
fi; s=$?; [ "$s" -gt 1 ] && echo FAILED; } | head -n ${limit + 1}`;
}

// Where the query occurs in `text`, as [start, end) pairs.
export function spans(text, query, matchCase) {
  if (!query) return [];
  const hay = matchCase ? text : text.toLowerCase(), needle = matchCase ? query : query.toLowerCase();
  const out = [];
  for (let i = hay.indexOf(needle); i >= 0 && out.length < 50; i = hay.indexOf(needle, i + needle.length)) out.push([i, i + needle.length]);
  return out;
}

// The search script's output as matches: a first line GIT (git grep: path:line:column:text) or
// GREP (grep -rn: ./path:line:text), then one line per match.
export function parseResults(stdout) {
  const lines = stdout.split("\n");
  const git = lines.shift() === "GIT";
  const out = [];
  for (const l of lines) {
    const m = git ? /^(.+?):(\d+):(\d+):(.*)$/.exec(l) : /^(.+?):(\d+):(.*)$/.exec(l);
    if (!m) continue;
    out.push({ path: m[1].replace(/^\.\//, ""), line: +m[2], text: git ? m[4] : m[3] });
  }
  return out;
}
