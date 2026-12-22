// Tests for `values.mjs`
// Run in the `ace-weaver` folder: `node --test tests/test_values.mjs`

import { LIMIT } from "./test-helpers/tools.mjs";
import { SPEC } from "./test-helpers/fixture_values.mjs";
import { test } from "node:test";
import * as VALUES from "../values.mjs";
import assert from "node:assert/strict";

test("every spec value ace-weaver uses equals the tests' copy", LIMIT, () => {
  assert.deepEqual({ ...VALUES }, SPEC);
});
