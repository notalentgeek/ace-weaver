// Gets `settings.json` ready before a command runs, so a first run in a fresh
// clone works, and an older file still does after `ace-weaver` learns a new
// key.

import { AceWeaverError } from "../errors.mjs";
import {
  createSettings,
  missingSettings,
  SETTINGS_EXAMPLE_FILE,
  SETTINGS_FILE,
} from "../adapters/settings.mjs";
import { ERROR, WARNING } from "../log_strings.mjs";
import { exists } from "../adapters/file_system.mjs";
import { RESULT } from "../strings.mjs";
import { shownPath } from "../adapters/ace_weaver_paths.mjs";

/**
 * Create a missing settings file from the example, unless `dryRun` is set, and
 * name each key an existing file lacks. Returns the text to print, which is
 * empty when the file is complete.
 */
export function prepareSettings({
  dryRun = false,
  settingsFile = SETTINGS_FILE,
}) {
  const file = shownPath(settingsFile);
  const example = shownPath(SETTINGS_EXAMPLE_FILE);
  if (!exists(settingsFile)) {
    if (!dryRun) {
      createWritable(settingsFile, file);
    }

    return RESULT.createdSettings(dryRun, file, example);
  }
  const keys = missingSettings(settingsFile);

  return keys.length === 0
    ? ""
    : `${WARNING.shown(WARNING.settingsMissing(file, keys, example))}\n`;
}

/**
 * Create the settings file, or raise `AceWeaverError` naming the file and the
 * reason when its folder can't be written, instead of a bare system error.
 */
function createWritable(settingsFile, shown) {
  try {
    createSettings(settingsFile);
  } catch (error) {
    if (error.code !== "EACCES" && error.code !== "EROFS") {
      throw error;
    }
    const reason =
      error.code === "EACCES" ? "permission denied" : "read-only file system";
    throw new AceWeaverError(ERROR.settingsNotWritable(shown, reason));
  }
}
