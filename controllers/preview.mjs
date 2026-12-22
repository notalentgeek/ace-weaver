// What `ace-weaver preview` makes: a short video of chosen scenes per
// deliverable, to check the anchors before a long render. `render_launch.mjs`
// starts it, and `render_batches.mjs` renders it.

import { batchFrameCount, previewJobs, previewPlans } from "../core/batch.mjs";
import { launchRender } from "./render_launch.mjs";
import { listNames, makeFolder, remove } from "../adapters/file_system.mjs";
import { PREVIEW_FOLDER } from "../project_paths.mjs";
import { readKitValues } from "../adapters/project/kit_values.mjs";
import { readScene } from "../adapters/project/scene.mjs";
import { RESULT } from "../strings.mjs";
import { runPreviewFinish } from "./finish.mjs";
import path from "node:path";

/**
 * Run `ace-weaver preview` and return the lines to print. `scenes` holds the
 * scene numbers asked for, or `null` for every scene whose anchors need a look,
 * and `videos` limits it to those deliverables. `tools` replaces the outside,
 * as in `launchRender()`.
 */
export function runPreview(
  { scenes = null, videos = null, ...request },
  tools,
) {
  return launchRender(
    {
      command: "preview",
      allowsNull: true,

      // The preview is for the picture, so no loudness step runs.
      selfTest: false,
      sceneLabels: true,
      videos,
      plan: (state) => previewPlan(state, { scenes, videos }),
    },
    request,
    tools,
  );
}

function previewPlan(
  { deliverables, project, projectPath },
  { scenes, videos },
) {
  const { fps } = project;
  const size = batchFrameCount(fps);
  const deliverableCount = deliverables.length;
  const plans = previewPlans({
    deliverables: deliverables.map((d, i) => ({
      ...d,
      timeline:
        videos === null || videos.includes(i + 1)
          ? readScene(projectPath, d.scenePath)
          : null,
    })),
    slideFrames: Math.round(readKitValues(projectPath).SLIDE_SECONDS * fps),
    scenes,
    videos,
  });
  const ranges = plans.flatMap((plan) => plan.ranges);
  const frames = ranges.reduce(
    (sum, range) => sum + range.end - range.start,
    0,
  );

  return {
    summary: RESULT.previewSummary(
      ranges.flatMap((range) => range.scenes).length,
      plans.length,
      frames,
    ),
    jobs: previewJobs({ plans, deliverableCount, size }),

    // A preview always renders afresh, because its point is to show an anchor
    // or a layout just changed; an old batch would hide the change.
    clear: () => {
      const folder = path.join(projectPath, PREVIEW_FOLDER);
      makeFolder(folder);
      for (const name of listNames(folder).filter((n) =>
        /batch_\d+\.mp4$/.test(n),
      )) {
        remove(path.join(folder, name));
      }
    },
    finish: ({ ffmpeg, log }) =>
      runPreviewFinish({
        projectPath,
        plans,
        deliverableCount,
        size,
        ffmpeg,
        log,
      }),
  };
}
