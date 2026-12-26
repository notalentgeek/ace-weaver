// Tests for `commands/check.mjs`, the old name of `ace-weaver render check`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_check.mjs`

import {
  cleanProject,
  editTimeline,
  FIXTURE_TIMELINE,
  LIMIT,
  passes,
  run,
  SCENE_SCHEMA,
  storedMeasure,
  tempDir,
  timelineClips,
} from "../test-helpers/tools.mjs";
import { describe } from "node:test";
import { FILES, SCRATCH, STANDARD } from "../test-helpers/fixture_values.mjs";
import { RESULT, WARNING } from "../test-helpers/wording.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("checkCommand", () => {
  const checkRun = (project, extra = {}) =>
    run(["check"], {
      cwd: project,
      sceneSchemaFile: SCENE_SCHEMA,
      typeCheck: passes,
      runTests: passes,
      measure: storedMeasure(project),
      ...extra,
    });

  test(
    "a clean project exits 0, and the old name says where the command moved",
    LIMIT,
    () => {
      const result = checkRun(cleanProject());
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout, `${RESULT.noProblems}\n`);
      assert.equal(result.stderr, `${WARNING.shown(WARNING.checkMoved)}\n`);
    },
  );
  test("an error exits 1, and warnings alone exit 0", LIMIT, () => {
    const broken = cleanProject();
    fs.rmSync(path.join(broken, "public", timelineClips(FIXTURE_TIMELINE)[0]));
    assert.equal(checkRun(broken).status, 1);
    const warned = cleanProject();
    editTimeline(warned, (t) => {
      t.fps = STANDARD.fps;
    });
    fs.writeFileSync(path.join(warned, "public", "clips", FILES.notVideo), "");
    assert.equal(checkRun(warned).status, 0);
  });
  test("an argument is a usage error", LIMIT, () => {
    assert.equal(checkRun(cleanProject(), {}).status, 0);
    assert.equal(
      run(["check", SCRATCH.extraArgument], { cwd: cleanProject() }).status,
      2,
    );
    assert.equal(run(["check", "--yes"], { cwd: cleanProject() }).status, 2);
  });
  test("a folder with no project.json exits 1", LIMIT, () => {
    assert.equal(run(["check"], { cwd: tempDir() }).status, 1);
  });
});
