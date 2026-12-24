// Reads a Remotion folder's `src/allowed_values.json`: the layouts, the anchor
// grid, and the tile fits the Kit accepts. A project has its own copy, so a
// check always matches what that project's Kit accepts.

import { AceWeaverError } from "../../errors.mjs";
import { ERROR } from "../../log_strings.mjs";
import { readJson } from "../json_file.mjs";
import path from "node:path";

/**
 * @typedef {{ layouts: string[], anchors: object, tile_fits: string[] }}
 *   AllowedValues
 */

/** Return where a Remotion folder keeps the file. */
export function allowedValuesFile(remotionPath) {
  return path.join(remotionPath, "src", "allowed_values.json");
}

/**
 * Read the allowed values of a Remotion folder: a project's `remotion/`, or
 * `ace-weaver`'s own template.
 *
 * @returns {AllowedValues}
 */
export function readAllowedValues(remotionPath) {
  const file = allowedValuesFile(remotionPath);
  const allowed = readJson(file);
  if (!Array.isArray(allowed.layouts)) {
    throw new AceWeaverError(ERROR.listMissing(file, "layouts"));
  }
  if (!Array.isArray(allowed.tile_fits)) {
    throw new AceWeaverError(ERROR.fitsMissing(file));
  }

  return allowed;
}
