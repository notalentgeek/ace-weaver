// Steps of `ace-weaver compositions`

import { AceWeaverError } from "../errors.mjs";
import {
  assertDirectory,
  listNames,
  readRootTemplate,
  readText,
  remove,
  writeText,
} from "../adapters/file_system.mjs";
import { DELIVERABLES_FILE, inPublic, publicPath } from "../project_paths.mjs";
import {
  deliverablesList,
  WRITTEN_BY_ACE_WEAVER,
} from "../core/composition.mjs";
import { ERROR, PROBLEM } from "../log_strings.mjs";
import { FOLDER, QUESTION } from "../strings.mjs";
import { jsonText } from "../adapters/json_file.mjs";
import { NUMBERED_ORDER } from "../helpers/sort_orders.mjs";
import { readScene, renderedSceneFiles } from "../adapters/project/scene.mjs";
import { TEMPLATE_DIR } from "../adapters/ace_weaver_paths.mjs";
import path from "node:path";

const COMP_ID = /^[A-Z][A-Za-z0-9]+$/;

/**
 * Run `ace-weaver compositions`: write `deliverables.json` from the scene files
 * and copy the template's `Root.tsx`, then offer to delete the thin files an
 * older `ace-weaver` wrote, one per scene file. `confirm(question)`
 * returns `true` only on a yes answer; without a terminal it is never asked.
 *
 * `needed` holds the scene files a render uses. A broken scene file outside it
 * is left out of `deliverables.json` instead of stopping the run.
 */
export function runCompositions({
  confirm = () => false,
  dryRun,
  needed = null,
  projectPath,
}) {
  const sceneFiles = renderedSceneFiles(
    listNames(publicPath(projectPath, "scenes")),
  );
  if (sceneFiles.length === 0) {
    throw new AceWeaverError(ERROR.noSceneFile);
  }
  const isNeeded = (scenePath) => needed === null || needed.includes(scenePath);
  const deliverables = [];
  const problems = [];

  // The needed ones come first, so of two with one `comp_id`, theirs counts.
  for (const scenePath of [
    ...sceneFiles.filter(isNeeded),
    ...sceneFiles.filter((file) => !isNeeded(file)),
  ]) {
    let name;
    try {
      name = readScene(projectPath, scenePath).comp_id;
    } catch (error) {
      if (isNeeded(scenePath)) {
        throw error;
      }

      continue;
    }
    if (
      !isNeeded(scenePath) &&
      (typeof name !== "string" ||
        !COMP_ID.test(name) ||
        deliverables.some((d) => d.name === name))
    ) {
      continue;
    }
    if (typeof name !== "string" || !COMP_ID.test(name)) {
      problems.push(
        PROBLEM.atPlaceLine(inPublic(scenePath), PROBLEM.compIdCase(name)),
      );
    } else if (deliverables.some((d) => d.name === name)) {
      problems.push(
        PROBLEM.atPlaceLine(inPublic(scenePath), PROBLEM.compIdRepeated(name)),
      );
    } else {
      deliverables.push({ name, scenePath });
    }
  }
  if (problems.length > 0) {
    throw new AceWeaverError(ERROR.badSceneFiles(problems));
  }
  deliverables.sort(
    (a, b) => sceneFiles.indexOf(a.scenePath) - sceneFiles.indexOf(b.scenePath),
  );

  const srcPath = path.join(projectPath, "remotion", "src");
  assertDirectory(srcPath, FOLDER.source);
  const orphans = listNames(srcPath)
    .filter((n) => n.endsWith(".tsx") && n !== "Root.tsx")
    .filter((n) =>
      readText(path.join(srcPath, n)).startsWith(WRITTEN_BY_ACE_WEAVER),
    )
    .sort(NUMBERED_ORDER.compare);
  let deleted = [];
  if (!dryRun) {
    writeText(
      path.join(projectPath, DELIVERABLES_FILE),
      jsonText(deliverablesList(deliverables)),
    );
    writeText(path.join(srcPath, "Root.tsx"), readRootTemplate(TEMPLATE_DIR));
    if (
      orphans.length > 0 &&
      confirm(QUESTION.deleteOldDeliverables(orphans))
    ) {
      for (const n of orphans) {
        remove(path.join(srcPath, n));
      }
      deleted = orphans;
    }
  }

  return { deliverables, orphans, deleted };
}
