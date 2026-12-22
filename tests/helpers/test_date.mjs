// Tests for `helpers/date.mjs`
// Run in the `ace-weaver` folder: `node --test tests/helpers/test_date.mjs`

import { describe, test } from "node:test";
import { KEPT, NOW, STANDARD } from "../test-helpers/fixture_values.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import { localDate } from "../../helpers/date.mjs";
import assert from "node:assert/strict";

describe("localDate", () => {
  test("pads the month and the day", LIMIT, () => {
    assert.equal(localDate(KEPT.oneDigitDay), KEPT.oneDigitDayText);
    assert.equal(localDate(NOW), STANDARD.date);
  });
});
