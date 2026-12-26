// Tests for `helpers/version.mjs`
// Run in the `ace-weaver` folder: `node --test tests/helpers/test_version.mjs`

import { compareVersions } from "../../helpers/version.mjs";
import { describe, test } from "node:test";
import { KEPT, SECOND } from "../test-helpers/fixture_values.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";

const { versionOrder } = KEPT;

describe("compareVersions", () => {
  test("orders versions part by part as numbers", LIMIT, () => {
    for (let i = 1; i < versionOrder.length; i++) {
      assert.ok(compareVersions(versionOrder[i - 1], versionOrder[i]) < 0);
      assert.ok(compareVersions(versionOrder[i], versionOrder[i - 1]) > 0);
    }
  });

  test("calls a version equal to itself and a missing part 0", LIMIT, () => {
    assert.equal(compareVersions(SECOND.version, SECOND.version), 0);
    assert.equal(compareVersions("1.0", "1.0.0"), 0);
  });
});
