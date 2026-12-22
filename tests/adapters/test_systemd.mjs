// Tests for `adapters/systemd.mjs`
// Run in the `ace-weaver` folder: `node --test tests/adapters/test_systemd.mjs`

import {
  DERIVED,
  PATHS,
  RENDER,
  SPEC,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { fakeSystemctl, LIMIT } from "../test-helpers/tools.mjs";
import {
  pause,
  renderUnitName,
  startUnit,
  systemctlUser,
  systemdRunArgs,
  systemdUsable,
  unitActive,
} from "../../adapters/systemd.mjs";
import assert from "node:assert/strict";
import path from "node:path";

describe("renderUnitName", () => {
  test("the unit is named ace-weaver-render-<project folder>", LIMIT, () => {
    assert.equal(
      renderUnitName(DERIVED.folderName),
      `ace-weaver-render-${DERIVED.folderName}`,
    );
  });
});

describe("systemdRunArgs", () => {
  test(
    "systemd-run gets the caps, PATH and HOME, and the options to pass on",
    LIMIT,
    () => {
      const unit = renderUnitName(DERIVED.folderName);
      const args = systemdRunArgs({
        unit,
        projectPath: PATHS.target,
        env: { PATH: RENDER.envPath, HOME: RENDER.envHome },
        node: RENDER.node,
        aceWeaverPath: RENDER.aceWeaverPath,
        passOn: ["--tries=1"],
      });
      assert.deepEqual(args, [
        "--user",
        `--unit=${unit}`,
        `--description=${unit}`,
        `--working-directory=${PATHS.target}`,
        `--setenv=PATH=${RENDER.envPath}`,
        `--setenv=HOME=${RENDER.envHome}`,
        "-p",
        `MemoryHigh=${SPEC.MEMORY_HIGH}`,
        "-p",
        `MemoryMax=${SPEC.MEMORY_MAX}`,
        "-p",
        `CPUWeight=${SPEC.CPU_WEIGHT}`,
        "-p",
        "OOMPolicy=continue",
        RENDER.node,
        RENDER.aceWeaverPath,
        "render",
        "--in-unit",
        "--tries=1",
      ]);
    },
  );
});

describe("systemdUsable", () => {
  test("needs the program and a user session", LIMIT, () => {
    const answer = (failing) => (program) => ({
      status: program === failing ? 1 : 0,
    });
    assert.equal(systemdUsable(answer(null)), true);
    assert.equal(systemdUsable(answer("systemd-run")), false);
    assert.equal(systemdUsable(answer("systemctl")), false);
  });
});

describe("pause", () => {
  test("waits about as long as it is told", LIMIT, () => {
    const start = Date.now();
    pause(0.05);
    assert.ok(Date.now() - start >= 40);
  });
});

describe("unitActive", () => {
  test("is true only when systemctl answers active", LIMIT, () => {
    assert.equal(
      unitActive(fakeSystemctl(() => true).fn, DERIVED.folderName),
      true,
    );
    assert.equal(
      unitActive(fakeSystemctl(() => false).fn, DERIVED.folderName),
      false,
    );
  });
});

// These two start the real programs, with arguments that change nothing.
describe("systemctlUser", { skip: !systemdUsable() && "needs systemd" }, () => {
  test("returns the status and the trimmed output", LIMIT, () => {
    const result = systemctlUser([
      "is-active",
      renderUnitName(DERIVED.folderName),
    ]);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, "inactive");
  });
});

describe("startUnit", { skip: !systemdUsable() && "needs systemd" }, () => {
  test("returns the exit status of systemd-run", LIMIT, () => {
    assert.notEqual(startUnit(["--user", "--no-such-option"]), 0);
  });
});
