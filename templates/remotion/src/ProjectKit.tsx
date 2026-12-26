// This file holds the machinery that every deliverable in a project shares.
// `ace-weaver new` copies it into each project's Remotion project unchanged.
// Every duration setting is in seconds. Components convert to frames with
// `secondsToFrames()` and the `fps` from `useVideoConfig()`, never a fixed
// number, so the values hold at any frame rate.

import {
  AbsoluteFill,
  Audio,
  type CalculateMetadataFunction,
  cancelRender,
  continueRender,
  delayRender,
  Easing,
  Img,
  interpolate,
  Loop,
  OffthreadVideo,
  random,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createNoise3D } from "simplex-noise";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { mediaParserController, parseMedia } from "@remotion/media-parser";
import allowedValues from "./allowed_values.json";
import clipExtensions from "./clip_extensions.json";
import kitValues from "./kit_values.json";

// ------------------------------------------------------------
// Settings
// ------------------------------------------------------------

// The spec values: frame, safe area, slide, border, title, sign-off, volumes,
// and the default anchor. The Kit tests keep their own copy as `SPEC` in
// `tests/test-helpers/fixture_values.mjs`, so a value mistyped in either file
// fails a test.

// Frame
export const FRAME_WIDTH = kitValues.FRAME_WIDTH;
export const FRAME_HEIGHT = kitValues.FRAME_HEIGHT;

// The lowest frame rate `project.json` may hold. `ace-weaver fps` never sets a
// lower one.
export const MIN_FPS = kitValues.MIN_FPS;

// Safe Area
export const MARGIN_TOP = kitValues.MARGIN_TOP;
export const MARGIN_LEFT = kitValues.MARGIN_LEFT;
export const MARGIN_RIGHT = kitValues.MARGIN_RIGHT;
export const MARGIN_BOTTOM = kitValues.MARGIN_BOTTOM;
export const GUTTER = kitValues.GUTTER;
export const SAFE_WIDTH = FRAME_WIDTH - MARGIN_LEFT - MARGIN_RIGHT; // 1032
export const SAFE_HEIGHT = FRAME_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM; // 1620
export const SAFE_CENTER_Y = MARGIN_TOP + SAFE_HEIGHT / 2; // 960

// Slide
export const SLIDE_SECONDS = kitValues.SLIDE_SECONDS;

// Border
export const CORNER_RADIUS = kitValues.CORNER_RADIUS;
export const POINTS_PER_EDGE = kitValues.POINTS_PER_EDGE;
export const POINTS_PER_CORNER = kitValues.POINTS_PER_CORNER;
export const AMP_BASE = kitValues.AMP_BASE;
export const AMP_JITTER = kitValues.AMP_JITTER;
export const FREQ_BASE = kitValues.FREQ_BASE;
export const FREQ_JITTER = kitValues.FREQ_JITTER;
export const SCALE_BASE = kitValues.SCALE_BASE;
export const SCALE_JITTER = kitValues.SCALE_JITTER;

// Border Seeds
export const JITTER_SEED_OFFSET = kitValues.JITTER_SEED_OFFSET;
export const SCENE_SEED_STEP = kitValues.SCENE_SEED_STEP;
export const TILE_SEED_STEP = kitValues.TILE_SEED_STEP;

// Tile

// An anchor code is a row letter then column letters, e.g. `lc` for
// lower-center or `tnl` for top-near-left. A clip name without one takes
// `DEFAULT_ANCHOR`. The percentages are CSS `object-position` values.
// `allowed_values.json` holds the grid and the layout tokens, because
// `ace-weaver scenes` reads the same lists the Kit checks against.
// Rows: `t` top, `u` upper, `m` middle, `l` lower, `b` bottom.
// Columns: `l` left, `nl` near-left, `c` center, `nr` near-right, `r` right.
export const ANCHOR_ROWS = allowedValues.anchor_rows;
export const ANCHOR_COLUMNS = allowedValues.anchor_columns;

// All 25 Codes, Row-Major: `tl`, `tnl`, ... `br`
const anchorRows = Object.keys(ANCHOR_ROWS);
const anchorColumns = Object.keys(ANCHOR_COLUMNS);
export const ANCHOR_CODES: readonly AnchorCode[] = anchorRows.flatMap((row) =>
  anchorColumns.map((column) => `${row}${column}` as AnchorCode),
);

export const DEFAULT_ANCHOR = kitValues.DEFAULT_ANCHOR as AnchorCode;

// Title
export const TITLE_HOLD_SECONDS = kitValues.TITLE_HOLD_SECONDS;
export const TITLE_FADE_SECONDS = kitValues.TITLE_FADE_SECONDS;
export const REROLL_INTERVAL_SECONDS = kitValues.REROLL_INTERVAL_SECONDS;
export const TITLE_FONT_SIZE = kitValues.TITLE_FONT_SIZE;

// How wide an average capital of the title fonts is, as a part of its size. A
// line too long for the safe width at this measure is drawn smaller.
export const TITLE_GLYPH_WIDTH = kitValues.TITLE_GLYPH_WIDTH;

// The title's letters are never drawn smaller than this. A title that would
// need less stops the render, because smaller letters can't be read on a phone.
export const TITLE_MIN_FONT_SIZE = kitValues.TITLE_MIN_FONT_SIZE;
export const TITLE_FONT_WEIGHT = kitValues.TITLE_FONT_WEIGHT;
export const TITLE_COLOR = kitValues.TITLE_COLOR;
export const TITLE_STROKE_WIDTH = kitValues.TITLE_STROKE_WIDTH;
export const TITLE_STROKE_COLOR = kitValues.TITLE_STROKE_COLOR;
export const TITLE_LINE_GAP = kitValues.TITLE_LINE_GAP;

// Every 0.5 s each letter of the title takes one of these fonts. The list is
// sorted alphabetically, ignoring case, and the picker reads it by index. Each
// path is relative to `public/`. `ace-weaver new` copies the files there from
// `data/fonts/` in the folder of `ace-weaver`.
export type TitleFont = { family: string; path: string };

export const TITLE_FONTS: readonly TitleFont[] = kitValues.TITLE_FONTS;

// Sign-Off
export const SIGN_OFF_SECONDS = kitValues.SIGN_OFF_SECONDS;
export const SIGN_OFF_FADE_SECONDS = kitValues.SIGN_OFF_FADE_SECONDS;
export const SIGN_OFF_FONT_FAMILY = kitValues.SIGN_OFF_FONT_FAMILY;
export const SIGN_OFF_FONT_PATH = kitValues.SIGN_OFF_FONT_PATH;
export const SIGN_OFF_FONT_SIZE = kitValues.SIGN_OFF_FONT_SIZE;
export const SIGN_OFF_FONT_WEIGHT = kitValues.SIGN_OFF_FONT_WEIGHT;
export const SIGN_OFF_COLOR = kitValues.SIGN_OFF_COLOR;
export const SIGN_OFF_CARD_COLOR = kitValues.SIGN_OFF_CARD_COLOR;
export const SIGN_OFF_GAP = kitValues.SIGN_OFF_GAP;

// The monogram is drawn at this size in pixels, half as tall as wide, like its
// `viewBox`.
export const MONOGRAM_PATH = kitValues.MONOGRAM_PATH;
export const MONOGRAM_WIDTH = kitValues.MONOGRAM_WIDTH;
export const MONOGRAM_HEIGHT = kitValues.MONOGRAM_HEIGHT;

// Background

// Drawn under everything, so a scene file whose background is still `null`
// shows black.
export const BACKGROUND_COLOR = kitValues.BACKGROUND_COLOR;

/** Style of a Background Video That Fills the Frame */
const COVER = { width: "100%", height: "100%", objectFit: "cover" } as const;

// Clip Volume
export const CLIP_VOLUME_FIRST = kitValues.CLIP_VOLUME_FIRST;
export const CLIP_VOLUME_TITLE = kitValues.CLIP_VOLUME_TITLE;
export const CLIP_VOLUME_OTHER = kitValues.CLIP_VOLUME_OTHER;

// Image Clips

// A browser plays a frame of 10 ms or less for 100 ms, because old GIFs were
// made with tiny delays that would otherwise play far too fast. `ace-weaver`
// reads the same two values from this project's `kit_values.json`, so the
// length it measures is the length the Kit plays.
export const SHORT_DELAY_MS = kitValues.SHORT_DELAY_MS;
export const SHORT_DELAY_PLAYED_MS = kitValues.SHORT_DELAY_PLAYED_MS;

// Extensions of an Image Clip, From This Project's `clip_extensions.json`
export const IMAGE_EXTENSIONS: readonly string[] = clipExtensions.image;

// Bed

// The fade is linear and has the same length in and out. Repeats join with no
// crossfade.
export const BED_FADE_SECONDS = kitValues.BED_FADE_SECONDS;
export const BED_VOLUME = kitValues.BED_VOLUME;

// ------------------------------------------------------------
// Scene JSON Types
// ------------------------------------------------------------

// The shape of `scenes/scenes.json` for one deliverable, or
// `scenes/scenes_video_<n>.json` for several, which the Kit reads at render
// time. Field names follow `scene_schema.json`; the layout and anchor values
// here are the lowercase tokens and short codes clip names use. Every `*_frame`
// field counts frames at the project's frame rate, which lives only in
// `project.json`, never in a scene file. Every clip plays at normal speed, so
// no field sets a speed. Every key below appears in every file; `null` marks a
// value not chosen yet.

export const SCENE_LAYOUTS = allowedValues.layouts as readonly SceneLayout[];
export const TILE_FITS = allowedValues.tile_fits as readonly TileFit[];

// The path is relative to `public/`, like every path the Kit loads.
export const PROJECT_PATH = "project.json";

// The keys each level must carry, checked by `calculateMetadata`. Keys with
// their own value checks below, such as `clip_frames`, aren't listed.
const TIMELINE_KEYS = ["title", "bed", "background", "warnings"] as const;
const TITLE_KEYS = ["word_a", "word_b"] as const;

const WARNING_KEYS = [
  "near_three_min_cap",
  "over_three_min_cap",
  "unplaced_clips",
] as const;

const SCENE_KEYS = ["bed_active", "title_overlay"] as const;
const TILE_KEYS = ["placeholder", "layout_override_reason"] as const;

// The same tokens as a clip name's layout section, plus `sign-off`. Must match
// `layouts` in `allowed_values.json`; the Kit test compares the two.
export type SceneLayout = "1" | "2h" | "2v" | "3a" | "3b" | "4" | "sign-off";

// `fill` crops the clip to fill its tile. `whole` shrinks the tile to the
// clip's own shape, centered in its slot, so the background shows around it.
// Must match `tile_fits` in `allowed_values.json`, which the Kit test checks.
export type TileFit = "fill" | "whole";

// One of the 25 Anchor Codes, Such as `mc` or `lnl`
export type AnchorCode =
  `${keyof typeof ANCHOR_ROWS}${keyof typeof ANCHOR_COLUMNS}`;

export type TileData = {
  // 1-based. `2h`: top, bottom. `2v`: left, right. `3a`: full-width top,
  // bottom-left, bottom-right. `3b`: top-left, top-right, full-width bottom.
  // `4`: reading order. A clip named `3ah` or `3bh` takes the full-width tile;
  // one named `3av` or `3bv` takes one of the other two.
  tile_index: number;

  // Path Relative to `public/`, Such as `clips/2-3ah-lc-serve.mp4`
  clip_path: string;
  anchor: AnchorCode;
  fit: TileFit;

  // The clip's length in frames at the project's fps, written by
  // `ace-weaver render`. The tile shows its last-frame PNG from this
  // scene-local frame onward.
  clip_frames: number;

  // The flag is true for a stand-in that fills a tile no labeled clip was
  // given.
  placeholder: boolean;

  // Why the Layout Differs From the Clip Name
  layout_override_reason: string | null;
};

export type SceneData = {
  // 1-Based Order in the Composition
  scene_index: number;
  layout: SceneLayout;

  // Composition frames; the start is included and the end isn't.
  comp_start_frame: number;
  comp_end_frame: number;
  bed_active: boolean;
  title_overlay: boolean;
  tiles: TileData[];
};

export type SceneTimeline = {
  comp_id: string;
  composition_width: number;
  composition_height: number;

  // Sum of Every Scene's `comp_end_frame - comp_start_frame`
  total_frames: number;
  title: { word_a: string; word_b: string };
  bed: string | null;
  background: string | null;
  scenes: SceneData[];
  warnings: {
    near_three_min_cap: boolean;
    over_three_min_cap: boolean;
    unplaced_clips: string[];
  };
};

// The project-wide settings `ace-weaver new` writes to `project.json`. Each
// setting has one home, so the frame rate is read from here and from no scene
// file. The Kit reads only these two keys; `ace-weaver` reads the rest.
export type ProjectSettings = {
  fps: number;
  sign_off_text: string;
};

// ------------------------------------------------------------
// Composition Metadata
// ------------------------------------------------------------

// Remotion runs `calculateMetadata` before a render starts, and when
// `npx remotion compositions` lists the compositions. It loads the
// deliverable's scene JSON, checks it, and passes it on as the `timeline` prop,
// so the Kit's components never fetch it themselves.

export type KitProps = {
  // Path Relative to `public/`, Such as `scenes/scenes_video_1.json`
  scenePath: string;

  // Filled in by `calculateMetadata`; `null` until it has run.
  timeline: SceneTimeline | null;

  // The background's length in whole frames, which the Kit loops by. Measured
  // by `calculateMetadata`; `null` until it has run, and while the scene file's
  // background is `null`.
  backgroundFrames: number | null;

  // The bed's length is in whole frames, worked out the same way.
  bedFrames: number | null;

  // Width divided by height of every clip a `whole` tile shows, keyed by
  // `clip_path`. Filled by `calculateMetadata`, and absent until it has run.
  // Optional, so one `Root.tsx` suits this Kit and a Kit older than the fit,
  // which `ace-weaver fix` leaves in a project it brings up to date.
  clipAspects?: Record<string, number> | null;

  // The delay in milliseconds of every frame of every image clip, keyed by
  // `clip_path`; a still has one frame. Filled by `calculateMetadata`, and
  // optional like `clipAspects`, so one `Root.tsx` suits an older Kit too.
  imageDelays?: Record<string, number[]> | null;

  // Text beside the monogram, from `project.json`; `null` until it is read.
  signOffText: string | null;

  // Paths relative to `public/` that `ace-weaver render` found missing and
  // passed with `--props`. The Kit falls back for these only: a missing
  // background shows black, a missing bed is silent, a missing title font
  // leaves the reroll pool, and a missing sign-off font leaves the browser's
  // default font. Without the monogram, the sign-off shows only its text. A
  // missing file not listed here still stops the render, so a render started
  // any other way can't ship a fallback unnoticed.
  missing?: readonly string[];

  // Set by `ace-weaver preview` with `--props`: hides the title and draws the
  // scene label, so the preview is the final picture with its anchors made easy
  // to check.
  preview?: boolean;
};

export const calculateMetadata: CalculateMetadataFunction<KitProps> = async ({
  props,
  abortSignal,
}) => {
  const { scenePath } = props;
  const response = await fetch(staticFile(scenePath), { signal: abortSignal });
  if (!response.ok) {
    failScene(scenePath, `could not be loaded (HTTP ${response.status})`);
  }
  let timeline: SceneTimeline;
  try {
    timeline = (await response.json()) as SceneTimeline;
  } catch {
    return failScene(scenePath, "is not valid JSON");
  }

  if (
    timeline.composition_width !== FRAME_WIDTH ||
    timeline.composition_height !== FRAME_HEIGHT
  ) {
    failScene(
      scenePath,
      `frame is ${timeline.composition_width}x${timeline.composition_height}, not ${FRAME_WIDTH}x${FRAME_HEIGHT}`,
    );
  }

  // Every later check reads the list, so a file without one stops here with its
  // path rather than as a `TypeError`.
  if (!Array.isArray(timeline.scenes)) {
    failScene(scenePath, "has no scenes list");
  }

  // Every supported key appears in every file, so a missing one is an error
  // rather than a default.
  requireKeys(scenePath, "", timeline, TIMELINE_KEYS);
  requireKeys(
    scenePath,
    "title",
    requireObject(scenePath, "title", timeline.title),
    TITLE_KEYS,
  );
  requireKeys(
    scenePath,
    "warnings",
    requireObject(scenePath, "warnings", timeline.warnings),
    WARNING_KEYS,
  );

  // A stray `fps` would be a second copy of the project's frame rate, which
  // could silently disagree with the one the render uses.
  if ("fps" in timeline) {
    failScene(
      scenePath,
      `has an fps key; the frame rate belongs in ${PROJECT_PATH} only`,
    );
  }
  const { fps, sign_off_text: signOffText } =
    await loadProjectSettings(abortSignal);

  // A background or bed `ace-weaver render` found missing is rendered as if the
  // scene file named none: black, or silence.
  const missing = props.missing ?? [];
  const background =
    timeline.background !== null && missing.includes(timeline.background)
      ? null
      : timeline.background;
  const bed =
    timeline.bed !== null && missing.includes(timeline.bed)
      ? null
      : timeline.bed;

  // Floored, so the loop never asks for a frame past the file's end.
  let backgroundFrames: number | null = null;
  if (background !== null) {
    const seconds = await measureSeconds(
      scenePath,
      "background",
      background,
      abortSignal,
    );
    backgroundFrames = Math.floor(seconds * fps);
    if (backgroundFrames < 1) {
      failScene(
        scenePath,
        `background ${timeline.background} is shorter than one frame`,
      );
    }
  }

  // Rounded, unlike the background: a wav a hair short of a whole frame then
  // leaves under one frame of silence at each join instead of losing almost
  // a frame of music.
  let bedFrames: number | null = null;
  if (bed !== null) {
    const seconds = await measureSeconds(scenePath, "bed", bed, abortSignal);
    bedFrames = Math.round(seconds * fps);
    if (bedFrames < 1) {
      failScene(scenePath, `bed ${timeline.bed} is shorter than one frame`);
    }
  }

  // Scenes must run back to back from frame 0, in `scene_index` order.
  let expectedStart = 0;
  timeline.scenes.forEach((scene, position) => {
    if (scene.scene_index !== position + 1) {
      failScene(
        scenePath,
        `scene at position ${position + 1} has scene_index ${scene.scene_index}`,
      );
    }
    if (scene.comp_start_frame !== expectedStart) {
      failScene(
        scenePath,
        `scene ${scene.scene_index} starts at frame ${scene.comp_start_frame}, not ${expectedStart}`,
      );
    }
    const sceneFrames = scene.comp_end_frame - scene.comp_start_frame;
    if (sceneFrames <= 0) {
      failScene(scenePath, `scene ${scene.scene_index} has no frames`);
    }
    if (!Array.isArray(scene.tiles)) {
      failScene(scenePath, `scene ${scene.scene_index} has no tiles list`);
    }
    requireKeys(scenePath, `scene ${scene.scene_index}`, scene, SCENE_KEYS);

    // A language model edits the file after `ace-weaver scenes`, so a value can
    // be wrong even though `ace-weaver` wrote only valid ones.
    if (!SCENE_LAYOUTS.includes(scene.layout)) {
      failScene(
        scenePath,
        `scene ${scene.scene_index} has layout ${JSON.stringify(scene.layout)}, not one of ${SCENE_LAYOUTS.join(", ")}`,
      );
    }

    // The layout decides where each tile sits, so a missing tile leaves a
    // hole and an extra one is never drawn. The sign-off holds none.
    const expectedTiles =
      scene.layout === "sign-off" ? 0 : TILE_COUNTS[scene.layout];
    if (scene.tiles.length !== expectedTiles) {
      failScene(
        scenePath,
        `scene ${scene.scene_index} has ${scene.tiles.length} ${scene.tiles.length === 1 ? "tile" : "tiles"}, but layout ${scene.layout} holds ${expectedTiles}`,
      );
    }

    // A clip never runs past its scene: the scene widens to fit its longest
    // clip, and a clip is trimmed only by hand, before it reaches `clips/`.
    scene.tiles.forEach((tile) => {
      const where = `scene ${scene.scene_index} tile ${tile.tile_index}`;
      requireKeys(scenePath, where, tile, TILE_KEYS);
      if (!ANCHOR_CODES.includes(tile.anchor)) {
        failScene(
          scenePath,
          `${where} has anchor ${JSON.stringify(tile.anchor)}, not one of the ${ANCHOR_CODES.length} codes`,
        );
      }
      if (!TILE_FITS.includes(tile.fit)) {
        failScene(
          scenePath,
          `${where} has fit ${JSON.stringify(tile.fit)}, not one of ${TILE_FITS.join(", ")}`,
        );
      }
      if (!Number.isInteger(tile.clip_frames) || tile.clip_frames < 1) {
        failScene(
          scenePath,
          `${where} has clip_frames ${tile.clip_frames}, not a whole number of 1 or more`,
        );
      }
      if (tile.clip_frames > sceneFrames) {
        failScene(
          scenePath,
          `${where} has clip_frames ${tile.clip_frames}, longer than the scene's ${sceneFrames}`,
        );
      }
    });
    expectedStart = scene.comp_end_frame;
  });

  // `ace-weaver scenes` writes the sign-off as the last scene, so every file
  // has exactly one there. A file holding only the sign-off renders the outro
  // alone.
  const signOffs = timeline.scenes.filter(isSignOff);
  if (signOffs.length !== 1) {
    failScene(scenePath, `has ${signOffs.length} sign-off scenes, not 1`);
  }
  const last = timeline.scenes[timeline.scenes.length - 1];
  if (!isSignOff(last)) {
    failScene(
      scenePath,
      `sign-off is scene ${signOffs[0].scene_index}, not the last scene`,
    );
  }

  // `SignOff` draws `SIGN_OFF_SECONDS`. A longer scene shows black after the
  // card fades, and a shorter one cuts the fade off.
  const signOffFrames = last.comp_end_frame - last.comp_start_frame;
  const expectedSignOffFrames = secondsToFrames(SIGN_OFF_SECONDS, fps);
  if (signOffFrames !== expectedSignOffFrames) {
    failScene(
      scenePath,
      `sign-off has ${signOffFrames} frames, not ${expectedSignOffFrames} (${SIGN_OFF_SECONDS} s at ${fps} fps)`,
    );
  }

  // The title is drawn over the first scene that carries it, so a second
  // title scene would be silently ignored. A file with none is fine,
  // because a file holding only the sign-off has no title.
  const titleScenes = timeline.scenes.filter((scene) => scene.title_overlay);
  if (titleScenes.length > 1) {
    failScene(
      scenePath,
      `has ${titleScenes.length} title scenes (${titleScenes.map((scene) => scene.scene_index).join(", ")}), not 1 at most`,
    );
  }

  // The check runs only when a scene draws the title, so a preview passes.
  const titleSize = titleFontSize(timeline.title);
  if (titleScenes.length > 0 && titleSize < TITLE_MIN_FONT_SIZE) {
    failScene(
      scenePath,
      `title needs ${titleSize} px letters, below the ${TITLE_MIN_FONT_SIZE} px minimum; shorten its longer line`,
    );
  }

  if (timeline.total_frames !== expectedStart) {
    failScene(
      scenePath,
      `total_frames is ${timeline.total_frames}, but the scenes end at frame ${expectedStart}`,
    );
  }

  // Measured after the checks, so every `fit` is already a known value. Each
  // clip is read once, however many tiles show it.
  const wholeClips = new Set(
    timeline.scenes.flatMap((scene) =>
      scene.tiles
        .filter((tile) => tile.fit === "whole")
        .map((tile) => tile.clip_path),
    ),
  );
  const clipAspects: Record<string, number> = {};
  for (const clipPath of wholeClips) {
    clipAspects[clipPath] = isImageClip(clipPath)
      ? await imageAspect(scenePath, clipPath)
      : await measureAspect(scenePath, clipPath, abortSignal);
  }

  // Each image clip is read once, however many tiles show it.
  const imageClips = new Set(
    timeline.scenes
      .flatMap((scene) => scene.tiles.map((tile) => tile.clip_path))
      .filter(isImageClip),
  );
  const imageDelays: Record<string, number[]> = {};
  for (const clipPath of imageClips) {
    imageDelays[clipPath] = await readImageDelays(
      scenePath,
      clipPath,
      abortSignal,
    );
  }

  return {
    durationInFrames: expectedStart,
    fps,
    props: {
      ...props,
      timeline: { ...timeline, background, bed },
      backgroundFrames,
      bedFrames,
      clipAspects,
      imageDelays,
      signOffText,
    },
  };
};

/** Stop the render with a message naming the scene file. */
function failScene(scenePath: string, problem: string): never {
  throw new Error(`${scenePath}: ${problem}`);
}

/**
 * Stop the render when an object lacks one of the keys it must carry. An empty
 * `where` means the top level of the file.
 */
function requireKeys(
  scenePath: string,
  where: string,
  value: object,
  keys: readonly string[],
): void {
  const subject = where === "" ? "has" : `${where} has`;
  keys.forEach((key) => {
    if (!(key in value)) {
      failScene(scenePath, `${subject} no ${key} key`);
    }
  });
}

/**
 * Stop the render when a value that holds keys of its own isn't an object, so a
 * later key check can't fail as a `TypeError`.
 */
function requireObject(
  scenePath: string,
  name: string,
  value: unknown,
): object {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    failScene(scenePath, `${name} is not an object`);
  }

  return value as object;
}

/**
 * Return the frame rate and the sign-off text from `project.json`.
 * `ace-weaver new` always writes both, so a missing file or an unusable value
 * means the project didn't come from `ace-weaver`, and the render stops naming
 * the project file.
 */
async function loadProjectSettings(
  signal: AbortSignal,
): Promise<ProjectSettings> {
  const response = await fetch(staticFile(PROJECT_PATH), { signal });
  if (!response.ok) {
    failScene(PROJECT_PATH, `could not be loaded (HTTP ${response.status})`);
  }
  let settings: ProjectSettings;
  try {
    settings = (await response.json()) as ProjectSettings;
  } catch {
    return failScene(PROJECT_PATH, "is not valid JSON");
  }
  if (!Number.isInteger(settings.fps) || settings.fps < MIN_FPS) {
    failScene(
      PROJECT_PATH,
      `fps is ${settings.fps}, not a whole number of ${MIN_FPS} or more`,
    );
  }
  if (
    typeof settings.sign_off_text !== "string" ||
    settings.sign_off_text.trim() === ""
  ) {
    failScene(
      PROJECT_PATH,
      `sign_off_text is ${JSON.stringify(settings.sign_off_text)}, not text`,
    );
  }

  return settings;
}

/**
 * Return a media file's length in seconds, read from the file's own header. A
 * file that can't be loaded or carries no length stops the render with its
 * path, so a wrong path never renders as a missing layer.
 */
async function measureSeconds(
  scenePath: string,
  name: string,
  mediaPath: string,
  signal: AbortSignal,
): Promise<number> {
  // `parseMedia` takes a controller rather than an `AbortSignal`, so Remotion's
  // abort is passed on to it.
  const controller = mediaParserController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort);
  let seconds: number | null;
  try {
    ({ durationInSeconds: seconds } = await parseMedia({
      src: staticFile(mediaPath),
      fields: { durationInSeconds: true },
      controller,
    }));
  } catch {
    return failScene(scenePath, `${name} ${mediaPath} could not be loaded`);
  } finally {
    signal.removeEventListener("abort", abort);
  }
  if (seconds === null || seconds <= 0) {
    return failScene(scenePath, `${name} ${mediaPath} has no length`);
  }

  return seconds;
}

/**
 * Return a clip's width divided by its height, as the clip shows on screen. A
 * file that can't be loaded or carries no size stops the render with its path.
 *
 * `width` and `height` come after the file's rotation tag is applied;
 * `parseMedia` reports the size before rotation separately, as
 * `unrotatedWidth` and `unrotatedHeight`.
 */
async function measureAspect(
  scenePath: string,
  clipPath: string,
  signal: AbortSignal,
): Promise<number> {
  const controller = mediaParserController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort);
  let dimensions: { width: number; height: number } | null;
  try {
    ({ dimensions } = await parseMedia({
      src: staticFile(clipPath),
      fields: { dimensions: true },
      controller,
    }));
  } catch {
    return failScene(scenePath, `clip ${clipPath} could not be loaded`);
  } finally {
    signal.removeEventListener("abort", abort);
  }
  if (dimensions === null || dimensions.width <= 0 || dimensions.height <= 0) {
    return failScene(scenePath, `clip ${clipPath} has no picture size`);
  }

  return dimensions.width / dimensions.height;
}

/**
 * Return an image clip's width divided by its height, as Chrome draws it: a
 * photo stored sideways with a rotation tag counts as upright. A file that
 * can't be loaded or has no size stops the render with its path.
 */
async function imageAspect(
  scenePath: string,
  clipPath: string,
): Promise<number> {
  const image = new Image();
  image.src = staticFile(clipPath);
  try {
    await image.decode();
  } catch {
    return failScene(scenePath, `clip ${clipPath} could not be loaded`);
  }
  if (image.naturalWidth <= 0 || image.naturalHeight <= 0) {
    return failScene(scenePath, `clip ${clipPath} has no picture size`);
  }

  return image.naturalWidth / image.naturalHeight;
}

/**
 * Return the delay in milliseconds of every frame of an image clip, read with
 * Chrome's own decoder, the one `ImageFramePlayer` draws with. A still gives
 * one frame with a delay of 0. A file the decoder can't read stops the render
 * with its path.
 */
async function readImageDelays(
  scenePath: string,
  clipPath: string,
  signal: AbortSignal,
): Promise<number[]> {
  let decoder: ImageDecoder;
  try {
    decoder = await openImageDecoder(clipPath, signal);
  } catch {
    return failScene(scenePath, `clip ${clipPath} could not be decoded`);
  }
  try {
    const delays: number[] = [];
    const frameCount = decoder.tracks.selectedTrack?.frameCount ?? 1;
    for (let index = 0; index < frameCount; index++) {
      const { image } = await decoder.decode({ frameIndex: index });

      // The decoder counts in microseconds, and a still has no duration.
      delays.push((image.duration ?? 0) / 1000);
      image.close();
    }

    return delays;
  } finally {
    decoder.close();
  }
}

/** Open Chrome's decoder on an image clip, ready to decode any frame. */
async function openImageDecoder(
  clipPath: string,
  signal: AbortSignal,
): Promise<ImageDecoder> {
  const response = await fetch(staticFile(clipPath), { signal });
  if (!response.ok || response.body === null) {
    throw new Error(`${clipPath} could not be loaded`);
  }
  const decoder = new ImageDecoder({
    data: response.body,
    type: response.headers.get("content-type") ?? "",
  });
  await decoder.tracks.ready;

  return decoder;
}

/**
 * Return whether a clip is an image, by its extension in `IMAGE_EXTENSIONS`.
 */
export function isImageClip(clipPath: string): boolean {
  const dot = clipPath.lastIndexOf(".");

  return IMAGE_EXTENSIONS.includes(clipPath.slice(dot + 1).toLowerCase());
}

/**
 * Return `seconds` as whole frames, rounded to the nearest. `fps` comes from
 * `useVideoConfig()` in a component, and from `project.json` in
 * `calculateMetadata`.
 */
export function secondsToFrames(seconds: number, fps: number): number {
  return Math.round(seconds * fps);
}

// ------------------------------------------------------------
// Scene Roles
// ------------------------------------------------------------

// Three scenes have a role of their own. The first scene is found by its
// position in the list, never by `scene_index`, which is a number a person or a
// language model can type wrong. The title scene is found by `title_overlay`
// and the sign-off by its layout, so both survive reordering and a change in
// any scene's length. The first scene gets no slide-in and plays its clip audio
// at full volume.

export const isFirstScene = (index: number): boolean => index === 0;

/**
 * Return the title scene, or `undefined` when no scene carries the title, as in
 * an empty scene list.
 */
export function findTitleScene(
  scenes: readonly SceneData[],
): SceneData | undefined {
  return scenes.find((scene) => scene.title_overlay);
}

/**
 * Return the sign-off of a list `calculateMetadata` accepted. Throws on any
 * other list, so a component never quietly falls back to a missing outro.
 */
export function requireSignOff(scenes: readonly SceneData[]): SceneData {
  const signOff = findSignOff(scenes);
  if (signOff === undefined) {
    throw new Error("The scene list has no sign-off scene.");
  }

  return signOff;
}

/**
 * Return the sign-off, which is `undefined` only in a list `calculateMetadata`
 * refuses.
 */
export function findSignOff(
  scenes: readonly SceneData[],
): SceneData | undefined {
  return scenes.find(isSignOff);
}

export function isSignOff(scene: SceneData): boolean {
  return scene.layout === "sign-off";
}

// ------------------------------------------------------------
// Clip Volume
// ------------------------------------------------------------

// A tile's volume comes from its scene's role, never from the scene file, so
// the three `CLIP_VOLUME_*` settings are the only place the mix is set. Every
// tile in a scene plays at the scene's volume.

// The title check comes before the first-scene check, so a title placed on
// the first scene is never talked over. A placeholder repeats a clip another
// tile already plays, so it is muted to keep that clip's sound from doubling.
export function clipVolume(
  scenes: readonly SceneData[],
  index: number,
  tile: TileData,
): number {
  if (tile.placeholder) {
    return 0;
  }
  if (scenes[index].title_overlay) {
    return CLIP_VOLUME_TITLE;
  }
  if (isFirstScene(index)) {
    return CLIP_VOLUME_FIRST;
  }

  return CLIP_VOLUME_OTHER;
}

// ------------------------------------------------------------
// Visual Fades
// ------------------------------------------------------------

// The title and the sign-off monogram fade in on 1 - (1 - u)^3 and out on
// (1 - u)^3, where u runs from 0 to 1 across the fade. Each fade is its own
// interpolate call with Easing.out(Easing.cubic): mapped to [0, 1] it fades
// in, and mapped to [1, 0] it fades out. There is no shared curve helper, so
// each role reads as written. Both fades sit inside the hold, so the opacity
// is the smaller of the two. Clamping matters: interpolate extends past its
// input range by default, which would give opacity below 0 or above 1.

const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/**
 * Return the title's opacity on a frame. `start` is the title scene's
 * `comp_start_frame`. The opacity is 0 outside the 3 s hold.
 */
export function titleOpacity(
  frame: number,
  start: number,
  fps: number,
): number {
  const fade = secondsToFrames(TITLE_FADE_SECONDS, fps);
  const end = start + secondsToFrames(TITLE_HOLD_SECONDS, fps);
  const fadeIn = interpolate(frame, [start, start + fade], [0, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });
  const fadeOut = interpolate(frame, [end - fade, end], [1, 0], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });

  return Math.min(fadeIn, fadeOut);
}

/**
 * Return the opacity of the monogram and the wordmark on a frame. `start` is
 * the sign-off's `comp_start_frame`. The black card itself is opaque from its
 * first frame.
 */
export function signOffOpacity(
  frame: number,
  start: number,
  fps: number,
): number {
  const fade = secondsToFrames(SIGN_OFF_FADE_SECONDS, fps);
  const end = start + secondsToFrames(SIGN_OFF_SECONDS, fps);
  const fadeIn = interpolate(frame, [start, start + fade], [0, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });
  const fadeOut = interpolate(frame, [end - fade, end], [1, 0], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });

  return Math.min(fadeIn, fadeOut);
}

// ------------------------------------------------------------
// Background
// ------------------------------------------------------------

// A black layer under everything, and over it the generative background,
// muted and repeated by its measured length. The background stops at the
// sign-off's first frame, so it never shows behind the monogram. It is made
// a whole 10 s longer than the deliverable rounded up, so the repeat only
// shows when a file is reused for a longer cut; the sketch loops seamlessly,
// so even then no seam shows.

export type BackgroundProps = {
  // Scene File's Background Path, or `null` for Black Only
  src: string | null;

  // From `calculateMetadata`; `null` Exactly When `src` Is `null`
  loopFrames: number | null;
  endFrame: number;
};

export function Background({ src, loopFrames, endFrame }: BackgroundProps) {
  const ground = { backgroundColor: BACKGROUND_COLOR };
  if (src === null || loopFrames === null || endFrame <= 0) {
    return <AbsoluteFill style={ground} />;
  }

  return (
    <AbsoluteFill style={ground}>
      <Sequence durationInFrames={endFrame}>
        <Loop durationInFrames={loopFrames}>
          <OffthreadVideo src={staticFile(src)} style={COVER} muted />
        </Loop>
      </Sequence>
    </AbsoluteFill>
  );
}

/** Return the frame the background stops on: the sign-off's first frame. */
export function backgroundEndFrame(scenes: readonly SceneData[]): number {
  return requireSignOff(scenes).comp_start_frame;
}

// ------------------------------------------------------------
// Bed
// ------------------------------------------------------------

// The music bed starts at the first scene with `bed_active` and plays without a
// break until the sign-off. The wav is mounted back to back every `bedFrames`,
// with no fade at any join, because the recipe loops seamlessly. It fades in
// linearly over `BED_FADE_SECONDS` at its start, and out linearly over
// `BED_FADE_SECONDS` from the sign-off's first frame.

export type BedProps = {
  scenes: readonly SceneData[];

  // Scene File's Bed Path, or `null` for No Bed
  src: string | null;

  // From `calculateMetadata`; `null` Exactly When `src` Is `null`
  loopFrames: number | null;
  fps: number;
};

export function Bed({ scenes, src, loopFrames, fps }: BedProps) {
  const start = bedStartFrame(scenes);
  if (src === null || loopFrames === null || start === undefined) {
    return null;
  }
  const signOffStart = requireSignOff(scenes).comp_start_frame;
  const end = bedEndFrame(scenes, fps);

  // Remotion passes the frame within the Sequence that starts at `from`.
  const volumeFrom = (from: number) => (local: number) =>
    bedVolume(from + local, start, signOffStart, fps);

  return (
    <>
      {bedLoopStarts(start, end, loopFrames).map((from) => (
        <Sequence
          key={from}
          from={from}
          durationInFrames={Math.min(loopFrames, end - from)}
        >
          <Audio src={staticFile(src)} volume={volumeFrom(from)} />
        </Sequence>
      ))}
    </>
  );
}

/**
 * Return the frame the bed starts on, or `undefined` when no scene has
 * `bed_active`, and then no bed plays.
 */
export function bedStartFrame(
  scenes: readonly SceneData[],
): number | undefined {
  return scenes.find((scene) => scene.bed_active)?.comp_start_frame;
}

/** Return the frame the bed falls silent on: the end of its fade-out. */
export function bedEndFrame(scenes: readonly SceneData[], fps: number): number {
  return (
    requireSignOff(scenes).comp_start_frame +
    secondsToFrames(BED_FADE_SECONDS, fps)
  );
}

/**
 * Return the composition frames each copy of the wav starts on, from `start`
 * until `end`, every `loopFrames`.
 */
export function bedLoopStarts(
  start: number,
  end: number,
  loopFrames: number,
): number[] {
  const starts: number[] = [];
  for (let from = start; from < end; from += loopFrames) {
    starts.push(from);
  }

  return starts;
}

/**
 * Return the bed's volume on a composition frame. It is 0 before `start` and
 * from the end of the fade-out on, and `BED_VOLUME` between the fades.
 */
export function bedVolume(
  frame: number,
  start: number,
  signOffStart: number,
  fps: number,
): number {
  const fade = secondsToFrames(BED_FADE_SECONDS, fps);
  const fadeIn = interpolate(frame, [start, start + fade], [0, 1], CLAMP);
  const fadeOut = interpolate(
    frame,
    [signOffStart, signOffStart + fade],
    [1, 0],
    CLAMP,
  );

  return BED_VOLUME * Math.min(fadeIn, fadeOut);
}

// ------------------------------------------------------------
// Font Loading
// ------------------------------------------------------------

// Every font loads from the project's `public/fonts/` folder and registers
// under its family name at the weight its text asks for, so the bold is the
// file's own instead of one the browser fakes. A font that fails stops the
// render rather than showing the browser's default font, which is how the
// sign-off wordmark once shipped wrong.

/**
 * Load one font. `role` names the text in the error, such as "Title" or
 * "Sign-off".
 */
export async function loadFont(
  role: string,
  family: string,
  path: string,
  weight: number,
): Promise<void> {
  const face = new FontFace(family, `url("${staticFile(path)}")`, {
    weight: String(weight),
  });
  try {
    await face.load();
  } catch {
    throw new Error(`${role} font ${family} failed to load from ${path}.`);
  }
  document.fonts.add(face);
}

/**
 * Hold every frame until `load()` resolves, and cancel the render with its
 * error when it rejects. Call it before any early return, so the frame waits
 * even when the component draws nothing.
 */
function useFonts(label: string, load: () => Promise<void>): void {
  const [handle] = useState(() => delayRender(label));
  useEffect(() => {
    load()
      .then(() => continueRender(handle))
      .catch((error: unknown) => cancelRender(error));
  }, [handle, load]);
}

// ------------------------------------------------------------
// Title Overlay
// ------------------------------------------------------------

// The title's two lines, `word_a` above `word_b`, sit centered on the safe area
// for `TITLE_HOLD_SECONDS` from the title scene's first frame. Each letter is
// its own box, and every `REROLL_INTERVAL_SECONDS` each letter takes a new font
// from `TITLE_FONTS`. The pick is seeded, so every render, and every batch of
// one render, shows the same font on the same frame.

const titleGlyphStyle: CSSProperties = {
  display: "inline-block",

  // Tight spacing: most glyphs keep their natural width, and only the
  // narrowest are widened, so a font change barely moves the line.
  minWidth: "0.55em",
  textAlign: "center",
  fontWeight: TITLE_FONT_WEIGHT,
  lineHeight: 1,
  color: TITLE_COLOR,

  // The stroke is drawn first and the fill over it, so the stroke only
  // widens the letter outward instead of eating into it.
  paintOrder: "stroke fill",
};

export type TitleOverlayProps = {
  title: SceneTimeline["title"];

  // Title Scene's `comp_start_frame`
  start: number;

  // `KitProps.missing`
  missing?: readonly string[];
};

export function TitleOverlay({
  title,
  start,
  missing = [],
}: TitleOverlayProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Keyed on the text of the list, so a new array with the same paths on
  // the next frame doesn't load the fonts again.
  const key = missing.join("\n");
  const pool = useMemo(
    () => titleFontPool(key === "" ? [] : key.split("\n")),
    [key],
  );
  const load = useCallback(() => loadTitleFonts(pool), [pool]);
  useFonts("Loading the title fonts", load);

  const opacity = titleOpacity(frame, start, fps);
  if (opacity === 0) {
    return null;
  }

  const tick = rerollTick(frame, start, fps);

  // `Array.from` splits by character, so a letter outside the basic plane is
  // one box, not two halves.
  const lineA = Array.from(title.word_a);
  const lineB = Array.from(title.word_b);
  const fontSize = titleFontSize(title);
  const stroke = (TITLE_STROKE_WIDTH * fontSize) / TITLE_FONT_SIZE;
  const renderLine = (glyphs: string[], firstIndex: number) => (
    <div style={{ display: "flex", justifyContent: "center" }}>
      {glyphs.map((glyph, i) => (
        <span
          key={i}
          style={{
            ...titleGlyphStyle,
            fontSize,
            WebkitTextStroke: `${stroke}px ${TITLE_STROKE_COLOR}`,
            fontFamily: pickTitleFont(tick, firstIndex + i, pool),
          }}
        >
          {glyph}
        </span>
      ))}
    </div>
  );

  return (
    <div
      style={{
        position: "absolute",
        top: SAFE_CENTER_Y,
        left: 0,
        right: 0,
        transform: "translateY(-50%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: TITLE_LINE_GAP,
        opacity,
      }}
    >
      {renderLine(lineA, 0)}
      {renderLine(lineB, lineA.length)}
    </div>
  );
}

/**
 * Return the size of the title's letters: `TITLE_FONT_SIZE`, or less when the
 * longer line wouldn't fit the safe width. Both lines take the same size.
 */
export function titleFontSize({
  word_a,
  word_b,
}: SceneTimeline["title"]): number {
  const longest = Math.max(
    Array.from(word_a).length,
    Array.from(word_b).length,
  );

  return Math.min(
    TITLE_FONT_SIZE,
    Math.floor(SAFE_WIDTH / (longest * TITLE_GLYPH_WIDTH)),
  );
}

/**
 * Return the title fonts whose file `ace-weaver render` didn't list as missing.
 */
export function titleFontPool(
  missing: readonly string[] = [],
): readonly TitleFont[] {
  return TITLE_FONTS.filter(({ path }) => !missing.includes(path));
}

/**
 * Load every title font in the pool at `TITLE_FONT_WEIGHT`. Rejects with the
 * family and path of the first font that fails.
 */
export async function loadTitleFonts(
  pool: readonly TitleFont[] = TITLE_FONTS,
): Promise<void> {
  await Promise.all(
    pool.map(({ family, path }) =>
      loadFont("Title", family, path, TITLE_FONT_WEIGHT),
    ),
  );
}

/**
 * Return the number of whole font changes since the title appeared: 0 for its
 * first 0.5 s, 1 for the next 0.5 s, and so on.
 */
export function rerollTick(frame: number, start: number, fps: number): number {
  return Math.floor(
    (frame - start) / secondsToFrames(REROLL_INTERVAL_SECONDS, fps),
  );
}

/**
 * Return the font of one title letter. `glyphIndex` counts across both lines,
 * so `word_b`'s first letter follows `word_a`'s last and the two lines never
 * change in step. `pool` is the title fonts not listed as missing; an empty
 * pool leaves the browser's default sans-serif.
 */
export function pickTitleFont(
  tick: number,
  glyphIndex: number,
  pool: readonly TitleFont[] = TITLE_FONTS,
): string {
  if (pool.length === 0) {
    return "sans-serif";
  }
  const index = Math.floor(random(`title-${tick}-${glyphIndex}`) * pool.length);

  return pool[index].family;
}

// ------------------------------------------------------------
// Sign-Off
// ------------------------------------------------------------

// The last body scene cuts straight to an opaque black card, which holds for
// `SIGN_OFF_SECONDS`. Only the monogram and the wordmark beside it fade, in and
// out over `SIGN_OFF_FADE_SECONDS` each.

// The id of the filter that paints the monogram in `SIGN_OFF_COLOR`.
const MONOGRAM_FILTER = "monogram-color";

export type SignOffProps = {
  // Sign-Off Scene's `comp_start_frame`
  start: number;

  // `KitProps.signOffText`
  text: string | null;

  // `KitProps.missing`
  missing?: readonly string[];
};

export function SignOff({ start, text, missing = [] }: SignOffProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const skip = missing.includes(SIGN_OFF_FONT_PATH);
  const load = useCallback(
    () => loadSignOffFont(skip ? [SIGN_OFF_FONT_PATH] : []),
    [skip],
  );
  useFonts("Loading the sign-off font", load);
  if (!isSignOffFrame(frame, start, fps)) {
    return null;
  }

  // The card carries no opacity, so the cut to black is instant; only the
  // inner row fades.
  return (
    <AbsoluteFill style={{ backgroundColor: SIGN_OFF_CARD_COLOR }}>
      <AbsoluteFill
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: SIGN_OFF_GAP,
          opacity: signOffOpacity(frame, start, fps),
        }}
      >
        {!missing.includes(MONOGRAM_PATH) && <Monogram />}
        <span
          style={{
            fontFamily: SIGN_OFF_FONT_FAMILY,
            fontSize: SIGN_OFF_FONT_SIZE,
            fontWeight: SIGN_OFF_FONT_WEIGHT,
            lineHeight: 1,
            color: SIGN_OFF_COLOR,
          }}
        >
          {text}
        </span>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/**
 * Load the sign-off font. Resolves without loading when `ace-weaver render`
 * listed the font as missing, so the wordmark falls back to the browser's
 * default font.
 */
export function loadSignOffFont(
  missing: readonly string[] = [],
): Promise<void> {
  return missing.includes(SIGN_OFF_FONT_PATH)
    ? Promise.resolve()
    : loadFont(
        "Sign-off",
        SIGN_OFF_FONT_FAMILY,
        SIGN_OFF_FONT_PATH,
        SIGN_OFF_FONT_WEIGHT,
      );
}

/**
 * Return whether the sign-off is on screen, which it is for `SIGN_OFF_SECONDS`
 * from `start`.
 */
export function isSignOffFrame(
  frame: number,
  start: number,
  fps: number,
): boolean {
  return (
    frame >= start && frame < start + secondsToFrames(SIGN_OFF_SECONDS, fps)
  );
}

/**
 * Draw `public/monogram.svg` in `SIGN_OFF_COLOR`, whatever color the file has.
 * `<Img>` holds the frame until the file is loaded, and the filter keeps only
 * the shape of the drawing.
 */
function Monogram() {
  return (
    <>
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden>
        <filter id={MONOGRAM_FILTER} colorInterpolationFilters="sRGB">
          <feFlood floodColor={SIGN_OFF_COLOR} />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      </svg>
      <Img
        src={staticFile(MONOGRAM_PATH)}
        style={{
          width: MONOGRAM_WIDTH,
          height: MONOGRAM_HEIGHT,
          filter: `url(#${MONOGRAM_FILTER})`,
        }}
      />
    </>
  );
}

// ------------------------------------------------------------
// Slide
// ------------------------------------------------------------

// Every body scene after the first pushes in from the right while the scene
// before it pushes out to the left. Both move over the `SLIDE_SECONDS` before
// the incoming scene's `comp_start_frame`, so the incoming scene is on screen
// before its own start. A scene followed by the sign-off never slides out: it
// cuts straight to the black card, and the sign-off never slides in.

/**
 * Return the first composition frame a scene is on screen: its
 * `comp_start_frame`, moved earlier by the slide when the scene slides in.
 */
export function sceneFirstFrame(
  scenes: readonly SceneData[],
  index: number,
  fps: number,
): number {
  return (
    scenes[index].comp_start_frame -
    (slidesIn(scenes, index) ? secondsToFrames(SLIDE_SECONDS, fps) : 0)
  );
}

/** Return whether a scene slides in. Every body scene except the first does. */
export function slidesIn(scenes: readonly SceneData[], index: number): boolean {
  return !isFirstScene(index) && isBodyScene(scenes[index]);
}

function isBodyScene(scene: SceneData | undefined): scene is SceneData {
  return scene !== undefined && !isSignOff(scene);
}

/**
 * Return how far the scene is pushed sideways at a composition frame, in
 * pixels: `FRAME_WIDTH` when fully off to the right, 0 when in place,
 * `-FRAME_WIDTH` when fully off to the left. The incoming and outgoing scenes
 * share the same eased value, so the outgoing scene's right edge always meets
 * the incoming scene's left edge.
 */
export function sceneOffsetX(
  scenes: readonly SceneData[],
  index: number,
  frame: number,
  fps: number,
): number {
  const slideFrames = secondsToFrames(SLIDE_SECONDS, fps);
  const { comp_start_frame: start, comp_end_frame: end } = scenes[index];
  if (
    slidesIn(scenes, index) &&
    frame >= start - slideFrames &&
    frame < start
  ) {
    const u = (frame - (start - slideFrames)) / slideFrames;

    return FRAME_WIDTH * (1 - smoothstep(u));
  }
  if (slidesOut(scenes, index) && frame >= end - slideFrames && frame < end) {
    const u = (frame - (end - slideFrames)) / slideFrames;

    return -FRAME_WIDTH * smoothstep(u);
  }

  return 0;
}

/** Ease 0 to 1 with a soft start and a soft end. `u` is clamped to [0, 1]. */
export function smoothstep(u: number): number {
  const c = Math.min(1, Math.max(0, u));

  return c * c * (3 - 2 * c);
}

/**
 * Return whether a scene slides out. It does when a body scene follows, and
 * never before the sign-off or at the end.
 */
export function slidesOut(
  scenes: readonly SceneData[],
  index: number,
): boolean {
  return isBodyScene(scenes[index]) && isBodyScene(scenes[index + 1]);
}

// ------------------------------------------------------------
// Tile Geometry
// ------------------------------------------------------------

// How Many Tiles Each Layout Holds
export const TILE_COUNTS: Record<TileLayout, number> = {
  "1": 1,
  "2h": 2,
  "2v": 2,
  "3a": 3,
  "3b": 3,
  "4": 4,
};

// Half the Safe Area, Less Half the Gutter, So Two Halves and One Gutter Fill
// the Safe Area Exactly: 504 x 798 at the Default Settings
const HALF_WIDTH = (SAFE_WIDTH - GUTTER) / 2;
const HALF_HEIGHT = (SAFE_HEIGHT - GUTTER) / 2;
const LEFT = MARGIN_LEFT;
const RIGHT_HALF = MARGIN_LEFT + HALF_WIDTH + GUTTER;
const TOP = MARGIN_TOP;
const LOWER_HALF = MARGIN_TOP + HALF_HEIGHT + GUTTER;

// Every layout a body scene can take; the sign-off has no tiles.
export type TileLayout = Exclude<SceneLayout, "sign-off">;

// The tile's box is in frame pixels: left edge, top edge, width, and height.
export type TileRect = { x: number; y: number; w: number; h: number };

/**
 * Return the box of tile `tileIndex` (1-based, as in the scene file) in
 * `layout`, in the tile order the `TileData` comment lists. The switch has no
 * default, so a new layout token fails the type check until it gets a case. An
 * index outside the layout's tile count throws rather than returning a box,
 * because a stray tile drawn on top of another would go unnoticed.
 */
export function getTileRect(layout: TileLayout, tileIndex: number): TileRect {
  if (
    !Number.isInteger(tileIndex) ||
    tileIndex < 1 ||
    tileIndex > TILE_COUNTS[layout]
  ) {
    throw new Error(
      `layout ${layout} has no tile ${tileIndex}; it holds ${TILE_COUNTS[layout]}`,
    );
  }
  const fullWidthTop = { x: LEFT, y: TOP, w: SAFE_WIDTH, h: HALF_HEIGHT };
  const fullWidthBottom = {
    x: LEFT,
    y: LOWER_HALF,
    w: SAFE_WIDTH,
    h: HALF_HEIGHT,
  };
  const quarter = (x: number, y: number): TileRect => ({
    x,
    y,
    w: HALF_WIDTH,
    h: HALF_HEIGHT,
  });
  switch (layout) {
    case "1":
      return { x: LEFT, y: TOP, w: SAFE_WIDTH, h: SAFE_HEIGHT };
    case "2h":
      return [fullWidthTop, fullWidthBottom][tileIndex - 1];
    case "2v":
      return [
        { x: LEFT, y: TOP, w: HALF_WIDTH, h: SAFE_HEIGHT },
        { x: RIGHT_HALF, y: TOP, w: HALF_WIDTH, h: SAFE_HEIGHT },
      ][tileIndex - 1];
    case "3a":
      return [
        fullWidthTop,
        quarter(LEFT, LOWER_HALF),
        quarter(RIGHT_HALF, LOWER_HALF),
      ][tileIndex - 1];
    case "3b":
      return [quarter(LEFT, TOP), quarter(RIGHT_HALF, TOP), fullWidthBottom][
        tileIndex - 1
      ];
    case "4":
      return [
        quarter(LEFT, TOP),
        quarter(RIGHT_HALF, TOP),
        quarter(LEFT, LOWER_HALF),
        quarter(RIGHT_HALF, LOWER_HALF),
      ][tileIndex - 1];
  }
}

/**
 * Return the largest box with the clip's `aspect`, width divided by height,
 * that fits inside `slot`, centered in it. A clip wider than the slot keeps the
 * slot's width, and a taller one keeps its height. The sizes are whole pixels.
 */
export function fitRect(slot: TileRect, aspect: number): TileRect {
  const height = Math.min(slot.w / aspect, slot.h);
  const w = Math.round(height * aspect);
  const h = Math.round(height);

  return {
    x: slot.x + (slot.w - w) / 2,
    y: slot.y + (slot.h - h) / 2,
    w,
    h,
  };
}

/**
 * Return the box a tile is drawn in: its slot for `fill`, and the clip's own
 * shape inside the slot for `whole`. A `whole` tile without a measured aspect
 * throws, because drawing it as `fill` would crop the clip without a word.
 */
export function tileRect(
  layout: TileLayout,
  tile: TileData,
  clipAspects: KitProps["clipAspects"],
): TileRect {
  const slot = getTileRect(layout, tile.tile_index);
  if (tile.fit === "fill") {
    return slot;
  }
  const aspect = clipAspects?.[tile.clip_path];
  if (aspect === undefined) {
    throw new Error(
      `${tile.clip_path} has fit whole but no measured aspect; give the composition the Kit's calculateMetadata.`,
    );
  }

  return fitRect(slot, aspect);
}

// ------------------------------------------------------------
// ADHD Border
// ------------------------------------------------------------

// The border is the tile's outline, pushed inward by two layers of 3D simplex
// noise: a slow wander (the *_BASE settings) and a fast shimmer (the
// *_JITTER settings). The third noise axis is time in seconds plus a seed, so
// each tile moves on its own.

// `simplex-noise` fills its table from `Math.random` when given no source, so
// every Remotion process, one per render batch, would build a different field
// and the border would jump at each batch seam. Remotion's `random(seed)`
// returns the same number for the same seed in every process.
let noiseDraw = 0;
const noise3D = createNoise3D(() => random(`border-${noiseDraw++}`));

/**
 * Return a tile's own noise seed, so no two borders move alike. With steps of
 * 1000 per scene and 100 per tile, tile 2 of scene 3 gets 3200. Changing a step
 * changes the border of every video that is rendered again.
 */
export function borderSeed(sceneIndex: number, tileIndex: number): number {
  return sceneIndex * SCENE_SEED_STEP + tileIndex * TILE_SEED_STEP;
}

/**
 * Return the outline of a `w` x `h` tile as points in tile pixels, clockwise
 * from the top edge: four straight edges of `POINTS_PER_EDGE` points and four
 * rounded corners of `POINTS_PER_CORNER` points, with no point repeated. Each
 * point moves inward along its normal by 0 to `AMP_BASE` + `AMP_JITTER` px.
 * `seconds` is the time since the scene started, from `sceneElapsed / fps`.
 */
export function computeBorderVertices(
  seconds: number,
  seed: number,
  w: number,
  h: number,
): Array<[number, number]> {
  const vertices: Array<[number, number]> = [];
  const push = (px: number, py: number, nx: number, ny: number) => {
    const wander = noise3D(
      px / SCALE_BASE,
      py / SCALE_BASE,
      seconds * FREQ_BASE + seed,
    );
    const shimmer = noise3D(
      px / SCALE_JITTER,
      py / SCALE_JITTER,
      seconds * FREQ_JITTER + seed + JITTER_SEED_OFFSET,
    );

    // Noise runs from -1 to 1; `(n + 1) / 2` maps it to 0 to 1.
    const inset =
      ((wander + 1) / 2) * AMP_BASE + ((shimmer + 1) / 2) * AMP_JITTER;
    vertices.push([px + nx * inset, py + ny * inset]);
  };
  const r = CORNER_RADIUS;
  const edgeStep = (length: number, i: number) =>
    r + (length - 2 * r) * (i / (POINTS_PER_EDGE - 1));
  const angle = (i: number) => (i / POINTS_PER_CORNER) * (Math.PI / 2);

  // Top Edge Left to Right, Then the Corner
  for (let i = 0; i < POINTS_PER_EDGE; i++) {
    push(edgeStep(w, i), 0, 0, 1);
  }
  for (let i = 1; i <= POINTS_PER_CORNER; i++) {
    const a = angle(i);
    push(
      w - r + r * Math.sin(a),
      r - r * Math.cos(a),
      -Math.sin(a),
      Math.cos(a),
    );
  }

  // Right Edge Top to Bottom, Then the Corner
  for (let i = 1; i < POINTS_PER_EDGE; i++) {
    push(w, edgeStep(h, i), -1, 0);
  }
  for (let i = 1; i <= POINTS_PER_CORNER; i++) {
    const a = angle(i);
    push(
      w - r + r * Math.cos(a),
      h - r + r * Math.sin(a),
      -Math.cos(a),
      -Math.sin(a),
    );
  }

  // Bottom Edge Right to Left, Then the Corner
  for (let i = 1; i < POINTS_PER_EDGE; i++) {
    push(w - edgeStep(w, i), h, 0, -1);
  }
  for (let i = 1; i <= POINTS_PER_CORNER; i++) {
    const a = angle(i);
    push(
      r - r * Math.sin(a),
      h - r + r * Math.cos(a),
      Math.sin(a),
      -Math.cos(a),
    );
  }

  // The left edge runs bottom to top, then the top-left corner. It stops one
  // point short, so the outline doesn't repeat its first point.
  for (let i = 1; i < POINTS_PER_EDGE; i++) {
    push(0, h - edgeStep(h, i), 1, 0);
  }
  for (let i = 1; i < POINTS_PER_CORNER; i++) {
    const a = angle(i);
    push(r - r * Math.cos(a), r - r * Math.sin(a), Math.cos(a), Math.sin(a));
  }

  return vertices;
}

/** Return the outline as a CSS `clip-path`, rounded to 0.01 px. */
export function verticesToClipPath(vertices: Array<[number, number]>): string {
  const points = vertices.map(
    ([x, y]) => `${x.toFixed(2)}px ${y.toFixed(2)}px`,
  );

  return `polygon(${points.join(", ")})`;
}

// ------------------------------------------------------------
// Tile
// ------------------------------------------------------------

export type TileProps = {
  tile: TileData;
  rect: TileRect;

  // `borderSeed(scene_index, tile_index)`
  seed: number;

  // The tile appears on this composition frame and stays this many frames. The
  // frame comes before the scene's `comp_start_frame` when the scene slides in.
  firstFrame: number;
  onScreenFrames: number;

  // Seconds Since the Scene's `comp_start_frame`, Which Drives the Border
  sceneSeconds: number;
  volume: number;

  // An image clip has frame delays, and a video has none.
  imageDelays?: readonly number[];
};

/**
 * Draw one tile. A video plays, then its last frame is held as a PNG when the
 * clip ends before the tile leaves the screen. A PNG is used because a frozen
 * `<OffthreadVideo>` renders its frame 0 in the headless renderer. An image
 * shows for the tile's whole time on screen: a still as it is, and an animation
 * frame by frame, holding its last frame once it ends. The border clips every
 * kind, and the anchor crops every kind the same way.
 */
export function Tile({
  tile,
  rect,
  seed,
  firstFrame,
  onScreenFrames,
  sceneSeconds,
  volume,
  imageDelays,
}: TileProps) {
  const clipPath = verticesToClipPath(
    computeBorderVertices(sceneSeconds, seed, rect.w, rect.h),
  );
  const { playFrames, holdFrames } = tilePlayback(
    tile.clip_frames,
    onScreenFrames,
  );
  const mediaStyle = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: anchorToObjectPosition(tile.anchor),
  } as const;
  const heldFrame = staticFile(lastFramePath(tile.clip_path));

  return (
    <div
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          clipPath,
          WebkitClipPath: clipPath,
        }}
      >
        {imageDelays === undefined ? (
          <>
            <Sequence from={firstFrame} durationInFrames={playFrames}>
              <OffthreadVideo
                src={staticFile(tile.clip_path)}
                style={mediaStyle}
                volume={volume}
              />
            </Sequence>
            {holdFrames > 0 && (
              <Sequence
                from={firstFrame + playFrames}
                durationInFrames={holdFrames}
              >
                <Img src={heldFrame} style={mediaStyle} />
              </Sequence>
            )}
          </>
        ) : (
          <Sequence from={firstFrame} durationInFrames={onScreenFrames}>
            {imageDelays.length > 1 ? (
              <ImageFramePlayer
                src={tile.clip_path}
                delays={imageDelays}
                style={mediaStyle}
              />
            ) : (
              <Img src={staticFile(tile.clip_path)} style={mediaStyle} />
            )}
          </Sequence>
        )}
      </div>
    </div>
  );
}

/**
 * Split the frames a tile is on screen into clip playback and the held last
 * frame. The clip never runs past the tile's time on screen;
 * `calculateMetadata` already refuses a clip longer than its scene.
 */
export function tilePlayback(
  clipFrames: number,
  onScreenFrames: number,
): { playFrames: number; holdFrames: number } {
  const playFrames = Math.min(clipFrames, onScreenFrames);

  return { playFrames, holdFrames: onScreenFrames - playFrames };
}

/**
 * Turn an anchor code into a CSS `object-position`, column first: `lc` becomes
 * "50% 75%", centered and showing the lower part of the clip.
 */
export function anchorToObjectPosition(anchor: AnchorCode): string {
  const row = anchor[0] as keyof typeof ANCHOR_ROWS;
  const column = anchor.slice(1) as keyof typeof ANCHOR_COLUMNS;

  return `${ANCHOR_COLUMNS[column]} ${ANCHOR_ROWS[row]}`;
}

/**
 * Return the path of the clip's last frame, extracted beside it by
 * `ace-weaver extract-last-frame`: `clips/2-3a-lc-serve.mp4` becomes
 * `clips/2-3a-lc-serve-last.png`. Any extension is replaced, because clips may
 * be `.mov` as well as `.mp4`.
 */
export function lastFramePath(clipPath: string): string {
  return clipPath.replace(/\.[^./]+$/, "-last.png");
}

/**
 * Return the delays an animation plays with: each delay of `SHORT_DELAY_MS` or
 * less becomes `SHORT_DELAY_PLAYED_MS`, the way a browser plays it.
 */
export function playedDelays(delays: readonly number[]): number[] {
  return delays.map((delay) =>
    delay <= SHORT_DELAY_MS ? SHORT_DELAY_PLAYED_MS : delay,
  );
}

/**
 * Return the frame an animation shows at `seconds`: the last frame that has
 * started. Past the end, the last frame stays.
 *
 * `imageFrameAt([100, 200], 0.15)` gives 1, because frame 1 starts at 0.1 s.
 */
export function imageFrameAt(
  delays: readonly number[],
  seconds: number,
): number {
  // Summed in milliseconds, because in seconds 0.1 + 0.2 is a little more
  // than 0.3, which would show a frame one render frame late.
  const milliseconds = seconds * 1000;
  let end = 0;
  for (const [index, delay] of playedDelays(delays).entries()) {
    end += delay;
    if (milliseconds < end) {
      return index;
    }
  }

  return delays.length - 1;
}

type ImageFramePlayerProps = {
  // Path Relative to `public/`
  src: string;
  delays: readonly number[];
  style: CSSProperties;
};

/**
 * Draw an animated image clip on a canvas, each frame at the time
 * `imageFrameAt()` gives. Remotion's own `<AnimatedImage>` isn't used: it
 * shows the frame whose start is nearest, up to half a frame early, and stops
 * for good at a frame with no delay.
 *
 * The render waits until the decoder is open and each frame is drawn.
 */
export function ImageFramePlayer({
  src,
  delays,
  style,
}: ImageFramePlayerProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [decoder, setDecoder] = useState<ImageDecoder | null>(null);

  // Held until the first frame is drawn, not only until the decoder opens, so
  // no frame is ever captured with an empty canvas.
  const [opening] = useState(() => delayRender(`opening ${src}`));
  const drawnOnce = useRef(false);
  const index = imageFrameAt(delays, frame / fps);

  useEffect(() => {
    const controller = new AbortController();
    let opened: ImageDecoder | null = null;
    openImageDecoder(src, controller.signal)
      .then((ready) => {
        opened = ready;
        setDecoder(ready);
      })
      .catch((error) => cancelRender(error));

    return () => {
      controller.abort();
      opened?.close();
    };
  }, [src]);

  useEffect(() => {
    if (decoder === null) {
      return;
    }
    const drawing = delayRender(`frame ${index} of ${src}`);
    decoder
      .decode({ frameIndex: index })
      .then(({ image }) => {
        drawFrame(canvas.current, image);
        image.close();
        continueRender(drawing);
        if (!drawnOnce.current) {
          drawnOnce.current = true;
          continueRender(opening);
        }
      })
      .catch((error) => cancelRender(error));
  }, [decoder, index, opening, src]);

  return <canvas ref={canvas} style={style} />;
}

/** Draw a decoded frame on the canvas, at the frame's own size. */
function drawFrame(canvas: HTMLCanvasElement | null, image: VideoFrame) {
  if (canvas === null) {
    return;
  }
  canvas.width = image.displayWidth;
  canvas.height = image.displayHeight;
  canvas.getContext("2d")?.drawImage(image, 0, 0);
}

// ------------------------------------------------------------
// Deliverable
// ------------------------------------------------------------

// The component every deliverable file uses: it mounts the black layer and the
// background, each body scene while it is on screen, the title over its scene,
// the sign-off card, and the bed. The layers are stacked in that order, so the
// title sits over the tiles and the sign-off card covers everything.
// `calculateMetadata` fills the timeline before the first frame, so a
// deliverable never fetches its own scene file.

type SceneViewProps = {
  scenes: readonly SceneData[];
  index: number;
  frame: number;
  fps: number;
  clipAspects: KitProps["clipAspects"];
  imageDelays: KitProps["imageDelays"];
};

export function Deliverable(props: KitProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeline = requireTimeline(props);
  const { scenes } = timeline;
  const titleScene = findTitleScene(scenes);
  const onScreen = scenes
    .map((scene, index) => ({ scene, index }))
    .filter(({ index }) => isSceneOnScreen(scenes, index, frame, fps));

  return (
    <AbsoluteFill>
      <Background
        src={timeline.background}
        loopFrames={props.backgroundFrames}
        endFrame={backgroundEndFrame(scenes)}
      />
      {onScreen.map(({ scene, index }) => (
        <SceneView
          key={scene.scene_index}
          scenes={scenes}
          index={index}
          frame={frame}
          fps={fps}
          clipAspects={props.clipAspects}
          imageDelays={props.imageDelays}
        />
      ))}
      {props.preview && (
        <PreviewLabel
          scenes={scenes}
          frame={frame}
          total={timeline.total_frames}
          fps={fps}
        />
      )}
      {titleScene !== undefined && !props.preview && (
        <TitleOverlay
          title={timeline.title}
          start={titleScene.comp_start_frame}
          missing={props.missing}
        />
      )}
      <SignOff
        start={requireSignOff(scenes).comp_start_frame}
        text={props.signOffText}
        missing={props.missing}
      />
      <Bed
        scenes={scenes}
        src={timeline.bed}
        loopFrames={props.bedFrames}
        fps={fps}
      />
    </AbsoluteFill>
  );
}

/**
 * Return the timeline of props `calculateMetadata` filled. Throws when it is
 * `null`, which only happens when a composition skips `calculateMetadata`.
 */
export function requireTimeline(props: KitProps): SceneTimeline {
  if (props.timeline === null) {
    throw new Error(
      `${props.scenePath} was not loaded; give the composition the Kit's calculateMetadata.`,
    );
  }

  return props.timeline;
}

/**
 * Return whether a body scene is on screen: from its first frame, slide-in
 * included, until its `comp_end_frame`. Always `false` for the sign-off, which
 * the `SignOff` component draws.
 */
export function isSceneOnScreen(
  scenes: readonly SceneData[],
  index: number,
  frame: number,
  fps: number,
): boolean {
  return (
    isBodyScene(scenes[index]) &&
    frame >= sceneFirstFrame(scenes, index, fps) &&
    frame < scenes[index].comp_end_frame
  );
}

function SceneView({
  scenes,
  index,
  frame,
  fps,
  clipAspects,
  imageDelays,
}: SceneViewProps) {
  const scene = scenes[index];

  // `isSceneOnScreen` already excluded the sign-off.
  const layout = scene.layout as TileLayout;
  const { firstFrame, onScreenFrames } = sceneTiming(scenes, index, fps);

  return (
    <AbsoluteFill
      style={{
        transform: `translateX(${sceneOffsetX(scenes, index, frame, fps)}px)`,
      }}
    >
      {scene.tiles.map((tile) => (
        <Tile
          key={tile.tile_index}
          tile={tile}
          rect={tileRect(layout, tile, clipAspects)}
          seed={borderSeed(scene.scene_index, tile.tile_index)}
          firstFrame={firstFrame}
          onScreenFrames={onScreenFrames}
          sceneSeconds={sceneSeconds(scene, frame, fps)}
          volume={clipVolume(scenes, index, tile)}
          imageDelays={imageDelays?.[tile.clip_path]}
        />
      ))}
    </AbsoluteFill>
  );
}

/**
 * Return where each tile of a scene starts and how long it stays, in
 * composition frames. The clip starts playing as the scene starts sliding in,
 * so the incoming scene is already moving on screen.
 */
export function sceneTiming(
  scenes: readonly SceneData[],
  index: number,
  fps: number,
): { firstFrame: number; onScreenFrames: number } {
  const firstFrame = sceneFirstFrame(scenes, index, fps);

  return {
    firstFrame,
    onScreenFrames: scenes[index].comp_end_frame - firstFrame,
  };
}

/**
 * Return the seconds since the scene's `comp_start_frame`, negative during the
 * slide-in. The border noise runs on this, so each scene's border starts from
 * the same point whatever the scene's position in the list.
 */
export function sceneSeconds(
  scene: SceneData,
  frame: number,
  fps: number,
): number {
  return (frame - scene.comp_start_frame) / fps;
}

// ------------------------------------------------------------
// Preview Label
// ------------------------------------------------------------

// The label `ace-weaver preview` shows in the top-left corner: the scene, its
// layout, and its clips on the first line, and the frame on the second,
// both in the composition and in the scene.

const previewLabelStyle: CSSProperties = {
  position: "absolute",
  top: 16,
  left: 16,
  right: 16,
  background: "rgba(0,0,0,0.75)",
  color: "white",
  fontFamily: "monospace",
  fontSize: 22,
  padding: "8px 12px",
  borderRadius: 4,
  zIndex: 100,
};

export type PreviewLabelProps = {
  scenes: readonly SceneData[];
  frame: number;
  total: number;
  fps: number;
};

export function PreviewLabel({ scenes, frame, total, fps }: PreviewLabelProps) {
  const lines = previewLabelLines(scenes, frame, total, fps);
  if (lines === null) {
    return null;
  }

  return (
    <div style={previewLabelStyle}>
      <div>{lines[0]}</div>
      <div>{lines[1]}</div>
    </div>
  );
}

/**
 * Return the label's two lines for `frame`, or `null` when no scene is on
 * screen.
 */
export function previewLabelLines(
  scenes: readonly SceneData[],
  frame: number,
  total: number,
  fps: number,
): [string, string] | null {
  const scene = sceneAtFrame(scenes, frame);
  if (scene === undefined) {
    return null;
  }
  const clips = scene.tiles
    .filter((tile) => !tile.placeholder)
    .map((tile) => tile.clip_path.split("/").pop())
    .join(", ");
  const local = frame - scene.comp_start_frame;
  const length = scene.comp_end_frame - scene.comp_start_frame;

  return [
    `Scene ${scene.scene_index} — ${scene.layout} — ${clips}`,
    `frame ${frame} / ${total} (scene-local ${local} / ${length}, ${(frame / fps).toFixed(2)}s)`,
  ];
}

/**
 * Return the scene on screen at `frame`, or `undefined` past the last scene.
 */
export function sceneAtFrame(
  scenes: readonly SceneData[],
  frame: number,
): SceneData | undefined {
  return scenes.find(
    (scene) => frame >= scene.comp_start_frame && frame < scene.comp_end_frame,
  );
}
