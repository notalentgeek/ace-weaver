// Tests for `core/batch.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_batch.mjs`

import { AceWeaverError, UsageError } from "../../errors.mjs";
import {
  batchFileName,
  batchFolder,
  batchFrameCount,
  batchTimeoutSeconds,
  batchTryPattern,
  batchVerdict,
  chosenDeliverables,
  deliverableAudio,
  FINISH_PASSES,
  finishedBase,
  passOutput,
  planBatches,
  previewBatchFile,
  previewJobs,
  previewOutput,
  previewPlans,
  previewRanges,
  renderJobs,
} from "../../core/batch.mjs";
import { batchJobs, LIMIT, SETTINGS } from "../test-helpers/tools.mjs";
import {
  DERIVED,
  RENDER,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import { renderSlug } from "../../core/project_name.mjs";
import assert from "node:assert/strict";
import path from "node:path";

describe("batchFrameCount", () => {
  test("a batch is 10 s at the project's frame rate", LIMIT, () => {
    assert.equal(
      batchFrameCount(SPEC.DEFAULT_FPS),
      SPEC.BATCH_SECONDS * SPEC.DEFAULT_FPS,
    );
    assert.equal(
      batchFrameCount(2 * SPEC.DEFAULT_FPS),
      2 * SPEC.BATCH_SECONDS * SPEC.DEFAULT_FPS,
    );
  });
});

describe("planBatches", () => {
  test(
    "splits the frames into full batches and one shorter last batch",
    LIMIT,
    () => {
      const size = batchFrameCount(SPEC.DEFAULT_FPS);
      assert.deepEqual(planBatches(RENDER.frames, size), [
        { start: 0, count: size },
        { start: size, count: size },
        { start: 2 * size, count: RENDER.lastBatch },
      ]);
      assert.deepEqual(planBatches(size, size), [{ start: 0, count: size }]);
      assert.deepEqual(planBatches(1, size), [{ start: 0, count: 1 }]);
    },
  );
});

describe("batchFolder", () => {
  test(
    "one deliverable uses batches/, several use batches_video_<n>/",
    LIMIT,
    () => {
      assert.equal(batchFolder(1, 1), "batches");
      assert.equal(batchFolder(2, 2), "batches_video_2");
    },
  );
});

describe("batchFileName", () => {
  test(
    "a batch file names its zero-padded start frame and its try",
    LIMIT,
    () => {
      assert.equal(
        batchFileName(batchFrameCount(SPEC.DEFAULT_FPS), 2),
        "batch_00300_try2.mp4",
      );
    },
  );
});

describe("batchTimeoutSeconds", () => {
  test(
    "the time limit is 10 s per frame over the concurrency, plus 600 s for the first batch",
    LIMIT,
    () => {
      const count = batchFrameCount(SPEC.DEFAULT_FPS);
      const base = SPEC.BATCH_SECONDS_PER_FRAME * count;
      assert.equal(
        batchTimeoutSeconds({ count, concurrency: 1, first: false }),
        base,
      );
      assert.equal(
        batchTimeoutSeconds({
          count,
          concurrency: RENDER.fastConcurrency,
          first: false,
        }),
        base / RENDER.fastConcurrency,
      );
      assert.equal(
        batchTimeoutSeconds({ count, concurrency: 1, first: true }),
        base + SPEC.FIRST_BATCH_EXTRA_SECONDS,
      );
    },
  );
});

describe("batchVerdict", () => {
  test(
    "the frame count decides a batch, and a small file only warns",
    LIMIT,
    () => {
      const expected = RENDER.lastBatch;
      const enough = SPEC.MIN_BYTES_PER_FRAME * expected;
      assert.equal(
        batchVerdict({ frames: null, expected, bytes: enough }),
        "failed",
      );
      assert.equal(
        batchVerdict({ frames: expected - 1, expected, bytes: enough }),
        "failed",
      );
      assert.equal(
        batchVerdict({ frames: 2 * expected, expected, bytes: enough }),
        "failed",
      );
      assert.equal(
        batchVerdict({ frames: expected, expected, bytes: enough }),
        "ok",
      );
      assert.equal(
        batchVerdict({ frames: expected, expected, bytes: enough - 1 }),
        "small",
      );
    },
  );
});

describe("renderJobs", () => {
  const deliverables = [
    { compId: DERIVED.compId, totalFrames: RENDER.frames },
    { compId: `${DERIVED.compId}Video2`, totalFrames: RENDER.second },
  ];
  test(
    "renders try 1 of every deliverable, then finishes, then the other tries",
    LIMIT,
    () => {
      const jobs = renderJobs({
        deliverables,
        fps: SPEC.DEFAULT_FPS,
        tries: SPEC.RENDER_TRIES,
      });
      const shape = jobs.map((j) =>
        j.kind === "finish"
          ? "finish"
          : `${j.tryNumber}:${j.deliverable}:${j.start}`,
      );
      const size = batchFrameCount(SPEC.DEFAULT_FPS);
      const pass = (t) => [
        `${t}:1:0`,
        `${t}:1:${size}`,
        `${t}:1:${2 * size}`,
        `${t}:2:0`,
      ];
      assert.deepEqual(shape, [...pass(1), "finish", ...pass(2), ...pass(3)]);
    },
  );
  test("one try puts the finish step last", LIMIT, () => {
    const jobs = renderJobs({ deliverables, fps: SPEC.DEFAULT_FPS, tries: 1 });
    assert.equal(jobs.at(-1).kind, "finish");
    assert.ok(batchJobs(jobs).every((j) => j.tryNumber === 1));
  });
  test("each batch lands in its deliverable's folder", LIMIT, () => {
    const jobs = batchJobs(
      renderJobs({ deliverables, fps: SPEC.DEFAULT_FPS, tries: 1 }),
    );
    assert.equal(
      jobs[0].file,
      path.join("render", "batches_video_1", "batch_00000_try1.mp4"),
    );
    assert.equal(
      jobs.at(-1).file,
      path.join("render", "batches_video_2", "batch_00000_try1.mp4"),
    );
    const single = batchJobs(
      renderJobs({
        deliverables: deliverables.slice(0, 1),
        fps: SPEC.DEFAULT_FPS,
        tries: 1,
      }),
    );
    assert.equal(
      single[0].file,
      path.join("render", "batches", "batch_00000_try1.mp4"),
    );
  });
  test(
    "chosen deliverables give only their own jobs, under the same file names",
    LIMIT,
    () => {
      const all = renderJobs({
        deliverables,
        fps: SPEC.DEFAULT_FPS,
        tries: SPEC.RENDER_TRIES,
      });
      for (const videos of [[1], [2], [1, 2]]) {
        const jobs = renderJobs({
          deliverables,
          fps: SPEC.DEFAULT_FPS,
          tries: SPEC.RENDER_TRIES,
          videos,
        });
        assert.deepEqual(
          jobs,
          all.filter(
            (j) => j.kind === "finish" || videos.includes(j.deliverable),
          ),
        );
      }
    },
  );
});

describe("chosenDeliverables", () => {
  const deliverables = [1, 2, 3].map((n) => ({
    compId: `${DERIVED.compId}Video${n}`,
  }));
  test(
    "null keeps every deliverable, and numbers keep those with their places",
    LIMIT,
    () => {
      assert.deepEqual(
        chosenDeliverables(deliverables, null).map((d) => d.n),
        [1, 2, 3],
      );
      assert.deepEqual(chosenDeliverables(deliverables, [2]), [
        { ...deliverables[1], n: 2 },
      ]);
      assert.deepEqual(chosenDeliverables(deliverables, [1, 3]), [
        { ...deliverables[0], n: 1 },
        { ...deliverables[2], n: 3 },
      ]);
    },
  );
  test(
    "one number outside the project refuses the whole list, and is named",
    LIMIT,
    () => {
      for (const videos of [[0], [4], [1, 4]]) {
        assert.throws(
          () => chosenDeliverables(deliverables, videos),
          UsageError,
        );
      }
      assert.throws(
        () => chosenDeliverables(deliverables, [1, 4, 5]),
        says(ERROR.videoOutOfRange(3, [4, 5])),
      );
    },
  );
});

describe("finishedBase", () => {
  const settings = { ...SETTINGS, date: STANDARD.date };

  test("one deliverable has no _video_<n>, several do", LIMIT, () => {
    const base = `${renderSlug(settings)}_${STANDARD.compactDate}`;
    assert.equal(
      finishedBase({ settings, deliverableCount: 1, n: 1 }),
      path.join("render", base),
    );
    assert.equal(
      finishedBase({ settings, deliverableCount: 2, n: 2 }),
      path.join("render", `${base}_video_2`),
    );
  });
});

describe("passOutput", () => {
  test(
    "each pass writes the bare, _normalized, or _declicked file",
    LIMIT,
    () => {
      assert.deepEqual(
        FINISH_PASSES.map((pass) => passOutput("b", pass)),
        ["b.mp4", "b_normalized.mp4", "b_declicked.mp4"],
      );
    },
  );
});

describe("previewRanges", () => {
  const slide = 9;
  // Body scenes of `length` frames with these layouts run back to back, then
  // comes the sign-off.
  const timelineOf = (layouts, length = RENDER.second) => ({
    scenes: [
      ...layouts.map((layout, i) => ({
        scene_index: i + 1,
        layout,
        comp_start_frame: i * length,
        comp_end_frame: (i + 1) * length,
        tiles: [],
      })),
      {
        scene_index: layouts.length + 1,
        layout: "sign-off",
        comp_start_frame: layouts.length * length,
        comp_end_frame: layouts.length * length + 1,
        tiles: [],
      },
    ],
  });

  test(
    "by default picks 2h, 2v, 3a, 3b, and 4, each starting a slide early",
    LIMIT,
    () => {
      const { ranges } = previewRanges({
        timeline: timelineOf(["1", "2h", "2v", "3a", "1", "4", "1"]),
        scenes: null,
        slideFrames: slide,
      });
      const L = RENDER.second;
      assert.deepEqual(ranges, [
        { start: L - slide, end: 4 * L, scenes: [2, 3, 4] },
        { start: 5 * L - slide, end: 6 * L, scenes: [6] },
      ]);
    },
  );
  test(
    "named scenes are taken whatever their layout; the first scene starts at frame 0",
    LIMIT,
    () => {
      const { ranges } = previewRanges({
        timeline: timelineOf(["1", "2h", "1"]),
        scenes: [1, 3],
        slideFrames: slide,
      });
      assert.deepEqual(
        ranges.map((r) => [r.start, r.scenes]),
        [
          [0, [1]],
          [2 * RENDER.second - slide, [3]],
        ],
      );
    },
  );
  test(
    "a number that names no body scene, the sign-off included, is reported",
    LIMIT,
    () => {
      assert.deepEqual(
        previewRanges({
          timeline: timelineOf(["1"]),
          scenes: [2, 5],
          slideFrames: slide,
        }).unknown,
        [2, 5],
      );
    },
  );
});

describe("previewJobs", () => {
  const slide = 9;

  test(
    "jobs split each range into batches and end with the finish step",
    LIMIT,
    () => {
      const size = batchFrameCount(SPEC.DEFAULT_FPS);
      const jobs = previewJobs({
        plans: [
          {
            n: 2,
            compId: DERIVED.compId,
            ranges: [{ start: slide, end: slide + size + RENDER.lastBatch }],
          },
        ],
        deliverableCount: 2,
        size,
      });
      const previewFile = (start) => {
        const name = `video_2_batch_${String(start).padStart(5, "0")}.mp4`;

        return path.join("render", "test_preview", name);
      };
      assert.deepEqual(
        jobs.map((j) =>
          j.kind === "finish" ? "finish" : [j.start, j.count, j.file],
        ),
        [
          [slide, size, previewFile(slide)],
          [slide + size, RENDER.lastBatch, previewFile(slide + size)],
          "finish",
        ],
      );
    },
  );
});

describe("previewOutput", () => {
  test(
    "the stitched preview is test_preview.mp4, or test_preview_video_<n>.mp4 with several deliverables",
    LIMIT,
    () => {
      assert.equal(
        previewOutput(1, 1),
        path.join("render", "test_preview", "test_preview.mp4"),
      );
      assert.equal(
        previewOutput(2, 2),
        path.join("render", "test_preview", "test_preview_video_2.mp4"),
      );
    },
  );
});

describe("batchTryPattern", () => {
  test("matches every copy of one batch and no other batch", LIMIT, () => {
    const pattern = batchTryPattern(0);
    assert.ok([1, 2, 12].every((t) => pattern.test(batchFileName(0, t))));
    assert.ok(!pattern.test(batchFileName(RENDER.second, 1)));
    assert.ok(!pattern.test("batch_00000.mp4"));
  });
});

describe("previewBatchFile", () => {
  test("names the video only when the project has several", LIMIT, () => {
    const name = (count) => path.basename(previewBatchFile(count, 1, 0));
    assert.equal(name(1), "batch_00000.mp4");
    assert.equal(name(2), "video_1_batch_00000.mp4");
  });
});

describe("previewPlans", () => {
  const signOff = {
    scene_index: 2,
    layout: "sign-off",
    comp_start_frame: 30,
    comp_end_frame: 60,
  };
  const deliverable = (layout, n) => ({
    compId: `${DERIVED.compId}Video${n}`,
    scenePath: `scenes/scenes_video_${n}.json`,
    timeline: {
      scenes: [
        { scene_index: 1, layout, comp_start_frame: 0, comp_end_frame: 30 },
        signOff,
      ],
    },
  });
  const plan = (changes) =>
    previewPlans({
      deliverables: [deliverable("2h", 1), deliverable("1", 2)],
      scenes: null,
      slideFrames: 0,
      videos: null,
      ...changes,
    });
  test("leaves out a video with no scene to look at", LIMIT, () => {
    assert.deepEqual(plan({}), [
      {
        n: 1,
        compId: `${DERIVED.compId}Video1`,
        ranges: [{ start: 0, end: 30, scenes: [1] }],
      },
    ]);
  });
  test("scenes need one video, and must exist there", LIMIT, () => {
    assert.deepEqual(
      plan({ scenes: [1], videos: [2] }).map((p) => p.n),
      [2],
    );
    assert.throws(
      () => plan({ scenes: [1] }),
      says(ERROR.videoNeeded(2, null, [1])),
    );
    assert.throws(
      () => plan({ scenes: [9], videos: [2] }),
      says(ERROR.noBodyScene("public/scenes/scenes_video_2.json", [9])),
    );
  });
  test("refuses a project with nothing to preview", LIMIT, () => {
    assert.throws(() => plan({ videos: [2] }), AceWeaverError);
  });
});

describe("deliverableAudio", () => {
  test("sits beside the batches of its deliverable", LIMIT, () => {
    assert.equal(
      deliverableAudio(1, 1),
      path.join("render", "batches", "audio.wav"),
    );
    assert.equal(
      deliverableAudio(2, 2),
      path.join("render", "batches_video_2", "audio.wav"),
    );
  });
});
