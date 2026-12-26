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
  // The Kit must refuse these frame rates: one that isn't whole, and one below
  // its floor of 30.
  fractionalFps: 29.97,
  lowFps: 24,

  // The rate isn't a multiple of 10, so a fade length must be rounded.
  oddFps: 31,

  // One title line has letters that fit at full size, and the other doesn't.
  shortTitle: 12,
  longTitle: 24,

  // A title line with this many letters would fall below the minimum size.
  tooLongTitle: 25,

  // Most tests serve this scene file: a hook, the title scene, and the
  // sign-off, ending at these frames at `STANDARD.fps`.
  timeline: {
    compId: "TestVideo1",
    bed: "audio/test_bed.wav",
    background: "backgrounds/test_background.mp4",
    shotType: "rally",
    sceneEnds: [60, 150, 240],

    // A test adds this tile as a placeholder, and no preview label names it.
    placeholderClip: "clips/9-1-mc-x.mp4",
  },

  // Every media file measures this long unless a test says otherwise.
  mediaSeconds: 100,

  // Media Length Shorter Than One Frame
  tooShortSeconds: 0.01,

  // The Kit floors this background length and rounds this bed length.
  background: { seconds: 70.99, frames: 2129 },
  bed: { seconds: 29.9999, frames: 900 },

  // The Kit refuses these values: an anchor in words, a layout in capitals, and
  // a CSS fit name.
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

  // The delays sit below the short-delay line, at it, just above it, and far
  // above it. Each comes with the delay a browser plays for it.
  shortDelays: { delays: [0, 10, 11, 100], played: [100, 100, 11, 100] },

  // Each animation comes with the frame it shows at a time in seconds: just
  // before and at each frame's start, then past the end.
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

  // The border inputs are a scene and a tile with the seed they give, times and
  // seeds that only need to differ, and a wide and a tall tile size.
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

  // Each clip path comes with the `-last.png` beside it: an anchor in the name,
  // a `.mov` clip, and a dot in a folder name.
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

  // Three body scenes are long enough to slide between, then comes the
  // sign-off.
  slideSceneEnds: [240, 540, 990],

  // These clip lengths are shorter than a scene: one whole, and one not whole.
  shortClipFrames: 1,
  fractionalClipFrames: 12.5,

  // A scene start shifts by these frames to make a gap, an overlap, or a first
  // scene that doesn't start at 0.
  frameShift: 10,

  // Start Frame of a Title or Sign-Off
  startFrame: 100,

  // Letter Count the Font Tests Pick Fonts For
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
