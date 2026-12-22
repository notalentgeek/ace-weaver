// This file holds the fixed numbers and settings `ace-weaver` uses, one named
// export each. The tests keep their own copy as `SPEC` in
// `tests/test-helpers/fixture_values.mjs`, so a value mistyped in either file
// fails a test. A value that differs per machine belongs in `settings.json`
// instead.

// ------------------------------------------------------------
// Audio of the Deliverable
// ------------------------------------------------------------

export const AUDIO_BITRATE = "192k";
export const LOUDNESS_TARGET_LUFS = -14;

// The deliverable's ceiling is -1.5 dBTP, and the limiter aims 1 dB lower. This
// is because `loudnorm` limits the PCM signal, but the AAC encode after it adds
// inter-sample peaks, and `adeclick` adds a little more. In one measured
// render, the encode raised -1.5 to -1.0, and the declicked file reached -0.8.
// At -2.5, both files stayed at or under -1.9 dBTP, and the integrated loudness
// didn't move.
export const TRUE_PEAK_LIMIT_DBTP = -2.5;

// ------------------------------------------------------------
// Demo Media
// ------------------------------------------------------------

export const DEMO_BACKGROUND_COLOR = "0x202020";
export const DEMO_BED_SECONDS = 30;

// A3, C4, and E4: An A-Minor Triad
export const DEMO_CHORD_HZ = Object.freeze([220, 261.63, 329.63]);

export const DEMO_CLIP_FPS = 30;
export const DEMO_CLIP_SECONDS = 5;

// The hues are dark and distinct, so neighboring tiles read as different clips.
export const DEMO_COLORS = Object.freeze([
  "0x1f4e79",
  "0x7a2e2e",
  "0x2e6b3a",
  "0x6b4e1f",
  "0x4b2e6b",
]);

// ------------------------------------------------------------
// Frame Rate and Length
// ------------------------------------------------------------

export const DEFAULT_FPS = 30;

// Longest Deliverable, and Where the Warning Band Starts
export const DELIVERABLE_CEILING_SECONDS = 180;
export const DELIVERABLE_WARNING_SECONDS = 170;

// The Kit refuses anything below its own `MIN_FPS` in `ProjectKit.tsx`.
export const MIN_FPS = 30;

export const SIGN_OFF_SECONDS = 3;

// ------------------------------------------------------------
// Frame Size, Portrait 9:16
// ------------------------------------------------------------

export const FRAME_WIDTH = 1080;
export const FRAME_HEIGHT = 1920;

// ------------------------------------------------------------
// Limits of the Render's systemd Unit
// ------------------------------------------------------------

// Other work goes first, but only while something else needs the CPU.
export const CPU_WEIGHT = 20;

// The unit slows down at `MEMORY_HIGH` instead of pushing the whole machine
// into memory pressure, and `MEMORY_MAX` is the hard stop.
export const MEMORY_HIGH = "3400M";
export const MEMORY_MAX = "5G";

export const OFFTHREAD_CACHE_BYTES = 134217728;

// ------------------------------------------------------------
// Render Batches
// ------------------------------------------------------------

// A batch lasts ten seconds, so a person can turn its number into a timecode
// without a calculator.
export const BATCH_SECONDS = 10;

export const BATCH_SECONDS_PER_FRAME = 10;

// An outside program is stopped after its limit. The three limits cover one
// check of the code, one pass of the finish step, and one short job such as
// measuring a clip.
export const CHECK_TIMEOUT_SECONDS = 600;
export const FINISH_TIMEOUT_SECONDS = 1800;
export const PROGRAM_TIMEOUT_SECONDS = 300;

export const FINISH_RETRIES = 3;

// The first batch starts with a cold cache, so it runs long.
export const FIRST_BATCH_EXTRA_SECONDS = 600;

export const FRAME_TIMEOUT_SECONDS = 120;

// Black frames compress to almost nothing, so a smaller file gets a warning.
export const MIN_BYTES_PER_FRAME = 900;

export const RENDER_CONCURRENCY = 1;
export const RENDER_RETRIES = 3;
export const RENDER_TRIES = 3;
export const STOP_WAIT_SECONDS = 60;

// Remotion writes temporary files for every frame of a batch. The largest
// measured batch, with two four-tile scenes, wrote 6.2 GB for 300 frames, which
// is about 21 MB a frame. The rest is room for a heavier batch, because a full
// disk fails every retry.
export const TEMP_BYTES_PER_FRAME = 27000000;
