// The steps of `ace-weaver bed`, which renders a SuperCollider recipe and
// folds it into a seamless 30 s bed in `public/audio/`.

import { AceWeaverError } from "../errors.mjs";
import { bedPaths, expectedRenderPath } from "../core/bed.mjs";
import { buildImage, dockerUser, imageExists } from "../adapters/docker.mjs";
import {
  copyFile,
  exists,
  makeFolder,
  readBytes,
  readText,
  writeBytes,
  writeText,
} from "../adapters/file_system.mjs";
import { crackleIsSilent, runRecipe } from "../adapters/supercollider.mjs";
import { ERROR } from "../log_strings.mjs";
import { foldBed } from "../core/bed_loop.mjs";
import { RESULT } from "../strings.mjs";
import { SUPERCOLLIDER_IMAGE } from "../values.mjs";
import { SUPERCOLLIDER_IMAGE_DIR } from "../adapters/ace_weaver_paths.mjs";
import path from "node:path";

/**
 * Run `ace-weaver bed`. `name` is `null` for the recipe's own name.
 * `allowCrackle` skips the crackle check, and `noFold` copies the render as it
 * is. `render` runs SuperCollider, and `prepareImage` builds its image; a test
 * passes its own. Returns the lines to print.
 */
export function runBed({
  allowCrackle,
  dryRun,
  name,
  noFold,
  prepareImage = prepareSupercolliderImage,
  projectPath,
  recipe,
  render = runRecipe,
}) {
  const text = readRecipe(recipe, allowCrackle);
  const paths = bedPaths({ name, projectPath, recipe }, exists);
  const plan = RESULT.bedPlan(recipe, paths.work, paths.output);
  if (dryRun) {
    return [plan, RESULT.dryRun];
  }
  // `sclang` can't create `rendered/`, and it exits with 0 when it can't open
  // its output file, so the folder is made first.
  makeFolder(path.dirname(paths.raw));
  writeText(paths.copy, text);
  prepareImage();
  render({
    folder: paths.work,
    name: path.basename(paths.copy),
    user: dockerUser(),
  });
  if (!exists(paths.raw)) {
    throw new AceWeaverError(
      ERROR.bedNoRender(paths.raw, expectedRenderPath(paths.stem)),
    );
  }
  makeFolder(path.dirname(paths.output));

  return [plan, ...(noFold ? copyRender(paths) : foldRender(paths))];
}

/**
 * Return the recipe's text, or throw when it is missing or carries an
 * audible crackle and `allowCrackle` is off.
 */
export function readRecipe(recipe, allowCrackle) {
  if (!exists(recipe)) {
    throw new AceWeaverError(ERROR.noRecipe(recipe));
  }
  const text = readText(recipe);
  if (!allowCrackle && !crackleIsSilent(text)) {
    throw new AceWeaverError(ERROR.bedLoud(recipe));
  }

  return text;
}

/** Build the SuperCollider image once, when Docker doesn't hold it yet. */
export function prepareSupercolliderImage() {
  if (!imageExists(SUPERCOLLIDER_IMAGE)) {
    buildImage(SUPERCOLLIDER_IMAGE, SUPERCOLLIDER_IMAGE_DIR);
  }
}

/** Fold the render into the bed and the listening file, and return the lines. */
export function foldRender(paths) {
  const { bed, listen, lines } = foldBed(readBytes(paths.raw));
  writeBytes(paths.output, bed);
  writeBytes(paths.listen, listen);

  return [...lines, RESULT.bedDone(paths.output, paths.listen)];
}

/** Copy the render as it is, and return the line. */
export function copyRender(paths) {
  copyFile(paths.raw, paths.output);

  return [RESULT.bedCopied(paths.output)];
}
