// Tests for `adapters/ffmpeg.mjs`
// Run in the `ace-weaver` folder: `node --test tests/adapters/test_ffmpeg.mjs`

import { AceWeaverError } from "../../errors.mjs";
import {
  assText,
  concatList,
  countFrames,
  demoBackgroundArgs,
  demoBedArgs,
  demoClipArgs,
  encodeDemo,
  extractLastFrame,
  ffmpegProcess,
  finishArgs,
  lastFrameArgs,
  loudnessMeasureArgs,
  loudnormFilter,
  measureLoudnessProcess,
  parseLoudnorm,
  parseProbe,
  parseRate,
  previewStitchArgs,
  probeClip,
  selfTestAudioArgs,
  selfTestBatchArgs,
  stitchFrames,
  stitchFramesArgs,
} from "../../adapters/ffmpeg.mjs";
import { clipFrames } from "../../core/timeline.mjs";
import {
  CLIPS,
  CONTENT,
  KEPT,
  MEDIA,
  PATHS,
  RENDER,
  SCRATCH,
  SECOND,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import { FFMPEG, REMOTION_CLI } from "../../project_paths.mjs";
import { FINISH_PASSES } from "../../core/batch.mjs";
import {
  FIXTURE,
  LIMIT,
  LONG_LIMIT,
  LONGEST_LIMIT,
  LOUDNESS,
  NEEDS_PACKAGES,
  PACKAGES,
  stemOf,
  tempDir,
  TEMPLATE_FFMPEG,
} from "../test-helpers/tools.mjs";
import { lastFrameName } from "../../core/clip_name.mjs";
import { spawnSync } from "node:child_process";
import { TEMPLATE_DIR } from "../../adapters/ace_weaver_paths.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FIXTURE_FONT_DIR = path.join(FIXTURE, "fonts");

// The folder's `remotion/` holds the template's packages, so it reads like a
// project.
const PACKAGES_PROJECT = path.dirname(TEMPLATE_DIR);

// What `probe` Asks `ffprobe` to Report for Every Stream
const PROBE_ENTRIES =
  "stream=codec_type,codec_name,width,height,nb_read_frames,sample_rate,channels,bits_per_raw_sample,duration";

/** Return the streams of `file`, as Remotion's `ffprobe` counts them. */
function probe(file) {
  const cli = path.join(path.dirname(TEMPLATE_DIR), REMOTION_CLI);
  const args = [
    cli,
    "ffprobe",
    "-v",
    "error",
    "-count_frames",
    "-show_entries",
    PROBE_ENTRIES,
    "-of",
    "json",
    file,
  ];
  const options = { cwd: TEMPLATE_DIR, encoding: "utf8" };

  return JSON.parse(spawnSync(process.execPath, args, options).stdout).streams;
}

test("the template's packages are installed", LIMIT, () => {
  assert.ok(
    PACKAGES,
    `Run \`npm ci --no-bin-links\` in ${TEMPLATE_DIR} first.`,
  );
});

describe("parseRate", () => {
  test("reads whole and fractional rates", LIMIT, () => {
    for (const { text, rate } of KEPT.goodRates) {
      assert.equal(parseRate(text), rate);
    }
  });
  test("refuses a zero, a missing, or a malformed rate", LIMIT, () => {
    for (const text of KEPT.badRates) {
      assert.throws(() => parseRate(text), AceWeaverError, String(text));
    }
  });
});

describe("parseProbe", () => {
  // The container's length differs from the stream's, so a test can tell which
  // one was read.
  const [{ seconds }] = KEPT.clipFrameCases.slice(2);
  const [{ text: rateText, rate }] = KEPT.goodRates;
  const json = (stream) =>
    JSON.stringify({
      streams: stream ? [stream] : [],
      format: { duration: String(seconds + 1) },
    });
  const clip = CLIPS.standard;
  test(
    "returns the video stream's length and rate, not the container's",
    LIMIT,
    () => {
      assert.deepEqual(
        parseProbe(
          json({ duration: String(seconds), r_frame_rate: rateText }),
          clip,
        ),
        { seconds, frameRate: rate },
      );
    },
  );
  test(
    "refuses output that isn't JSON, a clip with no video, and a zero length",
    LIMIT,
    () => {
      assert.throws(
        () => parseProbe(KEPT.notJson, clip),
        says(ERROR.noProbeJson(clip)),
      );
      assert.throws(
        () => parseProbe(json(null), clip),
        says(ERROR.noVideoStream(clip)),
      );
      assert.throws(
        () => parseProbe(json({ duration: "0", r_frame_rate: rateText }), clip),
        says(ERROR.noVideoLength(clip)),
      );
      assert.throws(
        () => parseProbe(json({ r_frame_rate: rateText }), clip),
        says(ERROR.noVideoLength(clip)),
      );
    },
  );
});

// Runs the real `ffmpeg` and `ffprobe` from the template's installed packages,
// so a broken install or a changed Remotion CLI fails here.
describe("probeClip", () => {
  const project = path.dirname(TEMPLATE_DIR);
  const { frames, fps, framesAtStandardFps } = KEPT.generatedClip;
  test(
    `measures a generated ${frames}-frame ${fps} fps clip`,
    { ...LONG_LIMIT, ...NEEDS_PACKAGES },
    () => {
      const clip = path.join(tempDir(), CLIPS.standard);
      const made = spawnSync(path.join(project, FFMPEG), [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        `testsrc=size=${KEPT.testPattern}:rate=${fps}`,
        "-frames:v",
        String(frames),
        "-pix_fmt",
        "yuv420p",
        clip,
      ]);
      assert.equal(made.status, 0, String(made.stderr));
      const { seconds, frameRate } = probeClip(project, clip);
      assert.equal(frameRate, fps);
      assert.equal(clipFrames(seconds, fps), frames);
      assert.equal(clipFrames(seconds, STANDARD.fps), framesAtStandardFps);
    },
  );
  test(
    "the template's ffmpeg has the adeclick and loudnorm filters",
    { ...LONG_LIMIT, ...NEEDS_PACKAGES },
    () => {
      const ffmpeg = path.join(project, FFMPEG);
      const args = ["-hide_banner", "-filters"];
      const { stdout: filters } = spawnSync(ffmpeg, args, { encoding: "utf8" });
      assert.match(filters, / adeclick /);
      assert.match(filters, / loudnorm /);
    },
  );
  test(
    "names the install command when the project's packages are missing",
    LIMIT,
    () => {
      assert.throws(
        () => probeClip(tempDir(), "a.mp4"),
        says(ERROR.packagesMissing),
      );
    },
  );
});

describe("lastFrameArgs", () => {
  test("reads the whole clip when told to", LIMIT, () => {
    assert.ok(!lastFrameArgs(CLIPS.standard, "x.png", true).includes("-sseof"));
  });
  test("seeks near the end and keeps the final decoded frame", LIMIT, () => {
    const png = `${stemOf(CLIPS.standard)}-last.png`;
    assert.deepEqual(lastFrameArgs(CLIPS.standard, png), [
      "-v",
      "error",
      "-sseof",
      "-0.1",
      "-i",
      CLIPS.standard,
      "-update",
      "1",
      "-y",
      png,
    ]);
  });
});

describe("demoClipArgs", () => {
  const ffmpeg = TEMPLATE_FFMPEG;
  const work = () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "fonts"));
    fs.copyFileSync(
      path.join(FIXTURE_FONT_DIR, "space-grotesk", "SpaceGrotesk[wght].ttf"),
      path.join(dir, "fonts", "SpaceGrotesk[wght].ttf"),
    );

    return dir;
  };

  test(
    "a clip is portrait 1080x1920, 150 frames at 30 fps, with a tone, in Space Grotesk",
    { ...LONGEST_LIMIT, ...NEEDS_PACKAGES },
    () => {
      const dir = work();
      fs.writeFileSync(
        path.join(dir, SCRATCH.subtitles),
        assText([{ start: 0, end: 5, text: "1" }]),
      );
      const out = path.join(dir, CLIPS.standard);
      const result = spawnSync(
        ffmpeg,
        [
          "-v",
          "verbose",
          ...demoClipArgs({ index: 1, color: "0x1f4e79", output: out }).slice(
            2,
          ),
        ],
        { cwd: dir, encoding: "utf8" },
      );
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stderr, /fontselect: \([^)]*\) -> SpaceGrotesk/);
      const [video, audio] = probe(out);
      assert.deepEqual(
        [video.width, video.height, video.nb_read_frames],
        [
          SPEC.FRAME_WIDTH,
          SPEC.FRAME_HEIGHT,
          String(SPEC.DEMO_CLIP_SECONDS * SPEC.DEMO_CLIP_FPS),
        ],
      );
      assert.equal(audio.codec_type, "audio");
    },
  );
});

describe("demoBedArgs", () => {
  const ffmpeg = TEMPLATE_FFMPEG;
  const work = () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "fonts"));
    fs.copyFileSync(
      path.join(FIXTURE_FONT_DIR, "space-grotesk", "SpaceGrotesk[wght].ttf"),
      path.join(dir, "fonts", "SpaceGrotesk[wght].ttf"),
    );

    return dir;
  };

  test(
    "the bed is 30 s of 24-bit stereo at 44.1 kHz",
    { ...LONGEST_LIMIT, ...NEEDS_PACKAGES },
    () => {
      const dir = work();
      const out = path.join(dir, SCRATCH.bed);
      assert.equal(
        spawnSync(ffmpeg, demoBedArgs({ output: out }), { cwd: dir }).status,
        0,
      );
      const [audio] = probe(out);
      assert.deepEqual(
        [
          audio.codec_name,
          audio.sample_rate,
          audio.channels,
          audio.bits_per_raw_sample,
          audio.duration,
        ],
        ["pcm_s24le", "44100", 2, "24", SPEC.DEMO_BED_SECONDS.toFixed(6)],
      );
    },
  );
});

describe("parseLoudnorm", () => {
  const json = JSON.stringify({ ...LOUDNESS, output_i: "-14.00" }, null, "\t");
  const report = `[Parsed_loudnorm_0 @ 0x0]\n${json}\n`;

  test(
    "reads the last JSON block FFmpeg prints, with FFmpeg's summary after it",
    LIMIT,
    () => {
      assert.deepEqual(parseLoudnorm(`noise {"a":1}\n${report}`), {
        ...LOUDNESS,
        output_i: "-14.00",
      });
      assert.deepEqual(
        parseLoudnorm(
          `${report}[out#0/null @ 0x0] audio:1KiB\nsize=N/A time=00:00:01.00\n`,
        ),
        { ...LOUDNESS, output_i: "-14.00" },
      );
    },
  );
  test(
    "a missing report, bad JSON, or a missing or non-number value gives null",
    LIMIT,
    () => {
      assert.equal(parseLoudnorm(""), null);
      assert.equal(parseLoudnorm("{ not json }"), null);
      const { input_thresh: _drop, ...lacking } = LOUDNESS;
      assert.equal(parseLoudnorm(JSON.stringify(lacking)), null);
      assert.equal(
        parseLoudnorm(JSON.stringify({ ...LOUDNESS, input_tp: "none" })),
        null,
      );
    },
  );
});

describe("loudnormFilter", () => {
  test(
    "the second pass feeds every measured value back, with linear=true",
    LIMIT,
    () => {
      assert.equal(
        loudnormFilter(LOUDNESS),
        "loudnorm=I=-14:LRA=11:TP=-2.5:measured_I=-21.80:measured_LRA=4.20:measured_TP=-6.10:measured_thresh=-32.00:offset=0.30:linear=true",
      );
    },
  );
});

describe("loudnessMeasureArgs", () => {
  test("the measuring pass prints JSON and writes no file", LIMIT, () => {
    const args = loudnessMeasureArgs(PATHS.absent);
    assert.ok(args.includes("loudnorm=I=-14:LRA=11:TP=-2.5:print_format=json"));
    assert.deepEqual(args.slice(-3), ["-f", "null", "-"]);
  });
});

describe("extractLastFrame", { ...NEEDS_PACKAGES }, () => {
  // Clip Whose Sound Runs 0.6 s Longer Than Its Picture
  const longSound = () => {
    const clip = path.join(tempDir(), CLIPS.standard);
    const made = spawnSync(TEMPLATE_FFMPEG, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=red:s=64x64:r=30:d=0.5",
      "-f",
      "lavfi",
      "-i",
      "sine=d=1.1",
      clip,
    ]);
    assert.equal(made.status, 0, String(made.stderr));

    return clip;
  };
  test(
    "finds the last picture of a clip whose sound runs longer",
    LIMIT,
    () => {
      const clip = longSound();
      const png = path.join(path.dirname(clip), lastFrameName(CLIPS.standard));
      fs.writeFileSync(png, CONTENT.standard);
      extractLastFrame(TEMPLATE_FFMPEG, clip, png);
      assert.equal(fs.readFileSync(png).subarray(1, 4).toString(), "PNG");
    },
  );
  test(
    "a clip without a picture is an error, and leaves no old PNG",
    LIMIT,
    () => {
      const clip = path.join(tempDir(), CLIPS.standard);
      spawnSync(TEMPLATE_FFMPEG, [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "sine=d=1",
        clip,
      ]);
      const png = path.join(path.dirname(clip), lastFrameName(CLIPS.standard));
      fs.writeFileSync(png, CONTENT.standard);
      assert.throws(
        () => extractLastFrame(TEMPLATE_FFMPEG, clip, png),
        AceWeaverError,
      );
      assert.ok(!fs.existsSync(png));
    },
  );
});

describe("selfTestAudioArgs", () => {
  test("writes 1 s of a tone as a WAV file", LIMIT, () => {
    const args = selfTestAudioArgs({ output: PATHS.target }).join(" ");
    assert.match(args, /sine=.* -t 1 -c:a pcm_s16le \/p$/);
  });
});

describe("finishArgs", () => {
  test(
    "the stitch takes the picture from the list and the sound from the WAV",
    LIMIT,
    () => {
      const args = finishArgs({
        pass: "stitch",
        input: PATHS.absent,
        audio: PATHS.root,
        output: PATHS.target,
      }).join(" ");
      assert.match(
        args,
        /-i absent -i \/r -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac/,
      );
    },
  );
  test(
    "every pass copies the video and encodes the audio to AAC at 48 kHz",
    LIMIT,
    () => {
      for (const pass of FINISH_PASSES) {
        const args = finishArgs({
          pass,
          input: PATHS.absent,
          output: PATHS.target,
          loudness: LOUDNESS,
        }).join(" ");
        assert.match(args, /-c:v copy .*-c:a aac -b:a 192k -ar 48000 \/p$/);
        assert.doesNotMatch(args, /-c:a copy/);
      }
    },
  );
  test(
    "stitch reads a concat list, normalize runs loudnorm, declick runs adeclick",
    LIMIT,
    () => {
      const args = (pass) =>
        finishArgs({
          pass,
          input: PATHS.absent,
          output: PATHS.target,
          loudness: LOUDNESS,
        });
      assert.ok(
        args("stitch")
          .join(" ")
          .includes(`-f concat -safe 0 -i ${PATHS.absent}`),
      );
      assert.ok(args("normalize").includes(loudnormFilter(LOUDNESS)));
      assert.ok(args("declick").includes("adeclick"));
    },
  );
});

describe("concatList", () => {
  test(
    "the concat list quotes each file, a single quote included",
    LIMIT,
    () => {
      assert.equal(
        concatList(["/a/b.mp4", "/a/it's.mp4"]),
        "file '/a/b.mp4'\nfile '/a/it'\\''s.mp4'\n",
      );
    },
  );
});

describe("measureLoudnessProcess", { ...NEEDS_PACKAGES }, () => {
  test("a silent file is measured, and passes through unchanged", LIMIT, () => {
    const file = path.join(tempDir(), SCRATCH.silence);
    const made = spawnSync(TEMPLATE_FFMPEG, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "anullsrc=r=48000",
      "-t",
      "1",
      file,
    ]);
    assert.equal(made.status, 0, String(made.stderr));
    const { stderr } = spawnSync(TEMPLATE_FFMPEG, loudnessMeasureArgs(file), {
      encoding: "utf8",
    });
    const report = parseLoudnorm(stderr);
    assert.equal(report?.input_i, "-inf");
    assert.equal(loudnormFilter(report), "anull");
  });
  test("measures a file with the project's own FFmpeg", LONG_LIMIT, () => {
    const project = PACKAGES_PROJECT;
    const file = path.join(tempDir(), SCRATCH.tone);
    spawnSync(TEMPLATE_FFMPEG, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "sine=d=2",
      file,
    ]);
    assert.ok(
      Number.isFinite(Number(measureLoudnessProcess(project, file).input_i)),
    );
    assert.equal(measureLoudnessProcess(project, PATHS.absent), null);
  });
});

describe("selfTestBatchArgs", () => {
  test("makes 1 s of black at the frame rate, with a tone", LIMIT, () => {
    const args = selfTestBatchArgs({
      fps: SECOND.fps,
      output: PATHS.target,
    }).join(" ");
    const size = `${SPEC.FRAME_WIDTH}x${SPEC.FRAME_HEIGHT}`;
    assert.match(args, new RegExp(`color=black:s=${size}:r=${SECOND.fps}`));
    assert.match(args, /-t 1 .* \/p$/);
  });
  test(
    "gives each file its exact length when the lengths are known",
    LIMIT,
    () => {
      assert.equal(
        concatList(["/a.mp4", "/b.mp4"], [10, 0.5]),
        "file '/a.mp4'\nduration 10\nfile '/b.mp4'\nduration 0.5\n",
      );
    },
  );
});

describe("demoBackgroundArgs", () => {
  test("writes the given frames at the rate, with the timecode", LIMIT, () => {
    const args = demoBackgroundArgs({
      fps: SECOND.fps,
      frames: RENDER.frames,
      output: PATHS.target,
    });
    assert.equal(args[args.indexOf("-frames:v") + 1], String(RENDER.frames));
    assert.ok(args.includes("subtitles=background.ass:fontsdir=fonts"));
  });
});

describe("assText", () => {
  test(
    "writes one dialogue line per cue, in Space Grotesk Light",
    LIMIT,
    () => {
      const text = assText([
        { start: 0, end: 5, text: "1" },
        { start: 5, end: 61.5, text: "2" },
      ]);
      assert.match(text, /Space Grotesk Light/);
      assert.equal(text.match(/^Dialogue:/gm).length, 2);
      assert.match(text, /0:01:01\.50/);
    },
  );
});

describe("ffmpegProcess", { ...NEEDS_PACKAGES }, () => {
  test(
    "runs the project's FFmpeg and writes its errors to the log",
    LONG_LIMIT,
    () => {
      const project = PACKAGES_PROJECT;
      const logFile = path.join(tempDir(), SCRATCH.log);
      assert.equal(
        ffmpegProcess({ projectPath: project, logFile, args: ["-version"] }),
        0,
      );
      assert.notEqual(
        ffmpegProcess({
          projectPath: project,
          logFile,
          args: ["-i", PATHS.absent],
        }),
        0,
      );
      assert.match(fs.readFileSync(logFile, "utf8"), /absent/);
    },
  );
});

describe("encodeDemo", { ...NEEDS_PACKAGES }, () => {
  test("writes the file, and names it when FFmpeg fails", LONG_LIMIT, () => {
    const folder = tempDir();
    encodeDemo(TEMPLATE_FFMPEG, demoBedArgs({ output: SCRATCH.bed }), folder);
    assert.ok(fs.existsSync(path.join(folder, "bed.wav")));
    assert.throws(
      () =>
        encodeDemo(TEMPLATE_FFMPEG, ["-i", PATHS.absent, "out.wav"], folder),
      AceWeaverError,
    );
  });
});

describe("countFrames", { ...NEEDS_PACKAGES }, () => {
  test(
    "counts the frames with the project's ffprobe, or returns null",
    LONG_LIMIT,
    () => {
      const project = PACKAGES_PROJECT;
      const clip = path.join(tempDir(), CLIPS.standard);
      spawnSync(TEMPLATE_FFMPEG, [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=s=64x64:r=30:d=1",
        clip,
      ]);
      assert.equal(countFrames(project, clip), 30);
      assert.equal(countFrames(project, PATHS.absent), null);
    },
  );
});

describe("stitchFramesArgs", () => {
  test(
    "reads the numbered frames at the rate and writes yuv420p",
    LIMIT,
    () => {
      const args = stitchFramesArgs({
        folder: MEDIA.framesFolder,
        fps: SPEC.BACKGROUND_FPS,
        output: MEDIA.output,
      });
      assert.ok(args.includes(path.join(MEDIA.framesFolder, "frame_%04d.png")));
      assert.deepEqual(
        args.slice(args.indexOf("-framerate"), args.indexOf("-framerate") + 2),
        ["-framerate", String(SPEC.BACKGROUND_FPS)],
      );
      assert.ok(args.includes("yuv420p"));
      assert.equal(args.at(-1), MEDIA.output);
    },
  );
});

describe("stitchFrames", () => {
  test("a failed stitch is an error naming the output", LIMIT, () => {
    const project = tempDir();
    const ffmpeg = path.join(project, FFMPEG);
    fs.mkdirSync(path.dirname(ffmpeg), { recursive: true });
    fs.writeFileSync(ffmpeg, "#!/bin/sh\nexit 1\n");
    fs.chmodSync(ffmpeg, 0o755);
    assert.throws(
      () => stitchFrames(project, ["-y", MEDIA.output]),
      AceWeaverError,
    );
  });
});

describe("previewStitchArgs", () => {
  test(
    "joins the listed batches by copying them, with no second input",
    LIMIT,
    () => {
      const args = previewStitchArgs({
        input: "list.txt",
        output: MEDIA.output,
      });
      assert.equal(args.filter((a) => a === "-i").length, 1);
      assert.deepEqual(args.slice(args.indexOf("-c"), args.indexOf("-c") + 2), [
        "-c",
        "copy",
      ]);
      assert.equal(args.at(-1), MEDIA.output);
    },
  );
});
