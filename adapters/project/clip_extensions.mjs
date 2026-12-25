// Reads a Remotion folder's `src/clip_extensions.json`: the file extensions of
// a video clip and of an image clip. A project has its own copy, so the lists
// always match what that project's Kit can draw.

import { AceWeaverError } from "../../errors.mjs";
import { ERROR } from "../../log_strings.mjs";
import { readJson } from "../json_file.mjs";
import fs from "node:fs";
import path from "node:path";

/** @typedef {{ image: string[], video: string[] }} ClipExtensions */

// A project made before images came with no file, and its Kit draws videos
// only, in the two formats every older `ace-weaver` accepted.
const OLD_PROJECT_EXTENSIONS = Object.freeze({
  image: Object.freeze([]),
  video: Object.freeze(["mov", "mp4"]),
});

/** Return where a Remotion folder keeps the file. */
export function clipExtensionsFile(remotionPath) {
  return path.join(remotionPath, "src", "clip_extensions.json");
}

/**
 * Read both lists of a Remotion folder: a project's `remotion/`, or
 * `ace-weaver`'s own template. Each is lowercase and without the dot.
 *
 * A folder without the file reads as video-only, MOV and MP4. An extension in
 * both lists is refused, because a clip must be one kind.
 *
 * @returns {ClipExtensions}
 */
export function readClipExtensions(remotionPath) {
  const file = clipExtensionsFile(remotionPath);
  if (!fs.existsSync(file)) {
    return OLD_PROJECT_EXTENSIONS;
  }

  /** @type {ClipExtensions} */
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
