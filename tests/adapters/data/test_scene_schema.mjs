// Tests for `adapters/data/scene_schema.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/data/test_scene_schema.mjs`

import { describe, test } from "node:test";
import {
  FIXTURE_TIMELINE,
  LIMIT,
  SCENE_SCHEMA,
} from "../../test-helpers/tools.mjs";
import { readSceneSchema } from "../../../adapters/data/scene_schema.mjs";
import { schemaProblems } from "../../../core/schema.mjs";
import assert from "node:assert/strict";

describe("readSceneSchema", () => {
  test("returns a schema that accepts the example scene file", LIMIT, () => {
    const schema = readSceneSchema(SCENE_SCHEMA);
    assert.deepEqual(schemaProblems(schema, FIXTURE_TIMELINE), []);
  });
});
