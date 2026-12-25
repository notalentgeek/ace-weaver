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
import {
  exists,
  listFileNames,
  projectTestFiles,
  readText,
} from "../adapters/file_system.mjs";
import { finding } from "../core/finding.mjs";
import { FIX, PROBLEM } from "../log_strings.mjs";
import { formatName, imageKind } from "../core/image_frames.mjs";
import {
  inPublic,
  MONOGRAM,
  PACKAGES_FOLDER,
  PROJECT_FILE,
  PROJECT_TESTS_DIR,
  publicPath,
  SIGN_OFF_FONT,
} from "../project_paths.mjs";
import { planFix } from "./fix.mjs";
import { readClipExtensions } from "../adapters/project/clip_extensions.mjs";
import { readFrameDelays } from "./image_kinds.mjs";
import { readKnownLists } from "./known_lists.mjs";
import {
  readSceneSchema,
  SCENE_SCHEMA_FILE,
} from "../adapters/data/scene_schema.mjs";
import { readShotTypes, SETTINGS_FILE } from "../adapters/settings.mjs";
import { runProjectTests, runTypeCheck } from "../adapters/remotion.mjs";
import { sceneFiles } from "../adapters/project/scene.mjs";
import { splitName } from "../helpers/file_name.mjs";
import path from "node:path";

// Allowed Values File, Relative to the Project
const ALLOWED_VALUES_NAME = "remotion/src/allowed_values.json";

/**
 * Run `ace-weaver check` on a project and return every finding, in group order.
 */
export function runCheck({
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
      schema: readSceneSchema(sceneSchemaFile),
      extensions,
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

/** Return one broken convention per name `ace-weaver fix` would change. */
function checkNames(projectPath, settings) {
  let changes;
  try {
    changes = planFix(projectPath, settings);
  } catch (error) {
    return [
      finding(
        "error",
        "names",
        PROBLEM.cantCompare(PROJECT_FILE, error.message),
        FIX.fixNamedFile,
      ),
    ];
  }

  return changes.map((c) =>
    finding(
      "convention",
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
        "error",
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
        FIX.copyFromTemplate,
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
 * turn an unreadable image into an error finding instead of stopping, so the
 * check still reports everything else.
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
          "error",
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
 * Check each scene file against the scene schema, the files it names, and the
 * length rules, then name every clip no scene file uses.
 */
function checkScenes(projectPath, settings, { extensions, schema }) {
  const findings = [];
  const used = new Set();
  const files = sceneFiles(projectPath);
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

      continue;
    }
    const shapeFindings = sceneShapeFindings(scenePath, timeline, schema);
    findings.push(...shapeFindings);
    if (shapeFindings.some((f) => f.level === "error")) {
      continue;
    }
    const named = filesNamedBy(timeline);
    for (const clip of named.clips) {
      used.add(clip);
    }
    const present = new Set(
      [...named.clips, ...named.media].filter((file) =>
        exists(publicPath(projectPath, file)),
      ),
    );
    findings.push(
      ...sceneFindings(scenePath, timeline, { present, fps: settings.fps }),
    );
  }
  if (files.length > 0) {
    const clipsPath = publicPath(projectPath, "clips");
    const clipNames = exists(clipsPath) ? listFileNames(clipsPath) : [];
    findings.push(
      ...unusedClipFindings(clipNames, {
        used,
        extensions,
      }),
    );
  }

  return findings;
}

/**
 * Check `remotion/`: the packages, the sign-off font, the monogram, the type
 * check, and the project's own tests. `typeCheck` runs `tsc --noEmit` and
 * `runTests` runs the tests, each returning a status and the output; tests
 * replace both, because the real ones need the project's packages.
 */
function checkRemotion(projectPath, { runTests, typeCheck }) {
  const findings = [];
  if (!exists(publicPath(projectPath, SIGN_OFF_FONT))) {
    findings.push(
      finding(
        "error",
        inPublic(SIGN_OFF_FONT),
        PROBLEM.noSignOffFont,
        FIX.runNewForFonts,
      ),
    );
  }
  if (!exists(publicPath(projectPath, MONOGRAM))) {
    findings.push(
      finding(
        "error",
        inPublic(MONOGRAM),
        PROBLEM.noMonogram,
        FIX.runNewForMonogram,
      ),
    );
  }
  const remotionPath = path.join(projectPath, "remotion");
  if (!exists(path.join(projectPath, PACKAGES_FOLDER))) {
    findings.push(
      finding(
        "error",
        "remotion/node_modules/",
        PROBLEM.noPackages,
        FIX.installPackages,
      ),
    );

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
          "error",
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
        FIX.copyTests,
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
      finding("error", `${PROJECT_TESTS_DIR}/`, problem, FIX.runTests(command)),
    );
  }

  return findings;
}
