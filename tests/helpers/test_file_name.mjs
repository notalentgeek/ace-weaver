// Tests for `helpers/file_name.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/helpers/test_file_name.mjs`

import { describe, test } from "node:test";
import { KEPT } from "../test-helpers/fixture_values.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import { splitName } from "../../helpers/file_name.mjs";
import assert from "node:assert/strict";

describe("splitName", () => {
  for (const { name, stem, extension } of KEPT.splitNames) {
    test(`splits "${name}" into "${stem}" and "${extension}"`, LIMIT, () =>
      assert.deepEqual(splitName(name), { stem, extension }),
    );
  }
});
