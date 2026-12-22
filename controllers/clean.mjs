// The steps of `ace-weaver clean`, which deletes a delivered project's
// `remotion/node_modules/`, about 600 MB. `npm ci --no-bin-links` in
// `remotion/` brings the packages back.

import { AceWeaverError } from "../errors.mjs";
import { ERROR } from "../log_strings.mjs";
import {
  exists,
  folderBytes,
  remove,
  renderingProcess,
} from "../adapters/file_system.mjs";
import { finishedBase, passOutput } from "../core/batch.mjs";
import { PACKAGES_FOLDER } from "../project_paths.mjs";
import { QUESTION, RESULT } from "../strings.mjs";
import { readDeliverables } from "../adapters/project/scene.mjs";
import { readProject } from "../adapters/project/project.mjs";
import {
  renderUnitName,
  systemctlUser,
  unitActive,
} from "../adapters/systemd.mjs";
import path from "node:path";

/**
 * Run `ace-weaver clean`. `confirm(question)` returns `true` only on a yes;
 * without a terminal it is never asked, and `yes` skips it. Returns the lines
 * to print.
 */
export function runClean({
  confirm = () => false,
  dryRun,
  projectPath,
  systemctl = systemctlUser,
  yes,
}) {
  const target = path.join(projectPath, PACKAGES_FOLDER);
  if (!exists(target)) {
    return [RESULT.packagesGone(PACKAGES_FOLDER)];
  }
  const unit = renderUnitName(path.basename(projectPath));
  if (unitActive(systemctl, unit) || renderingProcess(projectPath) !== null) {
    throw new AceWeaverError(ERROR.renderRunning);
  }
  const unfinished = unfinishedDeliverables(projectPath);
  if (unfinished.length > 0) {
    throw new AceWeaverError(ERROR.notDelivered(unfinished));
  }
  const shown = RESULT.packages(
    PACKAGES_FOLDER,
    Math.round(folderBytes(target) / (1024 * 1024)),
  );
  if (dryRun) {
    return [RESULT.wouldDelete(shown)];
  }
  if (!yes && !confirm(QUESTION.deletePackages(shown))) {
    return [RESULT.packagesKept];
  }
  remove(target);

  return [RESULT.packagesDeleted(shown)];
}

/** Return the name of every `_declicked` file a project still lacks. */
function unfinishedDeliverables(projectPath) {
  const project = readProject(projectPath);
  const deliverables = readDeliverables(projectPath);

  return deliverables
    .map((d, i) => ({
      n: i + 1,
      file: passOutput(
        finishedBase({
          settings: project,
          deliverableCount: deliverables.length,
          n: i + 1,
        }),
        "declick",
      ),
    }))
    .filter(({ file }) => !exists(path.join(projectPath, file)))
    .map(({ file }) => path.basename(file));
}
