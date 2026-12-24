// The steps of `ace-weaver fix`, which `ace-weaver rename` runs too. The steps
// compute every derived name from `project.json` and read the current name from
// disk, so they need no record of earlier names, and a run stopped halfway is
// finished by running it again.

import { AceWeaverError } from "../errors.mjs";
import {
  aceWeaverVersion,
  shownPath,
  TEMPLATE_DIR,
} from "../adapters/ace_weaver_paths.mjs";
import {
  allowedValuesFile,
  readAllowedValues,
} from "../adapters/project/allowed_values.mjs";
import { anchorCodes } from "../core/clip_name.mjs";
import {
  discrepancyTable,
  nameChanges,
  oldNamePattern,
} from "../core/name_fix.mjs";
import { ERROR } from "../log_strings.mjs";
import {
  exists,
  listNames,
  move,
  readCompositionTemplates,
  readText,
  remove,
  renderingProcess,
  searchText,
  writeText,
} from "../adapters/file_system.mjs";
import { inPublic, PROJECT_FILE, publicPath } from "../project_paths.mjs";
import { jsonText, readJson } from "../adapters/json_file.mjs";
import { MIGRATION, QUESTION, RESULT } from "../strings.mjs";
import { noKeyboard } from "../adapters/terminal.mjs";
import { offerToLists } from "./list_offer.mjs";
import { planMigration } from "../core/migrate.mjs";
import { projectProblems, unlistedNameParts } from "../core/project_name.mjs";
import { readKnownLists } from "./known_lists.mjs";
import { readProject, writeProject } from "../adapters/project/project.mjs";
import {
  readScene,
  renderedSceneFiles,
  sceneFiles,
  writeScene,
} from "../adapters/project/scene.mjs";
import { SETTINGS_FILE } from "../adapters/settings.mjs";
import { thinFileText } from "../core/composition.mjs";
import path from "node:path";

/**
 * Run `ace-weaver fix`: collect the discrepancies, ask once, offer unlisted
 * name parts to their lists, then apply the changes with the folder renamed
 * last. `ask` serves the list offer and `confirm(question, lines)` the one
 * question; both return `{ yes, keyboard }`. `confirm` prints the lines it
 * takes out. Without a keyboard and without `yes`, nothing changes and the run
 * stops.
 */
export function runFix({
  projectPath,
  dryRun,
  yes = false,
  settingsFile = SETTINGS_FILE,
  ask = noKeyboard,
  confirm = () => ({ yes: false, keyboard: false }),
  rename,
  version = aceWeaverVersion(),
}) {
  // `ace-weaver rename` passes the settings it will write, the table rows for
  // `project.json`, its warnings, and its own retry command; `project.json` is
  // written only together with the other changes.
  const settings = rename?.settings ?? readProject(projectPath);
  const retry = rename?.retry ?? "ace-weaver fix --yes";
  const problems = projectProblems(settings);
  if (problems.length > 0) {
    throw new AceWeaverError(ERROR.projectFileBroken(PROJECT_FILE, problems));
  }
  const lists = readKnownLists(settingsFile);
  const name = {
    sport: settings.sport,
    venue: settings.venue,
    sessionType: settings.session_type,
  };
  const offerLists = () => {
    const offer = offerToLists(unlistedNameParts(name, lists), {
      ask,
      dryRun,
      settingsFile,
    });

    return [
      ...offer.lines,
      ...offer.declined.map(({ value }) =>
        RESULT.keptOutOfList(value, shownPath(settingsFile)),
      ),
    ];
  };
  const lines = [];

  lines.push(...(rename?.warnings ?? []));
  const changes = [
    ...migrationChanges(projectPath, settings, version),
    ...(rename?.rows ?? []),
    ...planFix(projectPath, settings),
  ];
  if (changes.length === 0) {
    lines.push(...offerLists(), RESULT.noDiscrepancies(PROJECT_FILE));

    return { changes, lines, applied: false, projectPath };
  }
  lines.push(
    RESULT.foundDiscrepancies(changes.length, PROJECT_FILE),
    "",
    discrepancyTable(changes),
    "",
  );
  if (dryRun) {
    lines.push(...offerLists(), RESULT.dryRun);

    return { changes, lines, applied: false, projectPath };
  }
  assertNoRender(projectPath);
  assertTargetsFree(projectPath, changes);
  if (!yes) {
    // The lines so far, with the table, are shown above the question, so they
    // are handed over and not printed again.
    const answer = confirm(QUESTION.fixAll(changes.length), lines);
    if (!answer.keyboard) {
      // The table is printed first, then the run fails.
      const refused = ERROR.noKeyboardToFix(retry, changes.length);

      return { changes, lines, applied: false, refused, projectPath };
    }
    if (!answer.yes) {
      lines.push(RESULT.nothingChanged);

      return { changes, lines, applied: false, projectPath };
    }
  }

  // The lists come after the yes, so a run that changes nothing leaves
  // `settings.json` alone too.
  lines.push(...offerLists());
  if (rename !== undefined && rename.rows.length > 0) {
    writeProject(projectPath, rename.settings);
  }
  applyMigration(projectPath, changes);
  const finalPath = applyFix(projectPath, changes);
  lines.push(RESULT.fixed(changes.length));
  if (finalPath !== projectPath) {
    lines.push(RESULT.nextFolder(path.basename(finalPath)));
  }
  const leftovers = scanForOldNames(finalPath, changes);
  if (leftovers.length > 0) {
    const refused = ERROR.oldNamesLeft(leftovers);

    return {
      changes,
      lines,
      applied: true,
      refused,
      leftovers,
      projectPath: finalPath,
    };
  }

  return { changes, lines, applied: true, leftovers, projectPath: finalPath };
}

/**
 * Return the changes that bring a project made by an older `ace-weaver` up to
 * date, as table rows: clip names, scene files, `allowed_values.json`, and the
 * version stamp. They come first, because the scene files they rewrite are
 * read again by the name changes.
 */
function migrationChanges(projectPath, settings, version) {
  const template = readAllowedValues(TEMPLATE_DIR);
  const allowedFile = allowedValuesFile(path.join(projectPath, "remotion"));
  const clipsPath = publicPath(projectPath, "clips");
  const plan = planMigration({
    allowed: readJson(allowedFile),
    anchors: anchorCodes(template),
    clipNames: exists(clipsPath) ? listNames(clipsPath) : [],
    fits: template.tile_fits,
    scenes: sceneFiles(projectPath).map((scenePath) => ({
      scenePath,
      timeline: readScene(projectPath, scenePath),
    })),
    settings,
    version,
  });
  const changes = plan.renames.map(({ from, to }) => ({
    kind: "clip",
    place: inPublic("clips/"),
    before: from,
    after: to,
  }));
  for (const { scenePath, timeline } of plan.scenes) {
    changes.push({
      kind: "tiles",
      place: inPublic(scenePath),
      before: MIGRATION.oldTiles,
      after: MIGRATION.newTiles,
      scenePath,
      timeline,
    });
  }
  if (plan.allowed !== null) {
    changes.push({
      kind: "allowed",
      place: path.relative(projectPath, allowedFile),
      before: MIGRATION.noFits,
      after: JSON.stringify(plan.allowed.tile_fits),
      file: allowedFile,
      allowed: plan.allowed,
    });
  }
  if (plan.settings !== null) {
    changes.push({
      kind: "stamp",
      place: PROJECT_FILE,
      before: JSON.stringify(settings.ace_weaver ?? null),
      after: JSON.stringify(plan.settings.ace_weaver),
      stamp: plan.settings.ace_weaver,
    });
  }

  return changes;
}

/**
 * Apply the changes `migrationChanges` planned. The stamp is set on the
 * `project.json` on disk at this moment, so a rename written just before it
 * keeps its values.
 */
function applyMigration(projectPath, changes) {
  for (const change of changes) {
    if (change.kind === "clip") {
      move(
        publicPath(projectPath, "clips", change.before),
        publicPath(projectPath, "clips", change.after),
      );
    } else if (change.kind === "tiles") {
      writeScene(projectPath, change.scenePath, change.timeline);
    } else if (change.kind === "allowed") {
      writeText(change.file, jsonText(change.allowed));
    } else if (change.kind === "stamp") {
      writeProject(projectPath, {
        ...readProject(projectPath),
        ace_weaver: change.stamp,
      });
    }
  }
}

/**
 * Collect every discrepancy between `project.json` and the derived names on
 * disk, in the order they are applied.
 */
export function planFix(projectPath, settings = readProject(projectPath)) {
  return nameChanges(
    settings,
    readDerivedNames(projectPath),
    readCompositionTemplates(TEMPLATE_DIR),
  );
}

/**
 * Read every derived name a project has on disk, as plain values: the scene
 * files, the thin files, `Root.tsx`, the finished renders, and the folder.
 */
function readDerivedNames(projectPath) {
  const srcPath = path.join(projectPath, "remotion", "src");
  const scenePaths = sceneFiles(projectPath);
  const rootPath = path.join(srcPath, "Root.tsx");

  return {
    scenes: scenePaths.map((scenePath) => ({
      scenePath,
      timeline: readScene(projectPath, scenePath),
    })),
    rendered: renderedSceneFiles(
      scenePaths.map((scenePath) => path.basename(scenePath)),
    ),
    sources: listNames(srcPath)
      .filter((n) => n.endsWith(".tsx") && n !== "Root.tsx")
      .map((n) => ({ name: n, text: readText(path.join(srcPath, n)) })),
    root: exists(rootPath) ? readText(rootPath) : null,
    renders: listNames(path.join(projectPath, "render")),
    folder: path.basename(projectPath),
  };
}

// A render writes to paths inside the project folder, so the folder and its
// files keep their names until it ends.
function assertNoRender(projectPath) {
  if (renderingProcess(projectPath) !== null) {
    throw new AceWeaverError(ERROR.renderRunning);
  }
}

// A target that already exists stops the run before any change, so no file is
// overwritten and the project is never half fixed.
function assertTargetsFree(projectPath, changes) {
  const taken = [];
  const givers = new Map();
  for (const change of changes) {
    let target = null;
    if (change.kind === "thin") {
      target = path.join(projectPath, "remotion", "src", change.after);
    }
    if (change.kind === "render") {
      target = path.join(projectPath, "render", change.after);
    }
    if (change.kind === "folder") {
      target = path.join(path.dirname(projectPath), change.after);
    }
    if (change.kind === "clip") {
      target = publicPath(projectPath, "clips", change.after);
    }
    if (target !== null && exists(target)) {
      taken.push(target);
    }
    if (target !== null) {
      givers.set(target, [...(givers.get(target) ?? []), change.before]);
    }
  }
  const shared = [...givers].filter(([, names]) => names.length > 1);
  if (shared.length > 0) {
    throw new AceWeaverError(
      ERROR.targetsShared(
        shared.map(([target, names]) => RESULT.sharedTarget(names, target)),
      ),
    );
  }
  if (taken.length > 0) {
    throw new AceWeaverError(ERROR.targetsTaken(taken));
  }
}

/**
 * Apply the planned changes in order, the folder last, and return the project's
 * final path.
 */
function applyFix(projectPath, changes) {
  const sceneEdits = new Map();
  for (const change of changes.filter(
    (c) => c.kind === "comp_id" || c.kind === "title",
  )) {
    const edit = sceneEdits.get(change.scenePath) ?? {};
    if (change.kind === "comp_id") {
      edit.comp_id = change.after;
    } else {
      edit.title = change.title;
    }
    sceneEdits.set(change.scenePath, edit);
  }
  for (const [scenePath, edit] of sceneEdits) {
    const timeline = readScene(projectPath, scenePath);
    writeScene(projectPath, scenePath, {
      ...timeline,
      ...edit,
      ...(edit.title ? { title: { ...timeline.title, ...edit.title } } : {}),
    });
  }
  const srcPath = path.join(projectPath, "remotion", "src");
  const templates = readCompositionTemplates(TEMPLATE_DIR);
  for (const change of changes) {
    if (change.kind === "thin") {
      writeText(
        path.join(srcPath, change.after),
        thinFileText(
          templates.thin,
          change.after.replace(/\.tsx$/, ""),
          change.scenePath,
        ),
      );
      remove(path.join(srcPath, change.before));
    } else if (change.kind === "root") {
      writeText(path.join(srcPath, "Root.tsx"), change.text);
    } else if (change.kind === "render") {
      move(
        path.join(projectPath, "render", change.before),
        path.join(projectPath, "render", change.after),
      );
    }
  }
  const folder = changes.find((c) => c.kind === "folder");
  if (folder === undefined) {
    return projectPath;
  }
  const finalPath = path.join(path.dirname(projectPath), folder.after);
  move(projectPath, finalPath);

  return finalPath;
}

/**
 * Search every text file of the project for the names a fix replaced, and
 * return each hit as `<file>:<line>: <text>`.
 */
function scanForOldNames(projectPath, changes) {
  const pattern = oldNamePattern(changes);

  return pattern === null ? [] : searchText(projectPath, pattern);
}
