// Tests for `controllers/background.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_background.mjs`
//
// Processing and FFmpeg are replaced by fakes: `draw` writes frame files, and
// `stitch` writes the output file its arguments name.

import {
  checkSketch,
  deliverableSeconds,
  drawFrames,
  runBackground,
} from "../../controllers/background.mjs";
import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { LIMIT, renderProject, tempDir } from "../test-helpers/tools.mjs";
import {
  MEDIA,
  RENDER,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/** Return a sketch folder holding its `.pde`. */
function sketchFolder() {
  const folder = path.join(tempDir(), MEDIA.sketch);
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, `${MEDIA.sketch}.pde`), "");

  return folder;
}

/** Return a fake `draw` that writes `count` frames and records its request. */
function fakeDraw(count = 2) {
  const calls = [];
  const draw = (request) => {
    calls.push(request);
    for (let n = 1; n <= count; n += 1) {
      fs.writeFileSync(
        path.join(request.folder, `frame_${String(n).padStart(4, "0")}.png`),
        "",
      );
    }
  };

  return { calls, draw };
}

/** Write the output file the stitch arguments name. */
const fakeStitch = (projectPath, args) => fs.writeFileSync(args.at(-1), "");

// The project's one deliverable, rounded up to a whole 10 s.
const roundedSeconds =
  Math.ceil(RENDER.frames / STANDARD.fps / SPEC.BACKGROUND_STEP_SECONDS) *
  SPEC.BACKGROUND_STEP_SECONDS;

const background = (project) =>
  path.join(project, "public", "backgrounds", `${MEDIA.sketch}.mp4`);

describe("runBackground", () => {
  const request = (project, changes = {}) => ({
    dryRun: false,
    name: null,
    projectPath: project,
    seconds: null,
    sketch: sketchFolder(),
    stitch: fakeStitch,
    ...changes,
  });
  test(
    "renders the longest deliverable rounded up to a whole 10 s",
    LIMIT,
    () => {
      const project = renderProject();
      const { calls, draw } = fakeDraw();
      runBackground(request(project, { draw }));
      assert.equal(calls[0].frames, roundedSeconds * SPEC.BACKGROUND_FPS);
      assert.equal(calls[0].fps, SPEC.BACKGROUND_FPS);
    },
  );
  test("renders the seconds --seconds gives instead", LIMIT, () => {
    const { calls, draw } = fakeDraw();
    runBackground(
      request(renderProject(), { draw, seconds: MEDIA.backgroundSeconds }),
    );
    assert.equal(
      calls[0].frames,
      MEDIA.backgroundSeconds * SPEC.BACKGROUND_FPS,
    );
  });
  test(
    "writes public/backgrounds/<sketch>.mp4 and deletes the frames",
    LIMIT,
    () => {
      const project = renderProject();
      const lines = runBackground(request(project, { draw: fakeDraw().draw }));
      assert.ok(fs.existsSync(background(project)));
      assert.ok(
        !fs.existsSync(path.join(project, "render", "_background_frames")),
      );
      assert.equal(lines.at(-1), RESULT.backgroundDone(background(project)));
    },
  );
  test("names the file after --name", LIMIT, () => {
    const project = renderProject();
    runBackground(
      request(project, { draw: fakeDraw().draw, name: MEDIA.otherName }),
    );
    assert.ok(
      fs.existsSync(
        path.join(project, "public", "backgrounds", `${MEDIA.otherName}.mp4`),
      ),
    );
  });
  test("never overwrites an earlier background", LIMIT, () => {
    const project = renderProject();
    fs.mkdirSync(path.dirname(background(project)), { recursive: true });
    fs.writeFileSync(background(project), "");
    runBackground(request(project, { draw: fakeDraw().draw }));
    assert.ok(fs.existsSync(background(project).replace(/\.mp4$/, "_v2.mp4")));
  });
  test("a dry run draws nothing and writes nothing", LIMIT, () => {
    const project = renderProject();
    const { calls, draw } = fakeDraw();
    const lines = runBackground(request(project, { draw, dryRun: true }));
    assert.equal(calls.length, 0);
    assert.ok(!fs.existsSync(background(project)));
    assert.equal(lines.at(-1), RESULT.dryRun);
  });
});

describe("checkSketch", () => {
  test("accepts a folder holding the .pde named after it", LIMIT, () =>
    assert.doesNotThrow(() => checkSketch(sketchFolder())),
  );
  test("refuses a folder without it", LIMIT, () =>
    assert.throws(() => checkSketch(tempDir()), says(ERROR.noSketch)),
  );
});

describe("deliverableSeconds", () => {
  test(
    "is each deliverable's frames divided by the project's rate",
    LIMIT,
    () =>
      assert.deepEqual(
        deliverableSeconds(renderProject([RENDER.frames, RENDER.second])),
        [RENDER.frames / STANDARD.fps, RENDER.second / STANDARD.fps],
      ),
  );
});

describe("drawFrames", () => {
  test("returns the frame count and the folder", LIMIT, () => {
    const project = renderProject();
    const frames = drawFrames({
      draw: fakeDraw(3).draw,
      projectPath: project,
      seconds: MEDIA.backgroundSeconds,
      sketch: sketchFolder(),
    });
    assert.equal(frames.count, 3);
    assert.ok(fs.existsSync(frames.folder));
  });
  test(
    "a sketch that writes no frames is an error, and leaves nothing",
    LIMIT,
    () => {
      const project = renderProject();
      assert.throws(
        () =>
          drawFrames({
            draw: fakeDraw(0).draw,
            projectPath: project,
            seconds: MEDIA.backgroundSeconds,
            sketch: sketchFolder(),
          }),
        says(ERROR.noFrames),
      );
      assert.ok(
        !fs.existsSync(path.join(project, "render", "_background_frames")),
      );
    },
  );
});
