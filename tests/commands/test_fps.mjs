// Tests for `commands/fps.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_fps.mjs`

import { describe } from "node:test";
import { fakeProject, LIMIT, run } from "../test-helpers/tools.mjs";
import {
  KEPT,
  SECOND,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { RESULT } from "../test-helpers/wording.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("fpsCommand", () => {
  test(
    "prints the rate alone, then reports a change and an unchanged value",
    LIMIT,
    () => {
      const project = fakeProject({});
      const [before, after] = [STANDARD.fps, SECOND.fps];
      assert.equal(run(["fps"], { cwd: project }).stdout, `${before}\n`);
      assert.equal(
        run(["fps", String(after)], { cwd: project }).stdout,
        RESULT.fpsSet(false, before, after, "project.json"),
      );
      assert.equal(
        run(["fps", String(after)], { cwd: project }).stdout,
        RESULT.fpsUnchanged(after, "project.json"),
      );
    },
  );
  test("a bad value is a usage error", LIMIT, () => {
    const project = fakeProject({});
    fs.writeFileSync(
      path.join(project, "public", "project.json"),
      `{"fps": ${STANDARD.fps}}\n`,
    );
    const result = run(["fps", String(KEPT.lowFps)], { cwd: project });
    assert.equal(result.status, 2);
    assert.match(
      result.stderr,
      new RegExp(`whole number of ${SPEC.MIN_FPS} or more`),
    );
  });
});
