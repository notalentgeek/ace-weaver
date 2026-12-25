// This file decides the demo project of `ace-weaver new --demo`. The decision
// covers its clips, its scene file, and every file it writes.

import { AceWeaverError } from "../errors.mjs";
import { anchorCodes, demoClipNames, parseClipName } from "./clip_name.mjs";
import { buildTimeline } from "./timeline.mjs";
import { compIdFor, titleFor } from "./project_name.mjs";
import { DELIVERABLES_FILE, inPublic } from "../project_paths.mjs";
import { DEMO_CLIP_SECONDS } from "../values.mjs";
import { ERROR } from "../log_strings.mjs";

// Both paths are relative to `public/`, as a scene file names them.
export const DEMO_BACKGROUND = "backgrounds/background.mp4";

export const DEMO_BED = "audio/bed.wav";

/**
 * Decide the demo from plain values: the clip names, the scene file, and every
 * file it writes. The names go through the same parser as `ace-weaver scenes`,
 * so a name `ace-weaver scenes` would refuse fails here first.
 */
export function demoPlan({
  catalog,
  allowed,
  fps,
  sport,
  venue,
  compositionDate,
}) {
  // A sport that `settings.json` doesn't list has no shot types of its own
  // yet, so its demo clips take the universal ones.
  const own = catalog.sports[sport] ?? [];
  const context = {
    layouts: allowed.layouts,
    anchors: anchorCodes(allowed),
    fits: allowed.tile_fits,
    known: [...own, ...catalog.universal],
  };
  const names = demoClipNames(own.length > 0 ? own : catalog.universal);
  const clips = names.map((name) => {
    const parsed = parseClipName(name, context);
    if (typeof parsed === "string") {
      throw new AceWeaverError(ERROR.badDemoClip(name, parsed));
    }

    return {
      ...parsed,
      frames: DEMO_CLIP_SECONDS * fps,
      path: `clips/${name}`,
    };
  });
  const compId = compIdFor(sport, venue, compositionDate);
  const timeline = {
    ...buildTimeline({ clips, fps, compId, title: titleFor(sport, venue) }),
    bed: DEMO_BED,
    background: DEMO_BACKGROUND,
  };

  // These paths are relative to the project folder, unlike the paths inside the
  // scene file.
  const files = [
    ...names.map((name) => inPublic(`clips/${name}`)),
    inPublic(DEMO_BACKGROUND),
    inPublic(DEMO_BED),
    inPublic("scenes/scenes.json"),
    DELIVERABLES_FILE,
  ];

  return { names, fps, timeline, files };
}
