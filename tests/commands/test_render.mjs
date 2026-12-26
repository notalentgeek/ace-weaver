// Tests for `commands/render.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_render.mjs`

import {
  cleanProject,
  editTimeline,
  fakeSystemctl,
  FIXTURE_TIMELINE,
  LIMIT,
  passes,
  renderProject,
  renderRun,
  run,
  SCENE_SCHEMA,
  storedMeasure,
  tempDir,
  timelineClips,
} from "../test-helpers/tools.mjs";
import { describe } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { NOW, RENDER, STANDARD } from "../test-helpers/fixture_values.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("renderCommand", () => {
  describe("main render", () => {
    test("a bad option value exits 2 and names the option", LIMIT, () => {
      const result = run(["render", "--tries=0"], { cwd: renderProject() });
      assert.equal(result.status, 2);
      assert.match(result.stderr, says(ERROR.badRenderNumber));
    });
    test("--videos limits the render, and a bad number exits 2", LIMIT, () => {
      const project = renderProject([RENDER.frames, RENDER.second]);
      const result = run(["render", "--videos=2", "--dry-run"], {
        cwd: project,
        hasSystemd: () => false,
        platform: "linux",
      });
      assert.equal(result.status, 0);
      assert.match(
        result.stdout,
        /^The render makes only Video 2 from 1 batch /,
      );
      assert.match(
        run(["render", "--videos=x"], { cwd: project }).stderr,
        says(ERROR.badVideoNumbers),
      );
      const outside = run(["render", "--videos=1,3"], { cwd: project });
      assert.equal(outside.status, 2);
      assert.match(outside.stderr, says(ERROR.videoOutOfRange(2, [3])));
    });
    test("an option another command owns exits 2", LIMIT, () => {
      const result = run(["render", "--yes"], { cwd: renderProject() });
      assert.equal(result.status, 2);
      assert.match(result.stderr, /`render` takes only `--videos`/);
    });
    test("a dry run prints the plan and exits 0", LIMIT, () => {
      const result = run(["render", "--dry-run"], {
        cwd: renderProject(),
        hasSystemd: () => false,
        platform: "linux",
      });
      assert.equal(result.status, 0);
      assert.match(result.stdout, says(RESULT.wouldRenderHere));
    });
  });
  describe("main render stop and status", () => {
    test("a second launch is refused while the unit runs", LIMIT, () => {
      const project = renderProject();
      assert.throws(
        () =>
          renderRun({
            options: {},
            projectPath: project,
            dryRun: false,
            platform: "linux",
            hasSystemd: () => true,
            home: tempDir(),
            systemctl: fakeSystemctl(() => true).fn,
            launch: () => assert.fail("launched"),
          }),
        says(ERROR.unitRunning),
      );
    });
    test("stop takes only --force; status and check take none", LIMIT, () => {
      const project = renderProject();
      assert.match(
        run(["render", "stop", "--tries=1"], { cwd: project }).stderr,
        says(ERROR.takesOnly("render stop", "`--force`", "`--tries`")),
      );
      assert.match(
        run(["render", "stop", "--videos=1"], { cwd: project }).stderr,
        says(ERROR.takesOnly("render stop", "`--force`", "`--videos`")),
      );
      assert.match(
        run(["render", "status", "--force"], { cwd: project }).stderr,
        says(ERROR.takesNoOption("render status", "`--force`")),
      );
      assert.match(
        run(["render", "--force"], { cwd: project }).stderr,
        says(ERROR.forceBelongsToStop),
      );
      assert.match(
        run(["render", "check", "--tries=1"], { cwd: project }).stderr,
        says(ERROR.takesNoOption("render check", "`--tries`")),
      );
      assert.match(
        run(["render", "go"], { cwd: project }).stderr,
        says(ERROR.unknownRenderAction),
      );
    });
    test("status prints through main and exits 0", LIMIT, () => {
      const result = run(["render", "status"], {
        cwd: renderProject(),
        systemctl: fakeSystemctl(() => false).fn,
      });
      assert.equal(result.status, 0);
      assert.match(
        result.stdout,
        says(
          `${RESULT.videoProgress(1, [RESULT.tryProgress(1, 0, 3)], 3, 3)}\n`,
        ),
      );
    });
    test("exits 1 when a video isn't finished", LIMIT, () => {
      const result = run(["render", "--tries=1", "--retries=0"], {
        cwd: renderProject(),
        platform: "linux",
        hasSystemd: () => false,
        home: tempDir(),
        now: () => NOW,
        measure: () => null,
        extract: () => {},
        compose: () => {},
        selfTest: () => {},
        freeSpace: () => Number.MAX_SAFE_INTEGER,
        render: () => 1,
        frames: () => null,
      });
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stdout, says("Video 1 isn't finished"));
    });
  });
  describe("main render check", () => {
    const checkRun = (project) =>
      run(["render", "check"], {
        cwd: project,
        sceneSchemaFile: SCENE_SCHEMA,
        typeCheck: passes,
        runTests: passes,
        measure: storedMeasure(project),
      });
    test("a project that can render exits 0 and says so", LIMIT, () => {
      const result = checkRun(cleanProject());
      assert.equal(result.status, 0, result.stdout);
      assert.equal(result.stdout, `${RESULT.noProblems}\n`);
      assert.equal(result.stderr, "");
    });
    test("a missing clip exits 1, because the render can't run", LIMIT, () => {
      const project = cleanProject();
      const clip = timelineClips(FIXTURE_TIMELINE)[0];
      fs.rmSync(path.join(project, "public", clip));
      const result = checkRun(project);
      assert.equal(result.status, 1);
      assert.match(result.stdout, says(`\`public/${clip}\` is missing`));
    });
    test("a warning alone exits 0", LIMIT, () => {
      const project = cleanProject();
      editTimeline(project, (t) => {
        t.fps = STANDARD.fps;
      });
      const result = checkRun(project);
      assert.equal(result.status, 0);
      assert.match(result.stdout, says(RESULT.findingHeading("warning")));
    });
    test("a folder with no project.json exits 1", LIMIT, () => {
      assert.equal(run(["render", "check"], { cwd: tempDir() }).status, 1);
    });
  });
});
