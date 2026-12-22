// Tests for `helpers/list.mjs`
// Run in the `ace-weaver` folder: `node --test tests/helpers/test_list.mjs`

import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import { LISTS, UNLISTED } from "../test-helpers/fixture_values.mjs";
import { moveInList, sortList } from "../../helpers/list.mjs";
import assert from "node:assert/strict";

const values = [...LISTS.venues, UNLISTED.venue, UNLISTED.twoWordVenue];

describe("moveInList", () => {
  test("moves one value and keeps the others in order", LIMIT, () => {
    assert.deepEqual(moveInList(values, 3, 0), [
      values[3],
      values[0],
      values[1],
      values[2],
    ]);
    assert.deepEqual(moveInList(values, 0, 3), [
      values[1],
      values[2],
      values[3],
      values[0],
    ]);
    assert.deepEqual(moveInList(values, 2, 2), values);
  });
});

describe("sortList", () => {
  test("sorts A to Z without changing its input", LIMIT, () => {
    const mixed = [...values].reverse();
    assert.deepEqual(
      sortList(mixed),
      [...values].sort(new Intl.Collator().compare),
    );
    assert.deepEqual(mixed, [...values].reverse());
  });
});
