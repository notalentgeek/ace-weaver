// Tests for `controllers/fingerprints.mjs`, through a whole render
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_fingerprints.mjs`

import { batchFileName, batchFrameCount } from "../../core/batch.mjs";
import { CONTENT, NOW, RENDER, SPEC } from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  editTimeline,
  LIMIT,
  LOUDNESS,
  readSettings,
  renderProject,
  renderRun,
  tempDir,
} from "../test-helpers/tools.mjs";
import { MONOGRAM } from "../../project_paths.mjs";
import { RESULT } from "../test-helpers/wording.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const SIZE = batchFrameCount(SPEC.DEFAULT_FPS);

const ALL = [0, SIZE, 2 * SIZE];

/** Render a project, and return the batches that were rendered. */
function render(project, counts, { tries = "1", failing = false } = {}) {
  const rendered = [];
  let failures = 0;
  const lines = renderRun({
    options: { tries, retries: "0" },
    platform: "linux",
    hasSystemd: () => false,
    now: () => NOW,
    home: tempDir(),
    projectPath: project,
    dryRun: false,
    reportFailure: () => {
      failures += 1;
    },
    render: (job) => {
      if (failing) {
        return 1;
      }
      const file = path.join(project, job.file);
      rendered.push(path.basename(file));
      counts.set(file, job.count);
      fs.writeFileSync(
        file,
        Buffer.alloc(SPEC.MIN_BYTES_PER_FRAME * job.count),
      );

      return 0;
    },
    frames: (file) => counts.get(file) ?? null,
    ffmpeg: (args) => {
      fs.writeFileSync(args.at(-1), "");

      return 0;
    },
    measureLoudness: () => LOUDNESS,
  });

  return { failures, lines, rendered };
}

function names(starts, tryNumber = 1) {
  return starts.map((start) => batchFileName(start, tryNumber));
}

function editProject(project, changes) {
  fs.writeFileSync(
    path.join(project, "public", "project.json"),
    JSON.stringify({ ...readSettings(project), ...changes }),
  );
}

describe("dropOldBatches", () => {
  describe("a second render", () => {
    test("renders nothing again while nothing has changed", LIMIT, () => {
      const project = renderProject();
      const counts = new Map();
      assert.deepEqual(render(project, counts).rendered, names(ALL));
      assert.deepEqual(render(project, counts).rendered, []);
    });
    test(
      "renders the sign-off again after its text or logo changed",
      LIMIT,
      () => {
        const project = renderProject();
        const counts = new Map();
        render(project, counts);
        editProject(project, { sign_off_text: CONTENT.second });
        const last = names([Math.floor((RENDER.frames - 1) / SIZE) * SIZE]);
        const again = render(project, counts).rendered;
        assert.ok(again.includes(last[0]));
        assert.ok(again.length < ALL.length);
        fs.writeFileSync(
          path.join(project, "public", MONOGRAM),
          CONTENT.second,
        );
        assert.ok(render(project, counts).rendered.includes(last[0]));
      },
    );
    test(
      "renders everything again after the title or the Kit changed",
      LIMIT,
      () => {
        const project = renderProject();
        const counts = new Map();
        render(project, counts);
        editTimeline(project, (t) => (t.title.word_b = `@${CONTENT.second}`));
        assert.deepEqual(render(project, counts).rendered, names(ALL));
        fs.writeFileSync(
          path.join(project, "remotion", "src", "ProjectKit.tsx"),
          CONTENT.second,
        );
        assert.deepEqual(render(project, counts).rendered, names(ALL));
      },
    );
    test("never keeps an old spare copy", LIMIT, () => {
      const project = renderProject();
      const counts = new Map();
      render(project, counts, { tries: "2" });
      editTimeline(project, (t) => (t.title.word_b = `@${CONTENT.second}`));
      render(project, counts);
      assert.deepEqual(
        render(project, counts, { tries: "2" }).rendered,
        names(ALL, 2),
      );
    });
    test(
      "renders a batch again when nobody noted what it was made from",
      LIMIT,
      () => {
        const project = renderProject();
        const old = path.join(
          project,
          "render",
          "batches",
          batchFileName(0, 1),
        );
        fs.writeFileSync(old, Buffer.alloc(SPEC.MIN_BYTES_PER_FRAME * SIZE));
        assert.deepEqual(
          render(project, new Map([[old, SIZE]])).rendered,
          names(ALL),
        );
      },
    );
  });
  describe("what a render reports", () => {
    test("a finished deliverable is no failure", LIMIT, () => {
      const { failures, lines } = render(renderProject(), new Map());
      assert.equal(failures, 0);
      assert.equal(lines.at(-1), RESULT.rendered(0));
    });
    test("batches that give up are a failure", LIMIT, () => {
      assert.equal(
        render(renderProject(), new Map(), { failing: true }).failures,
        1,
      );
    });
  });
});
