// Tests for `controllers/known_lists.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_known_lists.mjs`

import { describe, test } from "node:test";
import { LIMIT, tempSettings } from "../test-helpers/tools.mjs";
import { LISTS } from "../test-helpers/fixture_values.mjs";
import { readKnownLists } from "../../controllers/known_lists.mjs";
import assert from "node:assert/strict";

describe("readKnownLists", () => {
  test("returns the three lists", LIMIT, () => {
    assert.deepEqual(readKnownLists(tempSettings().settingsFile), {
      sports: Object.keys(LISTS.shotTypes.sports),
      venues: LISTS.venues,
      sessionTypes: LISTS.sessionTypes,
    });
  });
});
