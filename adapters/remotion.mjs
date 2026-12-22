// Talks to a project's Remotion folder: the batch render, the type check, and
// the project's own tests.

import { CHECK_TIMEOUT_SECONDS, OFFTHREAD_CACHE_BYTES } from "../values.mjs";
import { ERROR } from "../log_strings.mjs";
import { makePrivateFolder } from "./file_system.mjs";
import { REMOTION_CLI } from "../project_paths.mjs";
import { runProgram } from "./program.mjs";
import fs from "node:fs";
import path from "node:path";

/**
 * Return the Remotion arguments that render one batch, run from `remotion/`.
 */
export function remotionBatchArgs({
  chrome,
  concurrency,
  frameTimeoutSeconds,
  job,
  missing = [],
  preview = false,
}) {
  // The Kit falls back only for the files in `missing`, and `preview` hides the
  // title and draws the scene label.
  const props = {
    ...(missing.length > 0 ? { missing } : {}),
    ...(preview ? { preview: true } : {}),
  };

  // The image format, the codec, the CRF, and the public folder come from
  // `remotion.config.ts`, so they have one home.
  return [
    "render",
    "src/index.ts",
    job.compId,
    path.join("..", job.file),
    `--frames=${job.start}-${job.start + job.count - 1}`,
    `--concurrency=${concurrency}`,
    `--timeout=${frameTimeoutSeconds * 1000}`,
    `--offthreadvideo-cache-size-in-bytes=${OFFTHREAD_CACHE_BYTES}`,
    ...(chrome ? [`--browser-executable=${chrome}`] : []),
    ...(Object.keys(props).length > 0
      ? [`--props=${JSON.stringify(props)}`]
      : []),
  ];
}

/**
 * Return the Remotion arguments that render the sound of a whole deliverable
 * as one WAV file, run from `remotion/`. Remotion renders no picture for it.
 */
export function remotionAudioArgs({ chrome, compId, file, missing = [] }) {
  return [
    "render",
    "src/index.ts",
    compId,
    path.join("..", file),
    "--codec=wav",
    ...(chrome ? [`--browser-executable=${chrome}`] : []),
    ...(missing.length > 0 ? [`--props=${JSON.stringify({ missing })}`] : []),
  ];
}

/** Run one batch with Remotion, with a time limit. Returns the exit status. */
export function renderBatchProcess({
  args,
  logFile,
  projectPath,
  tempDir,
  timeoutSeconds,
}) {
  const log = fs.openSync(logFile, "a");
  try {
    // `DBUS_SESSION_BUS_ADDRESS` is removed, because Chrome otherwise moves
    // itself out of the unit through the session bus, and the memory cap stops
    // applying to the process that uses the memory.
    const { DBUS_SESSION_BUS_ADDRESS: _bus, ...env } = process.env;
    const temp = tempDir;
    fs.rmSync(temp, { recursive: true, force: true });
    makePrivateFolder(temp);
    const result = runProgram(
      process.execPath,
      [path.join(projectPath, REMOTION_CLI), ...args],
      {
        cwd: path.join(projectPath, "remotion"),
        env: { ...env, TMPDIR: temp },
        stdio: ["ignore", log, log],
        timeoutSeconds,
      },
    );

    return result.status;
  } finally {
    fs.closeSync(log);
  }
}

/**
 * Run the project's test files with `node --test` inside `remotion/`, where
 * they find the project's own Kit and packages. The time limit stops a test
 * that never returns from holding `ace-weaver check` forever.
 */
export function runProjectTests(remotionPath, files) {
  // A `node --test` run started from inside another one inherits
  // `NODE_TEST_CONTEXT` and reports to the parent in a binary format, so the
  // variable is dropped. The TAP reporter is named because the default reporter
  // changes with the terminal, and only TAP prints `# fail <n>`.
  const { NODE_TEST_CONTEXT: _context, ...env } = process.env;
  const args = [
    "--test",
    "--test-reporter=tap",
    ...files.map((f) => path.join("tests", f)),
  ];
  const result = runProgram(process.execPath, args, {
    cwd: remotionPath,
    env,
    timeoutSeconds: CHECK_TIMEOUT_SECONDS,
  });

  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

/** Run the project's own TypeScript compiler with `--noEmit`. */
export function runTypeCheck(remotionPath) {
  const tsc = path.join(
    remotionPath,
    "node_modules",
    "typescript",
    "bin",
    "tsc",
  );
  if (!fs.existsSync(tsc)) {
    return { status: 1, output: ERROR.packagesMissing(tsc, remotionPath) };
  }
  const result = runProgram(
    process.execPath,
    [tsc, "--noEmit", "-p", remotionPath],
    { timeoutSeconds: CHECK_TIMEOUT_SECONDS },
  );

  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}
