// Tests for `controllers/render.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_render.mjs`

import {
  batchFileName,
  batchFrameCount,
  planBatches,
} from "../../core/batch.mjs";
import {
  CLIPS,
  FILES,
  NOW,
  RENDER,
  SPEC,
} from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import {
  fakeSystemctl,
  LIMIT,
  LOUDNESS,
  renderProject,
  renderRun,
  tempDir,
  writeBatch,
} from "../test-helpers/tools.mjs";
import { RENDER_STATUS_FILE } from "../../project_paths.mjs";
import { RESULT, says } from "../test-helpers/wording.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runRender", () => {
  describe("with the finish step", () => {
    test(
      "renders every batch, finishes, then reports no warning",
      LIMIT,
      () => {
        const project = renderProject();
        const home = tempDir();
        const size = batchFrameCount(SPEC.DEFAULT_FPS);
        const batches = planBatches(RENDER.frames, size);
        const lines = renderRun({
          options: { tries: "1" },
          hasSystemd: () => false,
          platform: "linux",
          now: () => NOW,
          home,
          projectPath: project,
          dryRun: false,
          render: (job, { args }) => {
            assert.ok(!args.some((arg) => arg.includes("preview")));
            writeBatch(project, job);

            return 0;
          },
          frames: (file) =>
            batches.find((b) => file.endsWith(batchFileName(b.start, 1))).count,
          ffmpeg: (args) => {
            fs.writeFileSync(args.at(-1), "");

            return 0;
          },
          measureLoudness: () => LOUDNESS,
        });
        assert.equal(lines.at(-1), RESULT.rendered(0));
        assert.match(
          fs.readFileSync(path.join(project, RENDER_STATUS_FILE), "utf8"),
          says("SHIP 1 deliverable is ready"),
        );
      },
    );
  });
  describe("with --videos", () => {
    const base = () => ({
      options: { videos: "1", tries: "1" },
      videos: [1],
      platform: "linux",
      hasSystemd: () => false,
      home: tempDir(),
      now: () => NOW,
    });
    const twoVideos = () => renderProject([RENDER.frames, RENDER.second]);
    test(
      "renders and finishes only that deliverable, and leaves the other's files alone",
      LIMIT,
      () => {
        const project = twoVideos();
        const other = path.join(
          project,
          "render",
          "batches_video_2",
          batchFileName(0, 1),
        );
        fs.mkdirSync(path.dirname(other), { recursive: true });
        fs.writeFileSync(other, FILES.notVideo);
        const seen = [];
        const outputs = [];
        const lines = renderRun({
          ...base(),
          projectPath: project,
          dryRun: false,
          render: (job) => {
            seen.push(job);
            writeBatch(project, job);

            return 0;
          },
          frames: (file) =>
            seen.find((j) => file.endsWith(j.file))?.count ?? null,
          ffmpeg: (args) => {
            outputs.push(args.at(-1));
            fs.writeFileSync(args.at(-1), "");

            return 0;
          },
          measureLoudness: () => LOUDNESS,
        });
        assert.deepEqual([...new Set(seen.map((j) => j.deliverable))], [1]);
        assert.ok(outputs.every((f) => f.includes("_video_1")));
        assert.equal(fs.readFileSync(other, "utf8"), FILES.notVideo);
        assert.equal(
          lines[0],
          RESULT.renderSummary(1, 3, batchFrameCount(SPEC.DEFAULT_FPS), 1, [1]),
        );
        assert.equal(lines.at(-1), RESULT.rendered(0));
      },
    );
    test(
      "a missing clip in the other deliverable doesn't stop it, and one in its own does",
      LIMIT,
      () => {
        const project = twoVideos();
        const scenesDir = path.join(project, "public", "scenes");
        const file = path.join(scenesDir, "scenes_video_2.json");
        const timeline = JSON.parse(fs.readFileSync(file, "utf8"));
        timeline.scenes[0].tiles = [
          { clip_path: `clips/${CLIPS.standard}`, clip_frames: 1 },
        ];
        fs.writeFileSync(file, JSON.stringify(timeline));
        assert.equal(
          renderRun({ ...base(), projectPath: project, dryRun: true }).at(-1),
          RESULT.wouldRenderHere,
        );
        const second = () =>
          renderRun({
            ...base(),
            videos: [2],
            projectPath: project,
            dryRun: true,
          });
        assert.throws(second, /The render can't start/);
      },
    );
    test(
      "a list renders and finishes those deliverables together, before the spare tries",
      LIMIT,
      () => {
        const project = renderProject([
          RENDER.second,
          RENDER.second,
          RENDER.second,
        ]);
        const order = [];
        const counts = new Map();
        const ffmpeg = (args) => {
          const video = /_video_(\d+)/.exec(args.at(-1))?.[1];
          if (args.includes("concat")) {
            order.push(`stitch ${video}`);
          }
          fs.writeFileSync(args.at(-1), "");

          return 0;
        };
        const lines = renderRun({
          ...base(),
          options: { videos: "1,3", tries: "2" },
          videos: [1, 3],
          projectPath: project,
          dryRun: false,
          render: (job) => {
            order.push(`try ${job.tryNumber} of ${job.deliverable}`);
            counts.set(path.join(project, job.file), job.count);
            writeBatch(project, job);

            return 0;
          },
          frames: (file) => counts.get(file) ?? null,
          ffmpeg,
          measureLoudness: () => LOUDNESS,
        });
        assert.deepEqual(order, [
          "try 1 of 1",
          "try 1 of 3",
          "stitch 1",
          "stitch 3",
          "try 2 of 1",
          "try 2 of 3",
        ]);
        assert.match(
          lines[0],
          /^The render makes only Videos 1, 3 from 2 batches /,
        );
      },
    );
    test("the unit is started with the same --videos", LIMIT, () => {
      let seen;
      renderRun({
        ...base(),
        hasSystemd: () => true,
        systemctl: fakeSystemctl(() => false).fn,
        projectPath: twoVideos(),
        dryRun: false,
        launch: (args) => {
          seen = args;

          return 0;
        },
      });
      assert.ok(seen.includes("--videos=1"));
    });
  });
});
