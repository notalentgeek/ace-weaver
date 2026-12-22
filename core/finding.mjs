// This file holds the findings of `ace-weaver check`. A finding is an error, a
// broken convention, or a warning, and it names the place, the problem, and the
// fix.

import { ERROR } from "../log_strings.mjs";
import { RESULT } from "../strings.mjs";

export const FINDING_LEVELS = Object.freeze(["error", "convention", "warning"]);

/**
 * Return one finding. An unknown level is refused, because `checkStatus()` and
 * the counts look for the three names. A misspelled level would print its
 * problem and still report success.
 */
export function finding(level, place, problem, fix) {
  if (!FINDING_LEVELS.includes(level)) {
    throw new Error(ERROR.unknownFindingLevel(level));
  }

  return { level, place, problem, fix };
}

/** Return the printed lines for the findings, with the count last. */
export function checkReport(findings) {
  if (findings.length === 0) {
    return [RESULT.noProblems];
  }
  const lines = findings.flatMap((f) => [
    RESULT.finding(f.level, f.place, f.problem),
    RESULT.findingFix(f.fix),
  ]);
  const count = (level) => findings.filter((f) => f.level === level).length;
  lines.push(
    "",
    RESULT.findingCount(count("error"), count("convention"), count("warning")),
  );

  return lines;
}

/**
 * Return the exit status for these findings: 1 when any is an error or a broken
 * convention, 0 for warnings alone, because a warning can be there on purpose.
 */
export function checkStatus(findings) {
  return findings.some((f) => f.level === "error" || f.level === "convention")
    ? 1
    : 0;
}
