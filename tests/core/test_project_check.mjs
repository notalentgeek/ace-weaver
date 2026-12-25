// Tests for `core/project_check.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/core/test_project_check.mjs`

import {
  ALLOWED_VALUES,
  FIXTURE_TIMELINE,
  LIMIT,
  SCENE_SCHEMA,
  SETTINGS,
} from "../test-helpers/tools.mjs";
import {
  clipFindings,
  filesNamedBy,
  placeholderScenes,
  sceneFindings,
  sceneShapeFindings,
  settingsFindings,
  shotTypeFindings,
  unusedClipFindings,
} from "../../core/project_check.mjs";
import {
  CLIPS,
  FILES,
  IMAGES,
  KEPT,
  LISTS,
  SECOND,
  SPEC,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { lastFrameName } from "../../core/clip_name.mjs";
import { PROBLEM } from "../test-helpers/wording.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";

const lists = {
  sports: Object.keys(LISTS.shotTypes.sports),
  venues: LISTS.venues,
  sessionTypes: LISTS.sessionTypes,
};
const allowed = JSON.parse(fs.readFileSync(ALLOWED_VALUES, "utf8"));
const context = {
  allowed,
  extensions: { image: IMAGES.extensions, video: ["mp4"] },
  settings: SETTINGS,
  catalog: LISTS.shotTypes,
};
const levels = (findings) => findings.map((f) => f.level);

describe("settingsFindings", () => {
  test(
    "passes good settings, and names an unlisted part as a warning",
    LIMIT,
    () => {
      assert.deepEqual(settingsFindings(SETTINGS, lists, STANDARD.version), []);
      assert.deepEqual(
        levels(
          settingsFindings(
            { ...SETTINGS, venue: UNLISTED.venue },
            lists,
            STANDARD.version,
          ),
        ),
        ["warning"],
      );
    },
  );
  test(
    "calls a missing key, a low frame rate, and an empty sign-off text errors",
    LIMIT,
    () => {
      const { sport: _sport, ...lacking } = SETTINGS;
      assert.deepEqual(levels(settingsFindings(lacking, lists)), ["error"]);
      assert.deepEqual(
        levels(settingsFindings({ ...SETTINGS, fps: SPEC.MIN_FPS - 1 }, lists)),
        ["error"],
      );
      assert.deepEqual(
        levels(settingsFindings({ ...SETTINGS, sign_off_text: "" }, lists)),
        ["error"],
      );
    },
  );
  test("calls a project without a version stamp an error", LIMIT, () => {
    const { ace_weaver: _stamp, ...unstamped } = SETTINGS;
    const [only, ...rest] = settingsFindings(
      unstamped,
      lists,
      STANDARD.version,
    );
    assert.deepEqual(rest, []);
    assert.equal(only.level, "error");
    assert.equal(only.problem, PROBLEM.noStamp);
  });
  test(
    "warns about a project brought up to date by a newer ace-weaver",
    LIMIT,
    () => {
      const newer = {
        ...SETTINGS,
        ace_weaver: { created_with: null, updated_with: SECOND.version },
      };
      const [only, ...rest] = settingsFindings(newer, lists, STANDARD.version);
      assert.deepEqual(rest, []);
      assert.equal(only.level, "warning");
      assert.equal(
        only.problem,
        PROBLEM.newerStamp(SECOND.version, STANDARD.version),
      );
      assert.deepEqual(settingsFindings(newer, lists, SECOND.version), []);
    },
  );
});

describe("clipFindings", () => {
  test("passes a clip beside its last frame", LIMIT, () => {
    assert.deepEqual(
      clipFindings([CLIPS.standard, lastFrameName(CLIPS.standard)], context),
      [],
    );
  });
  test(
    "names a bad name, a repeated number, and a file that isn't a clip",
    LIMIT,
    () => {
      const problems = (names) =>
        clipFindings(
          names.flatMap((n) => [n, lastFrameName(n)]),
          context,
        );
      assert.deepEqual(levels(problems([KEPT.badClipNames.noLayout])), [
        "error",
      ]);
      assert.deepEqual(levels(problems([CLIPS.standard, CLIPS.sameNumber])), [
        "error",
      ]);
      assert.deepEqual(levels(clipFindings([FILES.notVideo], context)), [
        "warning",
      ]);
    },
  );
  test("passes image clips, which need no last frame", LIMIT, () => {
    const { animated, still } = IMAGES.checkedClips;
    const kinds = {
      [still]: IMAGES.kinds.stillPng,
      [animated]: { kind: "animated", format: "GIF" },
    };
    assert.deepEqual(
      clipFindings([still, animated], { ...context, kinds }),
      [],
    );
  });
  test("calls a still image without its seconds an error", LIMIT, () => {
    const name = IMAGES.checkedClips.noDuration;
    const [only, ...rest] = clipFindings([name], {
      ...context,
      kinds: { [name]: IMAGES.kinds.stillPng },
    });
    assert.deepEqual(rest, []);
    assert.equal(only.level, "error");
    assert.equal(
      only.problem,
      PROBLEM.noDuration("PNG", IMAGES.checkedClips.still),
    );
  });
  test(
    "skips an image missing from kinds, which the caller reports",
    LIMIT,
    () => {
      assert.deepEqual(clipFindings([IMAGES.checkedClips.still], context), []);
    },
  );
});

describe("filesNamedBy", () => {
  test("lists each clip once and leaves placeholders out", LIMIT, () => {
    const clip = `clips/${CLIPS.standard}`;
    const timeline = {
      background: null,
      bed: FIXTURE_TIMELINE.bed,
      scenes: [
        {
          tiles: [
            { clip_path: clip },
            { clip_path: clip },
            { clip_path: CLIPS.second, placeholder: true },
          ],
        },
      ],
    };
    assert.deepEqual(filesNamedBy(timeline), {
      clips: [clip],
      media: [FIXTURE_TIMELINE.bed],
    });
  });
});

describe("sceneFindings", () => {
  test("names each absent file and an overlong deliverable", LIMIT, () => {
    const { clips, media } = filesNamedBy(FIXTURE_TIMELINE);
    const find = (timeline, present) =>
      sceneFindings("scenes/scenes.json", timeline, {
        present: new Set(present),
        fps: SPEC.DEFAULT_FPS,
      });
    assert.deepEqual(find(FIXTURE_TIMELINE, [...clips, ...media]), []);
    assert.ok(
      find(FIXTURE_TIMELINE, clips).every((f) => f.level === "error") &&
        find(FIXTURE_TIMELINE, clips).length === media.length,
    );
    const long = {
      ...FIXTURE_TIMELINE,
      total_frames: (SPEC.DELIVERABLE_CEILING_SECONDS + 1) * SPEC.DEFAULT_FPS,
    };
    assert.deepEqual(levels(find(long, [...clips, ...media])), ["error"]);
  });
});

describe("unusedClipFindings", () => {
  test("names only clips no scene uses, never a last frame", LIMIT, () => {
    const still = IMAGES.checkedClips.still;
    const names = [
      CLIPS.standard,
      CLIPS.second,
      FILES.notVideo,
      still,
      lastFrameName(CLIPS.second),
    ];
    assert.deepEqual(
      unusedClipFindings(names, {
        used: new Set([`clips/${CLIPS.standard}`]),
        extensions: context.extensions,
      }).map((f) => f.place),
      [`public/clips/${CLIPS.second}`, `public/clips/${still}`],
    );
  });
});

describe("shotTypeFindings", () => {
  const HYPHENATED_CLIP = `1-1-mc-fill-${UNLISTED.hyphenatedShotType}.mp4`;
  const find = (names) =>
    shotTypeFindings(names, {
      ...context,
      readWith: [...LISTS.shotTypes.sports.padel, ...LISTS.shotTypes.universal],
    });
  test("warns about a word the sport lacks, read as a whole", LIMIT, () => {
    const [warning, ...rest] = find([HYPHENATED_CLIP, CLIPS.second]);
    assert.deepEqual(rest, []);
    assert.equal(warning.level, "warning");
    assert.equal(
      warning.problem,
      PROBLEM.unlistedShotTypes([UNLISTED.hyphenatedShotType], SETTINGS.sport),
    );
  });
  test("reads a still image's seconds apart from its shot types", LIMIT, () => {
    const name = `7-1-mc-fill-5-${UNLISTED.hyphenatedShotType}.png`;
    const [warning, ...rest] = shotTypeFindings([name], {
      ...context,
      kinds: { [name]: IMAGES.kinds.stillPng },
      readWith: [...LISTS.shotTypes.sports.padel, ...LISTS.shotTypes.universal],
    });
    assert.deepEqual(rest, []);
    assert.equal(
      warning.problem,
      PROBLEM.unlistedShotTypes([UNLISTED.hyphenatedShotType], SETTINGS.sport),
    );
  });
  test(
    "leaves a name that doesn't parse, and a last frame, alone",
    LIMIT,
    () => {
      assert.deepEqual(
        find([KEPT.badClipNames.noNumber, lastFrameName(HYPHENATED_CLIP)]),
        [],
      );
    },
  );
});

describe("sceneShapeFindings", () => {
  const schema = JSON.parse(fs.readFileSync(SCENE_SCHEMA, "utf8"));
  const find = (timeline) =>
    sceneShapeFindings("scenes/scenes.json", timeline, schema);
  test(
    "passes the example, and calls a leftover fps a broken convention",
    LIMIT,
    () => {
      assert.deepEqual(find(FIXTURE_TIMELINE), []);
      assert.deepEqual(levels(find({ ...FIXTURE_TIMELINE, fps: 30 })), [
        "convention",
      ]);
    },
  );
  test(
    "a missing key and a file that isn't an object are errors",
    LIMIT,
    () => {
      const { title: _title, ...lacking } = FIXTURE_TIMELINE;
      assert.deepEqual(levels(find(lacking)), ["error"]);
      assert.ok(levels(find(null)).includes("error"));
    },
  );
});

describe("placeholderScenes", () => {
  test("numbers each scene with a tile that only repeats a clip", LIMIT, () => {
    const scenes = [
      { scene_index: 1, tiles: [{ placeholder: false }] },
      {
        scene_index: 2,
        tiles: [{ placeholder: false }, { placeholder: true }],
      },
      { scene_index: 3, tiles: [] },
    ];
    assert.deepEqual(placeholderScenes({ scenes }), [2]);
    assert.deepEqual(placeholderScenes({}), []);
  });
});
