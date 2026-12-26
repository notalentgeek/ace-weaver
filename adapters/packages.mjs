// Downloads a project's npm packages once into a shared folder, and copies them
// into each project. Each lock file has its own folder there, named by a
// fingerprint of the file, so a project keeps the versions its
// `package-lock.json` pins even after `ace-weaver` moves to newer ones.

import { createHash } from "node:crypto";
import { PROGRAM_TIMEOUT_SECONDS } from "../values.mjs";
import { runProgram } from "./program.mjs";
import fs from "node:fs";
import path from "node:path";

// One download may take this long, which fits about 600 MB over a slow line.
const DOWNLOAD_TIMEOUT_SECONDS = PROGRAM_TIMEOUT_SECONDS * 6;

// Windows starts npm through its `.cmd` file.
const NPM = process.platform === "win32" ? "npm.cmd" : "npm";

/** Return the folder name a lock file's packages are kept under. */
export function lockKey(lockText) {
  return createHash("sha256").update(lockText).digest("hex").slice(0, 16);
}

/** Return the shared `node_modules` folder for the lock file `key`. */
export function sharedPackagesDir(cacheDir, key) {
  return path.join(cacheDir, "packages", key, "node_modules");
}

/**
 * Download the packages `remotionPath`'s lock file pins into `shared`, the
 * folder `sharedPackagesDir()` names. The download runs in a temporary folder
 * beside it, which is renamed only after `npm ci` succeeds, so a failed or
 * stopped download never leaves a half-filled folder behind. Returns the
 * status and the reason `runProgram()` gives; `run` replaces it in a test.
 */
export function downloadPackages({ remotionPath, shared, run = runProgram }) {
  const keyDir = path.dirname(shared);
  const staging = `${keyDir}.part-${process.pid}`;
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(staging, { recursive: true });
  for (const file of ["package.json", "package-lock.json"]) {
    fs.copyFileSync(path.join(remotionPath, file), path.join(staging, file));
  }
  const result = run(NPM, ["ci", "--no-bin-links"], {
    cwd: staging,
    timeoutSeconds: DOWNLOAD_TIMEOUT_SECONDS,
  });
  const done =
    result.status === 0 && fs.existsSync(path.join(staging, "node_modules"));
  if (!done || fs.existsSync(keyDir)) {
    // A second run may have finished the same download first; its copy wins.
    fs.rmSync(staging, { recursive: true, force: true });
  } else {
    fs.renameSync(staging, keyDir);
  }

  // `npm ci` can exit 0 without a `node_modules`, which still counts as failed.
  return { status: done ? 0 : result.status || 1, reason: result.reason };
}

/**
 * Copy the shared packages into `remotionPath/node_modules`, through a
 * temporary folder renamed at the end, so a stopped copy is never mistaken for
 * a finished one.
 */
export function copyPackages(shared, remotionPath) {
  const target = path.join(remotionPath, "node_modules");
  const part = `${target}.part`;
  fs.rmSync(part, { recursive: true, force: true });
  fs.cpSync(shared, part, { recursive: true });
  fs.renameSync(part, target);
}
