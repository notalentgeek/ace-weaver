// Tests for `controllers/remeasure_scenes.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_remeasure_scenes.mjs`

import {
  clipMeasurer,
  imageKit,
  remeasureScenes,
  runRetime,
} from "../../controllers/remeasure_scenes.mjs";
import {
  CLIPS,
  IMAGES,
  KIT_SPEC,
  RENDER,
  SECOND,
  SPEC,
} from "../test-helpers/fixture_values.mjs";
import { DEMO_FFMPEG, TEMPLATE_DIR } from "../../adapters/ace_weaver_paths.mjs";
import { describe, test } from "node:test";
import {
  editTimeline,
  LIMIT,
  LONG_LIMIT,
  NEEDS_PACKAGES,
  renderProject,
  run,
  tempDir,
} from "../test-helpers/tools.mjs";
import { playedSeconds } from "../../core/image_frames.mjs";
import { pngBytes, webpBytes } from "../test-helpers/images.mjs";
import { RESULT } from "../test-helpers/wording.mjs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runRetime", () => {
  const a = `clips/${CLIPS.standard}`;

  // Project Whose One Scene Names Clip `a` at a Stale Length
  const stale = () => {
    const project = renderProject();
    editTimeline(project, (t) => {
      t.scenes = [
        {
          scene_index: 1,
          layout: "1",
          comp_start_frame: 0,
          comp_end_frame: 1,
          tiles: [{ clip_path: a, clip_frames: 1 }],
        },
        {
          scene_index: 2,
          layout: "sign-off",
          comp_start_frame: 1,
          comp_end_frame: 2,
          tiles: [],
        },
      ];
    });

    return project;
  };
  const read = (project) =>
    JSON.parse(
      fs.readFileSync(
        path.join(project, "public", "scenes", "scenes.json"),
        "utf8",
      ),
    );
  test("rewrites the frame numbers from the clips' lengths", LIMIT, () => {
    const project = stale();
    assert.deepEqual(
      runRetime({
        projectPath: project,
        dryRun: false,
        measure: () => RENDER.second,
      }),
      ["scenes/scenes.json"],
    );
    const t = read(project);
    assert.equal(
      t.total_frames,
      RENDER.second + SPEC.SIGN_OFF_SECONDS * SPEC.DEFAULT_FPS,
    );
    assert.equal(t.scenes[0].tiles[0].clip_frames, RENDER.second);
  });
  test("a dry run names the file and writes nothing", LIMIT, () => {
    const project = stale();
    const before = read(project);
    assert.deepEqual(
      runRetime({
        projectPath: project,
        dryRun: true,
        measure: () => RENDER.second,
      }),
      ["scenes/scenes.json"],
    );
    assert.deepEqual(read(project), before);
  });
  test(
    "through main, an up-to-date project reports nothing to change",
    LIMIT,
    () => {
      const project = stale();
      runRetime({
        projectPath: project,
        dryRun: false,
        measure: () => RENDER.second,
      });
      const result = run(["retime"], {
        cwd: project,
        measure: () => RENDER.second,
      });
      assert.equal(result.status, 0);
      assert.equal(result.stdout, RESULT.framesAlreadyRight);
    },
  );
});

describe("remeasureScenes", () => {
  const fps = SPEC.DEFAULT_FPS;
  const a = `clips/${CLIPS.standard}`;
  const b = `clips/${CLIPS.second}`;
  const lengths = { [a]: RENDER.lastBatch, [b]: RENDER.second };
  const signOff = SPEC.SIGN_OFF_SECONDS * fps;
  const timeline = () => ({
    total_frames: 1,
    scenes: [
      {
        scene_index: 1,
        layout: "2h",
        comp_start_frame: 0,
        comp_end_frame: 1,
        tiles: [
          { clip_path: a, clip_frames: 1 },
          { clip_path: b, clip_frames: 1 },
        ],
      },
      {
        scene_index: 2,
        layout: "sign-off",
        comp_start_frame: 1,
        comp_end_frame: 1 + signOff,
        tiles: [],
      },
    ],
  });
  test("measures each clip once and writes only a changed file", LIMIT, () => {
    const project = renderProject();
    const file = path.join(project, "public", "scenes", "scenes.json");
    fs.writeFileSync(file, `${JSON.stringify(timeline(), null, 2)}\n`);
    const asked = [];
    const measure = (clip) => {
      asked.push(clip);

      return lengths[clip];
    };
    const deliverables = [{ scenePath: "scenes/scenes.json" }];
    assert.deepEqual(
      remeasureScenes({ projectPath: project, deliverables, fps, measure }),
      ["scenes/scenes.json"],
    );
    assert.deepEqual(asked, [a, b]);
    assert.deepEqual(
      remeasureScenes({ projectPath: project, deliverables, fps, measure }),
      [],
    );
  });
});

describe("clipMeasurer", () => {
  test(
    "measures a still by its name and an animation by its frames",
    LIMIT,
    () => {
      const project = tempDir();
      fs.symlinkSync(TEMPLATE_DIR, path.join(project, "remotion"));
      const clips = path.join(project, "public", "clips");
      fs.mkdirSync(clips, { recursive: true });
      const still = `clips/${IMAGES.still.name}`;
      const animated = `clips/${IMAGES.animated.name}`;
      fs.writeFileSync(path.join(project, "public", still), pngBytes());
      fs.writeFileSync(
        path.join(project, "public", animated),
        webpBytes(IMAGES.delays.webp),
      );
      const measure = clipMeasurer(project, SECOND.fps, IMAGES.extensions);
      assert.equal(measure(still), IMAGES.still.seconds * SECOND.fps);
      assert.equal(
        measure(animated),
        Math.floor(playedSeconds(IMAGES.delays.webp, KIT_SPEC) * SECOND.fps),
      );
    },
  );
  test(
    "measures a video in whole frames at the rate",
    { ...NEEDS_PACKAGES, ...LONG_LIMIT },
    () => {
      const project = tempDir();
      fs.symlinkSync(TEMPLATE_DIR, path.join(project, "remotion"));
      fs.mkdirSync(path.join(project, "public", "clips"), { recursive: true });
      const clip = `clips/${CLIPS.standard}`;
      spawnSync(DEMO_FFMPEG, [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=s=64x64:r=30:d=2",
        path.join(project, "public", clip),
      ]);
      assert.equal(clipMeasurer(project, SECOND.fps)(clip), 2 * SECOND.fps);
    },
  );
});

describe("imageKit", () => {
  test("reads the short-delay values of the project's Kit", LIMIT, () => {
    const project = tempDir();
    fs.symlinkSync(TEMPLATE_DIR, path.join(project, "remotion"));
    const kit = imageKit(project);
    assert.equal(kit.SHORT_DELAY_MS, KIT_SPEC.SHORT_DELAY_MS);
    assert.equal(kit.SHORT_DELAY_PLAYED_MS, KIT_SPEC.SHORT_DELAY_PLAYED_MS);
  });
  test("refuses a Kit older than image clips", LIMIT, () => {
    const project = tempDir();
    fs.mkdirSync(path.join(project, "remotion", "src"), { recursive: true });
    fs.writeFileSync(
      path.join(project, "remotion", "src", "kit_values.json"),
      "{}\n",
    );
    assert.throws(() => imageKit(project), /older than image clips/);
  });
});
