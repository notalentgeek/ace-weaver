// This file decides what is wrong with a project's settings, clips, and scene
// files. It works from plain values, and its checks return findings.

import {
  anchorCodes,
  cleanClipName,
  knownShotTypes,
  lastFrameName,
  parseClipName,
} from "./clip_name.mjs";
import { compareVersions } from "./migrate.mjs";
import {
  DELIVERABLE_CEILING_SECONDS,
  DELIVERABLE_WARNING_SECONDS,
  MIN_FPS,
} from "../values.mjs";
import { finding } from "./finding.mjs";
import { FIX, PROBLEM } from "../log_strings.mjs";
import { inPublic, PROJECT_FILE, PROJECT_KEYS } from "../project_paths.mjs";
import { NUMBERED_ORDER } from "../helpers/sort_orders.mjs";
import { projectProblems, unlistedNameParts } from "./project_name.mjs";
import { schemaProblems } from "./schema.mjs";
import { splitName } from "../helpers/file_name.mjs";
import path from "node:path";

// ------------------------------------------------------------
// Settings
// ------------------------------------------------------------

/**
 * Check the values of `project.json`, and name each part no list holds.
 * `version` is the running `ace-weaver`'s, which the stamp is compared with.
 */
export function settingsFindings(settings, lists, version) {
  const missing = PROJECT_KEYS.filter((key) => !(key in settings));
  if (missing.length > 0) {
    return [
      finding(
        "error",
        PROJECT_FILE,
        PROBLEM.keysMissing(missing),
        FIX.addKeys(PROJECT_KEYS),
      ),
    ];
  }
  const findings = projectProblems(settings).map((problem) =>
    finding(
      "error",
      PROJECT_FILE,
      PROBLEM.wrong(problem),
      FIX.edit(PROJECT_FILE),
    ),
  );
  if (!Number.isInteger(settings.fps) || settings.fps < MIN_FPS) {
    findings.push(
      finding(
        "error",
        PROJECT_FILE,
        PROBLEM.wrong(
          PROBLEM.badFpsLine(MIN_FPS, JSON.stringify(settings.fps)),
        ),
        FIX.runFps,
      ),
    );
  }
  if (!Array.isArray(settings.extra_shot_types)) {
    findings.push(
      finding(
        "error",
        PROJECT_FILE,
        PROBLEM.wrong(
          PROBLEM.badExtraShotTypesLine(
            JSON.stringify(settings.extra_shot_types),
          ),
        ),
        FIX.edit(PROJECT_FILE),
      ),
    );
  }
  if (findings.length > 0) {
    return findings;
  }
  const stamp = settings.ace_weaver;
  if (stamp === undefined) {
    return [finding("error", PROJECT_FILE, PROBLEM.noStamp, FIX.runFix)];
  }
  const stampFindings =
    typeof stamp.updated_with === "string" &&
    compareVersions(stamp.updated_with, version) > 0
      ? [
          finding(
            "warning",
            PROJECT_FILE,
            PROBLEM.newerStamp(stamp.updated_with, version),
            FIX.updateAceWeaver(stamp.updated_with),
          ),
        ]
      : [];
  const name = {
    sport: settings.sport,
    venue: settings.venue,
    sessionType: settings.session_type,
  };

  return [
    ...stampFindings,
    ...unlistedNameParts(name, lists).map(({ kind, value }) =>
      finding(
        "warning",
        PROJECT_FILE,
        PROBLEM.unlistedPart(kind, value),
        FIX.runFixToOffer,
      ),
    ),
  ];
}

// ------------------------------------------------------------
// Clips
// ------------------------------------------------------------

/**
 * Check each file name in `clips/`.
 *
 * `extensions` holds the project's `image` and `video` lists, and `kinds` maps
 * each image's name to its kind, from `readImageKinds()`. An image missing from
 * `kinds` couldn't be read, so the caller reports it and its name is skipped.
 */
export function clipFindings(
  files,
  { allowed, catalog, extensions, kinds = {}, settings },
) {
  const known = knownShotTypes(
    catalog,
    settings.sport,
    settings.extra_shot_types,
  );
  const context = {
    layouts: allowed.layouts,
    anchors: anchorCodes(allowed),
    fits: allowed.tile_fits,
    known,
  };
  const names = [...files].sort(NUMBERED_ORDER.compare);
  const present = new Set(names);
  const findings = [];
  const numbers = new Map();
  for (const name of names) {
    if (name.endsWith("-last.png")) {
      continue;
    }
    const place = inPublic(`clips/${name}`);
    const { extension } = splitName(name);
    const isImage = extensions.image.includes(extension);
    if (!isImage && !extensions.video.includes(extension)) {
      findings.push(finding("warning", place, PROBLEM.notAClip, FIX.moveOut));

      continue;
    }
    if (isImage && !(name in kinds)) {
      continue;
    }
    const clean = cleanClipName(name);
    const clip = parseClipName(clean, {
      ...context,
      kinds: { [clean]: kinds[name] },
    });
    if (typeof clip === "string") {
      findings.push(finding("error", place, clip, FIX.renameToPattern));
    } else if (numbers.has(clip.number)) {
      findings.push(
        finding(
          "error",
          place,
          PROBLEM.repeatedNumber(clip.number, numbers.get(clip.number)),
          FIX.renumber,
        ),
      );
    } else {
      numbers.set(clip.number, name);
    }

    // An image holds its own last frame, so it needs no `-last.png`.
    if (!isImage && !present.has(lastFrameName(name))) {
      // This is only a warning, because `ace-weaver render` extracts every last
      // frame before it renders.
      findings.push(
        finding(
          "warning",
          place,
          PROBLEM.noLastFrame(lastFrameName(name)),
          FIX.extractLastFrame,
        ),
      );
    }
  }

  // The words of every sport are known here, so a clip named under another
  // sport reads whole.
  const readWith = [
    ...new Set([...Object.values(catalog.sports).flat(), ...known]),
  ];

  return [
    ...findings,
    ...shotTypeFindings(names, {
      allowed,
      kinds,
      readWith,
      settings,
      catalog,
    }),
  ];
}

/**
 * Return a warning for each clip with a shot type the project's sport doesn't
 * list. Each name is read with the words in `readWith`, so a shot type such as
 * `off-the-glass` is named whole even when the sport doesn't list it, and
 * `kinds` tells a still image's seconds from a shot type. A name that doesn't
 * parse is left to `clipFindings()`.
 */
export function shotTypeFindings(
  names,
  { allowed, catalog, kinds = {}, readWith, settings },
) {
  const known = knownShotTypes(
    catalog,
    settings.sport,
    settings.extra_shot_types,
  );
  const context = {
    layouts: allowed.layouts,
    anchors: anchorCodes(allowed),
    fits: allowed.tile_fits,
    kinds,
    known: readWith,
  };
  const findings = [];
  for (const name of [...names].sort(NUMBERED_ORDER.compare)) {
    if (name.endsWith("-last.png")) {
      continue;
    }
    const clip = parseClipName(name, context);
    if (typeof clip === "string") {
      continue;
    }
    const missing = clip.shotTypes.filter((type) => !known.includes(type));
    if (missing.length > 0) {
      findings.push(
        finding(
          "warning",
          inPublic(`clips/${name}`),
          PROBLEM.unlistedShotTypes(missing, settings.sport),
          FIX.renameOrRunScenes,
        ),
      );
    }
  }

  return findings;
}

/**
 * Return a warning for each clip no scene file uses. `extensions` holds the
 * `image` and `video` lists. A `-last.png` is a PNG but never a clip.
 */
export function unusedClipFindings(names, { extensions, used }) {
  const clipExtensions = [...extensions.image, ...extensions.video];

  return [...names]
    .sort(NUMBERED_ORDER.compare)
    .filter(
      (name) =>
        clipExtensions.includes(splitName(name).extension) &&
        !name.endsWith("-last.png") &&
        !used.has(`clips/${name}`),
    )
    .map((name) =>
      finding(
        "warning",
        inPublic(`clips/${name}`),
        PROBLEM.unusedClip,
        FIX.addOrMoveOut,
      ),
    );
}

// ------------------------------------------------------------
// Scene Files
// ------------------------------------------------------------

/**
 * Check the shape of one scene file against the schema. A leftover `fps` key is
 * a broken convention, because `project.json` holds the frame rate.
 */
export function sceneShapeFindings(scenePath, timeline, schema) {
  const isObject = timeline !== null && typeof timeline === "object";
  const findings = [];
  if (isObject && "fps" in timeline) {
    findings.push(
      finding(
        "convention",
        inPublic(scenePath),
        PROBLEM.fpsInSceneFile(PROJECT_FILE),
        FIX.deleteFpsKey(PROJECT_FILE),
      ),
    );
  }
  const { fps: _fps, ...rest } = timeline ?? {};
  for (const problem of schemaProblems(
    schema,
    isObject ? rest : timeline,
    schema,
    scenePath,
  )) {
    const [, at, message] = /^\.?(\S*) (.*)$/s.exec(
      problem.slice(scenePath.length),
    );
    findings.push(
      finding(
        "error",
        inPublic(scenePath),
        at === "" ? message : PROBLEM.wrongValue(at, message),
        FIX.editSceneFile,
      ),
    );
  }

  return findings;
}

/**
 * Check one scene file whose shape is right: the files it names, against
 * `present`, and its lengths. The frame counts are the ones stored in the file,
 * at the project's frame rate.
 */
export function sceneFindings(scenePath, timeline, { fps, present }) {
  const place = inPublic(scenePath);
  const findings = [];
  for (const key of ["background", "bed"]) {
    const file = timeline[key];
    if (typeof file === "string" && !present.has(file)) {
      findings.push(
        finding(
          "error",
          place,
          PROBLEM.mediaAbsent(key, file),
          FIX.renderMedia(key, path.dirname(file)),
        ),
      );
    }
  }
  for (const scene of placeholderScenes(timeline)) {
    findings.push(
      finding(
        "warning",
        place,
        PROBLEM.hasPlaceholder(scene),
        FIX.arrangeScenes,
      ),
    );
  }
  for (const scene of timeline.scenes) {
    const sceneFrames = scene.comp_end_frame - scene.comp_start_frame;
    for (const tile of scene.tiles) {
      if (tile.placeholder || typeof tile.clip_path !== "string") {
        continue;
      }
      if (!present.has(tile.clip_path)) {
        findings.push(
          finding(
            "error",
            place,
            PROBLEM.sceneClipAbsent(scene.scene_index, tile.clip_path),
            FIX.runScenesOrFixPath,
          ),
        );
      }
      if (tile.clip_frames > sceneFrames) {
        const problem = PROBLEM.sceneTooShort(
          scene.scene_index,
          sceneFrames,
          tile.clip_path,
          tile.clip_frames,
        );
        findings.push(finding("error", place, problem, FIX.widenScene));
      }
    }
  }
  const seconds = timeline.total_frames / fps;
  if (seconds > DELIVERABLE_CEILING_SECONDS) {
    findings.push(
      finding(
        "error",
        place,
        PROBLEM.overCeiling(seconds.toFixed(1), DELIVERABLE_CEILING_SECONDS),
        FIX.split,
      ),
    );
  } else if (seconds > DELIVERABLE_WARNING_SECONDS) {
    findings.push(
      finding(
        "warning",
        place,
        PROBLEM.nearCeiling(
          seconds.toFixed(1),
          DELIVERABLE_CEILING_SECONDS - DELIVERABLE_WARNING_SECONDS,
          DELIVERABLE_CEILING_SECONDS,
        ),
        FIX.shortenOrSplit,
      ),
    );
  }

  return findings;
}

/** Return the number of every scene with a tile that only repeats a clip. */
export function placeholderScenes(timeline) {
  return (timeline.scenes ?? [])
    .filter((scene) => (scene.tiles ?? []).some((tile) => tile.placeholder))
    .map((scene) => scene.scene_index);
}

/** Return the clips and the media a scene file names, relative to `public/`. */
export function filesNamedBy(timeline) {
  const tiles = (timeline.scenes ?? []).flatMap((scene) => scene.tiles ?? []);
  const clips = tiles
    .filter((tile) => !tile.placeholder && typeof tile.clip_path === "string")
    .map((tile) => tile.clip_path);

  return {
    clips: [...new Set(clips)],
    media: [timeline.background, timeline.bed].filter(
      (file) => typeof file === "string",
    ),
  };
}
