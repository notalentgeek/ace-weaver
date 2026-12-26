// This file decides whether a render may start. A file without a fallback stops
// the launch. A file with one starts the render with the fallback, passed to
// the Kit as `missing`, and a person is asked whether to stop it. The rules per
// file are listed in `data/project_files.json`.

import { batchFrameCount } from "./batch.mjs";
import { filesNamedBy, placeholderScenes } from "./project_check.mjs";
import { FIX, PROBLEM, WARNING } from "../log_strings.mjs";
import {
  inPublic,
  KIT_VALUES_FILE,
  PACKAGES_FOLDER,
} from "../project_paths.mjs";
import { lastFramePath } from "./clip_name.mjs";
import { splitName } from "../helpers/file_name.mjs";
import { TEMP_BYTES_PER_FRAME } from "../values.mjs";
import path from "node:path";

// ------------------------------------------------------------
// Whether a Render May Start
// ------------------------------------------------------------

/**
 * Check a project before a render, from plain values. `present` holds the
 * needed files that exist.
 *
 * The result has three parts. `refusals` holds the problems that stop the
 * launch, each as `{ place, problem, fix }`. `missing` holds each file that
 * starts with a fallback, as `{ path, fallback, fix }`. `extract` says whether
 * any `-last.png` is missing. `ace-weaver render` prints the refusals with
 * `refusalLines()`, and `ace-weaver render check` lists both kinds.
 * An image clip, by its extension in `imageExtensions`, needs none, because it
 * shows for the tile's whole time on screen.
 */
export function launchCheck({
  allowNull,
  hasPackages,
  imageExtensions = [],
  kit,
  present,
  scenes,
  symlinks,
}) {
  const refusals = [];
  const missing = [];
  if (!hasPackages) {
    refusals.push({
      place: `${PACKAGES_FOLDER}/`,
      problem: PROBLEM.missing,
      fix: FIX.installPackages,
    });
  }
  for (const { scenePath, timeline } of scenes) {
    for (const key of ["background", "bed"]) {
      const file = timeline[key];
      if (file === null && !allowNull) {
        refusals.push({
          place: inPublic(scenePath),
          problem: PROBLEM.noMedia(key),
          fix: FIX.setMedia(key),
        });
      } else if (
        typeof file === "string" &&
        !present.has(file) &&
        !missing.some((m) => m.path === file)
      ) {
        missing.push({
          path: file,
          fallback: key === "bed" ? PROBLEM.playsSilence : PROBLEM.showsBlack,
          fix: FIX.renderMedia(key, path.dirname(file)),
        });
      }
    }
  }
  for (const { scenePath, timeline } of allowNull ? [] : scenes) {
    for (const scene of placeholderScenes(timeline)) {
      refusals.push({
        place: inPublic(scenePath),
        problem: PROBLEM.hasPlaceholder(scene),
        fix: FIX.arrangeScenes,
      });
    }
  }
  const clips = clipsOf(scenes);
  for (const clip of clips) {
    if (!present.has(clip)) {
      refusals.push({
        place: inPublic(clip),
        problem: PROBLEM.clipMissing,
        fix: FIX.runScenesOrFixPath,
      });
    }
  }
  if (kit === null) {
    refusals.push({
      place: KIT_VALUES_FILE,
      problem: PROBLEM.missing,
      fix: FIX.copyFromTemplate,
    });
  } else {
    missing.push(...missingSignOffAndFonts(kit, present));
  }
  for (const link of symlinks) {
    refusals.push({
      place: inPublic(link),
      problem: PROBLEM.symlink,
      fix: FIX.replaceSymlink,
    });
  }

  return {
    refusals,
    missing,
    extract: videoClips(clips, imageExtensions).some(
      (clip) => present.has(clip) && !present.has(lastFramePath(clip)),
    ),
  };
}

/** Return the missing fonts and monogram, each with its fallback. */
function missingSignOffAndFonts(kit, present) {
  const missing = [];
  if (
    typeof kit.MONOGRAM_PATH === "string" &&
    !present.has(kit.MONOGRAM_PATH)
  ) {
    missing.push({
      path: kit.MONOGRAM_PATH,
      fallback: PROBLEM.monogramLeftOut,
      fix: FIX.runNewForMonogram,
    });
  }
  if (
    typeof kit.SIGN_OFF_FONT_PATH === "string" &&
    !present.has(kit.SIGN_OFF_FONT_PATH)
  ) {
    missing.push({
      path: kit.SIGN_OFF_FONT_PATH,
      fallback: PROBLEM.defaultSignOffFont,
      fix: FIX.runNewForFonts,
    });
  }
  for (const { path: font } of kit.TITLE_FONTS ?? []) {
    if (typeof font === "string" && !present.has(font)) {
      missing.push({
        path: font,
        fallback: PROBLEM.fontLeftOut,
        fix: FIX.runNewForFonts,
      });
    }
  }

  return missing;
}

// ------------------------------------------------------------
// Files a Render Reads
// ------------------------------------------------------------

/**
 * Return every file a render reads, relative to `public/`, the last frames of
 * the video clips included. An image clip, by its extension in
 * `imageExtensions`, has no last frame.
 */
export function filesNeeded(scenes, kit, imageExtensions = []) {
  const clips = clipsOf(scenes);
  const media = scenes.flatMap(({ timeline }) => filesNamedBy(timeline).media);
  const signOffAndTitle = [
    kit?.MONOGRAM_PATH,
    kit?.SIGN_OFF_FONT_PATH,
    ...(kit?.TITLE_FONTS ?? []).map((font) => font.path),
  ].filter((file) => typeof file === "string");

  return [
    ...clips,
    ...videoClips(clips, imageExtensions).map(lastFramePath),
    ...media,
    ...signOffAndTitle,
  ];
}

// Return the clips whose extension isn't an image's.
function videoClips(clips, imageExtensions) {
  return clips.filter(
    (clip) => !imageExtensions.includes(splitName(clip).extension),
  );
}

function clipsOf(scenes) {
  return [
    ...new Set(scenes.flatMap(({ timeline }) => filesNamedBy(timeline).clips)),
  ];
}

// ------------------------------------------------------------
// Warnings
// ------------------------------------------------------------

/**
 * Return the warning for a disk with less room than one batch's temporary files
 * can take, or `null`. `free` is the bytes left where `folder` sits. The files
 * are deleted after each batch, so the room for one is enough.
 */
export function diskWarning({ folder, fps, free }) {
  const needed = batchFrameCount(fps) * TEMP_BYTES_PER_FRAME;

  return free < needed ? WARNING.lowDisk(free, needed, folder) : null;
}

/** Return the lines that name each missing file and its fallback. */
export function fallbackLines(missing) {
  return missing.map(({ fallback, path: file }) =>
    WARNING.shown(WARNING.fallback(inPublic(file), fallback)),
  );
}

/** Return one sentence per refusal of `launchCheck()`, with its fix. */
export function refusalLines(refusals) {
  return refusals.map(
    ({ fix, place, problem }) =>
      `${PROBLEM.atPlaceLine(place, problem)} ${fix}`,
  );
}
