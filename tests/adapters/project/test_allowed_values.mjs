// Tests for `adapters/project/allowed_values.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/project/test_allowed_values.mjs`

import { AceWeaverError } from "../../../errors.mjs";
import { ALLOWED_VALUES, LIMIT, tempDir } from "../../test-helpers/tools.mjs";
import {
  allowedValuesFile,
  readAllowedValues,
} from "../../../adapters/project/allowed_values.mjs";
import { describe, test } from "node:test";
import { PATHS } from "../../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function remotionWith(text) {
  const remotion = tempDir();
  fs.mkdirSync(path.join(remotion, "src"));
  fs.writeFileSync(allowedValuesFile(remotion), text);

  return remotion;
}

describe("readAllowedValues", () => {
  test("reads the layouts of a Remotion folder", LIMIT, () => {
    const text = fs.readFileSync(ALLOWED_VALUES, "utf8");
    assert.deepEqual(readAllowedValues(remotionWith(text)), JSON.parse(text));
  });
  test("refuses a file without layouts", LIMIT, () => {
    assert.throws(() => readAllowedValues(remotionWith("{}")), AceWeaverError);
  });
});

describe("allowedValuesFile", () => {
  test("is src/allowed_values.json of the Remotion folder", LIMIT, () => {
    assert.equal(
      allowedValuesFile(PATHS.root),
      path.join(PATHS.root, "src", "allowed_values.json"),
    );
  });
});
