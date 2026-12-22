// Reads a project's `remotion/src/kit_values.json`: the spec values its Kit
// draws with, such as the slide length and the title fonts.

import { readJson } from "../json_file.mjs";
import fs from "node:fs";
import path from "node:path";

/** Return the Kit's values, or `null` when the project has no such file. */
export function readKitValues(projectPath) {
  const file = path.join(projectPath, "remotion", "src", "kit_values.json");

  return fs.existsSync(file) ? readJson(file) : null;
}
