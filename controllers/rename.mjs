// The steps of `ace-weaver rename`: set name parts in `project.json`, then run
// the steps of `ace-weaver fix` on them. The new values are checked and shown
// in the one table first, and `project.json` is written only when the fix goes
// ahead.

import { AceWeaverError, UsageError } from "../errors.mjs";
import { clipShotTypeFindings } from "./check.mjs";
import { ERROR, WARNING } from "../log_strings.mjs";
import { inPublic, PROJECT_FILE, PROJECT_KEYS } from "../project_paths.mjs";
import { isProject, readProject } from "../adapters/project/project.mjs";
import { knownShotTypes } from "../core/clip_name.mjs";
import { parseDate, parseIndex } from "../core/command_line.mjs";
import { projectProblems } from "../core/project_name.mjs";
import { readShotTypes, SETTINGS_FILE } from "../adapters/settings.mjs";
import { runFix } from "./fix.mjs";

// Each name part has an option and a key in `project.json`.
const RENAME_KEYS = Object.freeze([
  ["index", "index"],
  ["date", "date"],
  ["sport", "sport"],
  ["venue", "venue"],
  ["sessionType", "session_type"],
]);

/**
 * Run `ace-weaver rename`: check the given name parts, then run the
 * `ace-weaver fix` sync with `project.json`'s new values. A part not given
 * keeps its value. A folder with no `project.json` is refused.
 */
export function runRename({
  parts,
  projectPath,
  settingsFile = SETTINGS_FILE,
  ...sync
}) {
  if (!isProject(projectPath)) {
    throw new AceWeaverError(
      ERROR.notAProjectToRename(projectPath, inPublic(PROJECT_FILE)),
    );
  }
  const given = RENAME_KEYS.filter(([option]) => parts[option] !== undefined);
  if (given.length === 0) {
    throw new UsageError(ERROR.renameNeedsAPart);
  }
  const before = readProject(projectPath);
  const settings = { ...before };
  for (const [option, key] of given) {
    settings[key] =
      option === "index"
        ? parseIndex(parts.index)
        : option === "date"
          ? parseDate(parts.date).iso
          : parts[option];
  }
  const problems = projectProblems(settings);
  if (problems.length > 0) {
    throw new UsageError(ERROR.badNameParts(problems));
  }
  const rows = PROJECT_KEYS.filter((key) => settings[key] !== before[key]).map(
    (key) => ({
      kind: "project",
      place: `${PROJECT_FILE} ${key}`,
      before: String(before[key]),
      after: String(settings[key]),
    }),
  );
  const warnings = clipsLackingShotTypes(
    projectPath,
    before,
    settings,
    readShotTypes(settingsFile),
  );
  const flags = given
    .map(([option, key]) => {
      const flag = option === "sessionType" ? "session-type" : option;

      return `--${flag}=${settings[key]}`;
    })
    .join(" ");

  return runFix({
    ...sync,
    settingsFile,
    projectPath,
    rename: {
      settings,
      rows,
      warnings,
      retry: `ace-weaver rename ${flags} --yes`,
    },
  });
}

/**
 * Return the warning line for each clip with a shot type the new sport doesn't
 * list, printed by `ace-weaver rename` in the words `ace-weaver check` uses.
 */
function clipsLackingShotTypes(projectPath, before, settings, catalog) {
  const readWith = knownShotTypes(
    catalog,
    before.sport,
    settings.extra_shot_types,
  );

  return clipShotTypeFindings(projectPath, readWith, settings, catalog).map(
    (f) => WARNING.shown(WARNING.fromFinding(f.place, f.problem)),
  );
}
