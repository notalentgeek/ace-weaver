// The invented values the Kit tests use. `ace-weaver new` copies this file into
// every project with the tests, so it holds only what those tests need. The
// repository's `tests/test-helpers/fixture_values.mjs` imports `STANDARD`,
// `SECOND`, and the Kit's kept values from here, so each value has one home.
//
// Every object is frozen, so no test can change a value another test reads.

/**
 * An exact copy of `src/kit_values.json`, the spec values the Kit uses. The
 * tests take their expected values from here and never from the Kit's own file,
 * so a value mistyped in either file fails a test. `tests/test_project_kit.mjs`
 * checks that this copy equals the file.
 */
export const SPEC = freeze({
  FRAME_WIDTH: 1080,
  FRAME_HEIGHT: 1920,
  MIN_FPS: 30,
  MARGIN_TOP: 150,
  MARGIN_LEFT: 24,
  MARGIN_RIGHT: 24,
  MARGIN_BOTTOM: 150,
  GUTTER: 24,
  SLIDE_SECONDS: 0.3,
  CORNER_RADIUS: 24,
  POINTS_PER_EDGE: 24,
  POINTS_PER_CORNER: 8,
  AMP_BASE: 8,
  AMP_JITTER: 2,
  FREQ_BASE: 1.2,
  FREQ_JITTER: 10,
  SCALE_BASE: 60,
  SCALE_JITTER: 15,
  JITTER_SEED_OFFSET: 100,
  SCENE_SEED_STEP: 1000,
  TILE_SEED_STEP: 100,
  TITLE_HOLD_SECONDS: 3,
  TITLE_FADE_SECONDS: 0.3,
  REROLL_INTERVAL_SECONDS: 0.5,
  TITLE_FONT_SIZE: 110,
  TITLE_GLYPH_WIDTH: 0.7,
  TITLE_MIN_FONT_SIZE: 60,
  TITLE_FONT_WEIGHT: 700,
  TITLE_COLOR: "#ffffff",
  TITLE_STROKE_WIDTH: 20,
  TITLE_STROKE_COLOR: "#000000",
  TITLE_LINE_GAP: 20,
  SIGN_OFF_SECONDS: 3,
  SIGN_OFF_FADE_SECONDS: 1,
  SIGN_OFF_FONT_FAMILY: "Space Grotesk",
  SIGN_OFF_FONT_PATH: "fonts/space-grotesk/SpaceGrotesk[wght].ttf",
  SIGN_OFF_FONT_SIZE: 96,
  SIGN_OFF_FONT_WEIGHT: 700,
  SIGN_OFF_COLOR: "#ffffff",
  SIGN_OFF_CARD_COLOR: "#000000",
  SIGN_OFF_GAP: 24,
  MONOGRAM_PATH: "monogram.svg",
  MONOGRAM_WIDTH: 200,
  MONOGRAM_HEIGHT: 100,
  BACKGROUND_COLOR: "#000000",
  CLIP_VOLUME_FIRST: 1.0,
  CLIP_VOLUME_TITLE: 0,
  CLIP_VOLUME_OTHER: 0.3,
  SHORT_DELAY_MS: 10,
  SHORT_DELAY_PLAYED_MS: 100,
  BED_FADE_SECONDS: 0.3,
  BED_VOLUME: 1,
  DEFAULT_ANCHOR: "mc",
  TITLE_FONTS: [
    {
      family: "Archivo Narrow",
      path: "fonts/archivo-narrow/ArchivoNarrow[wght].ttf",
    },
    { family: "Besley", path: "fonts/besley/Besley[wght].ttf" },
    { family: "Cabin", path: "fonts/cabin/Cabin[wdth,wght].ttf" },
    { family: "Charm", path: "fonts/charm/Charm-Bold.ttf" },
    {
      family: "Courier Prime",
      path: "fonts/courier-prime/CourierPrime-Bold.ttf",
    },
    {
      family: "Dancing Script",
      path: "fonts/dancing-script/DancingScript[wght].ttf",
    },
    {
      family: "DejaVu Sans Mono",
      path: "fonts/dejavu-sans-mono/DejaVuSansMono-Bold.ttf",
    },
    { family: "DejaVu Serif", path: "fonts/dejavu-serif/DejaVuSerif-Bold.ttf" },
    { family: "Jost", path: "fonts/jost/Jost[wght].ttf" },
    {
      family: "STIX Two Text",
      path: "fonts/stix-two-text/STIXTwoText[wght].ttf",
    },
  ],
});

/** Name Parts of One Project, as `project.json` Holds Them */
export const STANDARD = freeze({
  index: 1,
  date: "2000-01-01",
  compactDate: "20000101",
  sport: "tennis",
  venue: "north-court",
  sessionType: "group-session",
  fps: 30,
  signOffText: "alex",
  version: "0.2.0",
});

/** Value of Each Kind a Test Uses for a Second, Different Case */
export const SECOND = freeze({
  index: 2,
  date: "2000-01-02",
  compactDate: "20000102",
  sport: "squash",
  venue: "south-court",
  fps: 60,
  signOffText: "sam",
  version: "9.0.0",
});

/** Title `ace-weaver` Derives From `STANDARD` */
export const DERIVED = freeze({
  title: { word_a: upper(STANDARD.sport), word_b: `@${upper(STANDARD.venue)}` },
});

/** Values a Test Depends On, So the Standard Never Replaces Them */
export const KEPT = freeze({
  // Frame Rates the Kit Must Refuse: Not Whole, and Below Its Floor of 30
  fractionalFps: 29.97,
  lowFps: 24,

  // Rate That Isn't a Multiple of 10, So a Fade Length Must Be Rounded
  oddFps: 31,

  // Letters in a Title Line That Fits at Full Size, and in One That Doesn't
  shortTitle: 12,
  longTitle: 24,

  // Letters in a Title Line That Would Fall Below the Minimum Size
  tooLongTitle: 25,

  // Scene File Most Tests Serve: A Hook, the Title Scene, and the Sign-Off,
  // Ending at These Frames at `STANDARD.fps`
  timeline: {
    compId: "TestVideo1",
    bed: "audio/test_bed.wav",
    background: "backgrounds/test_background.mp4",
    shotType: "rally",
    sceneEnds: [60, 150, 240],

    // Tile a Test Adds as a Placeholder, Which No Preview Label Names
    placeholderClip: "clips/9-1-mc-x.mp4",
  },

  // How Long Every Media File Measures Unless a Test Says Otherwise
  mediaSeconds: 100,

  // Media Length Shorter Than One Frame
  tooShortSeconds: 0.01,

  // Background Length the Kit Floors, and a Bed Length It Rounds
  background: { seconds: 70.99, frames: 2129 },
  bed: { seconds: 29.9999, frames: 900 },

  // Values the Kit Refuses: An Anchor in Words, a Layout in Capitals, and a
  // CSS Fit Name
  badAnchor: "center",
  badLayout: "2H",
  badFit: "contain",

  // Clip sizes for `whole` tiles, each with the box it gets in its slot at
  // the spec values. The 4:5 clip is as wide as the safe area, the 9:21 clip
  // as tall, and in a `2h` half the 4:5 clip is as tall as the half.
  // Image Clips: Two Paths, the Frame Delays in Milliseconds of the Animated
  // One, and the Size the Browser Reports for Each
  imageClips: {
    still: "clips/1-1-mc-fill-5-b-roll.png",
    animated: "clips/2-1-mc-fill-b-roll.gif",
    delays: [40, 60],
    width: 720,
    height: 900,
  },

  // Delays Below and at the Short-Delay Line, Just Above It, and Long, With
  // the Delays a Browser Plays for Them
  shortDelays: { delays: [0, 10, 11, 100], played: [100, 100, 11, 100] },

  // Animations and the Frame Each Shows at a Time in Seconds: Just Before and
  // at Each Frame's Start, Then Past the End
  imageFrames: [
    {
      delays: [100, 200, 300],
      cases: [
        [0, 0],
        [0.099, 0],
        [0.1, 1],
        [0.299, 1],
        [0.3, 2],
        [0.599, 2],
        [0.6, 2],
        [5, 2],
      ],
    },
    {
      delays: [0, 10, 500],
      cases: [
        [0, 0],
        [0.099, 0],
        [0.1, 1],
        [0.199, 1],
        [0.2, 2],
        [0.7, 2],
      ],
    },
  ],

  wholeClips: {
    wide: {
      width: 720,
      height: 900,
      box: { x: 24, y: 315, w: 1032, h: 1290 },
    },
    tall: {
      width: 9,
      height: 21,
      box: { x: 193, y: 150, w: 694, h: 1620 },
    },
    inHalf: {
      width: 720,
      height: 900,
      box: { x: 221, y: 150, w: 638, h: 798 },
    },
  },

  // Border Inputs: A Scene and Tile With the Seed They Give, Times and Seeds
  // That Only Need to Differ, and a Wide and a Tall Tile Size
  border: {
    scene: 3,
    tile: 2,
    seed: 3200,
    times: [0, 0.7, 0.8, 1.5, 2.25],
    seeds: [1100, 2100, 2200, 4300],
    wideTile: { w: 1032, h: 798 },
    tallTile: { w: 504, h: 1620 },
  },

  // Points and the `clip-path` Text They Give at 0.01 px
  polygon: {
    points: [
      [1, 2.345],
      [3.5, 4],
    ],
    clipPath: "polygon(1.00px 2.35px, 3.50px 4.00px)",
  },

  // Clip Paths and the `-last.png` Beside Each: An Anchor in the Name, a `.mov`
  // Clip, and a Dot in a Folder Name
  lastFramePaths: [
    {
      clip: "clips/2-3a-lc-fill-serve.mp4",
      png: "clips/2-3a-lc-fill-serve-last.png",
    },
    {
      clip: "clips/1-1-mc-fill-rally.mov",
      png: "clips/1-1-mc-fill-rally-last.png",
    },
    { clip: "clips/a.b/1-.mp4", png: "clips/a.b/1--last.png" },
  ],

  // Clip Shorter Than Its Tile's Time
  tile: { clipFrames: 240, tileFrames: 309 },

  // Three Body Scenes Long Enough to Slide Between, Then the Sign-Off
  slideSceneEnds: [240, 540, 990],

  // Clip Lengths Shorter Than a Scene: A Whole One, and One That Isn't Whole
  shortClipFrames: 1,
  fractionalClipFrames: 12.5,

  // Frames a Scene Start Is Shifted By, to Make a Gap, an Overlap, or a First
  // Scene That Doesn't Start at 0
  frameShift: 10,

  // Frame a Title or a Sign-Off Starts At, in the Fade Tests
  startFrame: 100,

  // How Many Letters the Font Tests Pick a Font For
  glyphCount: 16,

  // Text That Isn't JSON
  notJson: "{ not json",

  // Message of a Load That Fails
  loadError: "network error",
});

/** Freeze `value` and everything inside it. */
function freeze(value) {
  if (value !== null && typeof value === "object") {
    for (const inner of Object.values(value)) {
      freeze(inner);
    }
    Object.freeze(value);
  }

  return value;
}

/** Return kebab-case text as capital words. */
function upper(kebab) {
  return kebab.replaceAll("-", " ").toUpperCase();
}
