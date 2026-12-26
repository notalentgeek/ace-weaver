// Tests for `controllers/preview.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_preview.mjs`

import {
  CONTENT,
  DERIVED,
  KEPT,
  NOW,
  RENDER,
  SPEC,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  editTimeline,
  fakeSystemctl,
  LIMIT,
  previewRun,
  renderProject,
  run,
  tempDir,
  writeBatch,
} from "../test-helpers/tools.mjs";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { previewBatchFile } from "../../core/batch.mjs";
import { remotionBatchArgs } from "../../adapters/remotion.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runPreview", () => {
  // The project's scene file holds one `2v` scene, so the default picks it.
  const previewProject = (layout = "2v") => {
    const project = renderProject();
    editTimeline(project, (t) => {
      t.scenes[0].layout = layout;
    });

    return project;
  };
  const base = () => ({
    options: {},
    platform: "linux",
    hasSystemd: () => false,
    home: tempDir(),
    now: () => NOW,
    systemctl: fakeSystemctl(() => false).fn,
  });
  test(
    "a dry run names the scenes and the frames, and leaves out the self-test",
    LIMIT,
    () => {
      const lines = previewRun({
        ...base(),
        projectPath: previewProject(),
        dryRun: true,
        scenes: null,
        videos: null,
      });
      assert.match(
        lines[0],
        /^The preview holds 1 scene of 1 deliverable, \d+ frames, without the title and the sign-off\.$/,
      );
      assert.doesNotMatch(lines.join("\n"), /self-test|finish step/);
    },
  );
  test(
    "renders the chosen frames with preview props, then stitches them, with no loudness pass",
    LIMIT,
    () => {
      const project = previewProject();
      const counts = new Map();
      const seen = [];
      const lines = previewRun({
        ...base(),
        projectPath: project,
        dryRun: false,
        scenes: null,
        videos: null,
        selfTest: () => assert.fail("self-tested"),
        render: (job, { args }) => {
          assert.ok(
            args.includes(`--props=${JSON.stringify({ preview: true })}`),
          );
          seen.push(job.file);
          counts.set(path.join(project, job.file), job.count);
          writeBatch(project, job);

          return 0;
        },
        frames: (file) => counts.get(file) ?? null,
        ffmpeg: (args) => {
          assert.ok(args.includes("concat"));
          fs.writeFileSync(args.at(-1), "");

          return 0;
        },
        measureLoudness: () => assert.fail("measured loudness"),
      });
      assert.ok(
        seen.every((f) =>
          f.startsWith(path.join("render", "test_preview", "batch_")),
        ),
      );
      assert.ok(
        fs.existsSync(
          path.join(project, "render", "test_preview", "test_preview.mp4"),
        ),
      );
      assert.ok(lines.includes(RESULT.rendered(0)));
    },
  );
  test(
    "a complete old preview batch is rendered again, never skipped",
    LIMIT,
    () => {
      const project = previewProject();
      const old = path.join(project, previewBatchFile(1, 1, 0));
      fs.mkdirSync(path.dirname(old), { recursive: true });
      fs.writeFileSync(old, CONTENT.second);
      let rendered = 0;
      previewRun({
        ...base(),
        projectPath: project,
        dryRun: false,
        scenes: [1],
        videos: null,
        render: () => {
          rendered += 1;

          return 1;
        },
        frames: () => Number.MAX_SAFE_INTEGER,
        ffmpeg: () => 1,
      });
      assert.ok(rendered > 0);
      assert.ok(
        !fs.existsSync(old) || fs.readFileSync(old, "utf8") !== CONTENT.second,
      );
    },
  );
  test("a null bed and background are allowed in a preview", LIMIT, () => {
    const project = previewProject();
    editTimeline(project, (t) =>
      Object.assign(t, { bed: null, background: null }),
    );
    assert.match(
      previewRun({
        ...base(),
        projectPath: project,
        dryRun: true,
        scenes: null,
        videos: null,
      })[0],
      /^The preview holds /,
    );
  });
  test(
    "no uncommon layout and no --scenes is an error that names --scenes",
    LIMIT,
    () => {
      assert.throws(
        () =>
          previewRun({
            ...base(),
            projectPath: previewProject("1"),
            dryRun: true,
            scenes: null,
            videos: null,
          }),
        /--scenes=<n>,<n>/,
      );
    },
  );
  test("with several deliverables, --scenes needs --videos", LIMIT, () => {
    const project = renderProject([RENDER.frames, RENDER.second]);
    assert.throws(
      () =>
        previewRun({
          ...base(),
          projectPath: project,
          dryRun: true,
          scenes: [1, 2],
          videos: null,
        }),
      says(ERROR.videoNeeded(2, null, [1, 2])),
    );
    assert.throws(
      () =>
        previewRun({
          ...base(),
          projectPath: project,
          dryRun: true,
          scenes: [1],
          videos: [3],
        }),
      says(ERROR.videoOutOfRange(2, [3])),
    );
    assert.throws(
      () =>
        previewRun({
          ...base(),
          projectPath: project,
          dryRun: true,
          scenes: [1],
          videos: [1, 2],
        }),
      says(ERROR.videoNeeded(2, [1, 2], [1])),
    );
  });
  test(
    "the unit runs ace-weaver preview, with the options given",
    LIMIT,
    () => {
      const project = previewProject();
      let seen;
      previewRun({
        ...base(),
        hasSystemd: () => true,
        options: { scenes: "1" },
        projectPath: project,
        dryRun: false,
        scenes: [1],
        videos: null,
        launch: (args) => {
          seen = args;

          return 0;
        },
      });
      assert.deepEqual(seen.slice(-3), ["preview", "--in-unit", "--scenes=1"]);
    },
  );
  test("remotionBatchArgs passes preview: true to the Kit", LIMIT, () => {
    const job = {
      compId: DERIVED.compId,
      file: previewBatchFile(1, 1, 0),
      start: 0,
      count: 1,
    };
    const args = remotionBatchArgs({
      job,
      concurrency: 1,
      frameTimeoutSeconds: SPEC.FRAME_TIMEOUT_SECONDS,
      chrome: null,
      preview: true,
    });
    assert.ok(args.includes(`--props=${JSON.stringify({ preview: true })}`));
  });
  test("through main, preview takes its own options only", LIMIT, () => {
    const project = previewProject();
    assert.match(
      run(["preview", "--tries=2"], { cwd: project }).stderr,
      /`preview` takes only `--scenes`/,
    );
    assert.match(
      run(["preview", "--videos=x"], { cwd: project }).stderr,
      says(ERROR.badVideoNumbers),
    );
  });
});

test(
  "previews one video while the scene file of another is broken",
  LIMIT,
  () => {
    const project = renderProject([RENDER.frames, RENDER.second]);
    fs.writeFileSync(
      path.join(project, "public", "scenes", "scenes_video_2.json"),
      KEPT.notJson,
    );
    const lines = previewRun({
      options: {},
      platform: "linux",
      hasSystemd: () => false,
      home: tempDir(),
      now: () => NOW,
      projectPath: project,
      dryRun: true,
      scenes: [1],
      videos: [1],
    });
    assert.equal(lines.at(-1), RESULT.wouldRenderHere);
  },
);
