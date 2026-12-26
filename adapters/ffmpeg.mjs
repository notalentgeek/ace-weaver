// Talks to FFmpeg and `ffprobe`: the option lists, the output they print, and
// the calls. Both programs come from the project's own packages, so a project
// measures and finishes with the versions its `package-lock.json` pins.

import { AceWeaverError } from "../errors.mjs";
import {
  AUDIO_BITRATE,
  DEMO_BACKGROUND_COLOR,
  DEMO_BED_SECONDS,
  DEMO_CHORD_HZ,
  DEMO_CLIP_FPS,
  DEMO_CLIP_SECONDS,
  FINISH_TIMEOUT_SECONDS,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  LOUDNESS_TARGET_LUFS,
  PROGRAM_TIMEOUT_SECONDS,
  TRUE_PEAK_LIMIT_DBTP,
} from "../values.mjs";
import { ERROR, PROBLEM } from "../log_strings.mjs";
import { FFMPEG, REMOTION_CLI } from "../project_paths.mjs";
import { runProgram } from "./program.mjs";
import fs from "node:fs";
import path from "node:path";

// ------------------------------------------------------------
// Probing Clips
// ------------------------------------------------------------

/**
 * Measure one clip with the project's Remotion `ffprobe`.
 *
 * Starts Node once per clip, about 1.4 s each. Stops with the install command
 * when the project's packages are missing.
 */
export function probeClip(projectPath, clipPath) {
  const cli = path.join(projectPath, REMOTION_CLI);
  if (!fs.existsSync(cli)) {
    throw new AceWeaverError(
      ERROR.packagesMissing(cli, path.join(projectPath, "remotion")),
    );
  }
  const result = runProgram(
    process.execPath,
    [
      cli,
      "ffprobe",
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=duration,r_frame_rate",
      "-of",
      "json",
      clipPath,
    ],
    {
      cwd: path.join(projectPath, "remotion"),
      timeoutSeconds: PROGRAM_TIMEOUT_SECONDS,
    },
  );
  if (result.status !== 0) {
    throw new AceWeaverError(ERROR.probeFailed(clipPath, result.reason));
  }

  return parseProbe(result.stdout, clipPath);
}

/**
 * Read the first video stream's length and frame rate from `ffprobe`'s JSON.
 *
 * The video stream's duration is used, not the container's, because an audio
 * track can run longer than the picture.
 */
export function parseProbe(jsonText, clipPath) {
  let stream;
  try {
    stream = JSON.parse(jsonText).streams?.[0];
  } catch {
    throw new AceWeaverError(ERROR.noProbeJson(clipPath));
  }
  if (!stream) {
    throw new AceWeaverError(ERROR.noVideoStream(clipPath));
  }
  const seconds = Number(stream.duration);
  if (!(seconds > 0)) {
    throw new AceWeaverError(ERROR.noVideoLength(clipPath));
  }

  return { seconds, frameRate: parseRate(stream.r_frame_rate) };
}

/** Turn an `ffprobe` rate such as `30000/1001` into a number. */
export function parseRate(text) {
  const match = /^(\d+)\/(\d+)$/.exec(text ?? "");
  if (!match || Number(match[2]) === 0 || Number(match[1]) === 0) {
    throw new AceWeaverError(ERROR.badProbeRate(text));
  }

  return Number(match[1]) / Number(match[2]);
}

/** Count the video frames in a file with the project's `ffprobe`, or `null`. */
export function countFrames(projectPath, file) {
  const result = runProgram(
    process.execPath,
    [
      path.join(projectPath, REMOTION_CLI),
      "ffprobe",
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-count_packets",
      "-show_entries",
      "stream=nb_read_packets",
      "-of",
      "csv=p=0",
      file,
    ],
    {
      cwd: path.join(projectPath, "remotion"),
      timeoutSeconds: PROGRAM_TIMEOUT_SECONDS,
    },
  );
  const frames = Number(result.stdout.trim());

  return result.status === 0 && Number.isInteger(frames) ? frames : null;
}

// ------------------------------------------------------------
// Last Frame
// ------------------------------------------------------------

/**
 * Write one clip's last frame to `png`, or raise `AceWeaverError` with FFmpeg's
 * reason. The old PNG goes first, so a failed run never leaves one from an
 * earlier version of the clip.
 *
 * FFmpeg reports success even when it wrote nothing. That happens when a clip's
 * sound runs longer than its picture, because the end of the file then holds no
 * picture. The whole clip is read in that case, which takes longer.
 */
export function extractLastFrame(ffmpeg, clip, png) {
  fs.rmSync(png, { force: true });
  for (const wholeClip of [false, true]) {
    const result = runProgram(ffmpeg, lastFrameArgs(clip, png, wholeClip), {
      timeoutSeconds: PROGRAM_TIMEOUT_SECONDS,
    });
    if (result.status !== 0) {
      throw new AceWeaverError(ERROR.ffmpegFailed(clip, result.reason));
    }
    if (fs.existsSync(png)) {
      return;
    }
  }

  throw new AceWeaverError(ERROR.ffmpegFailed(clip, PROBLEM.noOutput));
}

/**
 * Return FFmpeg's arguments for one clip's last frame. `-sseof -0.1` seeks to
 * 0.1 s before the end, and `-update 1` keeps overwriting one image, so the
 * file left behind is the final decoded frame. `wholeClip` leaves the seek out.
 *
 * No `-frames:v 1`: with it, FFmpeg stops after the first frame past the seek
 * point, which at 30 fps is about three frames before the end.
 */
export function lastFrameArgs(clip, png, wholeClip = false) {
  return [
    "-v",
    "error",
    ...(wholeClip ? [] : ["-sseof", "-0.1"]),
    "-i",
    clip,
    "-update",
    "1",
    "-y",
    png,
  ];
}

// ------------------------------------------------------------
// Background Frames
// ------------------------------------------------------------

/**
 * Return FFmpeg's arguments that stitch the numbered PNG frames a sketch wrote
 * into an mp4 at `fps`. `yuv420p` keeps the file playable everywhere.
 */
export function stitchFramesArgs({ folder, fps, output }) {
  return [
    "-v",
    "error",
    "-y",
    "-framerate",
    String(fps),
    "-start_number",
    "1",
    "-i",
    path.join(folder, "frame_%04d.png"),
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(fps),
    output,
  ];
}

/** Stitch a sketch's frames with the project's FFmpeg, or throw. */
export function stitchFrames(projectPath, args) {
  const result = runProgram(path.join(projectPath, FFMPEG), args, {
    timeoutSeconds: FINISH_TIMEOUT_SECONDS,
  });
  if (result.status !== 0) {
    throw new AceWeaverError(ERROR.ffmpegFailed(args.at(-1), result.reason));
  }
}

// ------------------------------------------------------------
// Finish Passes
// ------------------------------------------------------------

const AUDIO_OUT_ARGS = ["-c:a", "aac", "-b:a", AUDIO_BITRATE, "-ar", "48000"];
const LOUDNORM = [
  `loudnorm=I=${LOUDNESS_TARGET_LUFS}`,
  "LRA=11",
  `TP=${TRUE_PEAK_LIMIT_DBTP}`,
].join(":");

// The second pass takes back these keys of `loudnorm`'s JSON report.
const LOUDNORM_MEASURED = Object.freeze({
  measured_I: "input_i",
  measured_LRA: "input_lra",
  measured_TP: "input_tp",
  measured_thresh: "input_thresh",
  offset: "target_offset",
});

/**
 * Return the FFmpeg arguments for one pass, writing `output`. The stitch joins
 * the picture of the batches, listed in `input`, and takes the sound from
 * `audio`, rendered in one piece. The sound of the batches isn't used, because
 * each one ends in a few milliseconds of silence, which would leave a gap and a
 * click at every seam and delay the sound a little more at each one.
 */
export function finishArgs({ audio, input, loudness, output, pass }) {
  if (pass === "stitch") {
    return [
      "-v",
      "error",
      "-y",
      "-nostdin",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      input,
      "-i",
      audio,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "copy",
      ...AUDIO_OUT_ARGS,
      output,
    ];
  }
  const filter = pass === "normalize" ? loudnormFilter(loudness) : "adeclick";

  return [
    "-v",
    "error",
    "-y",
    "-nostdin",
    "-i",
    input,
    "-c:v",
    "copy",
    "-af",
    filter,
    ...AUDIO_OUT_ARGS,
    output,
  ];
}

/**
 * Return the FFmpeg arguments that join the preview batches, listed in
 * `input`, into `output`. A preview has no sound rendered in one piece, unlike
 * a deliverable, so the batches are copied as they are, picture and sound.
 * The small gap at each seam doesn't matter, because a preview checks the
 * crops, not the sound.
 */
export function previewStitchArgs({ input, output }) {
  return [
    "-v",
    "error",
    "-y",
    "-nostdin",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    input,
    "-c",
    "copy",
    output,
  ];
}

/**
 * Return the text of an FFmpeg concat list naming `files` in order. With
 * `seconds`, each file gets its exact length, so the next one starts there
 * and not after the longer sound of the file before.
 */
export function concatList(files, seconds = []) {
  return files
    .map((file, i) => {
      const quoted = file.replaceAll("'", "'\\''");
      const length = seconds[i] === undefined ? "" : `duration ${seconds[i]}\n`;

      return `file '${quoted}'\n${length}`;
    })
    .join("");
}

/**
 * Return FFmpeg's arguments for the self-test's sound: 1 s of a tone, as the
 * WAV file Remotion writes for a whole video.
 */
export function selfTestAudioArgs({ output }) {
  return [
    "-v",
    "error",
    "-y",
    "-nostdin",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:sample_rate=48000",
    "-t",
    "1",
    "-c:a",
    "pcm_s16le",
    output,
  ];
}

/**
 * Return FFmpeg's arguments for `loudnorm`'s measuring pass, which writes no
 * file.
 */
export function loudnessMeasureArgs(input) {
  return [
    "-hide_banner",
    "-nostdin",
    "-i",
    input,
    "-vn",
    "-af",
    `${LOUDNORM}:print_format=json`,
    "-f",
    "null",
    "-",
  ];
}

/** Measure a file's loudness with the project's FFmpeg, or return `null`. */
export function measureLoudnessProcess(projectPath, input) {
  const result = runProgram(
    path.join(projectPath, FFMPEG),
    loudnessMeasureArgs(input),
    { maxBuffer: 64 * 1024 * 1024, timeoutSeconds: FINISH_TIMEOUT_SECONDS },
  );

  return result.status === 0 ? parseLoudnorm(result.stderr) : null;
}

/**
 * Read `loudnorm`'s JSON report from FFmpeg's standard error. Returns `null`
 * when the report is missing or lacks a key. The report of a silent file is
 * kept, although its loudness is `-inf`.
 */
export function parseLoudnorm(stderr) {
  // FFmpeg prints its closing summary after the report, so the report is the
  // last `{...}` block, not the end of the text.
  const match = [...(stderr ?? "").matchAll(/\{[^{}]*\}/g)].at(-1);
  if (match === undefined) {
    return null;
  }
  let report;
  try {
    report = JSON.parse(match[0]);
  } catch {
    return null;
  }

  if (isSilent(report)) {
    return report;
  }

  return Object.values(LOUDNORM_MEASURED).every(
    (key) =>
      typeof report[key] === "string" && Number.isFinite(Number(report[key])),
  )
    ? report
    : null;
}

/**
 * Return the second `loudnorm` pass: the measured values fed back, with
 * `linear=true`, so the whole file moves by one gain and lands on the target.
 * One pass only estimates; it left one measured bed at -15.2 LUFS. A silent
 * file has no loudness to move, so its sound passes through unchanged.
 */
export function loudnormFilter(report) {
  if (isSilent(report)) {
    return "anull";
  }
  const measured = Object.entries(LOUDNORM_MEASURED)
    .map(([option, key]) => `${option}=${report[key]}`)
    .join(":");

  return `${LOUDNORM}:${measured}:linear=true`;
}

// FFmpeg measures a file without any sound at minus infinity.
function isSilent(report) {
  return report.input_i === "-inf";
}

/**
 * Return FFmpeg's arguments for the self-test batch: 1 s of black and a tone.
 */
export function selfTestBatchArgs({ fps, output }) {
  return [
    "-v",
    "error",
    "-y",
    "-nostdin",
    "-f",
    "lavfi",
    "-i",
    `color=black:s=${FRAME_WIDTH}x${FRAME_HEIGHT}:r=${fps}`,
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:sample_rate=48000",
    "-t",
    "1",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    ...AUDIO_OUT_ARGS,
    output,
  ];
}

/**
 * Run FFmpeg from the project's `ffmpeg-static`, appending its errors to the
 * log.
 */
export function ffmpegProcess({ args, logFile, projectPath }) {
  const log = fs.openSync(logFile, "a");
  try {
    return runProgram(path.join(projectPath, FFMPEG), args, {
      stdio: ["ignore", log, log],
      timeoutSeconds: FINISH_TIMEOUT_SECONDS,
    }).status;
  } finally {
    fs.closeSync(log);
  }
}

// ------------------------------------------------------------
// Demo Media
// ------------------------------------------------------------

// Size of Every Demo Picture, in FFmpeg's `WxH` Form
const FRAME_SIZE = `${FRAME_WIDTH}x${FRAME_HEIGHT}`;

/** Make one demo file with FFmpeg, run inside `folder`. */
export function encodeDemo(ffmpeg, args, folder) {
  const result = runProgram(ffmpeg, args, {
    cwd: folder,
    timeoutSeconds: PROGRAM_TIMEOUT_SECONDS,
  });
  if (result.status !== 0) {
    throw new AceWeaverError(ERROR.ffmpegFailed(args.at(-1), result.reason));
  }
}

/** Return FFmpeg's arguments for one numbered, toned placeholder clip. */
export function demoClipArgs({ color, index, output }) {
  return [
    "-v",
    "error",
    "-n",
    "-f",
    "lavfi",
    "-i",
    `color=c=${color}:s=${FRAME_SIZE}:r=${DEMO_CLIP_FPS}:d=${DEMO_CLIP_SECONDS}`,
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=440:sample_rate=48000:duration=${DEMO_CLIP_SECONDS}`,
    "-vf",
    `subtitles=clip_${index}.ass:fontsdir=fonts`,
    "-af",
    "volume=0.5",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    output,
  ];
}

/** Return FFmpeg's arguments for the silent, timecoded background. */
export function demoBackgroundArgs({ fps, frames, output }) {
  return [
    "-v",
    "error",
    "-n",
    "-f",
    "lavfi",
    "-i",
    `color=c=${DEMO_BACKGROUND_COLOR}:s=${FRAME_SIZE}:r=${fps}`,
    "-vf",
    "subtitles=background.ass:fontsdir=fonts",
    "-frames:v",
    String(frames),
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    output,
  ];
}

/** Return FFmpeg's arguments for the 30 s A-minor bed, 44.1 kHz, 24-bit. */
export function demoBedArgs({ output }) {
  const inputs = DEMO_CHORD_HZ.flatMap((hz) => [
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=${hz}:sample_rate=44100:duration=${DEMO_BED_SECONDS}`,
  ]);

  return [
    "-v",
    "error",
    "-n",
    ...inputs,
    "-filter_complex",
    `amix=inputs=${DEMO_CHORD_HZ.length},volume=0.6,pan=stereo|c0=c0|c1=c0`,
    "-ar",
    "44100",
    "-c:a",
    "pcm_s24le",
    output,
  ];
}

/**
 * Return an ASS subtitle file showing each event's lines in Space Grotesk,
 * centered. The bundled FFmpeg has libass but no `drawtext`, so text reaches
 * the picture through the `subtitles` filter.
 */
export function assText(events) {
  const header = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${FRAME_WIDTH}`,
    `PlayResY: ${FRAME_HEIGHT}`,
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BorderStyle, Outline, Shadow, Alignment, Bold",

    // libass ignores the variable weight axis and sees only the default
    // instance, named Space Grotesk Light. Any other name, or Bold set, falls
    // back to a host font, which the demo must not depend on.
    "Style: Default,Space Grotesk Light,140,&H00FFFFFF,&H00000000,1,6,0,5,0",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Text",
  ];
  const lines = events.map(
    ({ end, start, text }) =>
      `Dialogue: 0,${assTime(start)},${assTime(end)},Default,${text}`,
  );

  return `${[...header, ...lines].join("\n")}\n`;
}

// ASS times are `H:MM:SS.cc`.
function assTime(seconds) {
  const cs = Math.round(seconds * 100);
  const pad = (n) => String(n).padStart(2, "0");

  const hours = Math.floor(cs / 360000);
  const minutes = pad(Math.floor(cs / 6000) % 60);
  const secs = pad(Math.floor(cs / 100) % 60);

  return `${hours}:${minutes}:${secs}.${pad(cs % 100)}`;
}
