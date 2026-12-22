// Tests for `controllers/packages.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_packages.mjs`

import { AceWeaverError } from "../../errors.mjs";
import { describe, test } from "node:test";
import { LIMIT, tempDir } from "../test-helpers/tools.mjs";
import { lockKey, sharedPackagesDir } from "../../adapters/packages.mjs";
import { preparePackages } from "../../controllers/packages.mjs";
import { SCRATCH } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/** Return a project whose `remotion/` holds the lock file, if `lock` is set. */
function project({ lock = true, packages = false } = {}) {
  const projectPath = tempDir();
  const remotionPath = path.join(projectPath, "remotion");
  fs.mkdirSync(remotionPath);
  if (lock) {
    fs.writeFileSync(
      path.join(remotionPath, "package-lock.json"),
      SCRATCH.lockText,
    );
  }
  if (packages) {
    fs.mkdirSync(path.join(remotionPath, "node_modules"));
  }

  return projectPath;
}

/** Return stand-ins for the download and the copy, which record each call. */
function fakes({ status = 0 } = {}) {
  const calls = [];
  const said = [];

  return {
    calls,
    said,
    say: (line) => said.push(line),
    download: ({ shared }) => {
      calls.push(["download", shared]);
      if (status === 0) {
        fs.mkdirSync(shared, { recursive: true });
      }

      return { status, reason: status === 0 ? "" : "exit status 1" };
    },
    copy: (shared, remotionPath) => calls.push(["copy", shared, remotionPath]),
  };
}

describe("preparePackages", () => {
  test("downloads once into the shared folder, then copies", LIMIT, () => {
    const projectPath = project();
    const cacheDir = tempDir();
    const tools = fakes();
    preparePackages({ projectPath, cacheDir, ...tools });
    const shared = sharedPackagesDir(cacheDir, lockKey(SCRATCH.lockText));
    assert.deepEqual(tools.calls, [
      ["download", shared],
      ["copy", shared, path.join(projectPath, "remotion")],
    ]);
    assert.match(tools.said[0], /^Downloading the packages once into /);
    assert.match(tools.said[1], /^Copied the packages into /);
  });
  test("a second project of the same lock file only copies", LIMIT, () => {
    const cacheDir = tempDir();
    preparePackages({ projectPath: project(), cacheDir, ...fakes() });
    const tools = fakes();
    preparePackages({ projectPath: project(), cacheDir, ...tools });
    assert.deepEqual(
      tools.calls.map(([kind]) => kind),
      ["copy"],
    );
  });
  test(
    "does nothing when the packages are there, or without a lock file",
    LIMIT,
    () => {
      for (const projectPath of [
        project({ packages: true }),
        project({ lock: false }),
      ]) {
        const tools = fakes();
        preparePackages({ projectPath, cacheDir: tempDir(), ...tools });
        assert.deepEqual(tools.calls, []);
      }
    },
  );
  test(
    "a failed download stops with the manual command, and copies nothing",
    LIMIT,
    () => {
      const tools = fakes({ status: 1 });
      assert.throws(
        () =>
          preparePackages({
            projectPath: project(),
            cacheDir: tempDir(),
            ...tools,
          }),
        (error) =>
          error instanceof AceWeaverError &&
          /exit status 1.*npm ci --no-bin-links/.test(error.message),
      );
      assert.deepEqual(
        tools.calls.map(([kind]) => kind),
        ["download"],
      );
    },
  );
});
