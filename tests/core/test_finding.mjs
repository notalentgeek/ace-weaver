// Tests for `core/finding.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_finding.mjs`

import {
  checkReport,
  checkStatus,
  finding,
  FINDING_LEVELS,
} from "../../core/finding.mjs";
import { CLIPS, KEPT } from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";

describe("finding", () => {
  test("takes each of the three levels", LIMIT, () => {
    const { problem, fix } = KEPT.finding;
    for (const level of FINDING_LEVELS) {
      assert.deepEqual(finding(level, CLIPS.standard, problem, fix), {
        level,
        place: CLIPS.standard,
        problem,
        fix,
      });
    }
  });
  test("refuses a misspelled level, which would report success", LIMIT, () => {
    const misspelled = FINDING_LEVELS[0].slice(1);
    assert.throws(
      () =>
        finding(
          misspelled,
          CLIPS.standard,
          KEPT.finding.problem,
          KEPT.finding.fix,
        ),
      says(ERROR.unknownFindingLevel(misspelled)),
    );
  });
});

describe("checkStatus", () => {
  // Every Combination of the Three Levels Being Present or Absent
  for (let mask = 0; mask < 8; mask += 1) {
    const present = FINDING_LEVELS.filter((_, i) => mask & (1 << i));
    const expected =
      present.includes("error") || present.includes("convention") ? 1 : 0;
    test(
      `findings at ${present.join(" and ") || "no level"} exit ${expected}`,
      LIMIT,
      () => {
        assert.equal(
          checkStatus(present.map((level) => ({ level }))),
          expected,
        );
      },
    );
  }
});

describe("checkReport", () => {
  test("no finding prints one line", LIMIT, () => {
    assert.deepEqual(checkReport([]), [RESULT.noProblems]);
  });
  test(
    "each finding prints its problem and its fix, then the counts",
    LIMIT,
    () => {
      const { problem, fix } = KEPT.finding;
      const findings = [
        { level: "error", place: CLIPS.standard, problem, fix },
      ];
      assert.deepEqual(checkReport(findings), [
        RESULT.finding("error", CLIPS.standard, problem),
        RESULT.findingFix(fix),
        "",
        RESULT.findingCount(1, 0, 0),
      ]);
    },
  );
});
