// Tests for `helpers/sort_orders.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/helpers/test_sort_orders.mjs`

import { COLLATOR, NUMBERED_ORDER } from "../../helpers/sort_orders.mjs";
import { FILES } from "../test-helpers/fixture_values.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

test(
  "NUMBERED_ORDER reads numbers as numbers, and COLLATOR doesn't",
  LIMIT,
  () => {
    const names = [...FILES.exported];
    assert.deepEqual([...names].sort(NUMBERED_ORDER.compare), [
      FILES.exported[1],
      FILES.exported[0],
    ]);
    assert.deepEqual([...names].sort(COLLATOR.compare), FILES.exported);
  },
);
