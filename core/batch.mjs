// This file decides the render jobs: how a deliverable splits into batches,
// what each file is called, and whether a rendered batch is good.

import { AceWeaverError, UsageError } from "../errors.mjs";
import {
  BATCH_SECONDS,
  BATCH_SECONDS_PER_FRAME,
  FIRST_BATCH_EXTRA_SECONDS,
  MIN_BYTES_PER_FRAME,
} from "../values.mjs";
import { ERROR } from "../log_strings.mjs";
import { inPublic, PREVIEW_FOLDER } from "../project_paths.mjs";
import { renderSlug } from "./project_name.mjs";
import path from "node:path";

// The three passes run in this order after the batches. Each pass reads the
// file that the pass before it wrote.
export const FINISH_PASSES = Object.freeze(["stitch", "normalize", "declick"]);

// A preview shows the scenes with these layouts by default, because their
// anchors need a check by eye.
const PREVIEW_LAYOUTS = Object.freeze(["2h", "2v", "3a", "3b", "4"]);

// ------------------------------------------------------------
// Render Jobs
// ------------------------------------------------------------

/**
 * Return every render job in order: try 1 of every batch of every deliverable,
 * then the finish step, then the other tries. The finished files exist after
 * try 1, so a stop later loses only spares. `videos` limits the jobs to the
 * deliverables with those numbers.
 */
export function renderJobs({ deliverables, fps, tries, videos = null }) {
  const size = batchFrameCount(fps);
  const pass = (tryNumber) =>
    chosenDeliverables(deliverables, videos).flatMap((d) =>
      planBatches(d.totalFrames, size).map(({ count, start }) => ({
        kind: "batch",
        deliverable: d.n,
        compId: d.compId,
        tryNumber,
        start,
        count,
        file: path.join(
          "render",
          batchFolder(deliverables.length, d.n),
          batchFileName(start, tryNumber),
        ),
      })),
    );
  const jobs = [...pass(1), { kind: "finish" }];
  for (let t = 2; t <= tries; t += 1) {
    jobs.push(...pass(t));
  }

  return jobs;
}

/** Return the batch length in frames: 10 s at the project's frame rate. */
export function batchFrameCount(fps) {
  return BATCH_SECONDS * fps;
}

/**
 * Return the deliverables a command works on, each with its number `n`. These
 * are the ones whose numbers are in `videos`, or every one when `videos` is
 * `null`. `n` comes from the place in the whole list, because every file name
 * carries it.
 */
export function chosenDeliverables(deliverables, videos) {
  const outside = (videos ?? []).filter(
    (n) => n < 1 || n > deliverables.length,
  );
  if (outside.length > 0) {
    throw new UsageError(ERROR.videoOutOfRange(deliverables.length, outside));
  }

  return deliverables
    .map((d, i) => ({ ...d, n: i + 1 }))
    .filter((d) => videos === null || videos.includes(d.n));
}

/** Split `totalFrames` into batches of `size`, the last one shorter. */
export function planBatches(totalFrames, size) {
  const batches = [];
  for (let start = 0; start < totalFrames; start += size) {
    batches.push({ start, count: Math.min(size, totalFrames - start) });
  }

  return batches;
}

// ------------------------------------------------------------
// One Batch
// ------------------------------------------------------------

/** Return a batch file name: the zero-padded start frame and the try. */
export function batchFileName(start, tryNumber) {
  return `batch_${String(start).padStart(5, "0")}_try${tryNumber}.mp4`;
}

/** Return the pattern that matches every copy of one batch. */
export function batchTryPattern(start) {
  return new RegExp(`^batch_${String(start).padStart(5, "0")}_try\\d+\\.mp4$`);
}

/**
 * Return the batch folder: `batches` for one deliverable, else
 * `batches_video_<n>`.
 */
export function batchFolder(deliverableCount, n) {
  return deliverableCount === 1 ? "batches" : `batches_video_${n}`;
}

/**
 * Return the time limit for one batch in seconds: 10 s per frame divided by the
 * concurrency, plus 600 s for the first batch, whose cold cache runs long.
 */
export function batchTimeoutSeconds({ concurrency, count, first }) {
  return (
    Math.ceil((BATCH_SECONDS_PER_FRAME * count) / concurrency) +
    (first ? FIRST_BATCH_EXTRA_SECONDS : 0)
  );
}

/**
 * Judge a batch file by its frame count. Any other count than asked for is a
 * failure, because an old batch of another frame rate can hold more. A file
 * under 900 bytes per frame passes with a warning, because black frames
 * compress to almost nothing.
 */
export function batchVerdict({ bytes, expected, frames }) {
  if (frames !== expected) {
    return "failed";
  }
  if (bytes < MIN_BYTES_PER_FRAME * expected) {
    return "small";
  }

  return "ok";
}

// ------------------------------------------------------------
// Finished Files
// ------------------------------------------------------------

/**
 * Return the base of a deliverable's finished files, relative to the project,
 * such as `render/tennis_north_court_20000101_video_2`. The `_video_<n>` part
 * appears only when the project has several deliverables.
 */
export function finishedBase({ deliverableCount, n, settings }) {
  const cut = deliverableCount === 1 ? "" : `_video_${n}`;

  return path.join(
    "render",
    `${renderSlug(settings)}_${settings.date.replaceAll("-", "")}${cut}`,
  );
}

/**
 * Return the sound of a whole deliverable, relative to the project. It sits
 * beside the batches, which it belongs with.
 */
export function deliverableAudio(deliverableCount, n) {
  return path.join("render", batchFolder(deliverableCount, n), "audio.wav");
}

/** Return the file a pass writes, relative to the project. */
export function passOutput(base, pass) {
  const suffix = {
    stitch: "",
    normalize: "_normalized",
    declick: "_declicked",
  };

  return `${base}${suffix[pass]}.mp4`;
}

// ------------------------------------------------------------
// Preview
// ------------------------------------------------------------

/**
 * Plan a preview, with its deliverables and their ranges. `videos` limits the
 * preview to those deliverables. `--scenes` needs exactly one deliverable when
 * there are several. A `UsageError` or an `AceWeaverError` names the problem.
 */
export function previewPlans({ deliverables, scenes, slideFrames, videos }) {
  const chosen = chosenDeliverables(deliverables, videos);
  if (scenes !== null && chosen.length > 1) {
    throw new UsageError(
      ERROR.videoNeeded(deliverables.length, videos, scenes),
    );
  }
  const plans = [];
  for (const d of chosen) {
    const { ranges, unknown } = previewRanges({
      timeline: d.timeline,
      scenes,
      slideFrames,
    });
    if (unknown.length > 0) {
      throw new UsageError(ERROR.noBodyScene(inPublic(d.scenePath), unknown));
    }
    if (ranges.length > 0) {
      plans.push({ n: d.n, compId: d.compId, ranges });
    }
  }
  if (plans.length === 0) {
    throw new AceWeaverError(ERROR.noPreviewScene(PREVIEW_LAYOUTS));
  }

  return plans;
}

/**
 * Return the frame ranges a preview renders for one deliverable. Each chosen
 * scene starts `slideFrames` early, so its slide-in shows, and overlapping
 * ranges merge. `scenes` is the scene numbers asked for, or `null` for every
 * scene with a layout in `PREVIEW_LAYOUTS`. Returns the ranges and the
 * asked-for numbers that name no body scene.
 */
export function previewRanges({ scenes, slideFrames, timeline }) {
  const body = timeline.scenes.filter((s) => s.layout !== "sign-off");
  const chosen =
    scenes === null
      ? body.filter((s) => PREVIEW_LAYOUTS.includes(s.layout))
      : body.filter((s) => scenes.includes(s.scene_index));
  const unknown =
    scenes === null
      ? []
      : scenes.filter((n) => !body.some((s) => s.scene_index === n));
  const ranges = [];
  for (const s of [...chosen].sort(
    (a, b) => a.comp_start_frame - b.comp_start_frame,
  )) {
    const start = Math.max(0, s.comp_start_frame - slideFrames);
    const last = ranges.at(-1);
    if (last !== undefined && start <= last.end) {
      last.end = Math.max(last.end, s.comp_end_frame);
      last.scenes.push(s.scene_index);
    } else {
      ranges.push({ start, end: s.comp_end_frame, scenes: [s.scene_index] });
    }
  }

  return { ranges, unknown };
}

/**
 * Return the preview's jobs: every range of every planned deliverable, in
 * batches of `size` frames at most, then the finish step. `plans` holds, per
 * deliverable, its number `n`, its `compId`, and its `ranges`.
 */
export function previewJobs({ deliverableCount, plans, size }) {
  const jobs = [];
  for (const plan of plans) {
    for (const range of plan.ranges) {
      for (let start = range.start; start < range.end; start += size) {
        const count = Math.min(size, range.end - start);
        jobs.push({
          kind: "batch",
          deliverable: plan.n,
          compId: plan.compId,
          tryNumber: 1,
          start,
          count,
          file: previewBatchFile(deliverableCount, plan.n, start),
        });
      }
    }
  }

  return [...jobs, { kind: "finish" }];
}

/** Return a preview batch file, relative to the project. */
export function previewBatchFile(deliverableCount, n, start) {
  const cut = deliverableCount === 1 ? "" : `video_${n}_`;

  return path.join(
    PREVIEW_FOLDER,
    `${cut}batch_${String(start).padStart(5, "0")}.mp4`,
  );
}

/** Return the stitched preview of one deliverable, relative to the project. */
export function previewOutput(deliverableCount, n) {
  return path.join(
    PREVIEW_FOLDER,
    deliverableCount === 1 ? "test_preview.mp4" : `test_preview_video_${n}.mp4`,
  );
}
