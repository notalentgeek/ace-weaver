// This file decides the scenes, the tile slots, and every frame number of a
// deliverable. The rules are in `README.md` under "Clip Names", "Grouping Clips
// Into Scenes", and "Every Key". Its Examples A and B are the test cases.

import { AceWeaverError } from "../errors.mjs";
import {
  DELIVERABLE_CEILING_SECONDS,
  DELIVERABLE_WARNING_SECONDS,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  MIN_FPS,
  SIGN_OFF_SECONDS,
} from "../values.mjs";
import { ERROR, PROBLEM } from "../log_strings.mjs";

// `ffprobe` prints durations to 6 decimals, so 61 frames at 30 fps reads as
// 2.033333 s, and 2.033333 x 30 = 60.99999. A thousandth of a frame is far
// above that rounding error and far below one real frame.
const FRAME_EPSILON = 1e-3;

// Full-Width Slot of the Two 3-Tile Layouts
const FULL_SLOTS = Object.freeze({ "3a": 1, "3b": 3 });

// Number of Tiles in Each Layout
export const TILE_COUNTS = Object.freeze({
  1: 1,
  "2h": 2,
  "2v": 2,
  "3a": 3,
  "3b": 3,
  4: 4,
});

// ------------------------------------------------------------
// Building a Timeline
// ------------------------------------------------------------

/**
 * Build the scene file from parsed, measured clips, in clip order.
 *
 * Each clip is `{ path, frames, layout, slot, anchor }`. An `AceWeaverError`
 * lists every scene whose `h` and `v` mix can't fit.
 */
export function buildTimeline({ clips, compId, fps, title }) {
  const groups = groupClips(clips);
  const problems = [];
  const bodies = groups.map((group) => {
    const tiles = assignSlots(group);
    if (typeof tiles === "string") {
      problems.push(
        PROBLEM.groupLine(
          group.clips.map((c) => c.path),
          tiles,
        ),
      );
    }

    return { layout: group.layout, tiles };
  });
  if (problems.length > 0) {
    throw new AceWeaverError(ERROR.badTileGroups(problems));
  }

  const titleIndex = bodies.length >= 2 ? 1 : 0;
  const scenes = [];
  let start = 0;
  bodies.forEach((body, i) => {
    const length = Math.max(...body.tiles.map((t) => t.frames));
    scenes.push({
      scene_index: i + 1,
      layout: body.layout,
      comp_start_frame: start,
      comp_end_frame: start + length,
      bed_active: true,
      title_overlay: i === titleIndex,
      tiles: body.tiles.map((t, j) => ({
        tile_index: j + 1,
        clip_path: t.path,
        anchor: t.anchor,
        fit: t.fit,
        clip_frames: t.frames,
        placeholder: t.placeholder,
        layout_override_reason: null,
      })),
    });
    start += length;
  });
  const signOff = Math.round(SIGN_OFF_SECONDS * fps);
  scenes.push({
    scene_index: scenes.length + 1,
    layout: "sign-off",
    comp_start_frame: start,
    comp_end_frame: start + signOff,
    bed_active: false,
    title_overlay: false,
    tiles: [],
  });
  const total = start + signOff;

  return {
    comp_id: compId,
    composition_width: FRAME_WIDTH,
    composition_height: FRAME_HEIGHT,
    total_frames: total,
    title,
    bed: null,
    background: null,
    warnings: {
      near_three_min_cap: total / fps >= DELIVERABLE_WARNING_SECONDS,
      over_three_min_cap: total / fps > DELIVERABLE_CEILING_SECONDS,
      unplaced_clips: [],
    },
    scenes,
  };
}

/**
 * Split clips into scenes and return them. A scene holds consecutive clips with
 * one layout, and at most as many as the layout has tiles.
 */
export function groupClips(clips) {
  const scenes = [];
  for (const clip of clips) {
    const last = scenes.at(-1);
    if (
      last &&
      last.layout === clip.layout &&
      last.clips.length < TILE_COUNTS[clip.layout]
    ) {
      last.clips.push(clip);
    } else {
      scenes.push({ layout: clip.layout, clips: [clip] });
    }
  }

  return scenes;
}

/**
 * Put a scene's clips into tile slots, or return the problem as a string.
 *
 * In a 3-tile scene, an `h` clip takes the full-width slot, and a `v` clip
 * takes one of the other two. A plain clip takes the first free slot. Empty
 * slots repeat the scene's last clip as a muted placeholder.
 */
export function assignSlots(scene) {
  const count = TILE_COUNTS[scene.layout];
  const slots = new Array(count).fill(null);
  const full = FULL_SLOTS[scene.layout];
  const hs = scene.clips.filter((c) => c.slot === "h");
  const vs = scene.clips.filter((c) => c.slot === "v");
  if (hs.length > 1) {
    return PROBLEM.tooManyFullTiles(hs.length);
  }
  if (vs.length > 2) {
    return PROBLEM.tooManyOtherTiles(vs.length);
  }
  if (hs.length === 1) {
    slots[full - 1] = hs[0];
  }
  for (const clip of vs) {
    slots[slots.findIndex((c, i) => c === null && i !== full - 1)] = clip;
  }
  for (const clip of scene.clips.filter((c) => c.slot === null)) {
    slots[slots.indexOf(null)] = clip;
  }
  const lastClip = scene.clips.at(-1);

  return slots.map((clip) =>
    clip === null
      ? { ...lastClip, placeholder: true }
      : { ...clip, placeholder: false },
  );
}

// ------------------------------------------------------------
// Working Out the Frames Again
// ------------------------------------------------------------

/**
 * Return `timeline` with its frame fields worked out again from
 * `framesOf(clipPath)`, the clip lengths at `fps`. The frame fields are each
 * tile's `clip_frames`, each scene's start and end, the sign-off's length,
 * `total_frames`, and the two length warnings.
 *
 * A scene lasts as long as its longest clip, and the scenes follow each other
 * from frame 0 in file order. A scene with no clip keeps its length. Every
 * other field stays.
 */
export function retimeTimeline(timeline, framesOf, fps) {
  let start = 0;
  const scenes = timeline.scenes.map((scene) => {
    let length;
    let tiles = scene.tiles;
    if (scene.layout === "sign-off") {
      length = Math.round(SIGN_OFF_SECONDS * fps);
    } else {
      tiles = scene.tiles.map((tile) =>
        typeof tile.clip_path === "string"
          ? { ...tile, clip_frames: framesOf(tile.clip_path) }
          : tile,
      );
      const measured = tiles
        .filter((t) => typeof t.clip_path === "string")
        .map((t) => t.clip_frames);
      length =
        measured.length > 0
          ? Math.max(...measured)
          : scene.comp_end_frame - scene.comp_start_frame;
    }
    const retimed = {
      ...scene,
      comp_start_frame: start,
      comp_end_frame: start + length,
      tiles,
    };
    start += length;

    return retimed;
  });

  return {
    ...timeline,
    total_frames: start,
    warnings: {
      ...timeline.warnings,
      near_three_min_cap: start / fps >= DELIVERABLE_WARNING_SECONDS,
      over_three_min_cap: start / fps > DELIVERABLE_CEILING_SECONDS,
    },
    scenes,
  };
}

// ------------------------------------------------------------
// Frame Rate and Clip Length
// ------------------------------------------------------------

/**
 * Return the target rate for `auto`: the lowest clip rate, rounded to the
 * nearest whole number, never below `MIN_FPS`. 29.97 gives 30, 59.94 gives 60.
 */
export function autoFps(rates) {
  if (rates.length === 0) {
    throw new AceWeaverError(ERROR.noVideoForAuto);
  }

  return Math.max(MIN_FPS, Math.round(Math.min(...rates)));
}

/** Return the clip's length in whole frames at `fps`, rounded down. */
export function clipFrames(seconds, fps) {
  return Math.floor(seconds * fps + FRAME_EPSILON);
}
