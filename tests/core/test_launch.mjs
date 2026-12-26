// Tests for `core/launch.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_launch.mjs`

import {
  CLIPS,
  IMAGES,
  PATHS,
  SCRATCH,
  SPEC,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  diskWarning,
  fallbackLines,
  filesNeeded,
  launchCheck,
  refusalLines,
} from "../../core/launch.mjs";
import { FIX, PROBLEM, WARNING } from "../test-helpers/wording.mjs";
import { FIXTURE_TIMELINE, LIMIT } from "../test-helpers/tools.mjs";
import { inPublic, MONOGRAM, PACKAGES_FOLDER } from "../../project_paths.mjs";
import { lastFramePath } from "../../core/clip_name.mjs";
import assert from "node:assert/strict";

const CLIP = `clips/${CLIPS.standard}`;
const FONT = SCRATCH.font;
const KIT = {
  MONOGRAM_PATH: MONOGRAM,
  SIGN_OFF_FONT_PATH: FONT,
  TITLE_FONTS: [],
};

function check(options = {}) {
  return launchCheck({
    scenes: scenes(),
    kit: KIT,
    allowNull: false,
    hasPackages: true,
    present: everything(),
    symlinks: [],
    ...options,
  });
}

const everything = () => new Set(filesNeeded(scenes(), KIT));

function scenes(timeline = {}) {
  return [
    {
      scenePath: "scenes/scenes.json",
      timeline: {
        background: FIXTURE_TIMELINE.background,
        bed: FIXTURE_TIMELINE.bed,
        scenes: [
          {
            scene_index: 1,
            tiles: [{ clip_path: CLIP }],
          },
        ],
        ...timeline,
      },
    },
  ];
}

const without = (file) => new Set([...everything()].filter((f) => f !== file));

describe("filesNeeded", () => {
  test(
    "names each clip, its last frame, the media, and the fonts",
    LIMIT,
    () => {
      assert.deepEqual(
        [...everything()].sort(),
        [
          CLIP,
          lastFramePath(CLIP),
          FIXTURE_TIMELINE.background,
          FIXTURE_TIMELINE.bed,
          FONT,
          MONOGRAM,
        ].sort(),
      );
    },
  );
});

describe("filesNeeded on an image clip", () => {
  test("names no last frame for an image", LIMIT, () => {
    const image = `clips/${IMAGES.still.name}`;
    const files = filesNeeded(
      scenes({
        scenes: [{ scene_index: 1, tiles: [{ clip_path: image }] }],
      }),
      KIT,
      IMAGES.extensions,
    );
    assert.ok(files.includes(image));
    assert.ok(!files.includes(lastFramePath(image)));
  });
});

describe("launchCheck", () => {
  test("a complete project passes", LIMIT, () => {
    assert.deepEqual(check(), { refusals: [], missing: [], extract: false });
  });
  test("an image clip needs no extraction", LIMIT, () => {
    const image = `clips/${IMAGES.still.name}`;
    const withImage = scenes({
      scenes: [{ scene_index: 1, tiles: [{ clip_path: image }] }],
    });
    const present = new Set([...everything(), image]);
    assert.equal(
      check({ scenes: withImage, present, imageExtensions: IMAGES.extensions })
        .extract,
      false,
    );
    assert.equal(check({ scenes: withImage, present }).extract, true);
  });
  test("a file without a fallback refuses the launch", LIMIT, () => {
    assert.equal(check({ hasPackages: false }).refusals.length, 1);
    assert.equal(check({ present: without(CLIP) }).refusals.length, 1);
    assert.equal(check({ kit: null }).refusals.length, 1);
    assert.equal(check({ symlinks: [CLIP] }).refusals.length, 1);
  });
  test("a file with a fallback is missing, and refuses nothing", LIMIT, () => {
    for (const file of [
      FIXTURE_TIMELINE.background,
      FIXTURE_TIMELINE.bed,
      FONT,
      MONOGRAM,
    ]) {
      const { refusals, missing } = check({ present: without(file) });
      assert.deepEqual(refusals, []);
      assert.deepEqual(
        missing.map((m) => m.path),
        [file],
      );
      assert.ok(
        missing.every((m) => typeof m.fix === "string"),
        file,
      );
    }
  });
  test("an empty bed refuses a final render and not a preview", LIMIT, () => {
    assert.equal(check({ scenes: scenes({ bed: null }) }).refusals.length, 1);
    assert.equal(
      check({ scenes: scenes({ bed: null }), allowNull: true }).refusals.length,
      0,
    );
  });
  test("a placeholder refuses a final render and not a preview", LIMIT, () => {
    const tiles = [{ clip_path: CLIP }, { clip_path: CLIP, placeholder: true }];
    const filled = scenes({ scenes: [{ scene_index: 4, tiles }] });
    assert.deepEqual(check({ scenes: filled }).refusals, [
      {
        place: inPublic("scenes/scenes.json"),
        problem: PROBLEM.hasPlaceholder(4),
        fix: FIX.arrangeScenes,
      },
    ]);
    assert.deepEqual(check({ scenes: filled, allowNull: true }).refusals, []);
  });
  test("a missing last frame asks for the extraction", LIMIT, () => {
    assert.equal(
      check({ present: without(lastFramePath(CLIP)) }).extract,
      true,
    );
  });
});

describe("diskWarning", () => {
  test(
    "the disk needs room for one batch, which grows with the frame rate",
    LIMIT,
    () => {
      for (const fps of [SPEC.DEFAULT_FPS, 2 * SPEC.DEFAULT_FPS]) {
        const needed = SPEC.TEMP_BYTES_PER_FRAME * SPEC.BATCH_SECONDS * fps;
        const warn = (free) => diskWarning({ free, fps, folder: PATHS.target });
        assert.equal(warn(needed), null);
        assert.equal(
          warn(needed - 1),
          WARNING.lowDisk(needed - 1, needed, PATHS.target),
        );
      }
    },
  );
});

describe("refusalLines", () => {
  test("gives each refusal as one sentence with its fix", LIMIT, () => {
    const [line] = refusalLines([
      {
        place: PACKAGES_FOLDER,
        problem: PROBLEM.missing,
        fix: FIX.installPackages,
      },
    ]);
    assert.equal(
      line,
      `${PROBLEM.atPlaceLine(PACKAGES_FOLDER, PROBLEM.missing)} ${FIX.installPackages}`,
    );
  });
});

describe("fallbackLines", () => {
  test(
    "names each missing file and what the video shows without it",
    LIMIT,
    () => {
      const [line] = fallbackLines([
        { path: MONOGRAM, fallback: PROBLEM.monogramLeftOut },
      ]);
      assert.equal(
        line,
        WARNING.shown(
          WARNING.fallback(inPublic(MONOGRAM), PROBLEM.monogramLeftOut),
        ),
      );
    },
  );
});
