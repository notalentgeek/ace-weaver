// This file decides whether a render may start. A file without a fallback stops
// the launch. A file with one starts the render with the fallback, passed to
// the Kit as `missing`, and a person is asked whether to stop it. The rules per
// file are listed in `data/project_files.json`.

import { batchFrameCount } from "./batch.mjs";
import { filesNamedBy, placeholderScenes } from "./project_check.mjs";
import { inPublic } from "../project_paths.mjs";
import { lastFramePath } from "./clip_name.mjs";
import { PROBLEM, WARNING } from "../log_strings.mjs";
import { splitName } from "../helpers/file_name.mjs";
import { TEMP_BYTES_PER_FRAME } from "../values.mjs";

// ------------------------------------------------------------
// Whether a Render May Start
// ------------------------------------------------------------

/**
 * Check a project before a render, from plain values. `present` holds the
 * needed files that exist.
 *
 * The result has three parts. `refusals` holds the problems that stop the
 * launch. `missing` holds each file that starts with a fallback, as
 * `{ path, fallback }`. `extract` says whether any `-last.png` is missing.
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
    refusals.push(PROBLEM.noPackagesLine);
  }
  for (const { scenePath, timeline } of scenes) {
    for (const key of ["background", "bed"]) {
      const file = timeline[key];
      if (file === null && !allowNull) {
        refusals.push(
          PROBLEM.atPlaceLine(inPublic(scenePath), PROBLEM.noMedia(key)),
        );
      } else if (
        typeof file === "string" &&
        !present.has(file) &&
        !missing.some((m) => m.path === file)
      ) {
        missing.push({
          path: file,
          fallback: key === "bed" ? PROBLEM.playsSilence : PROBLEM.showsBlack,
        });
      }
    }
  }
  for (const { scenePath, timeline } of allowNull ? [] : scenes) {
    for (const scene of placeholderScenes(timeline)) {
      refusals.push(
        PROBLEM.atPlaceLine(inPublic(scenePath), PROBLEM.hasPlaceholder(scene)),
      );
    }
  }
  const clips = clipsOf(scenes);
  for (const clip of clips) {
    if (!present.has(clip)) {
      refusals.push(PROBLEM.atPlaceLine(inPublic(clip), PROBLEM.clipMissing));
    }
  }
  if (kit === null) {
    refusals.push(PROBLEM.noKitValuesLine);
  } else {
    missing.push(...missingSignOffAndFonts(kit, present));
  }
  for (const link of symlinks) {
    refusals.push(PROBLEM.atPlaceLine(inPublic(link), PROBLEM.symlink));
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
    });
  }
  if (
    typeof kit.SIGN_OFF_FONT_PATH === "string" &&
    !present.has(kit.SIGN_OFF_FONT_PATH)
  ) {
    missing.push({
      path: kit.SIGN_OFF_FONT_PATH,
      fallback: PROBLEM.defaultSignOffFont,
    });
  }
  for (const { path: font } of kit.TITLE_FONTS ?? []) {
    if (typeof font === "string" && !present.has(font)) {
      missing.push({ path: font, fallback: PROBLEM.fontLeftOut });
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
