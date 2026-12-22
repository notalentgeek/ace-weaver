// What `ace-weaver render` makes: the finished deliverables, from every batch
// of every one, with spare copies of each batch. `render_launch.mjs` starts it,
// and `render_batches.mjs` renders it.

import {
  batchFrameCount,
  chosenDeliverables,
  renderJobs,
} from "../core/batch.mjs";
import { dropOldBatches } from "./fingerprints.mjs";
import { launchRender } from "./render_launch.mjs";
import { RESULT } from "../strings.mjs";
import { runFinish } from "./finish.mjs";

/**
 * Run `ace-weaver render` and return the lines to print. `videos` limits it to
 * those deliverables, and only those are checked and measured, so a problem in
 * another never stops them. `tools` replaces the outside, as in
 * `launchRender()`.
 */
export function runRender({ videos = null, ...request }, tools) {
  return launchRender(
    {
      command: "render",
      allowsNull: false,
      selfTest: true,
      sceneLabels: false,
      videos,
      plan: (state) => renderPlan(state, videos),
    },
    request,
    tools,
  );
}

function renderPlan({ deliverables, project, projectPath, settings }, videos) {
  const { fps } = project;
  const jobs = renderJobs({ deliverables, fps, tries: settings.tries, videos });
  const firstTries = jobs.filter(
    (job) => job.kind === "batch" && job.tryNumber === 1,
  );
  const batches = firstTries.length;

  return {
    summary: RESULT.renderSummary(
      chosenDeliverables(deliverables, videos).length,
      batches,
      batchFrameCount(fps),
      settings.tries,
      videos,
    ),
    jobs,

    // A batch already rendered is kept while nothing it shows has changed, so
    // running the command again resumes.
    clear: ({ log, missing }) =>
      dropOldBatches({
        deliverables,
        jobs,
        log,
        missing,
        project,
        projectPath,
      }),
    finish: (tools) =>
      runFinish({
        projectPath,
        deliverables,
        fps,
        settings: project,
        finishRetries: settings.finishRetries,
        videos,
        ...tools,
      }),
  };
}
