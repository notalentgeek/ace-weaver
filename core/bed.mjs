// Decides where the files of one bed render go.

import { BED_CHECK_FOLDER, publicPath } from "../project_paths.mjs";
import { freePath } from "../helpers/free_path.mjs";
import path from "node:path";

/**
 * Return every path a bed render uses. The recipe renders in its own working
 * folder under `render/bed-check/`, and the bed lands in `public/audio/`
 * under `name`, or the recipe's name, never overwriting an earlier bed.
 * `exists` answers whether a path is taken.
 *
 * bedPaths(
 *   { projectPath: "/p", recipe: "/r/dusk.scd", name: null },
 *   () => false,
 * )
 * -> { stem: "dusk", work: "/p/render/bed-check/dusk",
 *      copy: "/p/render/bed-check/dusk/dusk.scd",
 *      raw: "/p/render/bed-check/dusk/rendered/dusk.wav",
 *      listen: "/p/render/bed-check/dusk/dusk_x3.wav",
 *      output: "/p/public/audio/dusk.wav" }
 */
export function bedPaths({ name, projectPath, recipe }, exists) {
  const stem = path.basename(recipe, ".scd");
  const work = path.join(projectPath, BED_CHECK_FOLDER, stem);

  return {
    stem,
    work,
    copy: path.join(work, `${stem}.scd`),
    raw: path.join(work, "rendered", `${stem}.wav`),
    listen: path.join(work, `${stem}_x3.wav`),
    output: freePath(
      publicPath(projectPath, "audio"),
      name ?? stem,
      ".wav",
      exists,
    ),
  };
}

/** Return the `recordNRT` path a recipe must write, as the error names it. */
export function expectedRenderPath(stem) {
  return `rendered/${stem}.wav`;
}
