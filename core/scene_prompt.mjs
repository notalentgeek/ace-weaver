// Fills the prompt that asks a chat to arrange the scenes of a project.

import { DELIVERABLE_CEILING_SECONDS, SIGN_OFF_SECONDS } from "../values.mjs";

/**
 * Return the prompt with every `{{NAME}}` filled. `sceneText` is the text of
 * the scene file, which closes the prompt.
 */
export function scenePrompt(template, { fps, sceneText }) {
  const values = {
    CEILING_SECONDS: DELIVERABLE_CEILING_SECONDS,
    FPS: fps,
    SCENE_FILE: sceneText.trimEnd(),
    SIGN_OFF_SECONDS,
  };

  // A function, because `$` in a replacement text has a meaning of its own.
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => values[name]);
}
