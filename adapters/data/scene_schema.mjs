// Reads `data/scene_schema.json`: the JSON Schema of a scene file.

import { DATA_DIR } from "../ace_weaver_paths.mjs";
import { readJson } from "../json_file.mjs";
import path from "node:path";

export const SCENE_SCHEMA_FILE = path.join(DATA_DIR, "scene_schema.json");

/** Return the schema. */
export function readSceneSchema(file = SCENE_SCHEMA_FILE) {
  return readJson(file);
}
