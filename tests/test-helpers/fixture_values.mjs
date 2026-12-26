// The invented values every `ace-weaver` test file uses, in one place. No value
// here is real, because a test value can be read by anyone who reads the code.
//
// Each kind of value has a `STANDARD` value. A test uses the `SECOND` value
// only when it checks a difference, such as a date edited in `project.json`. A
// test imports what it needs:
//
//   import { STANDARD, SECOND } from "./test-helpers/fixture_values.mjs";
//
// Every object is frozen, so no test can change a value another test reads.

// `STANDARD`, `SECOND`, and the Kit's kept values live with the Kit tests in
// the template, which `ace-weaver new` copies into every project.

import {
  DERIVED as KIT_DERIVED,
  KEPT as KIT_KEPT,
  SECOND,
  SPEC as KIT_SPEC,
  STANDARD,
} from "../../templates/remotion/tests/test-helpers/fixture_values.mjs";

/**
 * An exact copy of `values.mjs`, the spec values `ace-weaver` uses. The tests
 * take their expected values from here and never from `ace-weaver`'s own file,
 * so a value mistyped in either file fails a test. `tests/test_values.mjs`
 * checks that this copy equals the file.
 */
export const SPEC = freeze({
  DEFAULT_FPS: 30,
  MIN_FPS: 30,
  SIGN_OFF_SECONDS: 3,
  DELIVERABLE_CEILING_SECONDS: 180,
  DELIVERABLE_WARNING_SECONDS: 170,
  FRAME_WIDTH: 1080,
  FRAME_HEIGHT: 1920,
  DEMO_CLIP_SECONDS: 5,
  DEMO_CLIP_FPS: 30,
  DEMO_BED_SECONDS: 30,
  DEMO_COLORS: ["0x1f4e79", "0x7a2e2e", "0x2e6b3a", "0x6b4e1f", "0x4b2e6b"],
  DEMO_BACKGROUND_COLOR: "0x202020",
  DEMO_CHORD_HZ: [220, 261.63, 329.63],
  BATCH_SECONDS: 10,
  RENDER_CONCURRENCY: 1,
  RENDER_RETRIES: 3,
  RENDER_TRIES: 3,
  FINISH_RETRIES: 3,
  FRAME_TIMEOUT_SECONDS: 120,
  PROGRAM_TIMEOUT_SECONDS: 300,
  FINISH_TIMEOUT_SECONDS: 1800,
  CHECK_TIMEOUT_SECONDS: 600,
  BATCH_SECONDS_PER_FRAME: 10,
  FIRST_BATCH_EXTRA_SECONDS: 600,
  MIN_BYTES_PER_FRAME: 900,
  TEMP_BYTES_PER_FRAME: 27000000,
  STOP_WAIT_SECONDS: 60,
  LOUDNESS_TARGET_LUFS: -14,
  TRUE_PEAK_LIMIT_DBTP: -2.5,
  AUDIO_BITRATE: "192k",
  MEMORY_HIGH: "3400M",
  MEMORY_MAX: "5G",
  CPU_WEIGHT: 20,
  OFFTHREAD_CACHE_BYTES: 134217728,
  BACKGROUND_FPS: 30,
  BACKGROUND_STEP_SECONDS: 10,
  BED_LOOP_SECONDS: 30,
  BED_SAMPLE_RATE: 44100,
  BED_TAIL_SECONDS: 5,
  BED_JOIN_PERCENTILE: 0.999,
  SUPERCOLLIDER_IMAGE: "ace-weaver-supercollider",
  PROCESSING_TIMEOUT_SECONDS: 3600,
  SUPERCOLLIDER_TIMEOUT_SECONDS: 600,
  DOCKER_BUILD_TIMEOUT_SECONDS: 1800,
});

const slug = `${STANDARD.sport}-${STANDARD.venue}-${STANDARD.sessionType}`;
const { compactDate } = STANDARD;
const compId = `${pascal(STANDARD.sport)}${pascal(STANDARD.venue)}${compactDate}`;
const renderSlug = `${snake(STANDARD.sport)}_${snake(STANDARD.venue)}`;

/** Names `ace-weaver` Derives From `STANDARD`, as Expected Values */
export const DERIVED = freeze({
  slug,
  folderName: `${STANDARD.index}-${STANDARD.date}-${slug}`,
  compId,
  compIdVideo1: `${compId}Video1`,
  compIdVideo2: `${compId}Video2`,
  renderSlug,
  renderFile: `${renderSlug}_${STANDARD.compactDate}_declicked.mp4`,
  title: KIT_DERIVED.title,
});

/** Time `ace-weaver new` Sees as Now: `STANDARD.date` at 09:30, Local Time */
const [year, month, day] = STANDARD.date.split("-").map(Number);
export const NOW = new Date(year, month - 1, day, 9, 30);

/** Values No List in `LISTS` Holds, for the Offer to Add a Value to Its List */
export const UNLISTED = freeze({
  sport: "beach-tennis",
  venue: "harbor",
  twoWordVenue: "harbor-field",
  sessionType: "open-play",
  shotType: "moonball",
  secondShotType: "tweener",

  // One Letter From `rally`, for the Near-Match Hint
  typo: "raly",
  typoOf: "rally",

  // The padel shot type has a hyphen, which tennis lacks.
  hyphenatedShotType: "smash-out",
});

/** Invented List Files `tempSettings()` Writes, Never a Copy of a Real File */
export const LISTS = freeze({
  venues: ["north-court", "south-court"],
  sessionTypes: ["group-coaching", "group-session"],

  // The generic shot vocabulary of six sports. No value here is personal.
  shotTypes: {
    universal: ["b-roll", "drill", "rally"],
    sports: {
      badminton: [
        "clear",
        "drive",
        "drop-shot",
        "lift",
        "net-shot",
        "serve",
        "smash",
      ],
      padel: [
        "backhand",
        "drop-shot",
        "forehand",
        "lob",
        "off-the-glass",
        "overhead",
        "return",
        "serve",
        "smash-out",
        "volley",
      ],
      pickleball: [
        "atp",
        "dink",
        "drive",
        "drop-shot",
        "erne",
        "lob",
        "overhead",
        "return",
        "serve",
        "volley",
      ],
      squash: [
        "backhand",
        "boast",
        "drop-shot",
        "forehand",
        "lob",
        "return",
        "serve",
        "volley",
      ],
      "table-tennis": [
        "backhand",
        "chop",
        "forehand",
        "lob",
        "push",
        "serve",
        "smash",
      ],
      tennis: [
        "backhand",
        "drop-shot",
        "forehand",
        "half-volley",
        "lob",
        "overhead",
        "return",
        "serve",
        "slice",
        "volley",
      ],
    },
  },
});

/** Clip Names and Lengths */
const secondShotType = "serve";

export const CLIPS = freeze({
  standard: "1-1-mc-fill-rally.mp4",
  second: `2-1-mc-fill-${secondShotType}.mp4`,
  secondShotType,

  // Standard Clip With a Capital, Which Lowercases to `CLIPS.standard`
  capitalized: "1-1-mc-fill-Rally.mp4",

  // The clip shares the standard clip's number 1 under another name.
  sameNumber: "1-2h-mc-fill-serve.mp4",

  // Clips `ace-weaver enumerate` Numbered but Nobody Labeled Yet
  unlabeled: "1-.mp4",
  secondUnlabeled: "2-.mp4",
  frames: 100,
});

/**
 * File contents. A test that must tell a kept file from a written one gives the
 * kept file `SECOND`.
 */
export const CONTENT = freeze({ standard: "content\n", second: "edited\n" });

/**
 * Invented places of a person's own files, for `userConfigDir()` and
 * `settingsFileFor()`. No path here exists.
 */
export const CONFIG = freeze({
  home: "/home/alex",
  xdgConfigHome: "/srv/alex-config",
  relativeXdg: "relative-config",
  appData: "C:\\Users\\alex\\AppData\\Roaming",
  windowsHome: "C:\\Users\\alex",
  otherSettings: "other-settings.json",
  xdgCacheHome: "/srv/alex-cache",
  localAppData: "C:\\Users\\alex\\AppData\\Local",
});

/**
 * Throwaway names and text a test writes, which mean nothing to `ace-weaver`.
 * Each name lives in a temporary folder the test made.
 */
export const SCRATCH = freeze({
  // File Names, One per Kind of File
  log: "log.txt",
  text: "new.txt",
  markdown: "note.md",
  json: "value.json",
  script: "run.mjs",
  monogram: "mark.svg",

  // Two Small SVG Logos, One With a Prolog
  svgText: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"/>\n',
  svgWithProlog:
    '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>\n',
  font: "fonts/invented.ttf",
  subtitles: "clip_1.ass",
  bed: "bed.wav",
  silence: "silent.wav",
  tone: "tone.wav",
  background: "backgrounds/a.mp4",
  bedPath: "audio/a.wav",

  // Two test files are out of name order, and the file beside them isn't a test
  // file.
  testFiles: ["test_b.mjs", "test_a.mjs"],
  notTest: "helper.mjs",
  secondTestName: "second",

  // Folder Names, Link Names, and a Temporary Prefix
  folder: "temp",
  link: "link",
  folderPrefix: "ace-weaver-test-",

  // The stand-ins for a code and a file stamp only need to differ.
  sharedCode: "kit",
  stamp: "stamp",

  // Note a Scene Carries Through a Retime Unchanged
  anchorNote: "kept",

  // Two Different Lock Files for the Package Folder
  lockText: '{ "lockfileVersion": 3, "packages": {} }\n',
  secondLockText: '{ "lockfileVersion": 3, "packages": { "": {} } }\n',

  // Argument No Command Takes
  extraArgument: "extra",
});

/**
 * Paths a Test Makes Up: A Root and a Target for the Planners, Which Never
 * Touch the Disk, and a Name That Doesn't Exist
 */
export const PATHS = freeze({
  root: "/r",
  target: "/p",
  absent: "absent",
  chrome: "/opt/invented/chrome",
});

/** Names Inside the Small Template and Font Folder the Tests Build */
export const FAKE_TEMPLATE = freeze({
  packageName: "pkg",
  packageMain: "index.js",
  symlink: "Link.tsx",
  handWritten: "Mine.tsx",
  oldThinFile: "ProjectDeliverable.tsx",
  skill: "fake-skill",
});

/** Files in `clips/` or `raw/` That Tests Sort or Skip */
export const FILES = freeze({
  raw: "raw-1.mov",
  notVideo: "note.txt",
  sidecar: "clip-1.lrf",
  noExtension: "README",

  // Two exported clips wait for `ace-weaver enumerate`, out of name order and
  // one with a capital extension.
  exported: ["clip-10.mp4", "clip-9.MOV"],
});

/**
 * Values a test depends on, so the standard never replaces them. Each one
 * is the case the test exists to check.
 */
export const KEPT = freeze({
  // Number Where `settings.json` Needs Text
  notText: 7,

  // The process ID is above every system's limit, so no process has it.
  deadProcess: 2 ** 30,

  // Days the date check must refuse; 2030 isn't a leap year.
  impossibleDates: [
    "2030-02-30",
    "2030-02-29",
    "2030-04-31",
    "2030-13-01",
    "2030-00-10",
    "2030-10-00",
    "2030-12-32",
  ],
  leapDay: { iso: "2028-02-29", compact: "20280229" },
  badDateFormats: ["20000101", "2030-1-22", "22-10-2030", "2030/10/22", ""],

  // `localDate` must pad a one-digit day: this prints 2000-01-05.
  oneDigitDay: new Date(2000, 0, 5),
  oneDigitDayText: "2000-01-05",

  // The labeled folder is listed out of number order and holds one `.mov` clip.
  labeledFolder: [
    "10-1-mc-fill-rally.mp4",
    "2-2h-mc-fill-serve.mp4",
    "1-3ah-mc-fill-lob.mov",
  ],

  // Clip names the parser reads, each with the parts it must return. Each
  // name is the case it tests: an anchor, a slot, a multi-part shot type, a
  // shot type no list holds, both fits, and a shot type spelled like a fit,
  // which its place makes a shot type.
  parsedClips: [
    {
      name: "3-1-mc-fill-rally.mp4",
      number: 3,
      layout: "1",
      slot: null,
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: ["rally"],
    },
    {
      name: "3-1-uc-fill-rally.mp4",
      number: 3,
      layout: "1",
      slot: null,
      anchor: "uc",
      fit: "fill",
      seconds: null,
      shotTypes: ["rally"],
    },
    {
      name: "1-3ah-mc-fill-serve.mp4",
      number: 1,
      layout: "3a",
      slot: "h",
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: ["serve"],
    },
    {
      name: "2-3bv-lnl-fill-serve-on-the-left.mov",
      number: 2,
      layout: "3b",
      slot: "v",
      anchor: "lnl",
      fit: "fill",
      seconds: null,
      shotTypes: ["serve", "on", "the", "left"],
    },
    {
      name: `4-2h-mc-fill-drop-shot-${UNLISTED.secondShotType}.mp4`,
      number: 4,
      layout: "2h",
      slot: null,
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: ["drop-shot", UNLISTED.secondShotType],
    },
    {
      name: "5-4-mc-fill-b-roll.mp4",
      number: 5,
      layout: "4",
      slot: null,
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: ["b-roll"],
    },
    {
      name: "6-2v-mc-fill-half-volley.mp4",
      number: 6,
      layout: "2v",
      slot: null,
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: ["half-volley"],
    },
    {
      name: `4-2h-mc-fill-drop-shot-volley-${UNLISTED.secondShotType}.mp4`,
      number: 4,
      layout: "2h",
      slot: null,
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: ["drop-shot", "volley", UNLISTED.secondShotType],
    },
    {
      name: "3-1-mc-fill-lob-volley.mp4",
      number: 3,
      layout: "1",
      slot: null,
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: ["lob", "volley"],
    },
    {
      name: `3-1-mc-fill-${UNLISTED.shotType}-${UNLISTED.secondShotType}.mp4`,
      number: 3,
      layout: "1",
      slot: null,
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: [UNLISTED.shotType, UNLISTED.secondShotType],
    },
    {
      name: "3-1-mc-fill-dink.mp4",
      number: 3,
      layout: "1",
      slot: null,
      anchor: "mc",
      fit: "fill",
      seconds: null,
      shotTypes: ["dink"],
    },
    {
      name: "7-1-mc-whole-serve.mp4",
      number: 7,
      layout: "1",
      slot: null,
      anchor: "mc",
      fit: "whole",
      seconds: null,
      shotTypes: ["serve"],
    },
    {
      name: "8-2h-lc-whole-whole.mp4",
      number: 8,
      layout: "2h",
      slot: null,
      anchor: "lc",
      fit: "whole",
      seconds: null,
      shotTypes: ["whole"],
    },
  ],

  // Clip names written before the anchor and the fit were mandatory, each
  // with the name `ace-weaver fix` gives it, and names it leaves alone.
  migratedNames: [
    { from: "3-1-rally.mp4", to: "3-1-mc-fill-rally.mp4" },
    { from: "2-2h-lc-rally.mp4", to: "2-2h-lc-fill-rally.mp4" },
    { from: "4-1-mcc-rally.mp4", to: "4-1-mc-fill-mcc-rally.mp4" },
    { from: "3-1-rally-last.png", to: "3-1-mc-fill-rally-last.png" },
  ],
  keptNames: ["1-1-mc-fill-rally.mp4", "5-1-uc-whole-serve.mp4", "1-.mp4"],

  // The versions run from older to newer, and each part compares as a number.
  versionOrder: ["0.1.0", "0.2.0", "0.10.0", "1.0.0"],

  // The parser must refuse these clip names, one per reason.
  badClipNames: {
    noNumber: "rally.mp4",
    noLayout: "3-.mp4",
    shotTypeAsLayout: "5-rally.mp4",
    unknownLayout: "5-2x-mc-fill-rally.mp4",
    doubledSlot: "5-2hh-mc-fill-rally.mp4",
    signOffAsLayout: "5-sign-off-rally.mp4",
    noAnchor: "3-1-rally.mp4",
    lookalikeAnchor: "3-1-mcc-fill-rally.mp4",
    noFit: "3-1-mc-rally.mp4",
    unknownFit: "3-1-mc-crop-rally.mp4",
    anchorOnly: "3-1-uc.mp4",
    noShotType: "3-1-mc-fill.mp4",
    digitInShotType: "3-1-mc-fill-d1nk.mp4",
    digitWord: "3-1-mc-fill-serve-2nd.mp4",
    capitalLayout: "1-3A-mc-fill-serve.mp4",
  },

  // The longest-first split needs shot types of one, two, and three parts.
  splitShotTypes: [
    "down-the-line",
    "drop-shot",
    "lob",
    "something-test-shot",
    "test",
    "volley",
  ],
  splitShotTypeCases: [
    {
      text: "something-test-shot-volley",
      parts: ["something-test-shot", "volley"],
    },
    {
      text: `drop-shot-volley-${UNLISTED.shotType}`,
      parts: ["drop-shot", "volley", UNLISTED.shotType],
    },
    { text: "lob-down-the-line", parts: ["lob", "down-the-line"] },
    { text: "something-test", parts: ["something", "test"] },
  ],

  // Each word is one added, removed, or changed letter from a known shot type.
  // The last is two changes away and must match nothing.
  nearMatchKnown: ["lob", "rally", "serve", "volley"],
  nearMatches: {
    rally: [UNLISTED.typo, "rallly"],
    serve: ["sarve"],
    none: ["rlaly"],
  },

  // The longest-sport match needs a two-word sport whose first word could
  // be a sport of its own.
  twoWordSport: "table-tennis",
  firstWordOfTwoWordSport: "table",

  // The slug split needs a one-word session type beside the two-word ones.
  oneWordSessionType: "league",

  // The activity isn't a racket sport, so no sport starts its slug.
  nonRacketSlug: "boardgame-north-court-quiz",

  // Wizard answers that aren't a listed number: text, a number past the
  // last choice, and a negative number; then a typed value that isn't
  // kebab-case. Enter alone is the default, so it isn't a bad answer.
  badWizardAnswers: ["abc", "99", "-1"],
  notKebabValue: "North Court",

  // With the sport, this word makes a slug of only two words.
  slugWord: "city",

  // The index texts are whole numbers from 1, then a zero, a padded number, a
  // negative, a fraction, text, and nothing.
  goodIndexTexts: ["1", "30"],
  badIndexTexts: ["0", "07", "-3", "3.5", "abc", ""],

  // These folder names hold no project index, or only start with a number.
  notProjectFolders: ["notes", "README.md", "99-notes"],

  // Each case gives a clip length in seconds, a rate, the frames `ffprobe`'s
  // six decimals give, and why the case exists.
  clipFrameCases: [
    { seconds: 8, fps: 30, frames: 240, why: "a whole number of frames" },
    {
      seconds: 7.49,
      fps: 30,
      frames: 224,
      why: "a fraction of a frame, rounded down",
    },
    {
      seconds: 2.033333,
      fps: 30,
      frames: 61,
      why: "ffprobe's six-decimal 61 frames at 30 fps",
    },
    { seconds: 2.033333, fps: 60, frames: 122, why: "the same clip at 60 fps" },
    { seconds: 1.001, fps: 30, frames: 30, why: "just past a frame boundary" },
    {
      seconds: 0.999,
      fps: 30,
      frames: 29,
      why: "just short of a frame boundary",
    },
  ],

  // The `ffprobe` rate texts are whole and fractional, then zero, missing, and
  // malformed.
  goodRates: [
    { text: "60/1", rate: 60 },
    { text: "30000/1001", rate: 30000 / 1001 },
  ],
  badRates: ["0/0", "30/0", "0/1", "", undefined, "30", "abc"],

  // Clip Rates and the Rate `ace-weaver fps auto` Picks From Them
  autoFpsCases: [
    { rates: [30000 / 1001], fps: 30, why: "29.97 rounds up to 30" },
    { rates: [60000 / 1001], fps: 60, why: "59.94 rounds up to 60" },
    {
      rates: [60, 120, 60000 / 1001],
      fps: 60,
      why: "the lowest of several wins",
    },
    { rates: [24], fps: 30, why: "a rate below 30 is raised to 30" },
    { rates: [25, 60], fps: 30, why: "even when it is the lowest" },
    { rates: [50], fps: 50, why: "a whole rate stays" },
  ],

  // `ace-weaver fps` takes the first frame-rate texts and refuses the rest:
  // below 30, not whole, zero, padded, and not a number.
  goodFpsTexts: ["30", "120"],
  badFpsTexts: ["29", "24", "29.97", "0", "060", "sixty", ""],

  // The word makes a longer listed venue out of `SECOND.venue`, so the split
  // must take the longest venue.
  venueExtension: "park",

  // Each short value is narrower than its table header, so the table must pad
  // it.
  narrowValues: { before: "1-a", after: "1-bb" },

  // The old-name scan reads or skips these hand-written files. A note has a hit
  // on its second line, and a name only starts with an old prefix. The scan
  // never reads the dot folder or the binary file.
  leftoverScan: {
    note: "notes.md",
    firstLine: "first line",
    renderSuffix: "_cut",
    otherNote: "other.md",
    longerNameEnding: "Annex",
    dotFolder: ".cache",
    dotFolderFile: "bundle.js",
    binaryFile: "bundle.pack",
  },

  // The lines have the shape `tsc` prints for a type error.
  typeErrorLines: [
    "src/A.tsx(1,1): error TS2322: wrong type.",
    "src/B.tsx(2,2): error TS2304: unknown name.",
  ],

  // The line of TypeScript fails the type check with `TS2322`.
  typeErrorSource: '\nexport const broken: number = "text";\n',

  // Finding's Problem and Fix, for the Report Layout
  finding: { problem: "is wrong", fix: "fix it" },

  // The test bodies for a project's test file are one passing test, then a
  // passing and a failing one.
  projectTestBodies: {
    passing: 'test("passes", () => assert.ok(true));',
    mixed:
      'test("passes", () => assert.ok(true));\ntest("fails", () => assert.ok(false));',
  },

  // `scene_schema.json` must refuse these values: a schema version, a tile
  // volume, a layout in capitals, an anchor in words, and a frame narrower than
  // 1080.
  schemaRefusals: {
    schemaVersion: 2,
    audioVolume: 1,
    layout: KIT_KEPT.badLayout,
    anchor: KIT_KEPT.badAnchor,
    width: 720,
  },

  // The number has two digits, so a text sort would put it before a one-digit
  // one.
  twoDigitNumber: 10,

  // Short Generated Clip, for the Last-Frame Check
  shortClipFrames: 10,

  // Option No Command Takes
  unknownOption: "cuts",

  // The FFmpeg test pattern is small, so a generated clip encodes fast.
  testPattern: "160x120",

  // A generated clip: 122 frames at 60 fps is 61 at 30 fps.
  generatedClip: { frames: 122, fps: 60, framesAtStandardFps: 61 },

  // Stems and What `kebabCase` Makes of Them
  sanitizedStems: [
    { stem: "Clip 10", sanitized: "clip-10" },
    { stem: "Timeline 1_V2", sanitized: "timeline-1-v2" },
    { stem: "already-kebab", sanitized: "already-kebab" },
  ],

  // Each file name comes with how `splitName` splits it: a capital extension, a
  // dot inside the stem, no dot, and only a leading dot.
  splitNames: [
    { name: "Clip 9.MOV", stem: "Clip 9", extension: "mov" },
    { name: "a.b.mp4", stem: "a.b", extension: "mp4" },
    { name: "README", stem: "README", extension: "" },
    { name: ".gitkeep", stem: ".gitkeep", extension: "" },
  ],

  // Exported Names and the Order `ace-weaver enumerate` Numbers Them In
  enumerateOrders: {
    numbersAsNumbers: {
      names: ["clip-10.mp4", "clip-9.mp4", "clip-1.mp4"],
      sorted: ["clip-1.mp4", "clip-9.mp4", "clip-10.mp4"],
    },
    capitalsAndSeparators: {
      names: ["B_clip.mp4", "a clip.mp4"],
      sorted: ["a clip.mp4", "B_clip.mp4"],
    },
    capitalExtensions: {
      names: ["a.MOV", "b.Mp4"],
      sorted: ["a.MOV", "b.Mp4"],
    },
    sanitizedTie: {
      names: ["a b.mp4", "a-b.mp4"],
      sorted: ["a b.mp4", "a-b.mp4"],
    },
  },

  // Tile Paths That Only Need to Differ
  tilePaths: ["a", "b", "c", "d", "e"],

  // Lengths Around the 170 s Warning and the 180 s Cap
  capSeconds: {
    belowWarning: SPEC.DELIVERABLE_WARNING_SECONDS - 0.1,
    warning: SPEC.DELIVERABLE_WARNING_SECONDS,
    cap: SPEC.DELIVERABLE_CEILING_SECONDS,
    overCap: SPEC.DELIVERABLE_CEILING_SECONDS + 1,
  },

  // The clip stem has capitals, doubled separators, and stray characters.
  messyStem: "  --Tennis__Smash!! ",
  ...KIT_KEPT,

  // `README.md` Examples A and B are a fixed specification: their expected
  // scene files name this project, so these values match the README and don't
  // follow `STANDARD`.
  readmeExampleProject: {
    index: 1,
    date: "2000-01-01",
    sport: "tennis",
    venue: "north-court",
    folderName: "1-2000-01-01-tennis-north-court-group-session",
  },

  // `README.md` Examples A and B specify these clip lengths.
  readmeExampleFrames: [240, 300, 450, 270, 210, 330],
});

// Invented render inputs. `frames` is two full batches and a short one at
// the standard rate; `second` is one full batch, for a second deliverable.
export const RENDER = freeze({
  frames: 650,
  lastBatch: 50,
  second: 300,
  fastConcurrency: 6,
  envPath: "/usr/bin",
  envHome: "/home/alex",
  node: "/usr/bin/node",
  aceWeaverPath: "/ace-weaver/ace_weaver.mjs",
});

// Invented background and bed inputs. `deliverableSeconds` rounds up to
// `backgroundSeconds`, the next whole 10 s.
export const MEDIA = freeze({
  folder: "/project/public/audio",
  workFolder: "/work",
  framesFolder: "/work/frames",
  buildFolder: "/work/build",
  sketchFolder: "/sketches",
  recipeFolder: "/recipes",
  imageFolder: "/image",
  output: "/out/background.mp4",
  otherName: "full",
  user: "7:7",
  badSeconds: "0",
  goodSecondsTexts: ["150", "7.5"],
  badSecondsTexts: ["0", "-5", "ten", "1e3", ""],
  files: {
    raw: "raw.wav",
    bed: "bed.wav",
    listen: "x3.wav",
    concatList: "_concat_1.txt",
  },
  stem: "dusk",
  extension: ".wav",
  sketch: "paper_dots_ripple_portrait",
  deliverableSeconds: [74.1, 146.3],
  backgroundSeconds: 150,
  wholeSeconds: [80],
  frameNames: ["frame_0001.png", "frame_0002.png", "notes.txt"],

  // A quiet tone. 441 Hz has whole cycles in 30 s (13,230); the broken tone
  // has a quarter cycle left over, so it ends at its peak and jumps back to
  // zero at the join.
  tone: { amplitude: 100_000, wholeHz: 441, brokenHz: 441 + 0.25 / 30 },
  recipes: {
    none: "SynthDef(\\pad, { Out.ar(0, SinOsc.ar(220)) }).add;",
    silentAfter:
      "SynthDef(\\crackle, { |amp = 0.0| Out.ar(0, Dust2.ar(9) * amp) }).add;",
    silentBefore: "var amp = 0.0; // for \\crackle",
    loud: "SynthDef(\\crackle, { |amp = 0.4| Out.ar(0, Dust2.ar(9) * amp) }).add;",
  },
});

/** Invented Recipes `ace-weaver starters` Copies and Searches */
export const STARTERS = freeze({
  bed: "dusk",
  secondBed: "glow",
  background: "paper_dots_drift_portrait",
  clean: "// A slow dot drift over a dark ground.\n",
  other: "// A recipe of an earlier project.\n",
  shader: "void main() {}\n",
  shaderFile: "wave.glsl",

  // A venue whose words are also common words, and text that uses the words
  // without the venue.
  commonVenue: "city-center",
  commonText: "// The dots sit in the center of the frame.\n",

  // One personal detail of each kind, with the match the check reports.
  personal: [
    { text: "// Sampled at north court.\n", match: "north court" },
    { text: "// The north_court palette.\n", match: "north_court" },
    { text: "// Made for north-court.\n", match: "north-court" },
    { text: "// The north end of the hall.\n", match: "north" },
    { text: "// Made on 2000-01-01.\n", match: "2000-01-01" },
    { text: '"2000_01_01_dusk.wav"\n', match: "2000_01_01" },
    { text: "// Stamp 20000101.\n", match: "20000101" },
    { text: "// The bed of project 7.\n", match: "project 7" },
    { text: "// No bed of projects 3 to 9.\n", match: "projects 3" },
  ],
});

// Image clips have frame delays in milliseconds, file names, and one name per
// duration case with the message it gets.
export const IMAGES = freeze({
  extensions: ["gif", "jpeg", "jpg", "png", "webp"],
  formats: ["GIF", "JPEG", "JPEG", "PNG", "WebP"],
  delays: { gif: [40, 40, 60], png: [50, 100], webp: [30, 70, 100] },
  shortDelays: [0, 10, 40],
  shortSeconds: 0.24,
  files: {
    gif: "dog.gif",
    still: "1-.png",
    animated: "2-.webp",
    video: "3-.mp4",
  },
  kinds: {
    stillGif: { kind: "still", format: "GIF" },
    stillPng: { kind: "still", format: "PNG" },
    animatedWebp: { kind: "animated", format: "WebP" },
    video: { kind: "video", format: "video" },
  },
  still: { name: "3-1-mc-fill-5-logo.png", seconds: 5, shotWords: ["logo"] },
  animated: { name: "3-1-mc-fill-dog.webp", shotWords: ["dog"] },
  videoWithDuration: "4-1-mc-fill-3-serve.mp4",
  refused: [
    {
      name: "3-1-mc-fill-logo.gif",
      kind: "stillGif",
      problem: ["noDuration", "GIF", "3-1-mc-fill-5-logo.gif"],
    },
    {
      name: "3-1-mc-fill-5-dog.webp",
      kind: "animatedWebp",
      problem: [
        "durationOnPlaying",
        "an animated WebP",
        "5",
        "3-1-mc-fill-dog.webp",
      ],
    },
    {
      name: "4-1-mc-fill-3-serve.mp4",
      kind: "video",
      problem: ["durationOnPlaying", "a video", "3", "4-1-mc-fill-serve.mp4"],
    },
    {
      name: "3-1-mc-fill-2-5-logo.png",
      kind: "stillPng",
      problem: ["durationNotWhole", "PNG", "2.5", "3-1-mc-fill-3-logo.png"],
    },
    {
      name: "3-1-mc-fill-0-logo.png",
      kind: "stillPng",
      problem: ["durationNotWhole", "PNG", "0", "3-1-mc-fill-1-logo.png"],
    },
    {
      name: "3-1-mc-fill-05-logo.png",
      kind: "stillPng",
      problem: ["durationNotWhole", "PNG", "05", "3-1-mc-fill-5-logo.png"],
    },
  ],
  enumerated: ["clip 2.png", "clip 1.mov", "clip 3-last.png", "notes.txt"],
  sceneClips: {
    still: "1-1-mc-fill-5-b-roll.png",
    animated: "2-1-mc-fill-b-roll.webp",
  },
  checkedClips: {
    still: "7-1-mc-fill-5-b-roll.png",
    noDuration: "7-1-mc-fill-b-roll.png",
    animated: "8-1-mc-fill-b-roll.gif",
  },
});

/** Freeze `value` and everything inside it. */
function freeze(value) {
  if (value !== null && typeof value === "object" && !(value instanceof Date)) {
    for (const inner of Object.values(value)) {
      freeze(inner);
    }
    Object.freeze(value);
  }

  return value;
}

/** Return kebab-case text in PascalCase. */
function pascal(kebab) {
  return kebab
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join("");
}

/** Return kebab-case text in snake_case. */
function snake(kebab) {
  return kebab.replaceAll("-", "_");
}

export { KIT_SPEC, SECOND, STANDARD };
