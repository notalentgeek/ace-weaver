// Reads and writes JSON files. It knows the format, not what a file holds.

import { AceWeaverError } from "../errors.mjs";
import { ERROR } from "../log_strings.mjs";
import { writeText } from "./file_system.mjs";
import fs from "node:fs";

/** Return one list on one line, the form `settings.json` keeps. */
export function jsonList(values) {
  return `[${values.map((value) => JSON.stringify(value)).join(", ")}]`;
}

/** Return `value` as JSON text: two-space indent and a final newline. */
export function jsonText(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** Read a JSON file, or raise `AceWeaverError` naming the file. */
export function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new AceWeaverError(ERROR.unreadable(file, error.message));
  }
}

/** Write `value` to a JSON file, replacing what it held. */
export function writeJson(file, value) {
  writeText(file, jsonText(value));
}
