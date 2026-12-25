// Written by ace-weaver: edit the scene files, not this file. The project's
// list of compositions, one per deliverable, read from `deliverables.json`.
// `ace-weaver compositions` and `ace-weaver render` copy this file unchanged
// from the template and write `deliverables.json` from the scene files, so a
// new deliverable needs no code.

import {
  calculateMetadata,
  Deliverable,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  type KitProps,
  MIN_FPS,
  secondsToFrames,
  SIGN_OFF_SECONDS,
} from "./ProjectKit";
import { Composition } from "remotion";
import deliverables from "./deliverables.json";

// `calculateMetadata` replaces the `fps` from `project.json` and the length
// from the scene file before anything renders. Until then each composition is
// as long as the outro alone, the shortest file the Kit accepts.
const PLACEHOLDER_FRAMES = secondsToFrames(SIGN_OFF_SECONDS, MIN_FPS);

// The props each composition starts with; `calculateMetadata` fills the rest.
function startProps(scenePath: string): KitProps {
  return {
    scenePath,
    timeline: null,
    backgroundFrames: null,
    bedFrames: null,
    signOffText: null,
    missing: [],
  };
}

export function RemotionRoot() {
  return (
    <>
      {deliverables.map(({ comp_id, scene_path }) => (
        <Composition
          key={comp_id}
          id={comp_id}
          component={Deliverable}
          calculateMetadata={calculateMetadata}
          width={FRAME_WIDTH}
          height={FRAME_HEIGHT}
          fps={MIN_FPS}
          durationInFrames={PLACEHOLDER_FRAMES}
          defaultProps={startProps(scene_path)}
        />
      ))}
    </>
  );
}
