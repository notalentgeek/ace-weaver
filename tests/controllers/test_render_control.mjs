// Tests for `controllers/render_control.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_render_control.mjs`

import { batchFileName, batchFrameCount } from "../../core/batch.mjs";
import { describe, test } from "node:test";
import {
  fakeSystemctl,
  LIMIT,
  renderProject,
  tempDir,
} from "../test-helpers/tools.mjs";
import { FILES, SPEC, STANDARD } from "../test-helpers/fixture_values.mjs";
import {
  RENDER_LOCK_FILE,
  RENDER_LOG_FILE,
  RENDER_STATUS_FILE,
  RENDER_STOP_FLAG,
} from "../../project_paths.mjs";
import { renderTempDir, takeRenderLock } from "../../adapters/file_system.mjs";
import { RESULT, says } from "../test-helpers/wording.mjs";
import {
  runRenderStatus,
  runRenderStop,
} from "../../controllers/render_control.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runRenderStop", () => {
  test(
    "a unit that isn't running is reported and nothing changes",
    LIMIT,
    () => {
      const project = renderProject();
      const { fn, calls } = fakeSystemctl(() => false);
      assert.match(
        runRenderStop({
          projectPath: project,
          force: false,
          systemctl: fn,
          wait: () => assert.fail("waited"),
        })[0],
        /isn't running\.$/,
      );
      assert.deepEqual(
        calls.filter((c) => c.startsWith("stop")),
        [],
      );
      assert.ok(!fs.existsSync(path.join(project, RENDER_STOP_FLAG)));
    },
  );
  test(
    "sets the stop flag and returns once the unit ends after its batch",
    LIMIT,
    () => {
      const project = renderProject();
      let checks = 0;
      const { fn, calls } = fakeSystemctl(() => (checks += 1) < 3);
      const lines = runRenderStop({
        projectPath: project,
        force: false,
        systemctl: fn,
        wait: () => {},
      });
      assert.match(lines[0], /after its current batch\.$/);
      assert.ok(fs.existsSync(path.join(project, RENDER_STOP_FLAG)));
      assert.ok(!calls.some((c) => c.startsWith("stop")));
    },
  );
  test("forces the stop after 60 s of waiting", LIMIT, () => {
    const project = renderProject();
    let waited = 0;
    const { fn, calls } = fakeSystemctl(() => true);
    const lines = runRenderStop({
      projectPath: project,
      force: false,
      systemctl: fn,
      wait: (s) => {
        waited += s;
      },
    });
    assert.equal(waited, SPEC.STOP_WAIT_SECONDS);
    assert.ok(calls.some((c) => c.startsWith("stop ace-weaver-render-")));
    assert.match(lines[0], /by force after 60 s\.$/);
  });
  test(
    "--force stops at once, and removes the lock and any half-written finish file",
    LIMIT,
    () => {
      const project = renderProject();
      takeRenderLock(project, { pid: STANDARD.index });
      fs.writeFileSync(
        path.join(project, "render", `${FILES.notVideo}.part.mp4`),
        "",
      );
      const { fn, calls } = fakeSystemctl(() => true);
      runRenderStop({
        projectPath: project,
        force: true,
        systemctl: fn,
        wait: () => assert.fail("waited"),
      });
      assert.ok(calls.some((c) => c.startsWith("stop ace-weaver-render-")));
      assert.ok(calls.at(-1).startsWith("reset-failed ace-weaver-render-"));
      assert.ok(!fs.existsSync(path.join(project, RENDER_LOCK_FILE)));
      assert.ok(
        !fs
          .readdirSync(path.join(project, "render"))
          .some((n) => n.endsWith(".part.mp4")),
      );
    },
  );
});

describe("runRenderStatus", () => {
  const status = (project, active = false) =>
    runRenderStatus({
      projectPath: project,
      systemctl: fakeSystemctl(() => active).fn,
    });
  const size = () => batchFrameCount(SPEC.DEFAULT_FPS);
  test(
    "says whether the unit runs and counts the batches per try and the finished files",
    LIMIT,
    () => {
      const project = renderProject();
      fs.mkdirSync(path.join(project, "render", "batches"), {
        recursive: true,
      });
      for (const start of [0, size()]) {
        fs.writeFileSync(
          path.join(project, "render", "batches", batchFileName(start, 1)),
          "",
        );
      }
      fs.writeFileSync(
        path.join(project, "render", "batches", batchFileName(0, 2)),
        "",
      );
      const lines = status(project, true);
      assert.match(lines[0], says(RESULT.unitRunning));
      assert.equal(
        lines[1],
        RESULT.videoProgress(
          1,
          [RESULT.tryProgress(1, 2, 3), RESULT.tryProgress(2, 1, 3)],
          3,
          3,
        ),
      );
      assert.equal(lines.length, 2);
    },
  );
  test(
    "shows the problem lines and the log's name only after a failure or a warning",
    LIMIT,
    () => {
      const project = renderProject();
      fs.writeFileSync(
        path.join(project, RENDER_STATUS_FILE),
        "[t] OK   a\n[t] FAIL b\n[t] WARN c\n",
      );
      const lines = status(project);
      assert.deepEqual(lines.slice(2), [
        "",
        RESULT.problemsFrom(RENDER_STATUS_FILE),
        "[t] FAIL b",
        "[t] WARN c",
        RESULT.fullOutput(RENDER_LOG_FILE),
      ]);
    },
  );
});

describe("a render in a terminal, which has no unit", () => {
  const without = { systemctl: fakeSystemctl(() => false).fn };
  test("status names its process, with and without systemd", LIMIT, () => {
    const project = renderProject();
    takeRenderLock(project, { pid: process.pid });
    for (const hasSystemd of [() => true, () => false]) {
      assert.equal(
        runRenderStatus({ projectPath: project, hasSystemd, ...without })[0],
        RESULT.terminalRunning(process.pid),
      );
    }
  });
  test(
    "status says so when nothing renders and systemd is missing",
    LIMIT,
    () => {
      assert.equal(
        runRenderStatus({
          projectPath: renderProject(),
          hasSystemd: () => false,
          ...without,
        })[0],
        RESULT.noSystemd,
      );
    },
  );
  test("stop sets the flag its loop looks for", LIMIT, () => {
    const project = renderProject();
    takeRenderLock(project, { pid: process.pid });
    assert.deepEqual(
      runRenderStop({ projectPath: project, force: false, ...without }),
      [RESULT.terminalStops(process.pid)],
    );
    assert.ok(fs.existsSync(path.join(project, RENDER_STOP_FLAG)));
  });
});

test("a forced stop deletes the temporary files of the render", LIMIT, () => {
  const project = renderProject();
  const home = tempDir();
  const temp = renderTempDir(project, STANDARD.index, home);
  fs.mkdirSync(temp, { recursive: true });
  runRenderStop({
    projectPath: project,
    force: true,
    home,
    systemctl: fakeSystemctl(() => true).fn,
  });
  assert.ok(!fs.existsSync(temp));
});
