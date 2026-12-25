// Reads `data/clip_extensions.json`: the file extensions of a video clip and
// of an image clip.

import { AceWeaverError } from "../../errors.mjs";
import { DATA_DIR } from "../ace_weaver_paths.mjs";
import { ERROR } from "../../log_strings.mjs";
import { readJson } from "../json_file.mjs";
import path from "node:path";

/** @typedef {{ image: string[], video: string[] }} ClipExtensionFile */

export const CLIP_EXTENSIONS_FILE = path.join(DATA_DIR, "clip_extensions.json");

/**
 * Return both lists, lowercase and without the dot.
 *
 * An extension in both lists is refused, because a clip must be one kind.
 */
export function readClipExtensions(file = CLIP_EXTENSIONS_FILE) {
  /** @type {ClipExtensionFile} */
  const data = readJson(file);
  for (const kind of ["image", "video"]) {
    if (!Array.isArray(data[kind])) {
      throw new AceWeaverError(ERROR.listMissing(file, kind));
    }
  }

  const shared = data.video.find((extension) => data.image.includes(extension));
  if (shared !== undefined) {
    throw new AceWeaverError(ERROR.extensionInBoth(file, shared));
  }

  return Object.freeze({
    image: Object.freeze(data.image),
    video: Object.freeze(data.video),
  });
}
