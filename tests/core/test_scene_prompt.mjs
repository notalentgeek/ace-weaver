// Tests for `core/scene_prompt.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/core/test_scene_prompt.mjs`

import { CONTENT, SPEC, STANDARD } from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import { scenePrompt } from "../../core/scene_prompt.mjs";
import assert from "node:assert/strict";

describe("scenePrompt", () => {
  test("fills every blank", LIMIT, () => {
    const filled = scenePrompt(
      "{{CEILING_SECONDS}} {{SIGN_OFF_SECONDS}} {{WARNING_SECONDS}} {{FPS}} {{SCENE_FILE}}",
      { fps: STANDARD.fps, sceneText: CONTENT.standard },
    );
    assert.equal(
      filled,
      `${SPEC.DELIVERABLE_CEILING_SECONDS} ${SPEC.SIGN_OFF_SECONDS} ${SPEC.DELIVERABLE_WARNING_SECONDS} ${STANDARD.fps} ${CONTENT.standard.trimEnd()}`,
    );
  });
  test("copies a dollar sign as it is", LIMIT, () => {
    const sceneText = "$& $1";
    assert.equal(
      scenePrompt("{{SCENE_FILE}}", { fps: STANDARD.fps, sceneText }),
      sceneText,
    );
  });
});
