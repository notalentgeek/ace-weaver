// Tests for `adapters/project/kit_values.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/project/test_kit_values.mjs`

import { describe, test } from "node:test";
import { KIT_SPEC } from "../../test-helpers/fixture_values.mjs";
import { LIMIT, tempDir } from "../../test-helpers/tools.mjs";
import { readKitValues } from "../../../adapters/project/kit_values.mjs";
import { writeJson } from "../../../adapters/json_file.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("readKitValues", () => {
  test("reads the project's copy, and returns null without one", LIMIT, () => {
    const project = tempDir();
    assert.equal(readKitValues(project), null);
    fs.mkdirSync(path.join(project, "remotion", "src"), { recursive: true });
    writeJson(path.join(project, "remotion", "src", "kit_values.json"), {
      SLIDE_SECONDS: KIT_SPEC.SLIDE_SECONDS,
    });
    assert.equal(readKitValues(project).SLIDE_SECONDS, KIT_SPEC.SLIDE_SECONDS);
  });
});
