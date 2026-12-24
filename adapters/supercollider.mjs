// Talks to SuperCollider: the `docker run` that renders a recipe with
// `sclang`, and the `\crackle` SynthDef a recipe must keep silent.

import { AceWeaverError } from "../errors.mjs";
import { ERROR } from "../log_strings.mjs";
import { runProgram } from "./program.mjs";
import {
  SUPERCOLLIDER_IMAGE,
  SUPERCOLLIDER_TIMEOUT_SECONDS,
} from "../values.mjs";

/**
 * Return the arguments of `docker` that render the recipe `name` in `folder`.
 * The folder is mounted as `/project`, so a recipe's `recordNRT` path of
 * `rendered/<name>.wav` lands in `<folder>/rendered/`. The container runs as
 * `user`, such as `1000:1000`, so the files it writes belong to that user.
 * `sclang` needs a writable home for its own settings, hence `HOME=/tmp`.
 */
export function supercolliderArgs({ folder, name, user }) {
  return [
    "run",
    "--rm",
    "--user",
    user,
    "-e",
    "HOME=/tmp",
    "-e",
    "QT_QPA_PLATFORM=offscreen",
    "-e",
    "QTWEBENGINE_DISABLE_SANDBOX=1",
    "-e",
    "XDG_RUNTIME_DIR=/tmp/runtime",
    "-v",
    `${folder}:/project`,
    "-w",
    "/project",
    SUPERCOLLIDER_IMAGE,
    name,
  ];
}

/** Render the recipe `name` inside `folder` with `sclang`, or throw. */
export function runRecipe({ folder, name, user }) {
  const result = runProgram(
    "docker",
    supercolliderArgs({ folder, name, user }),
    {
      timeoutSeconds: SUPERCOLLIDER_TIMEOUT_SECONDS,
    },
  );
  if (result.status !== 0) {
    throw new AceWeaverError(ERROR.supercolliderFailed(name, result.reason));
  }
}

/**
 * Return whether a recipe is free of an audible crackle: it has no `\crackle`,
 * or it sets amp 0.0 within reach of the token, on either side, so a change in
 * formatting doesn't trip the check. Loudness normalization lifts the -67 dB
 * `Dust2` ticks of a crackle into audible clicks.
 */
export function crackleIsSilent(text) {
  if (!text.includes("\\crackle")) {
    return true;
  }

  return (
    /\\crackle[^a-zA-Z_][\s\S]{0,200}amp[^a-zA-Z_][\s\S]{0,40}0\.0/.test(
      text,
    ) || /amp[^a-zA-Z_][\s\S]{0,40}0\.0[\s\S]{0,200}\\crackle/.test(text)
  );
}
