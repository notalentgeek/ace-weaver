// Reads and writes `settings.json`, which holds everything that differs per
// person or per machine: the Chrome path, the sign-off text, the WIP roots, the
// sports with their shot types, the venues, and the session types. It lives in
// `~/.config/ace-weaver/`, outside the repository, because it names real
// folders and places.
//
// `settings.json.example` is the public copy, with every key and a neutral
// value. It stands in for `settings.json` while that file is missing, and for
// each key an older `settings.json` lacks. The first value of `wip_roots`,
// `sports`, `venues`, and `session_types` is the default.

import {
  ACE_WEAVER_ROOT,
  shownPath,
  USER_CONFIG_DIR,
} from "./ace_weaver_paths.mjs";
import { AceWeaverError } from "../errors.mjs";
import { ERROR } from "../log_strings.mjs";
import { isFilledText } from "../helpers/text.mjs";
import { jsonList, readJson } from "./json_file.mjs";
import { makeFolder, writeText } from "./file_system.mjs";
import fs from "node:fs";
import path from "node:path";

/**
 * @typedef {{ universal: string[], sports: Object<string, string[]> }}
 * ShotTypeCatalog
 */

// `ACE_WEAVER_SETTINGS` names another settings file for one run, such as
// `ACE_WEAVER_SETTINGS=~/other.json ace-weaver new`.
export const SETTINGS_FILE = settingsFileFor({
  env: process.env,
  configDir: USER_CONFIG_DIR,
});

export const SETTINGS_EXAMPLE_FILE = path.join(
  ACE_WEAVER_ROOT,
  "settings.json.example",
);

const LIST_KEYS = ["session_types", "universal_shot_types", "venues"];

// ------------------------------------------------------------
// The Whole File
// ------------------------------------------------------------

/**
 * Return the settings, with the example's value for every key that `file`
 * lacks, or raise `AceWeaverError` naming the key whose value can't be used.
 */
export function readSettings(file = SETTINGS_FILE) {
  const settings = { ...readJson(SETTINGS_EXAMPLE_FILE), ...ownSettings(file) };
  const shown = shownPath(file);
  if (typeof settings.chrome_path !== "string") {
    throw new AceWeaverError(ERROR.badChromePath(shown));
  }
  if (!isFilledText(settings.sign_off_text)) {
    throw new AceWeaverError(ERROR.badSignOffText(shown));
  }
  if (!isTextList(settings.wip_roots)) {
    throw new AceWeaverError(ERROR.badWipRoots(shown));
  }
  for (const key of LIST_KEYS) {
    if (!isTextList(settings[key])) {
      throw new AceWeaverError(ERROR.listMissing(shown, key));
    }
  }
  if (!isSportMap(settings.sports)) {
    throw new AceWeaverError(ERROR.sportsMissing(shown));
  }

  return Object.freeze(settings);
}

/** Replace the given keys of the settings file, and keep every other key. */
export function updateSettings(file, changes) {
  writeText(file, settingsText({ ...readSettings(file), ...changes }));
}

/** Return the text of a settings file: one line per list. */
export function settingsText(settings) {
  const lines = Object.entries(settings).map(
    ([key, value]) => `  ${JSON.stringify(key)}: ${valueText(value)}`,
  );

  return `{\n${lines.join(",\n")}\n}\n`;
}

/** Write a missing settings file as a copy of the example, with its folder. */
export function createSettings(file = SETTINGS_FILE) {
  makeFolder(path.dirname(file));
  writeText(file, fs.readFileSync(SETTINGS_EXAMPLE_FILE, "utf8"));
}

/**
 * Return the settings file: the one `ACE_WEAVER_SETTINGS` names, resolved from
 * the current folder, or `settings.json` in `configDir`. An empty variable
 * counts as unset.
 */
export function settingsFileFor({ env, configDir }) {
  const named = env.ACE_WEAVER_SETTINGS;

  return named ? path.resolve(named) : path.join(configDir, "settings.json");
}

/** Return the keys of the example that the settings file lacks. */
export function missingSettings(file = SETTINGS_FILE) {
  const own = ownSettings(file);

  return Object.keys(readJson(SETTINGS_EXAMPLE_FILE)).filter(
    (key) => !(key in own),
  );
}

/** Return what the settings file itself holds, or nothing without a file. */
function ownSettings(file) {
  return fs.existsSync(file) ? readJson(file) : {};
}

function isTextList(value) {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

function isSportMap(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.values(value).every(isTextList)
  );
}

function valueText(value) {
  if (isTextList(value)) {
    return jsonList(value);
  }
  if (isSportMap(value)) {
    const lines = Object.entries(value).map(
      ([key, list]) => `    ${JSON.stringify(key)}: ${jsonList(list)}`,
    );

    return lines.length === 0 ? "{}" : `{\n${lines.join(",\n")}\n  }`;
  }

  return JSON.stringify(value);
}

// ------------------------------------------------------------
// One Part of the File
// ------------------------------------------------------------

/** Return this machine's Chrome. */
export function readChromePath(file = SETTINGS_FILE) {
  return readSettings(file).chrome_path;
}

/** Return the known session types, in the order they were set. */
export function readSessionTypes(file = SETTINGS_FILE) {
  return readSettings(file).session_types;
}

/**
 * Return the catalog: the universal shot types, and each sport's own.
 *
 * @returns {ShotTypeCatalog}
 */
export function readShotTypes(file = SETTINGS_FILE) {
  const { sports, universal_shot_types: universal } = readSettings(file);

  return Object.freeze({ universal, sports });
}

/** Return the known venues, in the order they were set. */
export function readVenues(file = SETTINGS_FILE) {
  return readSettings(file).venues;
}

/** Write the known session types. */
export function writeSessionTypes(file, sessionTypes) {
  updateSettings(file, { session_types: sessionTypes });
}

/** Write the catalog. The sports keep the order they are given in. */
export function writeShotTypes(file, { sports, universal }) {
  updateSettings(file, { sports, universal_shot_types: universal });
}

/** Write the known venues. */
export function writeVenues(file, venues) {
  updateSettings(file, { venues });
}
