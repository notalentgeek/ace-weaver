// Tests for `adapters/packages.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_packages.mjs`

import { CONTENT, SCRATCH } from "../test-helpers/fixture_values.mjs";
import {
  copyPackages,
  downloadPackages,
  lockKey,
  sharedPackagesDir,
} from "../../adapters/packages.mjs";
import { describe, test } from "node:test";
import { LIMIT, tempDir } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/** Return a project's `remotion/` folder holding the two package files. */
function remotionFolder(lockText = SCRATCH.lockText) {
  const remotionPath = path.join(tempDir(), "remotion");
  fs.mkdirSync(remotionPath);
  fs.writeFileSync(path.join(remotionPath, "package.json"), "{}\n");
  fs.writeFileSync(path.join(remotionPath, "package-lock.json"), lockText);

  return remotionPath;
}

/** Return a stand-in for `runProgram()` that fills `node_modules` or not. */
function fakeNpm({ status = 0, writes = true } = {}) {
  const calls = [];
  const run = (program, args, { cwd }) => {
    calls.push({ program, args, cwd });
    if (writes) {
      fs.mkdirSync(path.join(cwd, "node_modules", "remotion"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(cwd, "node_modules", "remotion", "index.js"),
        CONTENT.standard,
      );
    }

    return { status, reason: status === 0 ? "" : "exit status 1" };
  };

  return { calls, run };
}

describe("lockKey", () => {
  test("is the same for the same lock file, 16 hex digits", LIMIT, () => {
    const key = lockKey(SCRATCH.lockText);
    assert.equal(key, lockKey(SCRATCH.lockText));
    assert.match(key, /^[0-9a-f]{16}$/);
  });
  test("differs for a different lock file", LIMIT, () => {
    assert.notEqual(lockKey(SCRATCH.lockText), lockKey(SCRATCH.secondLockText));
  });
});

describe("sharedPackagesDir", () => {
  test("is packages/<key>/node_modules in the cache folder", LIMIT, () => {
    const cacheDir = tempDir();
    assert.equal(
      sharedPackagesDir(cacheDir, "abc"),
      path.join(cacheDir, "packages", "abc", "node_modules"),
    );
  });
});

describe("downloadPackages", () => {
  test("runs npm ci in a temporary folder, then renames it", LIMIT, () => {
    const remotionPath = remotionFolder();
    const shared = sharedPackagesDir(tempDir(), "abc");
    const { calls, run } = fakeNpm();
    const result = downloadPackages({ remotionPath, shared, run });
    assert.equal(result.status, 0);
    assert.deepEqual(calls[0].args, ["ci", "--no-bin-links"]);
    assert.ok(calls[0].cwd.endsWith(`abc.part-${process.pid}`));
    assert.ok(fs.existsSync(path.join(shared, "remotion", "index.js")));
    assert.ok(!fs.existsSync(calls[0].cwd));
  });
  test("a failed npm ci leaves nothing behind", LIMIT, () => {
    const remotionPath = remotionFolder();
    const shared = sharedPackagesDir(tempDir(), "abc");
    const { calls, run } = fakeNpm({ status: 1 });
    const result = downloadPackages({ remotionPath, shared, run });
    assert.equal(result.status, 1);
    assert.equal(result.reason, "exit status 1");
    assert.ok(!fs.existsSync(path.dirname(shared)));
    assert.ok(!fs.existsSync(calls[0].cwd));
  });
  test(
    "npm ci that exits 0 without node_modules counts as failed",
    LIMIT,
    () => {
      const remotionPath = remotionFolder();
      const shared = sharedPackagesDir(tempDir(), "abc");
      const { run } = fakeNpm({ writes: false });
      assert.notEqual(
        downloadPackages({ remotionPath, shared, run }).status,
        0,
      );
      assert.ok(!fs.existsSync(shared));
    },
  );
  test("keeps a folder another run finished first", LIMIT, () => {
    const remotionPath = remotionFolder();
    const shared = sharedPackagesDir(tempDir(), "abc");
    fs.mkdirSync(shared, { recursive: true });
    fs.writeFileSync(path.join(shared, SCRATCH.text), CONTENT.second);
    const { calls, run } = fakeNpm();
    assert.equal(downloadPackages({ remotionPath, shared, run }).status, 0);
    assert.equal(
      fs.readFileSync(path.join(shared, SCRATCH.text), "utf8"),
      CONTENT.second,
    );
    assert.ok(!fs.existsSync(calls[0].cwd));
  });
});

describe("copyPackages", () => {
  test("copies the shared folder into remotion/node_modules", LIMIT, () => {
    const shared = path.join(tempDir(), "node_modules");
    fs.mkdirSync(path.join(shared, "remotion"), { recursive: true });
    fs.writeFileSync(
      path.join(shared, "remotion", "index.js"),
      CONTENT.standard,
    );
    const remotionPath = remotionFolder();
    copyPackages(shared, remotionPath);
    const copied = path.join(
      remotionPath,
      "node_modules",
      "remotion",
      "index.js",
    );
    assert.equal(fs.readFileSync(copied, "utf8"), CONTENT.standard);
    assert.ok(!fs.existsSync(path.join(remotionPath, "node_modules.part")));
  });
});
