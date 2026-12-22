// Tests for `project_paths.mjs`
// Run in the `ace-weaver` folder: `node --test tests/test_project_paths.mjs`

import { CLIPS, PATHS } from "./test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { inPublic, publicPath } from "../project_paths.mjs";
import { LIMIT } from "./test-helpers/tools.mjs";
import assert from "node:assert/strict";
import path from "node:path";

describe("inPublic", () => {
  test("names a place in the public folder for a person", LIMIT, () => {
    assert.equal(
      inPublic(`clips/${CLIPS.standard}`),
      `public/clips/${CLIPS.standard}`,
    );
  });
});

describe("publicPath", () => {
  test("is the same place on disk", LIMIT, () => {
    assert.equal(
      publicPath(PATHS.root, "clips", CLIPS.standard),
      path.join(PATHS.root, inPublic(`clips/${CLIPS.standard}`)),
    );
  });
});
