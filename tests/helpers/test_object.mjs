// Tests for `helpers/object.mjs`
// Run in the `ace-weaver` folder: `node --test tests/helpers/test_object.mjs`

import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import { pick } from "../../helpers/object.mjs";
import assert from "node:assert/strict";

describe("pick", () => {
  test(
    "keeps the named keys the object has, and leaves the object alone",
    LIMIT,
    () => {
      const object = { a: 1, b: undefined, c: 3 };
      assert.deepEqual(pick(object, ["b", "c", "d"]), { b: undefined, c: 3 });
      assert.deepEqual(object, { a: 1, b: undefined, c: 3 });
    },
  );
});
