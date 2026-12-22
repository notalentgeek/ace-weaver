// Gives a project its npm packages without a download per project: the first
// project of a lock file downloads them into the shared folder, and every
// project copies them from there.

import { AceWeaverError } from "../errors.mjs";
import {
  copyPackages,
  downloadPackages,
  lockKey,
  sharedPackagesDir,
} from "../adapters/packages.mjs";
import { ERROR, PROBLEM } from "../log_strings.mjs";
import { exists, readText } from "../adapters/file_system.mjs";
import { PACKAGES_FOLDER } from "../project_paths.mjs";
import { RESULT } from "../strings.mjs";
import { shownPath, USER_CACHE_DIR } from "../adapters/ace_weaver_paths.mjs";
import path from "node:path";

/**
 * Put the packages into `projectPath/remotion/node_modules` when they are
 * missing, downloading them first only when the shared folder lacks this lock
 * file's packages. `say(line)` prints progress at once, because a download
 * takes about a minute. Does nothing for a project without a
 * `package-lock.json`, which `npm ci` can't install from. Raises
 * `AceWeaverError` with the manual command when the download fails.
 */
export function preparePackages({
  projectPath,
  cacheDir = USER_CACHE_DIR,
  say = () => {},
  download = downloadPackages,
  copy = copyPackages,
}) {
  const remotionPath = path.join(projectPath, "remotion");
  const lock = path.join(remotionPath, "package-lock.json");
  if (exists(path.join(projectPath, PACKAGES_FOLDER)) || !exists(lock)) {
    return;
  }
  const shared = sharedPackagesDir(cacheDir, lockKey(readText(lock)));
  if (!exists(shared)) {
    say(RESULT.downloadingPackages(shownPath(shared)));
    const { status, reason } = download({ remotionPath, shared });
    if (status !== 0) {
      const why = reason || PROBLEM.noOutput;
      throw new AceWeaverError(
        ERROR.packagesDownloadFailed(why, shownPath(remotionPath)),
      );
    }
  }
  copy(shared, remotionPath);
  say(RESULT.copiedPackages(PACKAGES_FOLDER));
}
