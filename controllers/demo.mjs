// The steps of `ace-weaver new --demo`: placeholder media and a ready scene
// file. `ace-weaver new` copies the packages in first, so the media is encoded
// with the project's own `ffmpeg-static`.

import {
  assText,
  demoBackgroundArgs,
  demoBedArgs,
  demoClipArgs,
  encodeDemo,
} from "../adapters/ffmpeg.mjs";
import {
  copyFile,
  createText,
  makeFolder,
  makeTempFolder,
  remove,
  writeText,
} from "../adapters/file_system.mjs";
import { DEFAULT_FPS, DEMO_CLIP_SECONDS, DEMO_COLORS } from "../values.mjs";
import { DEMO_BACKGROUND, DEMO_BED, demoPlan } from "../core/demo.mjs";
import {
  isProject,
  readProjectUnchecked,
} from "../adapters/project/project.mjs";
import { jsonText } from "../adapters/json_file.mjs";
import { parseClipNameLoose } from "../core/clip_name.mjs";
import { publicPath, SIGN_OFF_FONT } from "../project_paths.mjs";
import { readAllowedValues } from "../adapters/project/allowed_values.mjs";
import { readShotTypes } from "../adapters/settings.mjs";
import { runCompositions } from "./compositions.mjs";
import path from "node:path";

// ASS Style of the Demo Clock: Centered, at (540, 75), 90 Pixels High. The
// clock sits in the 150 px top margin, which no tile covers.
const CLOCK_STYLE = "{\\an5\\pos(540,75)\\fs90}";

/** Return `n` as two digits. */
const pad = (n) => String(n).padStart(2, "0");

/**
 * Plan the demo of a new project: read the shot types, the template's allowed
 * values, and the frame rate of a project that already exists.
 */
export function planDemo({
  projectPath,
  sport,
  venue,
  settingsFile,
  templateDir,
  compositionDate,
}) {
  return demoPlan({
    catalog: readShotTypes(settingsFile),
    allowed: readAllowedValues(templateDir),
    fps: isProject(projectPath)
      ? readProjectUnchecked(projectPath).fps
      : DEFAULT_FPS,
    sport,
    venue,
    compositionDate,
  });
}

/**
 * Run every FFmpeg call in a temporary folder holding the ASS files and a copy
 * of the project's Space Grotesk, so the filter arguments carry no path that
 * would need filter escaping.
 */
export function writeDemo({ demoFfmpeg, demoPlan, encode, projectPath }) {
  const work = makeTempFolder("ace-weaver-demo-");
  const runOne = encode ?? ((args) => encodeDemo(demoFfmpeg, args, work));
  try {
    makeFolder(path.join(work, "fonts"));
    copyFile(
      publicPath(projectPath, SIGN_OFF_FONT),
      path.join(work, "fonts", path.basename(SIGN_OFF_FONT)),
    );
    demoPlan.names.forEach((name, i) => {
      const { layout, shotType } = parseClipNameLoose(name);
      writeText(
        path.join(work, `clip_${i + 1}.ass`),
        assText([
          {
            start: 0,
            end: DEMO_CLIP_SECONDS,
            text: `{\\fs600}${i + 1}\\N{\\fs120}${layout} ${shotType}`,
          },
        ]),
      );
      runOne(
        demoClipArgs({
          index: i + 1,
          color: DEMO_COLORS[i % DEMO_COLORS.length],
          output: publicPath(projectPath, "clips", name),
        }),
        { cwd: work },
      );
    });
    const { total_frames: frames } = demoPlan.timeline;
    const seconds = Math.ceil(frames / demoPlan.fps);
    writeText(
      path.join(work, "background.ass"),
      assText(
        Array.from({ length: seconds }, (_, s) => ({
          start: s,
          end: s + 1,
          text: `${CLOCK_STYLE}${Math.floor(s / 60)}:${pad(s % 60)}`,
        })),
      ),
    );
    runOne(
      demoBackgroundArgs({
        frames,
        fps: demoPlan.fps,
        output: publicPath(projectPath, DEMO_BACKGROUND),
      }),
      { cwd: work },
    );
    runOne(demoBedArgs({ output: publicPath(projectPath, DEMO_BED) }), {
      cwd: work,
    });
  } finally {
    remove(work);
  }
  createText(
    publicPath(projectPath, "scenes", "scenes.json"),
    jsonText(demoPlan.timeline),
  );
  runCompositions({ projectPath, dryRun: false });
}
