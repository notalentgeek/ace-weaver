// Tests for `core/timeline.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_timeline.mjs`

import {
  a,
  b,
  c,
  clip,
  clipContents,
  d,
  e,
  fakeProject,
  FIXTURE,
  FIXTURE_TIMELINE,
  LIMIT,
  tempSettings,
  VIDEO_EXTENSIONS,
} from "../test-helpers/tools.mjs";
import { AceWeaverError } from "../../errors.mjs";
import {
  assignSlots,
  autoFps,
  buildTimeline,
  clipFrames,
  groupClips,
  retimeTimeline,
} from "../../core/timeline.mjs";
import {
  CLIPS,
  DERIVED,
  KEPT,
  RENDER,
  SCRATCH,
  SECOND,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import { ERROR, PROBLEM, says } from "../test-helpers/wording.mjs";
import { runScenes } from "../../controllers/scenes.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// `README.md`'s Examples A and B are the specification: the clip names as
// typed, the invented clip lengths, and the file `ace-weaver scenes` must
// write. The copy in the fixture folder is checked against `README.md` by
// `node check_lists.mjs`.
function readmeExample(letter) {
  return JSON.parse(
    fs.readFileSync(path.join(FIXTURE, "readme_examples.json"), "utf8"),
  )[letter];
}

describe("clipFrames", () => {
  for (const { seconds, fps, frames, why } of KEPT.clipFrameCases) {
    test(
      `${seconds} s at ${fps} fps is ${frames} frames: ${why}`,
      LIMIT,
      () => {
        assert.equal(clipFrames(seconds, fps), frames);
      },
    );
  }
});

describe("groupClips", () => {
  test(
    "joins consecutive clips with one layout, up to its tile count",
    LIMIT,
    () => {
      const groups = groupClips([
        clip(a, "2h"),
        clip(b, "2h"),
        clip(c, "2h"),
        clip(d, "1"),
        clip(e, "2h"),
      ]);
      assert.deepEqual(
        groups.map((g) => [g.layout, g.clips.map((tile) => tile.path)]),
        [
          ["2h", [a, b]],
          ["2h", [c]],
          ["1", [d]],
          ["2h", [e]],
        ],
      );
    },
  );
});

describe("assignSlots", () => {
  const paths = (tiles) =>
    tiles.map((t) => `${t.path}${t.placeholder ? "*" : ""}`);
  test(
    "plain clips fill the slots in order and placeholders repeat the last clip",
    LIMIT,
    () => {
      assert.deepEqual(
        paths(
          assignSlots({ layout: "3a", clips: [clip(a, "3a"), clip(b, "3a")] }),
        ),
        [a, b, `${b}*`],
      );
    },
  );
  test(
    "an h clip takes the full-width tile: tile 1 in 3a, tile 3 in 3b",
    LIMIT,
    () => {
      assert.deepEqual(
        paths(
          assignSlots({
            layout: "3a",
            clips: [clip(a, "3a"), clip(b, "3a", "h")],
          }),
        ),
        [b, a, `${b}*`],
      );
      assert.deepEqual(
        paths(
          assignSlots({
            layout: "3b",
            clips: [clip(a, "3b", "h"), clip(b, "3b")],
          }),
        ),
        [b, `${b}*`, a],
      );
    },
  );
  test("v clips skip the full-width tile", LIMIT, () => {
    assert.deepEqual(
      paths(assignSlots({ layout: "3a", clips: [clip(a, "3a", "v")] })),
      [`${a}*`, a, `${a}*`],
    );
    assert.deepEqual(
      paths(
        assignSlots({
          layout: "3b",
          clips: [clip(a, "3b", "v"), clip(b, "3b", "v"), clip(c, "3b", "h")],
        }),
      ),
      [a, b, c],
    );
  });
  test("refuses two h clips, and three v clips", LIMIT, () => {
    assert.match(
      assignSlots({
        layout: "3a",
        clips: [clip(a, "3a", "h"), clip(b, "3a", "h")],
      }),
      says(PROBLEM.tooManyFullTiles(2)),
    );
    assert.match(
      assignSlots({
        layout: "3a",
        clips: [clip(a, "3a", "v"), clip(b, "3a", "v"), clip(c, "3a", "v")],
      }),
      says(PROBLEM.tooManyOtherTiles(3)),
    );
  });
});

describe("ace-weaver scenes on README Examples A and B", () => {
  for (const letter of ["A", "B"]) {
    test(
      `writes Example ${letter} exactly, renaming the typed names to lowercase`,
      LIMIT,
      () => {
        const { names, file } = readmeExample(letter);
        const { folderName, ...readme } = KEPT.readmeExampleProject;
        const project = fakeProject(
          Object.fromEntries(names.map((n) => [n, n])),
          folderName,
          readme,
        );
        const frames = Object.fromEntries(
          names.map((n, i) => [
            path.join("clips", n),
            KEPT.readmeExampleFrames[i],
          ]),
        );
        runScenes({
          videoExtensionsFile: VIDEO_EXTENSIONS,
          ...tempSettings(),
          projectPath: project,
          force: false,
          dryRun: false,
          measure: (p) => frames[p],
        });
        const written = path.join(project, "public", "scenes", "scenes.json");
        assert.deepEqual(JSON.parse(fs.readFileSync(written, "utf8")), file);
        assert.deepEqual(
          Object.keys(clipContents(project)),
          names.map((n) => n.toLowerCase()).sort(),
        );
      },
    );
  }
});

describe("buildTimeline", () => {
  const build = (clips, fps = STANDARD.fps) =>
    buildTimeline({ clips, fps, compId: DERIVED.compId, title: DERIVED.title });
  test("puts the title on scene 1 when there is one body scene", LIMIT, () => {
    const t = build([clip(a, "1")]);
    assert.deepEqual(
      t.scenes.map((s) => s.title_overlay),
      [true, false],
    );
  });
  test("puts the title on scene 2 when there are two or more", LIMIT, () => {
    assert.deepEqual(
      build([clip(a, "1"), clip(b, "2h")]).scenes.map((s) => s.title_overlay),
      [false, true, false],
    );
  });
  test("the sign-off is 3 s at the project rate", LIMIT, () => {
    const built = build([clip(a, "1", null, CLIPS.frames)], SECOND.fps);
    const last = built.scenes.at(-1);
    assert.deepEqual(
      [last.layout, last.comp_start_frame, last.comp_end_frame],
      [
        "sign-off",
        CLIPS.frames,
        CLIPS.frames + SPEC.SIGN_OFF_SECONDS * SECOND.fps,
      ],
    );
  });
  test("warns from 170 s, and past 180 s", LIMIT, () => {
    // The sign-off counts toward the length, so the clip is that much shorter.
    const at = (seconds) =>
      build([
        clip(a, "1", null, (seconds - SPEC.SIGN_OFF_SECONDS) * STANDARD.fps),
      ]).warnings;
    const { belowWarning, warning, cap, overCap } = KEPT.capSeconds;
    assert.deepEqual(at(belowWarning), {
      near_three_min_cap: false,
      over_three_min_cap: false,
      unplaced_clips: [],
    });
    assert.deepEqual(at(warning), {
      near_three_min_cap: true,
      over_three_min_cap: false,
      unplaced_clips: [],
    });
    assert.deepEqual(at(cap), {
      near_three_min_cap: true,
      over_three_min_cap: false,
      unplaced_clips: [],
    });
    assert.deepEqual(at(overCap), {
      near_three_min_cap: true,
      over_three_min_cap: true,
      unplaced_clips: [],
    });
  });
  test("lists every bad 3-tile group in one error", LIMIT, () => {
    assert.throws(
      () =>
        build([
          clip(a, "3a", "h"),
          clip(b, "3a", "h"),
          clip(c, "1"),
          clip(d, "3b", "h"),
          clip(e, "3b", "h"),
        ]),
      (error) =>
        error instanceof AceWeaverError &&
        says(`The group \`${a}\`, \`${b}\` has 2 clips`).test(error.message) &&
        says(`The group \`${d}\`, \`${e}\` has 2 clips`).test(error.message),
    );
  });
});

describe("autoFps", () => {
  for (const { rates, fps, why } of KEPT.autoFpsCases) {
    test(`${why}: ${fps}`, LIMIT, () => assert.equal(autoFps(rates), fps));
  }
  test("refuses when there is no clip", LIMIT, () => {
    assert.throws(() => autoFps([]), says(ERROR.noVideoForAuto));
  });
});

describe("retimeTimeline", () => {
  const fps = SPEC.DEFAULT_FPS;
  const signOff = SPEC.SIGN_OFF_SECONDS * fps;
  const a = `clips/${CLIPS.standard}`;
  const b = `clips/${CLIPS.second}`;
  const timeline = () => ({
    comp_id: DERIVED.compId,
    total_frames: 0,
    bed: FIXTURE_TIMELINE.bed,
    warnings: {
      near_three_min_cap: true,
      over_three_min_cap: true,
      unplaced_clips: [a],
    },
    scenes: [
      {
        scene_index: 1,
        layout: "2h",
        comp_start_frame: 0,
        comp_end_frame: 1,
        anchor_note: SCRATCH.anchorNote,
        tiles: [
          { clip_path: a, clip_frames: 1 },
          { clip_path: b, clip_frames: 1, placeholder: true },
        ],
      },
      {
        scene_index: 2,
        layout: "1",
        comp_start_frame: 1,
        comp_end_frame: 2,
        tiles: [{ clip_path: b, clip_frames: 1 }],
      },
      {
        scene_index: 3,
        layout: "sign-off",
        comp_start_frame: 2,
        comp_end_frame: 3,
        tiles: [],
      },
    ],
  });
  const lengths = { [a]: RENDER.lastBatch, [b]: RENDER.second };
  test(
    "each scene lasts as long as its longest clip, back to back from frame 0, then the sign-off",
    LIMIT,
    () => {
      const t = retimeTimeline(timeline(), (clip) => lengths[clip], fps);
      assert.deepEqual(
        t.scenes.map((s) => [s.comp_start_frame, s.comp_end_frame]),
        [
          [0, RENDER.second],
          [RENDER.second, 2 * RENDER.second],
          [2 * RENDER.second, 2 * RENDER.second + signOff],
        ],
      );
      assert.equal(t.total_frames, 2 * RENDER.second + signOff);
      assert.deepEqual(
        t.scenes[0].tiles.map((x) => x.clip_frames),
        [RENDER.lastBatch, RENDER.second],
      );
    },
  );
  test(
    "keeps every other field, and works the length warnings out again",
    LIMIT,
    () => {
      const t = retimeTimeline(timeline(), (clip) => lengths[clip], fps);
      assert.equal(t.bed, FIXTURE_TIMELINE.bed);
      assert.equal(t.scenes[0].anchor_note, SCRATCH.anchorNote);
      assert.equal(t.scenes[0].tiles[1].placeholder, true);
      assert.deepEqual(t.warnings, {
        near_three_min_cap: false,
        over_three_min_cap: false,
        unplaced_clips: [a],
      });
    },
  );
  test("a new frame rate changes the sign-off's length", LIMIT, () => {
    const t = retimeTimeline(timeline(), (clip) => lengths[clip], 2 * fps);
    assert.equal(
      t.scenes.at(-1).comp_end_frame - t.scenes.at(-1).comp_start_frame,
      2 * signOff,
    );
  });
});
