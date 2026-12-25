// The rules of `ace-weaver starters`, which copies the recipes a finished
// project used into `ace-weaver`'s drafting Skills. Every function here takes
// plain values, so each rule is tested without a disk.

import { escapePattern } from "../helpers/text.mjs";
import path from "node:path";

// ------------------------------------------------------------
// Where the Recipes Go
// ------------------------------------------------------------

// `SOUND_SKILL` takes a bed's SuperCollider recipe, and `VISUAL_SKILL` takes
// a background's Processing sketch folder. Each names a folder in
// `.claude/skills/`.
export const SOUND_SKILL = "draft-background-sound";

export const VISUAL_SKILL = "draft-background-visual";

// ------------------------------------------------------------
// Personal Details
// ------------------------------------------------------------

// Venue words that ordinary comments also use, such as "the center of the
// frame". A word in this list counts only inside a whole venue name.
const COMMON_VENUE_WORDS = Object.freeze([
  "center",
  "city",
  "court",
  "four",
  "gardens",
  "oasis",
  "seasons",
]);

// A venue word shorter than 4 letters is too likely to be part of another word.
const MIN_VENUE_WORD_LENGTH = 4;

// A date as `2000-01-01`, `2000_01_01`, or `20000101`. The look-arounds stand
// in for `\b`, because `_` is a word character and `2000_01_01_dusk` has no
// word boundary after the date.
const DATE_PATTERN =
  /(?<!\d)(?:19|20)\d{2}([-_]?)(?:0[1-9]|1[0-2])\1(?:0[1-9]|[12]\d|3[01])(?!\d)/;

const PROJECT_NUMBER_PATTERN = /\bprojects? \d+/i;

// ------------------------------------------------------------
// Rules
// ------------------------------------------------------------

/**
 * Return the stems of the beds and the backgrounds the scene files name,
 * each once. A render takes its source's name, so the stem of
 * `audio/dusk.wav` is also the name of the recipe `dusk.scd`.
 */
export function usedRecipes(timelines) {
  const stems = (key) => [
    ...new Set(
      timelines
        .map((timeline) => timeline[key])
        .filter((file) => typeof file === "string")
        .map((file) => path.basename(file, path.extname(file))),
    ),
  ];

  return { beds: stems("bed"), backgrounds: stems("background") };
}

/**
 * Return the venue names to search a recipe for, in lowercase: each venue
 * slug in its kebab, snake, and spaced forms, and each of its words that
 * isn't short or common. `venue` is the project's own, which a list may lack.
 */
export function personalTerms({ venue, venues }) {
  const terms = new Set();
  for (const slug of [...venues, venue]) {
    terms.add(slug);
    terms.add(slug.replaceAll("-", "_"));
    terms.add(slug.replaceAll("-", " "));
    for (const word of slug.split("-")) {
      if (
        word.length >= MIN_VENUE_WORD_LENGTH &&
        !COMMON_VENUE_WORDS.includes(word)
      ) {
        terms.add(word);
      }
    }
  }

  return [...terms].sort();
}

/**
 * Return each personal detail in a recipe file: a venue name, a date, or a
 * project number. `file` is the name shown in a finding, and is searched as
 * line 0, so a venue in a file name is found too.
 */
export function personalFindings(file, text, terms) {
  const findings = [];
  const lines = [file, ...text.split("\n")];
  lines.forEach((line, i) => {
    const match = personalMatch(line, terms);
    if (match !== null) {
      findings.push({ place: i === 0 ? file : `${file}:${i}`, match });
    }
  });

  return findings;
}

/**
 * Sort each recipe into a copy, a skip, or a clash. A recipe whose target is
 * absent is copied. One whose target holds the same content is skipped, so a
 * second run changes nothing. One whose target holds other content clashes,
 * because copying would lose an earlier project's recipe.
 */
export function planStarters(recipes) {
  return {
    copies: recipes.filter((r) => !r.present),
    skips: recipes.filter((r) => r.present && r.same),
    clashes: recipes.filter((r) => r.present && !r.same),
  };
}

/**
 * Return the first personal detail in `line`, or `null`. The longest venue
 * term is tried first, so `north court` is reported rather than `north`.
 */
function personalMatch(line, terms) {
  const lower = line.toLowerCase();
  const longestFirst = [...terms].sort((a, b) => b.length - a.length);
  for (const term of longestFirst) {
    const pattern = new RegExp(
      `(?<![a-z0-9])${escapePattern(term)}(?![a-z0-9])`,
    );
    if (pattern.test(lower)) {
      return term;
    }
  }
  const found = DATE_PATTERN.exec(line) ?? PROJECT_NUMBER_PATTERN.exec(line);

  return found === null ? null : found[0];
}
