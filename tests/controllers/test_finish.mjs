// Tests for `controllers/finish.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_finish.mjs`

import { AceWeaverError } from "../../errors.mjs";
import {
  batchFileName,
  batchFrameCount,
  deliverableAudio,
  FINISH_PASSES,
  finishedBase,
  passOutput,
  planBatches,
  previewBatchFile,
  previewOutput,
  renderJobs,
} from "../../core/batch.mjs";
import {
  DERIVED,
  NOW,
  PATHS,
  RENDER,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, PROBLEM, says } from "../test-helpers/wording.mjs";
import {
  fakeSystemctl,
  LIMIT,
  LOUDNESS,
  renderProject,
  renderRun,
  SETTINGS,
  tempDir,
} from "../test-helpers/tools.mjs";
import { readProject } from "../../adapters/project/project.mjs";
import {
  runFinish,
  runFinishSelfTest,
  runPreviewFinish,
} from "../../controllers/finish.mjs";
import { selfTestBatchArgs } from "../../adapters/ffmpeg.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runFinish", () => {
  const two = [
    { compId: DERIVED.compId, totalFrames: RENDER.frames },
    { compId: `${DERIVED.compId}Video2`, totalFrames: RENDER.second },
  ];

  // Project Holding Every Try-1 Batch of `deliverables`
  const finishProject = (deliverables) => {
    const project = renderProject(deliverables.map((d) => d.totalFrames));
    for (const job of renderJobs({
      deliverables,
      fps: SPEC.DEFAULT_FPS,
      tries: 1,
    }).filter((j) => j.kind === "batch")) {
      fs.mkdirSync(path.dirname(path.join(project, job.file)), {
        recursive: true,
      });
      fs.writeFileSync(path.join(project, job.file), "");
    }

    return project;
  };
  const passOf = (args) =>
    args.includes("concat")
      ? "stitch"
      : args.includes("adeclick")
        ? "declick"
        : "normalize";

  // The fake FFmpeg writes its output and returns 0, unless `fail(pass, n)`
  // says otherwise.
  const finish = (
    project,
    deliverables,
    {
      fail = () => false,
      retries = SPEC.FINISH_RETRIES,
      noOutput = false,
      videos = null,
      loudness = () => LOUDNESS,
    } = {},
  ) => {
    const calls = [];
    const events = [];
    const failed = runFinish({
      projectPath: project,
      deliverables,
      fps: SPEC.DEFAULT_FPS,
      settings: readProject(project),
      finishRetries: retries,
      videos,
      log: (line) => events.push(line),
      renderAudio: ({ file }) => {
        const n = /_video_(\d+)/.exec(file)?.[1] ?? "1";
        calls.push(`audio:${n}`);
        if (fail("audio", n, calls)) {
          return 1;
        }
        fs.writeFileSync(path.join(project, file), "");

        return 0;
      },
      measureLoudness: (input) => {
        calls.push(`measure:${/_video_(\d+)/.exec(input)?.[1] ?? "1"}`);

        return loudness(input);
      },
      ffmpeg: (args) => {
        const output = args.at(-1);
        const n = /_video_(\d+)/.exec(output)?.[1] ?? "1";
        calls.push(`${passOf(args)}:${n}`);
        if (fail(passOf(args), n, calls)) {
          return 1;
        }
        if (!noOutput) {
          fs.writeFileSync(output, "");
        }

        return 0;
      },
    });

    return { failed, calls, events };
  };
  test(
    "stitches every deliverable, then normalizes every one, then declicks every one",
    LIMIT,
    () => {
      const project = finishProject(two);
      const { failed, calls, events } = finish(project, two);
      assert.deepEqual(failed, []);
      assert.deepEqual(calls, [
        "audio:1",
        "stitch:1",
        "audio:2",
        "stitch:2",
        "measure:1",
        "normalize:1",
        "measure:2",
        "normalize:2",
        "declick:1",
        "declick:2",
      ]);
      assert.match(events.at(-1), says("SHIP 2 deliverables are ready"));
      const settings = readProject(project);
      for (const n of [1, 2]) {
        const base = finishedBase({ settings, deliverableCount: 2, n });
        for (const pass of FINISH_PASSES) {
          const file = path.join(project, passOutput(base, pass));
          assert.ok(fs.existsSync(file));
        }
      }
    },
  );
  test(
    "one chosen deliverable is finished alone, under its own number",
    LIMIT,
    () => {
      const { failed, calls, events } = finish(finishProject(two), two, {
        videos: [2],
      });
      assert.deepEqual(failed, []);
      assert.deepEqual(calls, [
        "audio:2",
        "stitch:2",
        "measure:2",
        "normalize:2",
        "declick:2",
      ]);
      assert.match(events.at(-1), says("SHIP 1 deliverable is ready"));
    },
  );
  test("a failed pass is run again and then passes", LIMIT, () => {
    const { failed, calls } = finish(finishProject(two), two, {
      fail: (pass, n, c) =>
        pass === "normalize" &&
        n === "1" &&
        c.filter((x) => x === "normalize:1").length < 3,
    });
    assert.deepEqual(failed, []);
    assert.equal(calls.filter((c) => c === "normalize:1").length, 3);
  });
  test(
    "a deliverable that fails every retry stops alone, and the other finishes",
    LIMIT,
    () => {
      const { failed, calls } = finish(finishProject(two), two, {
        fail: (pass, n) => pass === "stitch" && n === "1",
      });
      assert.deepEqual(failed, [
        {
          deliverable: 1,
          pass: "stitch",
          reason: PROBLEM.failedAfterRetries(SPEC.FINISH_RETRIES),
        },
      ]);
      assert.equal(
        calls.filter((c) => c === "stitch:1").length,
        SPEC.FINISH_RETRIES + 1,
      );
      assert.ok(
        !calls.some(
          (c) => c === "measure:1" || c === "normalize:1" || c === "declick:1",
        ),
      );
      assert.deepEqual(
        calls.filter((c) => c.endsWith(":2")),
        ["audio:2", "stitch:2", "measure:2", "normalize:2", "declick:2"],
      );
    },
  );
  test(
    "a sound that fails every retry stops its deliverable before the stitch",
    LIMIT,
    () => {
      const { failed, calls } = finish(finishProject(two), two, {
        fail: (pass, n) => pass === "audio" && n === "1",
      });
      assert.deepEqual(failed, [
        {
          deliverable: 1,
          pass: "audio",
          reason: PROBLEM.failedAfterRetries(SPEC.FINISH_RETRIES),
        },
      ]);
      assert.equal(
        calls.filter((c) => c === "audio:1").length,
        SPEC.FINISH_RETRIES + 1,
      );
      assert.ok(!calls.includes("stitch:1"));
      assert.ok(calls.includes("declick:2"));
    },
  );
  test(
    "the stitch takes the whole sound, and gives each batch its exact length",
    LIMIT,
    () => {
      const project = finishProject(two.slice(0, 1));
      let stitch;
      let list;
      runFinish({
        projectPath: project,
        deliverables: two.slice(0, 1),
        fps: SPEC.DEFAULT_FPS,
        settings: readProject(project),
        finishRetries: 0,
        log: () => {},
        measureLoudness: () => LOUDNESS,
        renderAudio: ({ file }) => {
          fs.writeFileSync(path.join(project, file), "");

          return 0;
        },
        ffmpeg: (args) => {
          if (args.includes("concat")) {
            stitch = args;
            list = fs.readFileSync(args[args.indexOf("-i") + 1], "utf8");
          }
          fs.writeFileSync(args.at(-1), "");

          return 0;
        },
      });
      const audio = path.join(project, deliverableAudio(1, 1));
      assert.equal(stitch[stitch.lastIndexOf("-i") + 1], audio);
      assert.deepEqual(
        [...list.matchAll(/^duration (.+)$/gm)].map(([, s]) => Number(s)),
        planBatches(RENDER.frames, batchFrameCount(SPEC.DEFAULT_FPS)).map(
          (b) => b.count / SPEC.DEFAULT_FPS,
        ),
      );
    },
  );
  test(
    "a missing try-1 batch fails the stitch without running FFmpeg, naming the batch",
    LIMIT,
    () => {
      const project = finishProject(two.slice(0, 1));
      fs.rmSync(path.join(project, "render", "batches", batchFileName(0, 1)));
      const { failed, calls } = finish(project, two.slice(0, 1));
      assert.deepEqual(calls, []);
      assert.match(
        failed[0].reason,
        says(PROBLEM.batchesMissing(1, "batch_00000_try1.mp4")),
      );
    },
  );
  test(
    "a measuring pass with no report is a failed try, and the next try can pass",
    LIMIT,
    () => {
      let measures = 0;
      const { failed, calls } = finish(
        finishProject(two.slice(0, 1)),
        two.slice(0, 1),
        { loudness: () => ((measures += 1) === 1 ? null : LOUDNESS) },
      );
      assert.deepEqual(failed, []);
      assert.deepEqual(calls, [
        "audio:1",
        "stitch:1",
        "measure:1",
        "measure:1",
        "normalize:1",
        "declick:1",
      ]);
    },
  );
  test(
    "an FFmpeg that exits 0 without writing its file is a failure",
    LIMIT,
    () => {
      const { failed } = finish(
        finishProject(two.slice(0, 1)),
        two.slice(0, 1),
        { noOutput: true, retries: 0 },
      );
      assert.deepEqual(failed, [
        {
          deliverable: 1,
          pass: "stitch",
          reason: PROBLEM.failedAfterRetries(0),
        },
      ]);
    },
  );
  test("leaves no .part file and no concat list behind", LIMIT, () => {
    const project = finishProject(two);
    finish(project, two, {
      fail: (pass, n) => pass === "declick" && n === "2",
    });
    const left = (dir) =>
      fs
        .readdirSync(dir, { recursive: true })
        .filter((f) => /\.part\.mp4$|_concat\.txt$/.test(f));
    assert.deepEqual(left(path.join(project, "render")), []);
  });
});

describe("runFinishSelfTest", () => {
  const project = { ...SETTINGS, date: STANDARD.date, fps: SPEC.DEFAULT_FPS };

  // An argument only one pass has tells which pass an FFmpeg call belongs to.
  const passOf = (args) => {
    const marks = [
      ["pcm_s16le", "audio"],
      ["lavfi", "batch"],
      ["concat", "stitch"],
      ["adeclick", "declick"],
    ];

    return marks.find(([mark]) => args.includes(mark))?.[1] ?? "normalize";
  };

  // The fake FFmpeg writes every file it is asked for, except in `failPass`.
  const fake = (failPass) => {
    const seen = [];
    const ffmpeg = (args) => {
      const pass = passOf(args);
      seen.push({ pass, output: args.at(-1) });
      if (pass === failPass) {
        return 1;
      }
      fs.writeFileSync(args.at(-1), "");

      return 0;
    };

    return { ffmpeg, seen };
  };
  test(
    "makes a 1 s batch, runs every finish pass on it, and leaves nothing behind",
    LIMIT,
    () => {
      const { ffmpeg, seen } = fake(null);
      runFinishSelfTest({ project, ffmpeg, measureLoudness: () => LOUDNESS });
      assert.deepEqual(
        seen.map((s) => s.pass),
        ["batch", "audio", "stitch", "normalize", "declick"],
      );
      assert.ok(
        !fs.existsSync(
          path.dirname(path.dirname(path.dirname(seen[0].output))),
        ),
      );
    },
  );
  test(
    "the batch is 1 s of black at the frame size and the project's rate, with a tone",
    LIMIT,
    () => {
      const args = selfTestBatchArgs({
        fps: SPEC.DEFAULT_FPS,
        output: PATHS.target,
      }).join(" ");
      const size = `${SPEC.FRAME_WIDTH}x${SPEC.FRAME_HEIGHT}`;
      assert.ok(args.includes(`color=black:s=${size}:r=${SPEC.DEFAULT_FPS}`));
      assert.ok(args.includes("sine=") && args.includes("-t 1 "));
    },
  );
  for (const pass of ["batch", "audio", "stitch", "normalize", "declick"]) {
    test(
      `a failing ${pass} stops the launch and names what failed`,
      LIMIT,
      () => {
        const expected =
          pass === "batch"
            ? says(ERROR.selfTestNoBatch)
            : says(`failed at \`${pass}\`:`);
        const selfTest = () =>
          runFinishSelfTest({
            project,
            ffmpeg: fake(pass).ffmpeg,
            measureLoudness: () => LOUDNESS,
          });
        assert.throws(selfTest, expected);
      },
    );
  }
  test("in runRender, a failed self-test starts nothing", LIMIT, () => {
    const project2 = renderProject();
    assert.throws(
      () =>
        renderRun({
          options: {},
          platform: "linux",
          hasSystemd: () => true,
          home: tempDir(),
          now: () => NOW,
          systemctl: fakeSystemctl(() => false).fn,
          projectPath: project2,
          dryRun: false,
          launch: () => assert.fail("launched"),
          selfTest: () => {
            throw new AceWeaverError("the finish self-test failed at stitch");
          },
        }),
      /self-test failed/,
    );
  });
});

describe("runPreviewFinish", () => {
  const plans = [
    {
      n: 1,
      compId: DERIVED.compId,
      ranges: [{ start: 0, end: RENDER.lastBatch, scenes: [1] }],
    },
  ];
  const size = batchFrameCount(SPEC.DEFAULT_FPS);
  const run = (project, ffmpeg) =>
    runPreviewFinish({
      projectPath: project,
      plans,
      deliverableCount: 1,
      size,
      ffmpeg,
      log: () => {},
    });
  const withBatch = () => {
    const project = renderProject();
    const batch = path.join(project, previewBatchFile(1, 1, 0));
    fs.mkdirSync(path.dirname(batch), { recursive: true });
    fs.writeFileSync(batch, "");

    return project;
  };
  test(
    "stitches the batches into the preview, and leaves no list",
    LIMIT,
    () => {
      const project = withBatch();
      const failed = run(
        project,
        (args) => (fs.writeFileSync(args.at(-1), ""), 0),
      );
      assert.deepEqual(failed, []);
      assert.ok(fs.existsSync(path.join(project, previewOutput(1, 1))));
      assert.ok(
        !fs
          .readdirSync(path.dirname(path.join(project, previewOutput(1, 1))))
          .some((n) => n.startsWith("_concat")),
      );
    },
  );
  test("gives FFmpeg no file it lacks, such as a sound file", LIMIT, () => {
    let given = [];
    run(
      withBatch(),
      (args) => ((given = args), fs.writeFileSync(args.at(-1), ""), 0),
    );
    assert.ok(given.length > 0);
    assert.ok(!given.includes(undefined) && !given.includes("undefined"));
  });
  test("names a missing batch and a failed stitch", LIMIT, () => {
    assert.equal(run(renderProject(), () => 0)[0].pass, "stitch");
    const failed = run(withBatch(), () => 1);
    assert.equal(failed[0].reason, PROBLEM.exitStatus(1));
  });
});
