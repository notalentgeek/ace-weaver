// The steps of `ace-weaver starters`, which copies the recipes a finished
// project used into `ace-weaver`'s drafting Skills, beside the recipes of
// earlier projects. `/wrap-video` runs it when a project is done.

import { AceWeaverError } from "../errors.mjs";
import {
  copyFile,
  copyFolder,
  exists,
  filesUnder,
  isFolderOnDisk,
  makeFolder,
  makePlainFiles,
  readText,
  sameContent,
} from "../adapters/file_system.mjs";
import { ERROR } from "../log_strings.mjs";
import {
  isWritableCheckout,
  SKILLS_DIR,
} from "../adapters/ace_weaver_paths.mjs";
import {
  personalFindings,
  personalTerms,
  planStarters,
  SOUND_SKILL,
  usedRecipes,
  VISUAL_SKILL,
} from "../core/starters.mjs";
import { publicPath } from "../project_paths.mjs";
import { readDeliverables, readScene } from "../adapters/project/scene.mjs";
import { readProject } from "../adapters/project/project.mjs";
import { readSettings, SETTINGS_FILE } from "../adapters/settings.mjs";
import { RESULT } from "../strings.mjs";
import path from "node:path";

/**
 * Run `ace-weaver starters` and return the lines to print.
 *
 * Every check runs before the first copy: a missing recipe, a personal detail,
 * and a name another project's recipe already holds. `writable` decides
 * whether `skillsDir` may be written to; a test passes its own.
 */
export function runStarters({
  dryRun,
  projectPath,
  settingsFile = SETTINGS_FILE,
  skillsDir = SKILLS_DIR,
  writable = isWritableCheckout,
}) {
  const root = path.dirname(path.dirname(skillsDir));
  if (!writable(skillsDir)) {
    return [RESULT.startersSkipped(root)];
  }
  const recipes = recipesOf(projectPath, skillsDir);
  if (recipes.length === 0) {
    return [RESULT.startersNone];
  }
  checkRecipes(projectPath, recipes, settingsFile);
  const { copies, skips, clashes } = planStarters(
    recipes.map((r) => ({
      ...r,
      present: exists(r.to),
      same: exists(r.to) && sameContent(r.from, r.to),
    })),
  );
  if (clashes.length > 0) {
    throw new AceWeaverError(
      ERROR.startersClash(clashes.map((r) => `${r.from} -> ${r.to}`)),
    );
  }
  const lines = [
    ...copies.map((r) => RESULT.starterCopied(dryRun, r.from, r.to)),
    ...skips.map((r) => RESULT.starterSame(r.to)),
  ];
  if (dryRun) {
    return [...lines, RESULT.dryRun];
  }
  for (const r of copies) {
    makeFolder(path.dirname(r.to));
    if (r.folder) {
      copyFolder(r.from, r.to);
    } else {
      copyFile(r.from, r.to);
    }
    makePlainFiles(r.to);
  }

  return copies.length > 0 ? [...lines, RESULT.startersCommit(root)] : lines;
}

/**
 * Return each recipe the project's scene files use, with its place in the
 * project and in the Skills, and the render it was found from.
 */
export function recipesOf(projectPath, skillsDir) {
  const timelines = readDeliverables(projectPath).map((d) =>
    readScene(projectPath, d.scenePath),
  );
  const { beds, backgrounds } = usedRecipes(timelines);

  return [
    ...beds.map((stem) => ({
      folder: false,
      from: publicPath(projectPath, "audio", "recipe", `${stem}.scd`),
      render: `audio/${stem}.wav`,
      to: path.join(skillsDir, SOUND_SKILL, `${stem}.scd`),
    })),
    ...backgrounds.map((stem) => ({
      folder: true,
      from: publicPath(projectPath, "backgrounds", "recipe", stem),
      render: `backgrounds/${stem}.mp4`,
      to: path.join(skillsDir, VISUAL_SKILL, stem),
    })),
  ];
}

/**
 * Throw when a recipe is missing or holds a personal detail. Each finding
 * names the file from the project folder, so the project's own folder name,
 * which carries its venue and date, isn't searched.
 */
export function checkRecipes(projectPath, recipes, settingsFile) {
  const missing = recipes.filter((r) =>
    r.folder ? !isFolderOnDisk(r.from) : !exists(r.from),
  );
  if (missing.length > 0) {
    throw new AceWeaverError(
      ERROR.startersMissing(missing.map((r) => `${r.render} -> ${r.from}`)),
    );
  }
  const terms = personalTerms({
    venue: readProject(projectPath).venue,
    venues: readSettings(settingsFile).venues,
  });
  const files = recipes.flatMap((r) =>
    r.folder
      ? filesUnder(r.from).map((name) => path.join(r.from, name))
      : [r.from],
  );
  const findings = files.flatMap((file) =>
    personalFindings(path.relative(projectPath, file), readText(file), terms),
  );
  if (findings.length > 0) {
    throw new AceWeaverError(
      ERROR.startersPersonal(findings.map((f) => `${f.place}: ${f.match}`)),
    );
  }
}
