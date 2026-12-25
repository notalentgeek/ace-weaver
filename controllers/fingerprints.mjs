// Keeps a rendered batch only while nothing it is made from has changed. Each
// batch folder holds `_fingerprints.json`, with one code per batch.

import { batchFingerprint } from "../core/fingerprint.mjs";
import { batchTryPattern } from "../core/batch.mjs";
import {
  DELIVERABLES_FILE,
  FINGERPRINTS_NAME,
  publicPath,
} from "../project_paths.mjs";
import {
  exists,
  fileStamp,
  listFileNames,
  listNames,
  makeFolder,
  readText,
  remove,
} from "../adapters/file_system.mjs";
import { INFO } from "../log_strings.mjs";
import { readJson, writeJson } from "../adapters/json_file.mjs";
import { readKitValues } from "../adapters/project/kit_values.mjs";
import { readScene } from "../adapters/project/scene.mjs";
import { WRITTEN_BY_ACE_WEAVER } from "../core/composition.mjs";
import path from "node:path";

/**
 * Delete every batch of `jobs` that was made from something else than the
 * project holds now, each spare copy included, and note what the new ones are
 * made from. `missing` names the files that render with a fallback.
 */
export function dropOldBatches({
  deliverables,
  jobs,
  log,
  missing,
  project,
  projectPath,
}) {
  const fingerprint = fingerprinter({
    deliverables,
    missing,
    project,
    projectPath,
  });
  const batches = jobs.filter((job) => job.kind === "batch");
  for (const folder of new Set(batches.map((job) => path.dirname(job.file)))) {
    const full = path.join(projectPath, folder);
    const noteFile = path.join(full, FINGERPRINTS_NAME);
    const notes = exists(noteFile) ? readJson(noteFile) : {};
    const names = listNames(full);
    const mine = batches.filter((job) => path.dirname(job.file) === folder);
    let dropped = 0;
    for (const job of mine.filter((j) => j.tryNumber === 1)) {
      const now = fingerprint(job);
      if (notes[job.start] === now) {
        continue;
      }
      const old = names.filter((name) => batchTryPattern(job.start).test(name));
      for (const name of old) {
        remove(path.join(full, name));
      }
      dropped += old.length > 0 ? 1 : 0;
      notes[job.start] = now;
    }
    makeFolder(full);
    writeJson(noteFile, notes);
    if (dropped > 0) {
      log(INFO.batchesOutdated(mine[0].deliverable, dropped));
    }
  }
}

/** Return the function that gives one batch job its code. */
function fingerprinter({ deliverables, missing, project, projectPath }) {
  const kit = readKitValues(projectPath);
  const known = new Map();
  const stamps = (file) => {
    if (!known.has(file)) {
      known.set(file, fileStamp(publicPath(projectPath, file)));
    }

    return known.get(file);
  };
  const timelines = new Map();
  const timelineOf = (scenePath) => {
    if (!timelines.has(scenePath)) {
      timelines.set(scenePath, readScene(projectPath, scenePath));
    }

    return timelines.get(scenePath);
  };
  const shared = {
    fps: project.fps,
    missing,
    code: codeTexts(projectPath),
    titleFonts: kit.TITLE_FONTS.map((font) => stamps(font.path)),
  };
  const signOff = {
    text: project.sign_off_text,
    monogram: stamps(kit.MONOGRAM_PATH),
    font: stamps(kit.SIGN_OFF_FONT_PATH),
  };

  return (job) =>
    batchFingerprint({
      job,
      margin: Math.ceil(kit.SLIDE_SECONDS * project.fps),
      shared,
      signOff,
      stamps,
      timeline: timelineOf(deliverables[job.deliverable - 1].scenePath),
    });
}

/**
 * Return the text of every file that decides how a project draws: its Kit, the
 * settings of Remotion, and the versions of its packages. The files
 * `ace-weaver` writes from the scene files are left out, because they change
 * with a name that no picture shows: `deliverables.json`, and every file that
 * starts with the line `ace-weaver` marks its own files with.
 */
function codeTexts(projectPath) {
  const remotion = path.join(projectPath, "remotion");
  const source = path.join(remotion, "src");
  const list = path.join(projectPath, DELIVERABLES_FILE);
  const files = [
    ...listFileNames(source)
      .map((name) => path.join(source, name))
      .filter((file) => file !== list),
    path.join(remotion, "remotion.config.ts"),
    path.join(remotion, "package-lock.json"),
  ];

  return files
    .filter(exists)
    .map(readText)
    .filter((text) => !text.startsWith(WRITTEN_BY_ACE_WEAVER))
    .sort();
}
