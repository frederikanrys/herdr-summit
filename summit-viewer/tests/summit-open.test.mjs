// summit-open, the shell command: without the Files panel installed it opens a viewer at once,
// leaving no request behind for a panel that isn't there.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, chmodSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = new URL("../mods/summit-viewer/bin/summit-open", import.meta.url).pathname;

test("without Files installed, a viewer is split in at once", () => {
  const dir = mkdtempSync(join(tmpdir(), "summit-open-"));
  const home = join(dir, "home"), bin = join(dir, "bin"), file = join(dir, "notes.md");
  mkdirSync(home); mkdirSync(bin); writeFileSync(file, "# Notes\n");
  // A stand-in herdr-app that records what it was asked.
  writeFileSync(join(bin, "herdr-app"), `#!/bin/sh\necho "$@" >> "${dir}/calls"\n[ "$1" = status ] && echo '{"tab":"t1"}'\nexit 0\n`);
  chmodSync(join(bin, "herdr-app"), 0o755);
  const started = Date.now();
  const r = spawnSync(SCRIPT, [file], { env: { ...process.env, HERDR_APP_HOME: home, PATH: `${bin}:${process.env.PATH}` }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(Date.now() - started < 1000, "no wait for a Files panel");
  assert.match(r.stdout, /new viewer pane/);
  assert.match(readFileSync(join(dir, "calls"), "utf8"), /do pane\.split/);
  assert.equal(existsSync(join(home, "data/open")), false);
});
