// Steps of `ace-weaver render stop` and `ace-weaver render status`

import { AceWeaverError } from "../errors.mjs";
import {
  batchFileName,
  batchFolder,
  batchFrameCount,
  FINISH_PASSES,
  finishedBase,
  passOutput,
  planBatches,
} from "../core/batch.mjs";
import { ERROR } from "../log_strings.mjs";
import {
  exists,
  listNames,
  makeFolder,
  readText,
  remove,
  renderingProcess,
  renderTempDir,
  writeText,
} from "../adapters/file_system.mjs";
import {
  pause,
  renderUnitName,
  systemctlUser,
  systemdUsable,
  unitActive,
} from "../adapters/systemd.mjs";
import { readDeliverables } from "../adapters/project/scene.mjs";
import { readProject } from "../adapters/project/project.mjs";
import {
  RENDER_LOCK_FILE,
  RENDER_LOG_FILE,
  RENDER_STATUS_FILE,
  RENDER_STOP_FLAG,
} from "../project_paths.mjs";
import { RESULT } from "../strings.mjs";
import { STOP_WAIT_SECONDS } from "../values.mjs";
import path from "node:path";

// Status Lines That Call for a Person's Eye
export const PROBLEM_LINE = /\] (FAIL|WARN|STOP)\b/;

/**
 * Run `ace-weaver render status`: whether the render runs, the batches on disk
 * per deliverable and try, and the finished files. Log lines appear only when
 * the status file holds a failure or a warning. Returns the lines to print.
 */
export function runRenderStatus({
  hasSystemd = systemdUsable,
  projectPath,
  systemctl = systemctlUser,
}) {
  const unit = renderUnitName(path.basename(projectPath));
  const project = readProject(projectPath);
  const deliverables = readDeliverables(projectPath);
  const lines = [stateLine({ hasSystemd, projectPath, systemctl, unit })];
  const size = batchFrameCount(project.fps);
  deliverables.forEach((d, i) => {
    const folder = path.join(
      projectPath,
      "render",
      batchFolder(deliverables.length, i + 1),
    );
    const names = new Set(listNames(folder));
    const total = planBatches(d.totalFrames, size).length;
    const tries = [];
    for (let t = 1; ; t += 1) {
      const rendered = planBatches(d.totalFrames, size).filter((b) =>
        names.has(batchFileName(b.start, t)),
      );
      const done = rendered.length;
      if (done === 0 && t > 1) {
        break;
      }
      tries.push(RESULT.tryProgress(t, done, total));
      if (done === 0) {
        break;
      }
    }
    const base = finishedBase({
      settings: project,
      deliverableCount: deliverables.length,
      n: i + 1,
    });
    const written = FINISH_PASSES.filter((pass) =>
      exists(path.join(projectPath, passOutput(base, pass))),
    );
    const finished = written.length;
    lines.push(
      RESULT.videoProgress(i + 1, tries, finished, FINISH_PASSES.length),
    );
  });
  const statusFile = path.join(projectPath, RENDER_STATUS_FILE);
  const problems = exists(statusFile)
    ? readText(statusFile)
        .split("\n")
        .filter((l) => PROBLEM_LINE.test(l))
    : [];
  if (problems.length > 0) {
    lines.push(
      "",
      RESULT.problemsFrom(RENDER_STATUS_FILE),
      ...problems.slice(-10),
    );
    lines.push(RESULT.fullOutput(RENDER_LOG_FILE));
  }

  return lines;
}

/** Return the line that says whether the render runs, in its unit or not. */
function stateLine({ hasSystemd, projectPath, systemctl, unit }) {
  const usable = hasSystemd();
  if (usable && unitActive(systemctl, unit)) {
    return RESULT.unitRunning(unit);
  }
  const holder = renderingProcess(projectPath);
  if (holder !== null) {
    return RESULT.terminalRunning(holder);
  }

  return usable ? RESULT.unitNotRunning(unit) : RESULT.noSystemd;
}

/**
 * Run `ace-weaver render stop`. Without `force`, write the stop flag, so the
 * render ends after its current batch, and wait up to 60 s before forcing the
 * stop. With `force`, stop at once; the half-written batch fails its frame
 * count, so the next `ace-weaver render` renders it again. A render in a
 * terminal has no unit, so it gets only the flag, and ends after its batch.
 * Returns the lines to print. `wait(seconds)` pauses; tests replace it.
 */
export function runRenderStop({
  force,
  home,
  projectPath,
  systemctl = systemctlUser,
  wait = pause,
}) {
  const unit = renderUnitName(path.basename(projectPath));
  if (!unitActive(systemctl, unit)) {
    const holder = renderingProcess(projectPath);
    if (holder === null) {
      return [RESULT.unitNotRunning(unit)];
    }
    writeText(path.join(projectPath, RENDER_STOP_FLAG), "");

    return [RESULT.terminalStops(holder)];
  }
  if (!force) {
    makeFolder(path.join(projectPath, "render"));
    writeText(path.join(projectPath, RENDER_STOP_FLAG), "");
    for (let waited = 0; waited < STOP_WAIT_SECONDS; waited += 1) {
      if (!unitActive(systemctl, unit)) {
        // A render that was stopped counts as failed, which systemd remembers.
        systemctl(["reset-failed", unit]);

        return [RESULT.stoppedAfterBatch(unit)];
      }
      wait(1);
    }
  }
  if (systemctl(["stop", unit]).status !== 0) {
    throw new AceWeaverError(ERROR.unitNotStopped(unit));
  }
  systemctl(["reset-failed", unit]);
  remove(path.join(projectPath, RENDER_LOCK_FILE));
  remove(renderTempDir(projectPath, readProject(projectPath).index, home));
  for (const name of listNames(path.join(projectPath, "render")).filter((n) =>
    n.endsWith(".part.mp4"),
  )) {
    remove(path.join(projectPath, "render", name));
  }

  return [
    force
      ? RESULT.stoppedAtOnce(unit)
      : RESULT.stoppedByForce(unit, STOP_WAIT_SECONDS),
  ];
}
