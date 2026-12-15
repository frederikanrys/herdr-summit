// Where a package's version is written, read and changed in one place: its CHANGELOG (the newest
// "## X.Y.Z - date" is the version), its mods' mod.json and its README ("Version X.Y.Z."), and for
// Summit its RECIPE ("Summit X.Y.Z needs each package…"). Used by harness/tests/versions.test.mjs,
// harness/bump and harness/release.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

// SUMMIT_REPO points at another copy of the repo (the tests bump a copy, never the clone).
const repo = process.env.SUMMIT_REPO ? pathToFileURL(`${process.env.SUMMIT_REPO.replace(/\/$/, "")}/`) : new URL("../", import.meta.url);
export const read = (path) => readFileSync(new URL(path, repo), "utf8");
const write = (path, text) => writeFileSync(new URL(path, repo), text);
const has = (path) => existsSync(new URL(path, repo));

// The package folders, as harness/test finds them: a summit* folder with mods/ or layouts/.
export function packages() {
  return readdirSync(repo, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith("summit") && (has(`${d.name}/mods`) || has(`${d.name}/layouts`)))
    .map((d) => d.name).sort();
}

// The CHANGELOG's entries: "## Unreleased" (null if there is none) and "## X.Y.Z - YYYY-MM-DD", in
// file order, each with its text up to the next heading.
export function changelog(p) {
  const text = read(`${p}/CHANGELOG.md`);
  const heads = [...text.matchAll(/^## (.+)$/gm)];
  const entries = heads.map((m, k) => ({
    head: m[1].trim(), first: k === 0,
    body: text.slice(m.index + m[0].length, k + 1 < heads.length ? heads[k + 1].index : text.length).trim(),
  }));
  const unreleased = entries.find((e) => /^unreleased$/i.test(e.head)) ?? null;
  const versions = entries.filter((e) => e !== unreleased).map((e) => {
    const m = e.head.match(/^(\S+)(?: - (\S+))?$/);
    return { version: m?.[1] ?? e.head, date: m?.[2] ?? null, body: e.body };
  });
  return { text, unreleased, versions };
}

export const versionOf = (p) => changelog(p).versions[0]?.version ?? null;

// The version in each of the package's mods' mod.json, by mod name.
export function modVersions(p) {
  if (!has(`${p}/mods`)) return {};
  const out = {};
  for (const d of readdirSync(new URL(`${p}/mods/`, repo), { withFileTypes: true })) {
    if (d.isDirectory() && has(`${p}/mods/${d.name}/mod.json`)) out[d.name] = JSON.parse(read(`${p}/mods/${d.name}/mod.json`)).version ?? null;
  }
  return out;
}

export const readmeVersion = (p) => read(`${p}/README.md`).match(/\bVersion (\d+\.\d+\.\d+)\./)?.[1] ?? null;

// The name a person sees: the README's title ("Summit Viewer"); Summit's README is a guide, so "Summit".
export const title = (p) => (p === "summit" ? "Summit" : read(`${p}/README.md`).match(/^# (.+)$/m)?.[1].trim() ?? p);

export const tagOf = (p, version = versionOf(p)) => `${p}-v${version}`;

// A release's text: the Herdr it was tested on, the changelog entry, and how to update.
export function releaseNotes(p, version = versionOf(p)) {
  const { text, versions } = changelog(p);
  const entry = versions.find((v) => v.version === version);
  if (!entry) throw new Error(`${p}: no "## ${version}" in CHANGELOG.md`);
  // The entry's own "Tested on Herdr X." (CONTRIBUTING.md, Releasing), else the CHANGELOG's header line.
  const tested = /Tested on Herdr/.test(entry.body) ? null : text.match(/Tested on Herdr (\d+(?:\.\d+)+)/)?.[1];
  const update = p === "summit"
    ? "Update: ask your Herdr agent \"Update Summit from https://github.com/frederikanrys/herdr-summit/tree/main/summit\"."
    : `Update: ask your Herdr agent "Update Summit from https://github.com/frederikanrys/herdr-summit/tree/main/summit", or for the ${title(p).replace(/^Summit /, "")} alone "Add the Herdr mod at https://github.com/frederikanrys/herdr-summit/tree/main/${p}".`;
  return [tested ? `Tested on Herdr ${tested}.` : null, entry.body, update].filter(Boolean).join("\n\n") + "\n";
}

// The next version: "patch", "minor", "major" or an explicit X.Y.Z (higher than now).
export function nextVersion(now, kind) {
  const [a, b, c] = now.split(".").map(Number);
  if (kind === "patch") return `${a}.${b}.${c + 1}`;
  if (kind === "minor") return `${a}.${b + 1}.0`;
  if (kind === "major") return `${a + 1}.0.0`;
  if (/^\d+\.\d+\.\d+$/.test(kind)) {
    const [x, y, z] = kind.split(".").map(Number);
    if (x > a || (x === a && (y > b || (y === b && z > c)))) return kind;
    throw new Error(`${kind} isn't newer than ${now}`);
  }
  throw new Error(`"${kind}": give patch, minor, major or X.Y.Z`);
}

// Releases what's under "## Unreleased": the CHANGELOG heading gets the version and date, and the
// version is written into the mods' mod.json, the README and (Summit) the RECIPE. Returns the files changed.
export function bump(p, kind, date = new Date().toISOString().slice(0, 10)) {
  const now = versionOf(p), next = nextVersion(now, kind), log = changelog(p), changed = [];
  if (!log.unreleased || !log.unreleased.body) throw new Error(`${p}: nothing under "## Unreleased" in CHANGELOG.md to release`);
  write(`${p}/CHANGELOG.md`, log.text.replace(/^## Unreleased$/im, `## ${next} - ${date}`)); changed.push(`${p}/CHANGELOG.md`);
  for (const mod of Object.keys(modVersions(p))) {
    const path = `${p}/mods/${mod}/mod.json`, text = read(path);
    write(path, text.replace(/("version"\s*:\s*")[^"]*(")/, `$1${next}$2`)); changed.push(path);
  }
  const readme = read(`${p}/README.md`);
  if (/\bVersion \d+\.\d+\.\d+\./.test(readme)) { write(`${p}/README.md`, readme.replace(/\bVersion \d+\.\d+\.\d+\./, `Version ${next}.`)); changed.push(`${p}/README.md`); }
  if (p === "summit") {
    write("summit/RECIPE.md", read("summit/RECIPE.md").replace(/Summit \d+\.\d+\.\d+ needs each package/, `Summit ${next} needs each package`));
    changed.push("summit/RECIPE.md");
  }
  return { version: next, changed };
}
