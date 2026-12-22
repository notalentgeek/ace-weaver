// Tests for `controllers/fps.mjs`
// Run in the `ace-weaver` folder: `node --test tests/controllers/test_fps.mjs`

import { describe } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import {
  fakeProject,
  LIMIT,
  SETTINGS,
  tempDir,
  tempSettings,
  VIDEO_EXTENSIONS,
} from "../test-helpers/tools.mjs";
import {
  FILES,
  KEPT,
  SECOND,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { runFps } from "../../controllers/fps.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runFps", () => {
  const projectWith = (clips = {}) => fakeProject(clips);
  const settings = (project) =>
    JSON.parse(
      fs.readFileSync(path.join(project, "public", "project.json"), "utf8"),
    );

  test("without a value, reads the rate and changes nothing", LIMIT, () => {
    const project = projectWith();
    assert.deepEqual(
      runFps({
        videoExtensionsFile: VIDEO_EXTENSIONS,
        ...tempSettings(),
        cwd: project,
      }),
      { before: STANDARD.fps, after: STANDARD.fps, changed: false },
    );
  });
  test("sets a whole number and keeps every other key", LIMIT, () => {
    const project = projectWith();
    assert.deepEqual(
      runFps({
        videoExtensionsFile: VIDEO_EXTENSIONS,
        ...tempSettings(),
        cwd: project,
        value: String(SECOND.fps),
      }),
      { before: STANDARD.fps, after: SECOND.fps, changed: true },
    );
    assert.deepEqual(settings(project), { ...SETTINGS, fps: SECOND.fps });
  });
  test("a dry run changes nothing", LIMIT, () => {
    const project = projectWith();
    runFps({
      videoExtensionsFile: VIDEO_EXTENSIONS,
      ...tempSettings(),
      cwd: project,
      value: String(SECOND.fps),
      dryRun: true,
    });
    assert.equal(settings(project).fps, STANDARD.fps);
  });
  test("auto reads every video's rate and skips other files", LIMIT, () => {
    const [, mp4, mov] = KEPT.labeledFolder;
    const project = projectWith({ [mp4]: "", [mov]: "", [FILES.sidecar]: "" });
    const seen = [];
    const result = runFps({
      videoExtensionsFile: VIDEO_EXTENSIONS,
      ...tempSettings(),
      cwd: project,
      value: "auto",
      probe: (clip) => (
        seen.push(path.basename(clip)),
        (SECOND.fps * 1000) / 1001
      ),
    });
    assert.deepEqual(seen.sort(), [mp4, mov].sort());
    assert.deepEqual(result, {
      before: STANDARD.fps,
      after: SECOND.fps,
      changed: true,
    });
  });
  test("refuses a folder without project.json", LIMIT, () => {
    assert.throws(
      () =>
        runFps({
          videoExtensionsFile: VIDEO_EXTENSIONS,
          ...tempSettings(),
          cwd: tempDir(),
        }),
      says(ERROR.notAProject),
    );
  });
});
