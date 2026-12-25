// Tests for `helpers/markdown_table.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/helpers/test_markdown_table.mjs`

import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import { markdownTable } from "../../helpers/markdown_table.mjs";
import assert from "node:assert/strict";

describe("markdownTable", () => {
  test(
    "pads every column to its widest cell, wherever that cell is",
    LIMIT,
    () => {
      assert.equal(
        markdownTable([
          ["a", "bbb", "c"],
          ["dd", "e", "c"],
        ]),
        ["| a  | bbb | c |", "| -- | --- | - |", "| dd | e   | c |"].join("\n"),
      );
    },
  );
  test("a table with only a header has no body", LIMIT, () => {
    assert.equal(markdownTable([["a", "bb"]]), "| a | bb |\n| - | -- |");
  });
});
