// Renders the batches of a plan one after another: which batch is skipped, how
// often a failed one is tried again, and what the render log says. What the
// batches are, and how they are finished, comes from the plan.

import {
  appendText,
  exists,
  fileBytes,
  makeFolder,
  remove,
} from "../adapters/file_system.mjs";
import { batchTimeoutSeconds, batchVerdict } from "../core/batch.mjs";
import { FAILURE, INFO, PROBLEM, WARNING } from "../log_strings.mjs";
import { FINISH_TIMEOUT_SECONDS, MIN_BYTES_PER_FRAME } from "../values.mjs";
import {
  inPublic,
  RENDER_STATUS_FILE,
  RENDER_STOP_FLAG,
} from "../project_paths.mjs";
import { readChromePath } from "../adapters/settings.mjs";
import { remotionAudioArgs, remotionBatchArgs } from "../adapters/remotion.mjs";
import { RESULT } from "../strings.mjs";
import path from "node:path";

/**
 * Render and finish a plan in this process, which holds the project's lock.
 * `plan` holds the `jobs`, `clear(tools)`, which deletes what must not be
 * reused, and `finish(tools)`, which returns the deliverables that failed.
 * `missing` names the files that render with a fallback, and `disk` is the
 * warning of a nearly full disk, or `null`. `tools.reportFailure()` is called
 * when a deliverable has no finished file. Returns the lines to print.
 */
export function renderBatches({
  caps,
  disk,
  missing,
  plan,
  projectPath,
  sceneLabels,
  settings,
  tempDir,
  tools,
}) {
  const statusFile = path.join(projectPath, RENDER_STATUS_FILE);
  const log = (line) =>
    appendText(statusFile, `[${tools.now().toISOString()}] ${line}\n`);
  const wanted = readChromePath(tools.settingsFile);
  const chrome = exists(wanted) ? wanted : null;
  if (!caps) {
    log(INFO.noMemoryCaps);
  }
  if (chrome === null) {
    log(INFO.chromeMissing(wanted));
  }
  for (const file of missing) {
    log(WARNING.logged(WARNING.fallback(inPublic(file))));
  }
  if (disk !== null) {
    log(WARNING.logged(disk));
  }
  const render = (job, timeoutSeconds) =>
    tools.render(job, {
      args: remotionBatchArgs({
        job,
        concurrency: settings.concurrency,
        frameTimeoutSeconds: settings.frameTimeout,
        chrome,
        missing,
        preview: sceneLabels,
      }),
      timeoutSeconds,
      tempDir,
    });
  const renderAudio = ({ compId, file }) =>
    tools.renderAudio(
      { compId, file },
      {
        args: remotionAudioArgs({ chrome, compId, file, missing }),
        timeoutSeconds: FINISH_TIMEOUT_SECONDS,
        tempDir,
      },
    );
  plan.clear({ log, missing });
  let finished = false;
  let unfinished = [];
  const result = runRenderLoop({
    projectPath,
    jobs: plan.jobs,
    settings,
    render,
    frames: tools.frames,
    log,
    finish: () => {
      finished = true;
      unfinished = plan.finish({
        ffmpeg: tools.ffmpeg,
        measureLoudness: tools.measureLoudness,
        renderAudio,
        log,
      });
    },
  });
  remove(tempDir);
  if (!finished || unfinished.length > 0) {
    tools.reportFailure();
  }
  log(result.stopped ? INFO.endStopped : INFO.ended(result.warnings.length));

  return [
    result.stopped
      ? RESULT.stoppedByFlag
      : RESULT.rendered(result.warnings.length),
    ...result.warnings.map(WARNING.shown),
    ...unfinished.map((f) =>
      WARNING.shown(WARNING.notFinished(f.deliverable, f.pass, f.reason)),
    ),
  ];
}

/**
 * Run the render loop: every job in order, skipping a batch already done,
 * retrying a failed one at once up to `retries` times, then warning and going
 * on. The stop flag ends the loop between batches.
 *
 * `render(job, timeoutSeconds)` renders one batch and returns its exit status,
 * `frames(file)` counts a file's frames or returns `null`, `finish()` runs the
 * finish step, and `log(line)` records one event.
 */
export function runRenderLoop({
  finish,
  frames,
  jobs,
  log,
  projectPath,
  render,
  settings,
}) {
  const warnings = [];
  const judge = (job) => {
    const full = path.join(projectPath, job.file);
    if (!exists(full)) {
      return "missing";
    }

    return batchVerdict({
      frames: frames(full),
      expected: job.count,
      bytes: fileBytes(full),
    });
  };
  let first = true;
  for (const job of jobs) {
    if (exists(path.join(projectPath, RENDER_STOP_FLAG))) {
      log(INFO.stopFlag);

      return { stopped: true, warnings };
    }
    if (job.kind === "finish") {
      finish();

      continue;
    }
    const name = RESULT.batchName(job.deliverable, path.basename(job.file));
    const before = judge(job);
    if (before === "ok" || before === "small") {
      log(INFO.batchSkipped(name));

      continue;
    }
    makeFolder(path.dirname(path.join(projectPath, job.file)));
    const timeout = batchTimeoutSeconds({
      count: job.count,
      concurrency: settings.concurrency,
      first,
    });
    first = false;
    let verdict = "failed";
    let status;
    for (
      let attempt = 0;
      attempt <= settings.retries && verdict === "failed";
      attempt += 1
    ) {
      remove(path.join(projectPath, job.file));
      status = render(job, timeout);
      verdict = status === 0 ? judge(job) : "failed";
      if (verdict === "missing") {
        verdict = "failed";
      }
      if (verdict === "failed") {
        const reason =
          status === "timeout"
            ? PROBLEM.overTime(timeout)
            : PROBLEM.exitStatus(status);
        const tries = settings.retries + 1;
        log(FAILURE.batchFailed(name, attempt + 1, tries, reason));
      }
    }
    if (verdict === "failed") {
      const warning = WARNING.batchGaveUp(
        name,
        job.start,
        job.start + job.count - 1,
        settings.retries,
      );
      warnings.push(warning);
      log(WARNING.logged(warning));
    } else if (verdict === "small") {
      const warning = WARNING.smallBatch(name, MIN_BYTES_PER_FRAME);
      warnings.push(warning);
      log(WARNING.logged(warning));
    } else {
      log(INFO.batchDone(name));
    }
  }

  return { stopped: false, warnings };
}
