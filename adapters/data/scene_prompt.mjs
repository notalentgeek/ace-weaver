// Reads `data/scene-prompt.txt`: the prompt that asks a chat, such as Claude or
// ChatGPT, to arrange the scenes. Each `{{NAME}}` in it is a blank that
// `core/scene_prompt.mjs` fills.

import { DATA_DIR } from "../ace_weaver_paths.mjs";
import { readText } from "../file_system.mjs";
import path from "node:path";

const SCENE_PROMPT_FILE = path.join(DATA_DIR, "scene-prompt.txt");

/** Return the prompt with its blanks. */
export function readScenePrompt(file = SCENE_PROMPT_FILE) {
  return readText(file);
}
