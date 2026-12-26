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
import { ERROR, PROBLEM, RESULT, says } from "../test-helpers/wording.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import { pluralPredicate, pluralPronouns } from "../../helpers/text.mjs";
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
    "a finding prints under its level, with its fix, then the counts",
    LIMIT,
    () => {
      const { problem, fix } = KEPT.finding;
      assert.deepEqual(
        checkReport([finding("error", CLIPS.standard, problem, fix)]),
        [
          RESULT.findingHeading("error"),
          "",
          RESULT.findingLine(CLIPS.standard, problem),
          RESULT.findingFix(fix),
          "",
          RESULT.findingCount(1, 0, 0),
        ],
      );
    },
  );
  test(
    "findings with one problem and one fix print as a list, with the fix for them",
    LIMIT,
    () => {
      const { problem, fix } = KEPT.finding;
      const places = [CLIPS.standard, CLIPS.second];
      assert.deepEqual(
        checkReport(
          places.map((place) => finding("warning", place, problem, fix)),
        ),
        [
          RESULT.findingHeading("warning"),
          "",
          RESULT.findingGroup(2, "file", pluralPredicate(problem)),
          ...places.map((place) => RESULT.findingPlace(place)),
          RESULT.findingFix(pluralPronouns(fix)),
          "",
          RESULT.findingCount(0, 0, 2),
        ],
      );
    },
  );
  test(
    "different problems with one fix print one line each, and the fix once",
    LIMIT,
    () => {
      const { problem, fix } = KEPT.finding;
      const other = `${problem} too`;
      assert.deepEqual(
        checkReport([
          finding("error", CLIPS.standard, problem, fix),
          finding("error", CLIPS.second, other, fix),
        ]),
        [
          RESULT.findingHeading("error"),
          "",
          RESULT.findingLine(CLIPS.standard, problem),
          RESULT.findingLine(CLIPS.second, other),
          RESULT.findingFix(pluralPronouns(fix)),
          "",
          RESULT.findingCount(2, 0, 0),
        ],
      );
    },
  );
  test(
    "a problem that can't be worded for several places stays one line each",
    LIMIT,
    () => {
      const { fix } = KEPT.finding;
      const problem = PROBLEM.notAClip;
      const lines = checkReport([
        finding("warning", CLIPS.standard, problem, fix),
        finding("warning", CLIPS.second, problem, fix),
      ]);
      assert.deepEqual(lines.slice(2, 4), [
        RESULT.findingLine(CLIPS.standard, problem),
        RESULT.findingLine(CLIPS.second, problem),
      ]);
    },
  );
  test("a list names folders, files, or places by its paths", LIMIT, () => {
    const { problem, fix } = KEPT.finding;
    const headingFor = (places) =>
      checkReport(
        places.map((place) => finding("error", place, problem, fix)),
      )[2];
    const folder = `${CLIPS.standard}/`;
    assert.equal(
      headingFor([folder, `${CLIPS.second}/`]),
      RESULT.findingGroup(2, "folder", pluralPredicate(problem)),
    );
    assert.equal(
      headingFor([folder, CLIPS.second]),
      RESULT.findingGroup(2, "place", pluralPredicate(problem)),
    );
  });
  test(
    "levels print in order: errors, conventions, then warnings",
    LIMIT,
    () => {
      const { problem, fix } = KEPT.finding;
      const headings = checkReport(
        ["warning", "convention", "error"].map((level) =>
          finding(level, CLIPS.standard, problem, fix),
        ),
      ).filter((line) => line.endsWith(":") && !line.startsWith(" "));
      assert.deepEqual(
        headings,
        FINDING_LEVELS.map((level) => RESULT.findingHeading(level)),
      );
    },
  );
});
