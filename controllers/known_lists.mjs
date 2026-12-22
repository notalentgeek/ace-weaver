// Reads the three known lists: the sports with their shot types, the venues,
// and the session types.

import { readSettings, SETTINGS_FILE } from "../adapters/settings.mjs";

/**
 * Read the three known lists: the sports, the venues, and the session types.
 */
export function readKnownLists(settingsFile = SETTINGS_FILE) {
  const settings = readSettings(settingsFile);

  return {
    sports: Object.keys(settings.sports),
    venues: settings.venues,
    sessionTypes: settings.session_types,
  };
}
