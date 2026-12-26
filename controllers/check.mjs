// The steps of `ace-weaver check`, which reports what is wrong with a project
// and changes nothing. Where another command already detects a problem, the
// check uses that command's detector, so a rule lives in one function.

import { AceWeaverError } from "../errors.mjs";
import { aceWeaverVersion } from "../adapters/ace_weaver_paths.mjs";
import {
  allowedValuesFile,
  readAllowedValues,
} from "../adapters/project/allowed_values.mjs";
import {
  clipFindings,
  filesNamedBy,
  sceneFindings,
  sceneShapeFindings,
  settingsFindings,
  shotTypeFindings,
  unusedClipFindings,
} from "../core/project_check.mjs";
import { clipMeasurer } from "./remeasure_scenes.mjs";
import {
  exists,
  listFileNames,
  projectTestFiles,
  readText,
} from "../adapters/file_system.mjs";
import { finding } from "../core/finding.mjs";
import { FIX, PROBLEM } from "../log_strings.mjs";
import { formatName, imageKind } from "../core/image_frames.mjs";
import { imageKit } from "./remeasure_scenes.mjs";
import { imageSeconds, readFrameDelays } from "./image_kinds.mjs";
import {
  inPublic,
  PACKAGES_FOLDER,
  PROJECT_FILE,
  PROJECT_TESTS_DIR,
  publicPath,
} from "../project_paths.mjs";
import { planFix } from "./fix.mjs";
import { preLaunchCheck } from "./render_launch.mjs";
import { readClipExtensions } from "../adapters/project/clip_extensions.mjs";
import { readKnownLists } from "./known_lists.mjs";
import {
  readSceneSchema,
  SCENE_SCHEMA_FILE,
} from "../adapters/data/scene_schema.mjs";
import { readShotTypes, SETTINGS_FILE } from "../adapters/settings.mjs";
import { retimeTimeline } from "../core/timeline.mjs";
import { runProjectTests, runTypeCheck } from "../adapters/remotion.mjs";
import { sceneFiles } from "../adapters/project/scene.mjs";
import { splitName } from "../helpers/file_name.mjs";
import path from "node:path";

// Allowed Values File, Relative to the Project
const ALLOWED_VALUES_NAME = "remotion/src/allowed_values.json";

/**
 * Run `ace-weaver render check` on a project and return every finding, in
 * group order. An error is what stops `ace-weaver render`; everything else is a
 * warning.
 */
export function runCheck({
  measure,
  projectPath,
  runTests = runProjectTests,
  sceneSchemaFile = SCENE_SCHEMA_FILE,
  settingsFile = SETTINGS_FILE,
  typeCheck = runTypeCheck,
  version = aceWeaverVersion(),
}) {
  const catalog = readShotTypes(settingsFile);
  const extensions = readClipExtensions(path.join(projectPath, "remotion"));
  const { findings, settings } = checkProjectFile(
    projectPath,
    readKnownLists(settingsFile),
    version,
  );
  if (settings === null) {
    return findings;
  }
  findings.push(...checkNames(projectPath, settings));
  findings.push(...checkClips(projectPath, settings, { extensions, catalog }));
  findings.push(
    ...checkScenes(projectPath, settings, {
      extensions,
      measure:
        measure ?? clipMeasurer(projectPath, settings.fps, extensions.image),
      schema: readSceneSchema(sceneSchemaFile),
    }),
  );
  findings.push(...checkRemotion(projectPath, { typeCheck, runTests }));

  return findings;
}

/**
 * Check `project.json`. Returns the findings and the settings, or `null` for
 * the settings when the file can't be read, since every later group needs them.
 */
function checkProjectFile(projectPath, lists, version) {
  let settings;
  try {
    settings = JSON.parse(readText(publicPath(projectPath, PROJECT_FILE)));
  } catch (error) {
    return {
      settings: null,
      findings: [
        finding(
          "error",
          PROJECT_FILE,
          PROBLEM.unreadable(error.message),
          FIX.fixJson,
        ),
      ],
    };
  }
  const findings = settingsFindings(settings, lists, version);

  return {
    settings: findings.some((f) => f.level === "error") ? null : settings,
    findings,
  };
}

/**
 * Return one warning per name `ace-weaver fix` would change. A name that
 * differs doesn't stop a render.
 */
function checkNames(projectPath, settings) {
  let changes;
  try {
    changes = planFix(projectPath, settings);
  } catch (error) {
    return [
      finding(
        "warning",
        "names",
        PROBLEM.cantCompare(PROJECT_FILE, error.message),
        FIX.fixNamedFile,
      ),
    ];
  }

  return changes.map((c) =>
    finding(
      "warning",
      c.place,
      PROBLEM.nameDiffers(c.before, PROJECT_FILE, c.after),
      FIX.runFix,
    ),
  );
}

/**
 * Check each file in `clips/`: its name, its number, its shot types, and its
 * `-last.png`.
 */
function checkClips(projectPath, settings, { catalog, extensions }) {
  const remotionPath = path.join(projectPath, "remotion");
  const clipsPath = publicPath(projectPath, "clips");
  if (!exists(clipsPath)) {
    return [
      finding(
        "warning",
        inPublic("clips/"),
        PROBLEM.missing,
        FIX.runNewForFolders,
      ),
    ];
  }
  if (!exists(allowedValuesFile(remotionPath))) {
    return [
      finding(
        "error",
        ALLOWED_VALUES_NAME,
        PROBLEM.noAllowedValues,
        FIX.fillFromTemplate,
      ),
    ];
  }

  const names = listFileNames(clipsPath);
  const { kinds, unreadable } = readableImageKinds(
    clipsPath,
    names,
    extensions.image,
  );

  return [
    ...unreadable,
    ...clipFindings(names, {
      allowed: readAllowedValues(remotionPath),
      extensions,
      kinds,
      settings,
      catalog,
    }),
  ];
}

/**
 * Read the kind of each image among `names`, as `readImageKinds()` does, but
 * turn an unreadable image into a warning instead of stopping, so the check
 * still reports everything else. An unreadable image a scene file uses is an
 * error too, from `sceneImageFindings()`.
 */
function readableImageKinds(clipsPath, names, imageExtensions) {
  const kinds = {};
  const unreadable = [];
  for (const name of names) {
    const { extension } = splitName(name);
    if (!imageExtensions.includes(extension) || name.endsWith("-last.png")) {
      continue;
    }
    try {
      kinds[name] = imageKind(
        extension,
        readFrameDelays(path.join(clipsPath, name)),
      );
    } catch (error) {
      if (!(error instanceof AceWeaverError)) {
        throw error;
      }
      unreadable.push(
        finding(
          "warning",
          inPublic(`clips/${name}`),
          PROBLEM.unreadableImage(formatName(extension)),
          FIX.exportImageAgain,
        ),
      );
    }
  }

  return { kinds, unreadable };
}

/**
 * Return a warning for each clip with a shot type the project's sport doesn't
 * list. `ace-weaver rename` uses it too, with the words the clips were named
 * with in `readWith`.
 */
export function clipShotTypeFindings(projectPath, readWith, settings, catalog) {
  const remotionPath = path.join(projectPath, "remotion");
  const clipsPath = publicPath(projectPath, "clips");
  if (!exists(allowedValuesFile(remotionPath)) || !exists(clipsPath)) {
    return [];
  }

  const names = listFileNames(clipsPath);
  const { image } = readClipExtensions(remotionPath);

  return shotTypeFindings(names, {
    allowed: readAllowedValues(remotionPath),
    kinds: readableImageKinds(clipsPath, names, image).kinds,
    readWith,
    settings,
    catalog,
  });
}

/**
 * Check each scene file against the scene schema and the length rules, then,
 * when every scene file reads, check what `ace-weaver render` checks before it
 * starts, and name every clip no scene file uses.
 */
function checkScenes(projectPath, settings, { extensions, measure, schema }) {
  const files = sceneFiles(projectPath);
  if (files.length === 0) {
    return [
      finding("error", inPublic("scenes/"), PROBLEM.noSceneFile, FIX.runScenes),
    ];
  }
  const findings = [];
  const used = new Set();
  let allRead = true;
  for (const scenePath of files) {
    let timeline;
    try {
      timeline = JSON.parse(readText(publicPath(projectPath, scenePath)));
    } catch (error) {
      findings.push(
        finding(
          "error",
          inPublic(scenePath),
          PROBLEM.unreadable(error.message),
          FIX.fixSceneJson,
        ),
      );
      allRead = false;

      continue;
    }
    const shapeFindings = sceneShapeFindings(scenePath, timeline, schema);
    findings.push(...shapeFindings);
    if (shapeFindings.some((f) => f.level === "error")) {
      allRead = false;

      continue;
    }
    for (const clip of filesNamedBy(timeline).clips) {
      used.add(clip);
    }
    const measured = measuredTimeline(projectPath, timeline, {
      fps: settings.fps,
      measure,
    });
    if (measured.problem !== null) {
      findings.push(
        finding(
          "warning",
          inPublic(scenePath),
          measured.problem,
          FIX.measureClips,
        ),
      );
    }
    findings.push(
      ...sceneFindings(scenePath, measured.timeline, { fps: settings.fps }),
    );
  }
  if (allRead) {
    findings.push(...launchFindings(projectPath, files));
    findings.push(...sceneImageFindings(projectPath, used, extensions.image));
  }
  const clipsPath = publicPath(projectPath, "clips");
  const clipNames = exists(clipsPath) ? listFileNames(clipsPath) : [];
  findings.push(...unusedClipFindings(clipNames, { used, extensions }));

  return findings;
}

/**
 * Return `timeline` with every clip measured again and the frame numbers
 * redone, the way `ace-weaver render` redoes them before it renders, so a
 * length check never trusts a count made at an older frame rate. Nothing is
 * written. When the clips can't be measured, the stored timeline comes back
 * with the problem to report, and `problem` is `null` otherwise.
 */
function measuredTimeline(projectPath, timeline, { fps, measure }) {
  if (!exists(path.join(projectPath, PACKAGES_FOLDER))) {
    return { timeline, problem: PROBLEM.lengthsWithoutPackages };
  }
  try {
    return { timeline: retimeTimeline(timeline, measure, fps), problem: null };
  } catch (error) {
    return { timeline, problem: PROBLEM.lengthsNotMeasured(error.message) };
  }
}

/**
 * Return the refusals of `preLaunchCheck()` as errors, the same function
 * `ace-weaver render` runs before it starts, so the two never disagree. A file
 * with a fallback is an error too, because the render then asks whether to
 * stop, and stopping is the default answer.
 */
function launchFindings(projectPath, files) {
  const { missing, refusals } = preLaunchCheck(
    projectPath,
    files.map((scenePath) => ({ scenePath })),
  );

  return [
    ...refusals.map(({ fix, place, problem }) =>
      finding("error", place, problem, fix),
    ),
    ...missing.map(({ fallback, fix, path: file }) =>
      finding(
        "error",
        inPublic(file),
        PROBLEM.missingWithFallback(fallback),
        fix,
      ),
    ),
  ];
}

/**
 * Return an error for each image clip a scene file uses that the render
 * couldn't measure: an unreadable file, or a still whose name gives no seconds.
 * `ace-weaver render` measures every clip again before it starts, so either
 * stops it.
 */
function sceneImageFindings(projectPath, used, imageExtensions) {
  const findings = [];
  for (const clip of used) {
    const file = publicPath(projectPath, clip);
    if (!imageExtensions.includes(splitName(clip).extension) || !exists(file)) {
      continue;
    }
    try {
      imageSeconds(file, imageKit(projectPath));
    } catch (error) {
      if (!(error instanceof AceWeaverError)) {
        throw error;
      }
      findings.push(
        finding(
          "error",
          inPublic(clip),
          PROBLEM.cantMeasure(error.message),
          FIX.exportOrRename,
        ),
      );
    }
  }

  return findings;
}

/**
 * Check `remotion/`: the type check and the project's own tests, as warnings,
 * because Remotion bundles without type-checking and a render doesn't run the
 * tests. Without the packages neither can run.
 *
 * `typeCheck` runs `tsc --noEmit` and `runTests` runs the tests, each returning
 * a status and the output; tests replace both, because the real ones need the
 * project's packages.
 */
function checkRemotion(projectPath, { runTests, typeCheck }) {
  const findings = [];
  const remotionPath = path.join(projectPath, "remotion");
  if (!exists(path.join(projectPath, PACKAGES_FOLDER))) {
    // Without a lock file `launchFindings()` names the missing packages as an
    // error. With one, `ace-weaver render` copies them in before it starts.
    if (exists(path.join(remotionPath, "package-lock.json"))) {
      findings.push(
        finding(
          "warning",
          `${PACKAGES_FOLDER}/`,
          PROBLEM.packagesComeBack,
          FIX.installForTypeCheck,
        ),
      );
    }

    return findings;
  }
  const result = typeCheck(remotionPath);
  if (result.status !== 0) {
    const lines = result.output
      .split("\n")
      .filter((line) => /error TS\d+/.test(line));
    for (const line of lines.length > 0
      ? lines
      : [result.output.trim() || PROBLEM.compilerExited(result.status)]) {
      findings.push(
        finding(
          "warning",
          "remotion/",
          PROBLEM.typeError(line.trim()),
          FIX.fixTypeScript,
        ),
      );
    }
  }
  const files = projectTestFiles(remotionPath);
  if (files.length === 0) {
    findings.push(
      finding(
        "warning",
        `${PROJECT_TESTS_DIR}/`,
        PROBLEM.noProjectTests,
        FIX.fillFromTemplate,
      ),
    );

    return findings;
  }
  const tests = runTests(remotionPath, files);
  if (tests.status !== 0) {
    // `node --test` ends with summary lines such as `# fail 2`.
    const count = (label) =>
      Number(
        new RegExp(`^# ${label} (\\d+)$`, "m").exec(tests.output)?.[1] ?? 0,
      );
    const failed = count("fail");
    const total = count("tests");
    const problem =
      total > 0
        ? PROBLEM.projectTestsFailed(failed, total)
        : PROBLEM.projectTestsDidntRun(tests.status);
    const command = `node --test ${files.map((f) => `tests/${f}`).join(" ")}`;
    findings.push(
      finding(
        "warning",
        `${PROJECT_TESTS_DIR}/`,
        problem,
        FIX.runTests(command),
      ),
    );
  }

  return findings;
}
