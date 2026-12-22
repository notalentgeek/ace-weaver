// Reads `data/video_extensions.json`: the file extensions that count as video.

import { AceWeaverError } from "../../errors.mjs";
import { DATA_DIR } from "../ace_weaver_paths.mjs";
import { ERROR } from "../../log_strings.mjs";
import { readJson } from "../json_file.mjs";
import path from "node:path";

/** @typedef {{ extensions: string[] }} VideoExtensionFile */

export const VIDEO_EXTENSIONS_FILE = path.join(
  DATA_DIR,
  "video_extensions.json",
);

/** Return the extensions, lowercase and without the dot. */
export function readVideoExtensions(file = VIDEO_EXTENSIONS_FILE) {
  /** @type {VideoExtensionFile} */
  const data = readJson(file);
  if (!Array.isArray(data.extensions)) {
    throw new AceWeaverError(ERROR.listMissing(file, "extensions"));
  }

  return Object.freeze(data.extensions);
}
