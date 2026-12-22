// Tests for `controllers/extract_last_frame.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_extract_last_frame.mjs`

import {
  CLIPS,
  FILES,
  KEPT,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  fakeProject,
  LIMIT,
  LONG_LIMIT,
  NEEDS_PACKAGES,
  stemOf,
  tempSettings,
  VIDEO_EXTENSIONS,
} from "../test-helpers/tools.mjs";
import { FFMPEG } from "../../project_paths.mjs";
import { lastFrameArgs } from "../../adapters/ffmpeg.mjs";
import { runExtractLastFrame } from "../../controllers/extract_last_frame.mjs";
import { spawnSync } from "node:child_process";
import { TEMPLATE_DIR } from "../../adapters/ace_weaver_paths.mjs";
import assert from "node:assert/strict";
import path from "node:path";

describe("runExtractLastFrame", () => {
  test(
    "extracts one PNG per video, in clip order, skipping other files",
    LIMIT,
    () => {
      const [ten, two, one] = KEPT.labeledFolder;
      const project = fakeProject({
        [ten]: "",
        [two]: "",
        [one]: "",
        [FILES.sidecar]: "",
      });
      const calls = [];
      const pairs = runExtractLastFrame({
        videoExtensionsFile: VIDEO_EXTENSIONS,
        ...tempSettings(),
        projectPath: project,
        extract: (clip, png) =>
          calls.push([path.basename(clip), path.basename(png)]),
      });
      assert.deepEqual(
        calls,
        [one, two, ten].map((name) => [name, `${stemOf(name)}-last.png`]),
      );
      assert.equal(pairs.length, 3);
    },
  );
  test("a dry run extracts nothing", LIMIT, () => {
    const calls = [];
    runExtractLastFrame({
      videoExtensionsFile: VIDEO_EXTENSIONS,
      ...tempSettings(),
      projectPath: fakeProject({ [CLIPS.standard]: "" }),
      dryRun: true,
      extract: () => calls.push(1),
    });
    assert.equal(calls.length, 0);
  });
  test(
    "names the install command when the project's ffmpeg is missing",
    LIMIT,
    () => {
      assert.throws(
        () =>
          runExtractLastFrame({
            videoExtensionsFile: VIDEO_EXTENSIONS,
            ...tempSettings(),
            projectPath: fakeProject({ [CLIPS.standard]: "" }),
          }),
        /Run `npm ci --no-bin-links`/,
      );
    },
  );

  // A real clip through the template's `ffmpeg`: the PNG must equal the clip's
  // last frame, decoded the same way, pixel for pixel.
  test(
    "writes the clip's real last frame",
    { ...LONG_LIMIT, ...NEEDS_PACKAGES },
    () => {
      const ffmpeg = path.join(path.dirname(TEMPLATE_DIR), FFMPEG);
      const project = fakeProject({});
      const clipPath = path.join(project, "public", "clips", CLIPS.standard);
      const frames = KEPT.shortClipFrames;
      const make = spawnSync(ffmpeg, [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        `testsrc=size=${KEPT.testPattern}:rate=${STANDARD.fps}`,
        "-frames:v",
        String(frames),
        "-pix_fmt",
        "yuv420p",
        clipPath,
      ]);
      assert.equal(make.status, 0, String(make.stderr));
      runExtractLastFrame({
        videoExtensionsFile: VIDEO_EXTENSIONS,
        ...tempSettings(),
        projectPath: project,
        extract: (clip, png) =>
          assert.equal(spawnSync(ffmpeg, lastFrameArgs(clip, png)).status, 0),
      });
      const hash = (args) =>
        spawnSync(ffmpeg, ["-v", "error", ...args, "-f", "md5", "-"], {
          encoding: "utf8",
        }).stdout;
      const expected = hash([
        "-i",
        clipPath,
        "-vf",
        `select=eq(n\\,${frames - 1})`,
        "-frames:v",
        "1",
        "-pix_fmt",
        "rgb24",
      ]);
      const actual = hash([
        "-i",
        path.join(
          project,
          "public",
          "clips",
          `${stemOf(CLIPS.standard)}-last.png`,
        ),
        "-pix_fmt",
        "rgb24",
      ]);
      assert.ok(expected.startsWith("MD5="), expected);
      assert.equal(actual, expected);
    },
  );
});

test("extracts only the clips it is given", LIMIT, () => {
  const project = fakeProject({ [CLIPS.standard]: "", [CLIPS.second]: "" });
  assert.deepEqual(
    runExtractLastFrame({
      projectPath: project,
      dryRun: false,
      clips: [`clips/${CLIPS.second}`],
      extract: () => {},
    }).map(({ clip }) => clip),
    [CLIPS.second],
  );
});
