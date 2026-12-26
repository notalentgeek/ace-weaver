// Tests for `controllers/render_batches.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_render_batches.mjs`

import {
  batchJobs,
  LIMIT,
  renderProject,
  run,
  SETTINGS_DEFAULT,
  tempDir,
  tempSettings,
  writeBatch,
} from "../test-helpers/tools.mjs";
import {
  DERIVED,
  NOW,
  RENDER,
  SCRATCH,
  SPEC,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { INFO, RESULT, says } from "../test-helpers/wording.mjs";
import { RENDER_STATUS_FILE, RENDER_STOP_FLAG } from "../../project_paths.mjs";
import {
  renderBatches,
  runRenderLoop,
} from "../../controllers/render_batches.mjs";
import { renderJobs } from "../../core/batch.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runRenderLoop", () => {
  const jobs = renderJobs({
    deliverables: [{ compId: DERIVED.compId, totalFrames: RENDER.lastBatch }],
    fps: SPEC.DEFAULT_FPS,
    tries: 1,
  });
  const write = (project, job, frames) => {
    fs.mkdirSync(path.dirname(path.join(project, job.file)), {
      recursive: true,
    });
    writeBatch(project, job);

    return frames;
  };

  // Each call of the fake render returns the next outcome, `frames` or
  // `"fail"`.
  const loop = (project, outcomes, settings = SETTINGS_DEFAULT()) => {
    const events = [];
    const counts = new Map();
    let calls = 0;
    const result = runRenderLoop({
      projectPath: project,
      jobs,
      settings,
      render: (job) => {
        const outcome = outcomes[calls] ?? "fail";
        calls += 1;
        if (outcome === "fail") {
          return 1;
        }
        counts.set(path.join(project, job.file), write(project, job, outcome));

        return 0;
      },
      frames: (file) => counts.get(file) ?? null,
      finish: () => events.push("FINISH"),
      log: (line) => events.push(line.split(" ")[0]),
    });

    return { result, events, calls };
  };
  test(
    "a good batch is rendered once, then the finish step runs",
    LIMIT,
    () => {
      const { result, events, calls } = loop(renderProject(), [
        RENDER.lastBatch,
      ]);
      assert.equal(calls, 1);
      assert.deepEqual(events, ["OK", "FINISH"]);
      assert.deepEqual(result, { stopped: false, warnings: [] });
    },
  );
  test("a failed batch is retried at once and passes", LIMIT, () => {
    const { events, calls } = loop(renderProject(), [
      "fail",
      RENDER.lastBatch - 1,
      RENDER.lastBatch,
    ]);
    assert.equal(calls, 3);
    assert.deepEqual(events, ["FAIL", "FAIL", "OK", "FINISH"]);
  });
  test(
    "a batch that fails every retry is named in a warning, and the run goes on",
    LIMIT,
    () => {
      const { result, events, calls } = loop(renderProject(), []);
      assert.equal(calls, SPEC.RENDER_RETRIES + 1);
      assert.deepEqual(events, [
        ...Array(SPEC.RENDER_RETRIES + 1).fill("FAIL"),
        "WARN",
        "FINISH",
      ]);
      assert.match(result.warnings[0], /failed after 3 retries\.$/);
    },
  );
  test("no retries means one attempt", LIMIT, () => {
    const { calls } = loop(renderProject(), [], {
      ...SETTINGS_DEFAULT(),
      retries: 0,
    });
    assert.equal(calls, 1);
  });
  test("a batch already rendered with every frame is skipped", LIMIT, () => {
    const project = renderProject();
    loop(project, [RENDER.lastBatch]);
    const [job] = batchJobs(jobs);
    const events = [];
    runRenderLoop({
      projectPath: project,
      jobs,
      settings: SETTINGS_DEFAULT(),
      render: () => assert.fail("rendered again"),
      frames: (file) =>
        file === path.join(project, job.file) ? RENDER.lastBatch : null,
      finish: () => {},
      log: (line) => events.push(line.split(" ")[0]),
    });
    assert.deepEqual(events, ["SKIP"]);
  });
  test("the stop flag ends the loop before the next batch", LIMIT, () => {
    const project = renderProject();
    fs.mkdirSync(path.join(project, "render"), { recursive: true });
    fs.writeFileSync(path.join(project, RENDER_STOP_FLAG), "");
    const { result, events, calls } = loop(project, [RENDER.lastBatch]);
    assert.equal(calls, 0);
    assert.deepEqual(events, ["STOP"]);
    assert.equal(result.stopped, true);
  });
});

describe("renderBatches", () => {
  const call = (jobs, failures) => {
    const project = renderProject();
    const lines = renderBatches({
      caps: false,
      disk: null,
      missing: [],
      plan: { jobs, clear: () => {}, finish: () => [] },
      projectPath: project,
      sceneLabels: false,
      settings: SETTINGS_DEFAULT(),
      tempDir: path.join(tempDir(), SCRATCH.folder),
      tools: {
        now: () => NOW,
        settingsFile: tempSettings().settingsFile,
        render: () => assert.fail("rendered"),
        frames: () => null,
        reportFailure: () => failures.push("failed"),
      },
    });

    return { lines, project };
  };
  test(
    "logs the run without memory caps, and reports a finish as success",
    LIMIT,
    () => {
      const failures = [];
      const { lines, project } = call([{ kind: "finish" }], failures);
      assert.deepEqual(lines, [RESULT.rendered(0)]);
      assert.deepEqual(failures, []);
      assert.match(
        fs.readFileSync(path.join(project, RENDER_STATUS_FILE), "utf8"),
        says(INFO.noMemoryCaps),
      );
    },
  );
  test(
    "a render that never reaches the finish step is a failure",
    LIMIT,
    () => {
      const failures = [];
      call([], failures);
      assert.deepEqual(failures, ["failed"]);
    },
  );
});
