# Go to File's matching, run by the dialog on each pause in typing: Herdr's own JS engine is too
# slow (and cut off) for a repo of tens of thousands of files. Passed to `python3 -I -c` as text,
# so it also runs on a space's other machine.
#   match.py list <root>                          lists the repo's files once, into a temp file
#   match.py find <root | -> <query> [limit] [recent JSON] [hidden]   (root "-": paths on stdin, for tests)
# Hidden files and folders (a name starting with ".") are left out, unless hidden is "1".
# Prints JSON: { total, count, rows: [{ path, marks }], recent: [paths that still exist] }; marks are
# the matched [start, end) ranges in the path, for the highlight.
# Ranking: name starts, name contains, name by word starts (as IntelliJ: each letter starts a
# word or follows the previous match: "gtfm" is summit-go-to-file/main), path contains, path by words.
import hashlib, json, os, subprocess, sys, tempfile

def cache_of(root):
    return os.path.join(tempfile.gettempdir(), "herdr-go-to-file-" + hashlib.sha1(root.encode()).hexdigest()[:16] + ".list")

def files_in(root):
    try:
        out = subprocess.run(["git", "--no-optional-locks", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                             cwd=root, capture_output=True, timeout=20)
        if out.returncode == 0:
            return [p for p in out.stdout.decode("utf-8", "replace").split("\0") if p]
    except Exception:
        pass
    found = []
    for d, dirs, names in os.walk(root):
        dirs[:] = [x for x in dirs if x not in (".git", "node_modules")]
        rel = os.path.relpath(d, root)
        found += [n if rel == "." else f"{rel}/{n}" for n in names]
        if len(found) > 100000:
            break
    return found

def starts(text):
    out = []
    for k, c in enumerate(text):
        p = text[k - 1] if k else ""
        if (k == 0 or p in "-_./ " or (c.isupper() and p.islower()) or (c.isdigit() and not p.isdigit())):
            out.append(k)
    return out

def by_words(lower, ws, q):
    # The positions of q's letters, or None: each letter follows the one before it or starts a later word.
    failed = set()
    def go(i, prev):
        if i == len(q):
            return []
        if (i, prev) in failed:
            return None
        if prev >= 0 and prev + 1 < len(lower) and lower[prev + 1] == q[i]:
            rest = go(i + 1, prev + 1)
            if rest is not None:
                return [prev + 1] + rest
        first = 0 if prev < 0 else prev + 2
        for k in ws:
            if k >= first and lower[k] == q[i]:
                rest = go(i + 1, k)
                if rest is not None:
                    return [k] + rest
        failed.add((i, prev))
        return None
    return go(0, -1)

def ranges(at, by=0):
    # Positions, as [start, end) ranges of neighbouring letters, moved by `by`.
    out = []
    for k in at:
        if out and out[-1][1] == k + by:
            out[-1][1] += 1
        else:
            out.append([k + by, k + by + 1])
    return out

def score(path, q):
    # (score, marks): marks are the matched [start, end) ranges in the path, for the highlight.
    name = path.rsplit("/", 1)[-1]
    lname, lfull, off = name.lower(), path.lower(), len(path) - len(name)
    if lname.startswith(q):
        return 5000 - len(lname), [[off, off + len(q)]]
    i = lname.find(q)
    if i >= 0:
        return 4000 - len(lname) - i, [[off + i, off + i + len(q)]]
    # Cheap test first: every letter, in order, somewhere.
    k = 0
    for c in lfull:
        if k < len(q) and c == q[k]:
            k += 1
    if k < len(q):
        return None
    at = by_words(lname, starts(name), q)
    if at is not None:
        return 3000 - len(lname), ranges(at, off)
    # The last time the path holds the text: the folder nearest the file.
    i = lfull.rfind(q)
    if i >= 0:
        return 2000 - len(lfull), [[i, i + len(q)]]
    at = by_words(lfull, starts(path), q) if len(q) > 1 else None
    if at is not None:
        return 1000 - len(lfull), ranges(at)
    return None

def main():
    mode, root = sys.argv[1], sys.argv[2]
    if mode == "list":
        files = files_in(root)
        with open(cache_of(root), "w", encoding="utf-8") as f:
            f.write("\n".join(files))
        print(json.dumps({"total": len(files)}))
        return
    q = sys.argv[3].strip().lower()
    limit = int(sys.argv[4]) if len(sys.argv) > 4 else 60
    recent = json.loads(sys.argv[5]) if len(sys.argv) > 5 else []
    hidden = len(sys.argv) > 6 and sys.argv[6] == "1"
    if root == "-":
        files = [l for l in sys.stdin.read().split("\n") if l]
    else:
        try:
            with open(cache_of(root), encoding="utf-8") as f:
                files = [l for l in f.read().split("\n") if l]
        except OSError:
            files = files_in(root)
    # A recently opened file stays listed while it exists, hidden or not.
    have = set(files) if recent else ()
    # Hidden files and folders (a name starting with "."), such as .claude/ or .gitignore.
    if not hidden:
        files = [p for p in files if not any(part.startswith(".") for part in p.split("/"))]
    rows = []
    if q:
        for p in files:
            m = score(p, q)
            if m:
                rows.append((-m[0], p, m[1]))
        rows.sort()
    print(json.dumps({"total": len(files), "count": len(rows),
                      "rows": [{"path": p, "marks": m} for _, p, m in rows[:limit]],
                      "recent": [p for p in recent if p in have]}))

main()
