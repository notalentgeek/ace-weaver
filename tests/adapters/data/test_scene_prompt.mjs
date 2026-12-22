// Tests for `adapters/data/scene_prompt.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/data/test_scene_prompt.mjs`

import { CONTENT, STANDARD } from "../../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { LIMIT, tempDir } from "../../test-helpers/tools.mjs";
import { readAllowedValues } from "../../../adapters/project/allowed_values.mjs";
import { readScenePrompt } from "../../../adapters/data/scene_prompt.mjs";
import { scenePrompt } from "../../../core/scene_prompt.mjs";
import { TEMPLATE_DIR } from "../../../adapters/ace_weaver_paths.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("readScenePrompt", () => {
  test("returns the text of the file", LIMIT, () => {
    const file = path.join(tempDir(), "scene-prompt.txt");
    fs.writeFileSync(file, CONTENT.standard);
    assert.equal(readScenePrompt(file), CONTENT.standard);
  });
  test("the prompt has no blank that stays empty", LIMIT, () => {
    const filled = scenePrompt(readScenePrompt(), {
      fps: STANDARD.fps,
      sceneText: CONTENT.standard,
    });
    assert.doesNotMatch(filled, /\{\{|undefined/);
  });
  test("the prompt names every layout and every anchor letter", LIMIT, () => {
    const text = readScenePrompt();
    const allowed = readAllowedValues(TEMPLATE_DIR);
    for (const layout of allowed.layouts) {
      assert.ok(text.includes(`- ${layout}: `), layout);
    }
    for (const letters of [allowed.anchor_rows, allowed.anchor_columns]) {
      assert.ok(text.includes(Object.keys(letters).join(", ")));
    }
  });
});
