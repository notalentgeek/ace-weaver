// Gets `settings.json` ready before a command runs, so a first run in a fresh
// clone works, and an older file still does after `ace-weaver` learns a new
// key.

import {
  createSettings,
  missingSettings,
  SETTINGS_EXAMPLE_FILE,
  SETTINGS_FILE,
} from "../adapters/settings.mjs";
import { exists } from "../adapters/file_system.mjs";
import { RESULT } from "../strings.mjs";
import { shownPath } from "../adapters/ace_weaver_paths.mjs";
import { WARNING } from "../log_strings.mjs";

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
      createSettings(settingsFile);
    }

    return RESULT.createdSettings(dryRun, file, example);
  }
  const keys = missingSettings(settingsFile);

  return keys.length === 0
    ? ""
    : `${WARNING.shown(WARNING.settingsMissing(file, keys, example))}\n`;
}
