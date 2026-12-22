// The finish step after the batches: stitch every deliverable, then normalize
// every one, then declick every one. A failed pass is run again. A deliverable
// that still fails stops alone, because each pass reads the file the one before
// wrote, and every other deliverable goes on. Video is stream-copied in all
// three passes, so only the audio is encoded, always to AAC at 48 kHz; a
// stream-copied audio track drifts at the batch seams.
//
// Also the self-test that tries the step before a long render, and the stitch
// of a preview.

import { AceWeaverError } from "../errors.mjs";
import {
  batchFileName,
  batchFolder,
  chosenDeliverables,
  deliverableAudio,
  FINISH_PASSES,
  finishedBase,
  passOutput,
  previewJobs,
  previewOutput,
  renderJobs,
} from "../core/batch.mjs";
import {
  concatList,
  finishArgs,
  selfTestAudioArgs,
  selfTestBatchArgs,
} from "../adapters/ffmpeg.mjs";
import { ERROR, FAILURE, INFO, PROBLEM, WARNING } from "../log_strings.mjs";
import {
  exists,
  makeFolder,
  makeTempFolder,
  move,
  remove,
  writeText,
} from "../adapters/file_system.mjs";
import { FINISH_TIMEOUT_SECONDS } from "../values.mjs";
import { PREVIEW_FOLDER } from "../project_paths.mjs";
import path from "node:path";

/**
 * Run the finish step for every deliverable, or for those whose numbers are in
 * `videos`. `ffmpeg(args)` runs FFmpeg and returns its exit status,
 * `renderAudio({ compId, file })` renders the sound of a whole deliverable to
 * `file` and returns its exit status, and `log(line)` records one event.
 * Returns the deliverables that failed, each with its pass and reason.
 */
export function runFinish({
  deliverables,
  ffmpeg,
  finishRetries,
  fps,
  log,
  measureLoudness,
  projectPath,
  renderAudio,
  settings,
  videos = null,
}) {
  const count = deliverables.length;
  const states = chosenDeliverables(deliverables, videos).map((d) => ({
    n: d.n,
    compId: d.compId,
    audio: deliverableAudio(count, d.n),
    base: finishedBase({ settings, deliverableCount: count, n: d.n }),
    batches: renderJobs({ deliverables: [d], fps, tries: 1 })
      .filter((j) => j.kind === "batch")
      .map((j) => ({
        file: path.join(
          "render",
          batchFolder(count, d.n),
          batchFileName(j.start, 1),
        ),
        seconds: j.count / fps,
      })),
    failed: null,
  }));
  const context = {
    ffmpeg,
    finishRetries,
    log,
    measureLoudness,
    projectPath,
    renderAudio,
  };
  for (const pass of FINISH_PASSES) {
    for (const d of states) {
      if (d.failed === null) {
        finishPass(d, pass, context);
      }
    }
  }

  // Closing Check: Every Deliverable Has Its Three Files
  for (const d of states) {
    if (d.failed !== null) {
      continue;
    }
    const absent = FINISH_PASSES.map((pass) => passOutput(d.base, pass)).filter(
      (file) => !exists(path.join(projectPath, file)),
    );
    if (absent.length > 0) {
      d.failed = {
        pass: "check",
        reason: PROBLEM.filesMissing(absent.map((f) => path.basename(f))),
      };
    }
  }
  const failed = states
    .filter((d) => d.failed !== null)
    .map((d) => ({ deliverable: d.n, ...d.failed }));
  for (const f of failed) {
    log(WARNING.logged(WARNING.notFinished(f.deliverable, f.pass, f.reason)));
  }
  if (failed.length === 0) {
    log(
      INFO.shipped(
        states.map((d) => path.basename(passOutput(d.base, "declick"))),
      ),
    );
  }

  return failed;
}

/**
 * Run one pass of the finish step for one deliverable. A failure is noted on
 * the deliverable, so the later passes skip it.
 */
function finishPass(d, pass, context) {
  const { finishRetries, log, projectPath } = context;
  const previous = FINISH_PASSES[FINISH_PASSES.indexOf(pass) - 1];
  const input =
    pass === "stitch"
      ? stitchInput(d, context)
      : path.join(projectPath, passOutput(d.base, previous));
  if (input === null) {
    return;
  }
  const output = path.join(projectPath, passOutput(d.base, pass));

  // Written under a temporary name and renamed only on success, so a pass
  // that dies half-way never leaves a broken file under the real name.
  const part = `${output.slice(0, -".mp4".length)}.part.mp4`;
  const status = attemptPass(d, pass, { input, part }, context);
  if (pass === "stitch") {
    remove(input);
  }
  if (status === 0) {
    move(part, output);
    log(INFO.passDone(d.n, pass, path.basename(output)));
  } else {
    remove(part);
    d.failed = { pass, reason: PROBLEM.failedAfterRetries(finishRetries) };
  }
}

/**
 * Return the concat list the stitch reads, after rendering the sound, or
 * `null` when a batch is missing or the sound fails. Either failure is noted
 * on the deliverable.
 */
function stitchInput(d, context) {
  const { log, projectPath } = context;
  const missing = d.batches
    .map(({ file }) => file)
    .filter((file) => !exists(path.join(projectPath, file)));
  if (missing.length > 0) {
    const first = path.basename(missing[0]);
    const reason = PROBLEM.batchesMissing(missing.length, first);
    d.failed = { pass: "stitch", reason };
    log(FAILURE.stitchFailed(d.n, reason));

    return null;
  }
  if (!renderSound(d, context)) {
    return null;
  }
  const folder = path.dirname(d.batches[0].file);
  const input = path.join(projectPath, folder, "_concat.txt");
  const files = d.batches.map(({ file }) => path.join(projectPath, file));
  writeText(
    input,
    concatList(
      files,
      d.batches.map(({ seconds }) => seconds),
    ),
  );

  return input;
}

/**
 * Run one pass, trying again up to `finishRetries` times. Returns `0`, or the
 * reason the last try failed.
 */
function attemptPass(d, pass, { input, part }, context) {
  const { ffmpeg, finishRetries, log, measureLoudness, projectPath } = context;
  let status;
  for (let attempt = 0; attempt <= finishRetries; attempt += 1) {
    remove(part);

    // Normalizing runs `loudnorm` twice: once to measure, once to apply.
    const loudness = pass === "normalize" ? measureLoudness(input) : null;
    if (pass === "normalize" && loudness === null) {
      status = PROBLEM.noLoudnessReport;
    } else {
      const audio = path.join(projectPath, d.audio);
      const args = finishArgs({ pass, input, output: part, loudness, audio });
      const exit = ffmpeg(args);
      if (exit === 0 && exists(part)) {
        return 0;
      }
      status = failureReason(exit);
    }
    const tries = finishRetries + 1;
    log(FAILURE.passFailed(d.n, pass, attempt + 1, tries, status));
  }

  return status;
}

/** Return the reason a finish pass failed, from FFmpeg's exit status. */
function failureReason(status) {
  if (status === 0) {
    return PROBLEM.noOutput;
  }
  if (status === "timeout") {
    return PROBLEM.overTime(FINISH_TIMEOUT_SECONDS);
  }

  return PROBLEM.exitStatus(status);
}

/**
 * Render the sound of one deliverable, trying again up to `finishRetries`
 * times. Returns whether it worked; a failure is noted on the deliverable.
 */
function renderSound(d, { finishRetries, log, projectPath, renderAudio }) {
  const file = path.join(projectPath, d.audio);
  for (let attempt = 0; attempt <= finishRetries; attempt += 1) {
    remove(file);
    const status = renderAudio({ compId: d.compId, file: d.audio });
    if (status === 0 && exists(file)) {
      return true;
    }
    log(
      FAILURE.passFailed(
        d.n,
        "audio",
        attempt + 1,
        finishRetries + 1,
        status === 0 ? PROBLEM.noOutput : PROBLEM.exitStatus(status),
      ),
    );
  }
  d.failed = {
    pass: "audio",
    reason: PROBLEM.failedAfterRetries(finishRetries),
  };

  return false;
}

/**
 * Prove the finish step before a render commits a night to it, by running it
 * small: make a 1 s batch in a temporary folder, then stitch, normalize, and
 * declick it with the project's own FFmpeg. One second, not one frame, because
 * `loudnorm` can't measure 33 ms of audio. Raises `AceWeaverError` naming the
 * pass that failed; leaves nothing behind.
 */
export function runFinishSelfTest({ ffmpeg, measureLoudness, project }) {
  const dir = makeTempFolder("ace-weaver-selftest-");
  try {
    const deliverables = [{ compId: "SelfTest", totalFrames: project.fps }];
    const batch = path.join(
      dir,
      "render",
      batchFolder(1, 1),
      batchFileName(0, 1),
    );
    makeFolder(path.dirname(batch));
    if (
      ffmpeg(selfTestBatchArgs({ fps: project.fps, output: batch })) !== 0 ||
      !exists(batch)
    ) {
      throw new AceWeaverError(ERROR.selfTestNoBatch);
    }
    const failed = runFinish({
      projectPath: dir,
      deliverables,
      fps: project.fps,
      settings: project,
      finishRetries: 0,
      ffmpeg,
      measureLoudness,
      renderAudio: ({ file }) =>
        ffmpeg(selfTestAudioArgs({ output: path.join(dir, file) })),
      log: () => {},
    });
    if (failed.length > 0) {
      throw new AceWeaverError(
        ERROR.selfTestFailed(failed[0].pass, failed[0].reason),
      );
    }
  } finally {
    remove(dir);
  }
}

/**
 * Stitch each planned deliverable's preview batches into its preview file, the
 * audio encoded as in the finish step. No loudness pass: the preview is for the
 * picture. Returns the deliverables that failed.
 */
export function runPreviewFinish({
  deliverableCount,
  ffmpeg,
  log,
  plans,
  projectPath,
  size,
}) {
  const failed = [];
  for (const plan of plans) {
    const files = previewJobs({ plans: [plan], deliverableCount, size })
      .filter((j) => j.kind === "batch")
      .map((j) => path.join(projectPath, j.file));
    const missing = files.filter((f) => !exists(f));
    if (missing.length > 0) {
      failed.push({
        deliverable: plan.n,
        pass: "stitch",
        reason: PROBLEM.batchesMissing(
          missing.length,
          path.basename(missing[0]),
        ),
      });

      continue;
    }
    const list = path.join(
      projectPath,
      PREVIEW_FOLDER,
      `_concat_${plan.n}.txt`,
    );
    writeText(list, concatList(files));
    const output = path.join(
      projectPath,
      previewOutput(deliverableCount, plan.n),
    );
    const part = `${output.slice(0, -".mp4".length)}.part.mp4`;
    const status = ffmpeg(
      finishArgs({ pass: "stitch", input: list, output: part }),
    );
    remove(list);
    if (status === 0 && exists(part)) {
      move(part, output);
      log(INFO.previewDone(plan.n, path.relative(projectPath, output)));
    } else {
      remove(part);
      failed.push({
        deliverable: plan.n,
        pass: "stitch",
        reason: PROBLEM.exitStatus(status),
      });
    }
  }

  return failed;
}
