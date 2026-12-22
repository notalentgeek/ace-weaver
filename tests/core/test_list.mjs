// Tests for `core/list.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_list.mjs`

import {
  addRoot,
  deleteRoot,
  describeAddition,
  listPosition,
  makeDefaultRoot,
  orderedLines,
  orderList,
  reorderList,
  rootLines,
  withShotType,
  withSport,
} from "../../core/list.mjs";
import {
  CLIPS,
  KEPT,
  LISTS,
  SECOND,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { isFolder, LIMIT, tempDir, unplugged } from "../test-helpers/tools.mjs";
import { QUESTION, RESULT } from "../test-helpers/wording.mjs";
import { UsageError } from "../../errors.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";

describe("addRoot", () => {
  test(
    "appends a resolved folder, and refuses a missing or listed one",
    LIMIT,
    () => {
      const [a, b] = [tempDir(), tempDir()];
      assert.deepEqual(addRoot([a], b, isFolder), [a, b]);
      assert.throws(
        () => addRoot([a], unplugged(), isFolder),
        /isn't a folder/,
      );
      assert.throws(() => addRoot([a], a, isFolder), /is already WIP root 0/);
      assert.throws(() => addRoot([a], "", isFolder), /needs a folder/);
    },
  );
});

describe("makeDefaultRoot", () => {
  test("moves a root to number 0 and keeps the rest in order", LIMIT, () => {
    const roots = KEPT.tilePaths.slice(0, 3);
    assert.deepEqual(makeDefaultRoot(roots, 2), [roots[2], roots[0], roots[1]]);
    assert.deepEqual(makeDefaultRoot(roots, 0), roots);
    assert.deepEqual(deleteRoot(roots, 1), [roots[0], roots[2]]);
  });
});

describe("rootLines", () => {
  test("marks the default and a root that isn't plugged in", LIMIT, () => {
    const [a, b] = [tempDir(), unplugged()];
    assert.deepEqual(rootLines([a, b], isFolder), [
      RESULT.listed(0, a, [RESULT.isDefault]),
      RESULT.listed(1, b, [RESULT.notPluggedIn]),
    ]);
    assert.deepEqual(rootLines([b, a], isFolder), [
      RESULT.listed(0, b, [RESULT.isDefault, RESULT.notPluggedIn]),
      `  1) ${a}`,
    ]);
    assert.deepEqual(rootLines([], isFolder), [RESULT.noWipRootSet]);
  });
});

describe("listPosition", () => {
  const values = [...LISTS.venues, UNLISTED.venue, UNLISTED.twoWordVenue];

  test(
    "takes a listed number or a known name, and refuses the rest",
    LIMIT,
    () => {
      assert.equal(listPosition(values, "1"), 1);
      assert.equal(
        listPosition(values, UNLISTED.venue),
        values.indexOf(UNLISTED.venue),
      );
      for (const text of [
        String(values.length),
        UNLISTED.typo,
        "",
        undefined,
      ]) {
        assert.throws(
          () => listPosition(values, text),
          UsageError,
          String(text),
        );
      }
    },
  );
});

describe("orderList", () => {
  const values = [...LISTS.venues, UNLISTED.venue, UNLISTED.twoWordVenue];

  test(
    "puts the names first, and the rest after them in their old order",
    LIMIT,
    () => {
      assert.deepEqual(orderList(values, [values[3], values[1]]), [
        values[3],
        values[1],
        values[0],
        values[2],
      ]);
      assert.deepEqual(
        orderList(values, [...values].reverse()),
        [...values].reverse(),
      );
    },
  );
  test(
    "refuses no name, an unknown name, and a name given twice",
    LIMIT,
    () => {
      assert.throws(() => orderList(values, []), /needs at least one name/);
      assert.throws(
        () => orderList(values, [UNLISTED.typo]),
        new RegExp(`\`${UNLISTED.typo}\` isn't in the list\\. Known: `),
      );
      assert.throws(
        () => orderList(values, [values[0], values[0]]),
        /is given twice/,
      );
    },
  );
});

describe("reorderList", () => {
  const values = [...LISTS.venues, UNLISTED.venue, UNLISTED.twoWordVenue];

  test(
    "runs move, sort, and order, and leaves other actions to the caller",
    LIMIT,
    () => {
      assert.deepEqual(
        reorderList(values, "move", [values[2], "0"]).next[0],
        values[2],
      );
      assert.deepEqual(reorderList(values, "sort", []).done, RESULT.sorted);
      assert.equal(
        reorderList(values, "order", [values[1]]).next[0],
        values[1],
      );
      assert.equal(reorderList(values, "add", []), undefined);
      assert.throws(
        () => reorderList(values, "move", ["1"]),
        /takes two arguments/,
      );
      assert.throws(
        () => reorderList(values, "move", ["1", values[0]]),
        /moves to a number/,
      );
      assert.throws(
        () => reorderList(values, "sort", ["x"]),
        /takes no argument/,
      );
    },
  );
});

describe("describeAddition", () => {
  test(
    "names the kind, the sport and clip of a shot type, and a near match",
    LIMIT,
    () => {
      assert.deepEqual(describeAddition({ kind: "venue" }), {
        what: QUESTION.aKnown("venue"),
        hint: "",
      });
      assert.deepEqual(
        describeAddition({
          kind: "shot type",
          sport: STANDARD.sport,
          clip: CLIPS.standard,
          near: UNLISTED.typoOf,
        }),
        {
          what: QUESTION.aShotType(STANDARD.sport, CLIPS.standard),
          hint: QUESTION.didYouMean(UNLISTED.typoOf),
        },
      );
    },
  );
});

describe("withShotType", () => {
  test(
    "adds a shot type once, sorted, and leaves the input alone",
    LIMIT,
    () => {
      const sport = STANDARD.sport;
      const listed = CLIPS.secondShotType;
      const added = UNLISTED.shotType;
      const catalog = { universal: [], sports: { [sport]: [listed] } };
      const once = withShotType(catalog, sport, added);
      assert.deepEqual(once.sports[sport], [added, listed]);
      assert.deepEqual(withShotType(once, sport, added), once);
      assert.deepEqual(catalog.sports[sport], [listed]);
    },
  );
});

describe("withSport", () => {
  test(
    "adds a sport with no shot types, and keeps those of a known one",
    LIMIT,
    () => {
      const listed = { [STANDARD.sport]: [CLIPS.secondShotType] };
      const catalog = { universal: [], sports: listed };
      assert.deepEqual(withSport(catalog, SECOND.sport).sports, {
        ...listed,
        [SECOND.sport]: [],
      });
      assert.deepEqual(withSport(catalog, STANDARD.sport), catalog);
    },
  );
});

describe("orderedLines", () => {
  test("numbers the values from 0 and marks the default", LIMIT, () => {
    assert.deepEqual(orderedLines(["a", "b"]), [
      RESULT.listed(0, "a", [RESULT.isDefault]),
      RESULT.listed(1, "b", []),
    ]);
    assert.deepEqual(orderedLines([]), [RESULT.emptyList]);
  });
});

describe("deleteRoot", () => {
  test("drops the root at the number and keeps the order", LIMIT, () => {
    assert.deepEqual(deleteRoot(["a", "b", "c"], 1), ["a", "c"]);
  });
});
