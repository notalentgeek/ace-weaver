// Starts a render safely, whatever it renders: the checks before it, the fresh
// measurements, the one render per project, the systemd unit with its memory
// caps, and the question when something looks wrong. `ace-weaver render` and
// `ace-weaver preview` both start here, so `ace-weaver render stop` and
// `ace-weaver render status` cover both.

import { ACE_WEAVER_FILE } from "../adapters/ace_weaver_paths.mjs";
import { AceWeaverError } from "../errors.mjs";
import { chosenDeliverables } from "../core/batch.mjs";
import { clipMeasurer, remeasureScenes } from "./remeasure_scenes.mjs";
import {
  countFrames,
  ffmpegProcess,
  measureLoudnessProcess,
} from "../adapters/ffmpeg.mjs";
import {
  diskWarning,
  fallbackLines,
  filesNeeded,
  launchCheck,
  refusalLines,
} from "../core/launch.mjs";
import { ERROR, WARNING } from "../log_strings.mjs";
import {
  exists,
  freeBytes,
  makeFolder,
  remove,
  renderingProcess,
  renderTempDir,
  symlinksUnder,
  takeRenderLock,
} from "../adapters/file_system.mjs";
import { filesNamedBy } from "../core/project_check.mjs";
import {
  inPublic,
  PACKAGES_FOLDER,
  publicPath,
  RENDER_LOG_FILE,
  RENDER_STOP_FLAG,
} from "../project_paths.mjs";
import {
  pause,
  renderUnitName,
  startUnit,
  systemctlUser,
  systemdRunArgs,
  systemdUsable,
  unitActive,
} from "../adapters/systemd.mjs";
import { preparePackages } from "./packages.mjs";
import { QUESTION, RESULT } from "../strings.mjs";
import { readClipExtensions } from "../adapters/project/clip_extensions.mjs";
import { readDeliverables, readScene } from "../adapters/project/scene.mjs";
import { readKitValues } from "../adapters/project/kit_values.mjs";
import { readProject } from "../adapters/project/project.mjs";
import { renderBatches } from "./render_batches.mjs";
import { renderBatchProcess } from "../adapters/remotion.mjs";
import { renderPassOn, renderSettings } from "../core/command_line.mjs";
import { runCompositions } from "./compositions.mjs";
import { runExtractLastFrame } from "./extract_last_frame.mjs";
import { runFinishSelfTest } from "./finish.mjs";
import { runRenderStop } from "./render_control.mjs";
import { SETTINGS_FILE } from "../adapters/settings.mjs";
import path from "node:path";

// The render asks this after it starts with a fallback or with too little disk
// space.
export const STOP_QUESTION = QUESTION.stopTheRender;

/**
 * Start a render of one `kind`, or with `dryRun` say what would start. Returns
 * the lines to print.
 *
 * `kind` is what `ace-weaver render` and `ace-weaver preview` differ in:
 * - `command`, the command the unit runs again with `--in-unit`
 * - `allowsNull`, whether a scene file may have no bed or background yet
 * - `selfTest`, whether the finish step is tried before the start
 * - `sceneLabels`, whether the picture names the scene and the frame
 * - `videos`, the numbers of the deliverables it works on, or `null` for all
 * - `plan(project)`, the `summary` line, and the `jobs`, `clear(tools)`, and
 *   `finish(tools)` that `renderBatches()` uses
 *
 * `given` replaces any of `realTools()`; only tests and the stop question do.
 */
export function launchRender(kind, request, given = {}) {
  const { dryRun, inUnit = false, options, projectPath } = request;
  const tools = realTools(projectPath, given);
  const needsPackages = !exists(path.join(projectPath, PACKAGES_FOLDER));
  if (!dryRun) {
    tools.packages({ projectPath, say: tools.say });
  }
  const before = readState(kind, request);
  const tempDir = renderTempDir(projectPath, before.project.index, tools.home);
  const disk = diskWarning({
    free: tools.freeSpace(tempDir),
    fps: before.project.fps,
    folder: tempDir,
  });
  const warnings = (state) => [
    ...fallbackLines(state.missing),
    ...(disk === null ? [] : [WARNING.shown(disk)]),
  ];
  const unit = renderUnitName(path.basename(projectPath));

  // The unit itself can't always reach systemd, but it does have the limits.
  const caps = inUnit || (tools.platform === "linux" && tools.hasSystemd());
  if (dryRun) {
    return [
      before.plan.summary,
      ...warnings(before),
      ...(needsPackages ? [RESULT.wouldCopyPackages(PACKAGES_FOLDER)] : []),
      RESULT.wouldPrepare(!kind.selfTest),
      caps ? RESULT.wouldStartUnit(unit) : RESULT.wouldRenderHere,
    ];
  }

  // Enter stops the render, and no answer lets it run. The lines so far are
  // shown above the question, so they are handed over and not printed again.
  const stopWanted = (state, lines) =>
    warnings(state).length > 0 && tools.ask(STOP_QUESTION, lines.splice(0));
  const report = (state, prepared) => [
    state.plan.summary,
    ...prepared,
    ...warnings(state),
  ];

  if (caps && !inUnit) {
    // Checked before anything is written, so a running render never sees its
    // scene files change under it.
    if (unitActive(tools.systemctl, unit)) {
      throw new AceWeaverError(ERROR.unitRunning(unit));
    }
    const holder = renderingProcess(projectPath);
    if (holder !== null) {
      throw new AceWeaverError(ERROR.renderLocked(holder));
    }
    makeFolder(path.join(projectPath, "render"));
    const { prepared, state } = prepareProject(kind, request, before, tools);

    // A unit stopped by force or killed stays loaded as failed, and
    // `systemd-run` refuses a new unit with its name until that is cleared.
    tools.systemctl(["reset-failed", unit]);
    const status = tools.launch(
      systemdRunArgs({
        unit,
        projectPath,
        env: tools.env,
        node: process.execPath,
        aceWeaverPath: ACE_WEAVER_FILE,
        passOn: renderPassOn(options),
        command: kind.command,
      }),
    );
    if (status !== 0) {
      throw new AceWeaverError(ERROR.unitNotStarted(unit));
    }
    const lines = [
      ...report(state, prepared),
      RESULT.startedUnit(unit),
      RESULT.watchIt,
    ];

    // The unit renders while the question waits, so no time is lost.
    if (stopWanted(state, lines)) {
      lines.push(
        ...runRenderStop({
          projectPath,
          force: false,
          systemctl: tools.systemctl,
          wait: tools.wait,
        }),
      );
    }

    return lines;
  }

  const release = takeRenderLock(projectPath);
  try {
    // The unit renders what the process that launched it left on disk.
    const { prepared, state } = inUnit
      ? { state: before, prepared: [] }
      : prepareProject(kind, request, before, tools);
    const lines = report(state, prepared);

    // The render runs in this terminal, so the question comes first.
    if (!inUnit && stopWanted(state, lines)) {
      tools.reportFailure();

      return [...lines, RESULT.notStarted];
    }
    makeFolder(path.join(projectPath, "render"));

    // A flag left by an earlier stop would end this render at once.
    remove(path.join(projectPath, RENDER_STOP_FLAG));

    return [
      ...lines,
      ...renderBatches({
        projectPath,
        plan: state.plan,
        settings: state.settings,
        sceneLabels: kind.sceneLabels,
        missing: state.missing.map((m) => m.path),
        disk,
        caps,
        tempDir,
        tools,
      }),
    ];
  } finally {
    release();
  }
}

/**
 * Return everything outside `ace-weaver` a render uses, or a test's own
 * `given`.
 */
function realTools(projectPath, given) {
  const logFile = path.join(projectPath, RENDER_LOG_FILE);
  const tools = {
    platform: process.platform,
    env: process.env,
    now: () => new Date(),
    settingsFile: SETTINGS_FILE,
    hasSystemd: systemdUsable,
    systemctl: systemctlUser,
    launch: startUnit,
    wait: pause,
    freeSpace: freeBytes,
    ask: () => false,
    say: (line) => process.stdout.write(`${line}\n`),
    packages: preparePackages,
    reportFailure: () => {},
    render: (job, { args, tempDir, timeoutSeconds }) =>
      renderBatchProcess({
        projectPath,
        args,
        timeoutSeconds,
        logFile,
        tempDir,
      }),
    renderAudio: (audio, { args, tempDir, timeoutSeconds }) =>
      renderBatchProcess({
        projectPath,
        args,
        timeoutSeconds,
        logFile,
        tempDir,
      }),
    ffmpeg: (args) => ffmpegProcess({ projectPath, args, logFile }),
    measureLoudness: (input) => measureLoudnessProcess(projectPath, input),
    frames: (file) => countFrames(projectPath, file),
    compose: (needed) =>
      runCompositions({ projectPath, dryRun: false, needed }),
    extract: (clips) =>
      runExtractLastFrame({ projectPath, dryRun: false, clips }),
    ...given,
  };
  const selfTest = () =>
    runFinishSelfTest({
      project: readProject(projectPath),
      ffmpeg: tools.ffmpeg,
      measureLoudness: tools.measureLoudness,
    });

  return { selfTest, ...tools };
}

/**
 * Read the project as it is on disk, refuse one that can't render, and plan the
 * render from it.
 */
function readState(kind, { options, projectPath }) {
  const settings = renderSettings(options);
  const deliverables = readDeliverables(projectPath, kind.videos);
  const project = readProject(projectPath);
  const checked = chosenDeliverables(deliverables, kind.videos);
  const { extract, missing, refusals } = preLaunchCheck(projectPath, checked, {
    allowNull: kind.allowsNull,
  });
  if (refusals.length > 0) {
    throw new AceWeaverError(ERROR.cantStart(refusalLines(refusals)));
  }

  return {
    settings,
    project,
    checked,
    missing,
    extract,
    plan: kind.plan({ projectPath, settings, project, deliverables }),
  };
}

/**
 * Bring the files a render reads up to date, then read the project again.
 * Returns the new `state`, and the lines that say what was done.
 */
function prepareProject(kind, request, { checked, project }, tools) {
  const { projectPath } = request;
  const measure = tools.measure ?? clipMeasurer(projectPath, project.fps);
  const written = remeasureScenes({
    projectPath,
    deliverables: checked,
    fps: project.fps,
    measure,
  });
  tools.compose(checked.map((d) => d.scenePath));

  // Every last frame is made again, so a clip exported again never keeps an old
  // one; the launch stops only when one is still missing.
  tools.extract(
    checked.flatMap(
      ({ scenePath }) => filesNamedBy(readScene(projectPath, scenePath)).clips,
    ),
  );
  const state = readState(kind, request);
  if (state.extract) {
    throw new AceWeaverError(ERROR.lastFrameStillMissing);
  }
  const prepared = [
    written.length > 0
      ? RESULT.measuredAndUpdated(written.map(inPublic))
      : RESULT.measured,
  ];
  if (kind.selfTest) {
    tools.selfTest();
    prepared.push(RESULT.selfTestPassed);
  }

  return { state, prepared };
}

/**
 * Read what a render needs, and check it. Returns `refusals`, the problems that
 * stop the launch, `missing`, each file that starts with a fallback, and
 * `extract`, whether any `-last.png` is missing. Reads only.
 */
export function preLaunchCheck(
  projectPath,
  deliverables,
  { allowNull = false } = {},
) {
  const scenes = deliverables.map(({ scenePath }) => ({
    scenePath,
    timeline: readScene(projectPath, scenePath),
  }));
  const kit = readKitValues(projectPath);
  const imageExtensions = readClipExtensions(
    path.join(projectPath, "remotion"),
  ).image;
  const needed = filesNeeded(scenes, kit, imageExtensions);

  return launchCheck({
    scenes,
    kit,
    allowNull,
    imageExtensions,
    hasPackages:
      exists(path.join(projectPath, PACKAGES_FOLDER)) ||
      exists(path.join(projectPath, "remotion", "package-lock.json")),
    present: new Set(
      needed.filter((file) => exists(publicPath(projectPath, file))),
    ),
    symlinks: symlinksUnder(publicPath(projectPath)),
  });
}
