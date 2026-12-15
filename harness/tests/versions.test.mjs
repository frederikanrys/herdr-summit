// Each package's version is written in several places (its mods' mod.json, its README, its CHANGELOG),
// and a release tags it as <package>-v<version> (CONTRIBUTING.md, Releasing). This keeps them in step,
// so the release job (harness/release) tags what the files say.
import { test } from "node:test";
import assert from "node:assert/strict";
import { packages, versionOf, changelog, readmeVersion, modVersions, read } from "../versions.mjs";

const SEMVER = /^\d+\.\d+\.\d+$/;

test("every package has a released version in its CHANGELOG", () => {
  assert.ok(packages().length >= 8, packages().join(" "));
  for (const p of packages()) assert.match(versionOf(p) ?? "", SEMVER, p);
});

test("CHANGELOG headings: at most one Unreleased, first; then versions with a date, newest first", () => {
  for (const p of packages()) {
    const { unreleased, versions } = changelog(p);
    assert.ok(unreleased === null || unreleased.first, `${p}: "## Unreleased" must be the first heading`);
    assert.ok(versions.length > 0, `${p}: no released version`);
    for (const v of versions) assert.match(v.date ?? "", /^\d{4}-\d{2}-\d{2}$/, `${p} ${v.version}: "## X.Y.Z - YYYY-MM-DD"`);
    const order = versions.map((v) => v.version.split(".").map(Number));
    for (let i = 1; i < order.length; i++) {
      const [a, b] = [order[i - 1], order[i]];
      assert.ok(a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))),
        `${p}: ${versions[i - 1].version} must be newer than ${versions[i].version}`);
    }
  }
});

test("each mod's mod.json carries its package's version", () => {
  for (const p of packages()) {
    const mods = modVersions(p);
    for (const [mod, v] of Object.entries(mods)) assert.equal(v, versionOf(p), `${p}/mods/${mod}/mod.json`);
  }
});

test("each mod package's README says its version", () => {
  for (const p of packages().filter((p) => Object.keys(modVersions(p)).length)) {
    assert.equal(readmeVersion(p), versionOf(p), `${p}/README.md: "Version ${versionOf(p)}."`);
  }
});

test("Summit's recipe names Summit's version", () => {
  assert.match(read("summit/RECIPE.md"), new RegExp(`Summit ${versionOf("summit").replaceAll(".", "\\.")} needs each package`));
});

test("the next version: patch, minor, major, or one given that is newer", async () => {
  const { nextVersion } = await import("../versions.mjs");
  assert.equal(nextVersion("1.1.0", "patch"), "1.1.1");
  assert.equal(nextVersion("1.1.3", "minor"), "1.2.0");
  assert.equal(nextVersion("1.1.3", "major"), "2.0.0");
  assert.equal(nextVersion("1.1.3", "1.4.0"), "1.4.0");
  assert.throws(() => nextVersion("1.1.3", "1.1.3"), /isn't newer/);
  assert.throws(() => nextVersion("1.1.3", "huge"), /patch, minor, major/);
});

test("a release's notes are the changelog entry, then how to update", async () => {
  const { releaseNotes, title } = await import("../versions.mjs");
  assert.equal(title("summit-viewer"), "Summit Viewer");
  assert.equal(title("summit"), "Summit");
  const notes = releaseNotes("summit-viewer", "1.1.0");
  assert.match(notes, /^Tested on Herdr 0\.1\.20\.\n\n- Edit in the preview/);
  assert.match(notes, /for the Viewer alone "Add the Herdr mod at https:\/\/github\.com\/frederikanrys\/herdr-summit\/tree\/main\/summit-viewer"\.\n$/);
  // An entry without its own line gets the CHANGELOG's.
  assert.match(releaseNotes("summit-files", "1.0.0"), /^Tested on Herdr 0\.1\.20\.\n\n- First release/);
});

test("bump releases what's under Unreleased: CHANGELOG heading, mod.json, README, in a copy of the repo", async () => {
  const { mkdtempSync, cpSync, rmSync } = await import("node:fs");
  const { execFileSync } = await import("node:child_process");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const copy = mkdtempSync(join(tmpdir(), "summit-bump-"));
  try {
    for (const d of ["harness", "summit", "summit-tabs"]) cpSync(join(root, d), join(copy, d), { recursive: true, filter: (s) => !s.includes("node_modules") && !s.endsWith(".png") && !s.endsWith(".gif") });
    const log = join(copy, "summit-tabs/CHANGELOG.md");
    const run = (...args) => execFileSync(join(copy, "harness/bump"), args, { env: { ...process.env, SUMMIT_REPO: copy }, encoding: "utf8", stdio: "pipe" });
    // Nothing under Unreleased: nothing to release.
    assert.throws(() => run("summit-tabs", "patch"), /nothing under "## Unreleased"/);
    const { readFileSync, writeFileSync } = await import("node:fs");
    writeFileSync(log, readFileSync(log, "utf8").replace(/^## 1\.0\.0/m, "## Unreleased\n\n- A fix.\n\n## 1.0.0"));
    assert.match(run("summit-tabs", "minor"), /summit-tabs 1\.1\.0/);
    assert.match(readFileSync(log, "utf8"), /^## 1\.1\.0 - \d{4}-\d{2}-\d{2}\n\n- A fix\.\n\n## 1\.0\.0/m);
    assert.doesNotMatch(readFileSync(log, "utf8"), /Unreleased/);
    assert.equal(JSON.parse(readFileSync(join(copy, "summit-tabs/mods/summit-tabs/mod.json"), "utf8")).version, "1.1.0");
    assert.match(readFileSync(join(copy, "summit-tabs/README.md"), "utf8"), /Version 1\.1\.0\./);
  } finally { rmSync(copy, { recursive: true, force: true }); }
});
