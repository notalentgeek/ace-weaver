// This file holds the findings of `ace-weaver render check`. A finding is an
// error, which stops a render, or a warning, which doesn't, and it names the
// place, the problem, and the fix.

import { ERROR } from "../log_strings.mjs";
import { pluralPredicate, pluralPronouns } from "../helpers/text.mjs";
import { RESULT } from "../strings.mjs";

export const FINDING_LEVELS = Object.freeze(["error", "warning"]);

/**
 * Return one finding. An unknown level is refused, because `checkStatus()` and
 * the counts look for the two names. A misspelled level would print its
 * problem and still report success.
 */
export function finding(level, place, problem, fix) {
  if (!FINDING_LEVELS.includes(level)) {
    throw new Error(ERROR.unknownFindingLevel(level));
  }

  return { level, place, problem, fix };
}

/**
 * Return the printed lines for the findings, under one heading per level, with
 * the count last.
 *
 * Findings with the same problem and fix print once, as a count and a list of
 * places, when `pluralPredicate()` can word the problem for several places,
 * with `it` as `them` as in the fix.
 * Each fix prints once, under the run of findings it answers, with `it` as
 * `them` when the run holds several places.
 */
export function checkReport(findings) {
  if (findings.length === 0) {
    return [RESULT.noProblems];
  }
  const lines = [];
  for (const level of FINDING_LEVELS) {
    const entries = reportEntries(findings.filter((f) => f.level === level));
    if (entries.length === 0) {
      continue;
    }
    lines.push(RESULT.findingHeading(level), "");
    let placesInRun = 0;
    entries.forEach((entry, index) => {
      lines.push(...entry.lines);
      placesInRun += entry.places;
      if (entries[index + 1]?.fix !== entry.fix) {
        const fix = placesInRun > 1 ? pluralPronouns(entry.fix) : entry.fix;
        lines.push(RESULT.findingFix(fix), "");
        placesInRun = 0;
      }
    });
  }
  const count = (level) => findings.filter((f) => f.level === level).length;
  lines.push(RESULT.findingCount(count("error"), count("warning")));

  return lines;
}

/**
 * Return the exit status for these findings: 1 when any is an error, because
 * the render can't run, and 0 otherwise, warnings included.
 */
export function checkStatus(findings) {
  return findings.some((f) => f.level === "error") ? 1 : 0;
}

/**
 * Return the noun for a list of places: `folder` when every place ends in a
 * slash, `file` when none does, and `place` for a mix.
 */
function placeNoun(places) {
  const folders = places.filter((place) => place.endsWith("/")).length;
  if (folders === places.length) {
    return "folder";
  }

  return folders === 0 ? "file" : "place";
}

/**
 * Return the entries of one level, each with its printed lines, its fix, and
 * how many places it covers.
 *
 * Entries with the same fix sit together, in the order the fixes first appear,
 * so `checkReport()` prints each fix once.
 */
function reportEntries(found) {
  const groups = new Map();
  for (const f of found) {
    const key = `${f.problem}\n${f.fix}`;
    if (!groups.has(key)) {
      groups.set(key, { problem: f.problem, fix: f.fix, places: [] });
    }
    groups.get(key).places.push(f.place);
  }
  const fixOrder = [...new Set(found.map((f) => f.fix))];

  return [...groups.values()]
    .sort((a, b) => fixOrder.indexOf(a.fix) - fixOrder.indexOf(b.fix))
    .flatMap(({ fix, places, problem }) => {
      const predicate = places.length > 1 ? pluralPredicate(problem) : null;
      const plural = predicate === null ? null : pluralPronouns(predicate);
      if (plural === null) {
        return places.map((place) => ({
          fix,
          lines: [RESULT.findingLine(place, problem)],
          places: 1,
        }));
      }

      return [
        {
          fix,
          lines: [
            RESULT.findingGroup(places.length, placeNoun(places), plural),
            ...places.map((place) => RESULT.findingPlace(place)),
          ],
          places: places.length,
        },
      ];
    });
}
