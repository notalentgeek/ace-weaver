// Tests for `adapters/processing.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_processing.mjs`

import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import { LIMIT, withFakeProgram } from "../test-helpers/tools.mjs";
import { MEDIA, SPEC } from "../test-helpers/fixture_values.mjs";
import {
  processingArgs,
  processingEnv,
  runSketch,
} from "../../adapters/processing.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const sketch = path.join(MEDIA.sketchFolder, MEDIA.sketch);
const build = MEDIA.buildFolder;
const frames = MEDIA.backgroundSeconds * SPEC.BACKGROUND_FPS;
const request = {
  build,
  folder: MEDIA.framesFolder,
  fps: SPEC.BACKGROUND_FPS,
  frames,
  sketch,
};

describe("processingArgs", () => {
  test("runs processing cli on a portrait virtual screen", LIMIT, () => {
    const args = processingArgs(sketch, build);
    assert.ok(
      args.includes(
        `--server-args=-screen 0 ${SPEC.FRAME_WIDTH}x${SPEC.FRAME_HEIGHT}x24`,
      ),
    );
    assert.deepEqual(args.slice(2, 4), ["processing", "cli"]);
    assert.ok(args.includes(`--sketch=${sketch}`));
    assert.ok(args.includes(`--output=${build}`));
  });
});

describe("processingEnv", () => {
  test("names the frame count, the folder, and the rate as text", LIMIT, () =>
    assert.deepEqual(processingEnv(request), {
      RENDER_FRAMES: String(frames),
      RENDER_OUTPUT: request.folder,
      RENDER_FPS: String(SPEC.BACKGROUND_FPS),
    }),
  );
});

describe("runSketch", () => {
  test("starts xvfb-run with the sketch", LIMIT, () =>
    withFakeProgram("xvfb-run", 0, (argsFile) => {
      runSketch(request);
      assert.match(fs.readFileSync(argsFile, "utf8"), /--sketch=/);
    }),
  );
  test("a failed run is an error naming the sketch", LIMIT, () =>
    withFakeProgram("xvfb-run", 1, () =>
      assert.throws(() => runSketch(request), says(ERROR.processingFailed)),
    ),
  );
});
