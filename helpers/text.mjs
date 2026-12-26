// Reads and changes plain text: counts with their noun, a predicate for several
// subjects, capitals, the cases of a name, and words that are close to each
// other.

import { COLLATOR } from "./sort_orders.mjs";
import PLURAL_WORDS from "./plural_words.json" with { type: "json" };

/**
 * Return the verb that agrees with `count`, such as `is` for 1 and `are` for 2.
 * `verb` is the form for one, and its plural comes from `plural_words.json`.
 */
export function agreeing(count, verb) {
  return count === 1 ? verb : PLURAL_WORDS.verbs[verb];
}

/** Return `text` with its first letter as a capital. */
export function capitalize(text) {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/**
 * Return a count with its noun, such as `1 batch` or `2 batches`. The plural
 * comes from `pluralNoun()`.
 */
export function counted(count, noun) {
  return `${count} ${count === 1 ? noun : pluralNoun(noun)}`;
}

/**
 * Return `text` with every character that has a meaning in a pattern escaped.
 */
export function escapePattern(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Return whether `value` is text with more in it than spaces. */
export function isFilledText(value) {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Return `text` in lowercase kebab-case: every run of other characters becomes
 * one hyphen.
 */
export function kebabCase(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Return the longest of `words` that `text` starts with, followed by a hyphen.
 */
export function longestPrefix(text, words) {
  return words
    .filter((word) => text.startsWith(`${word}-`))
    .sort((a, b) => b.length - a.length)[0];
}

/**
 * Return the word of `known` one single-letter edit from `word`, the first from
 * A to Z when several are, or `undefined`. The edit is one added, removed, or
 * changed letter, so `raly` gives `rally`.
 */
export function nearMatch(word, known) {
  const oneEdit = (a, b) => {
    if (a === b || Math.abs(a.length - b.length) > 1) {
      return false;
    }
    let i = 0;
    while (i < a.length && a[i] === b[i]) {
      i += 1;
    }
    if (a.length === b.length) {
      return a.slice(i + 1) === b.slice(i + 1);
    }

    return a.length < b.length
      ? a.slice(i) === b.slice(i + 1)
      : a.slice(i + 1) === b.slice(i);
  };

  return [...known]
    .sort(COLLATOR.compare)
    .find((candidate) => oneEdit(word, candidate));
}

/** Return kebab-case text in PascalCase, such as `NorthCourt`. */
export const pascalCase = (kebab) => kebab.split("-").map(capitalize).join("");

/**
 * Return `phrase` with its last word in the plural: the form in
 * `plural_words.json`, or the word with an `s`. So `old batch` gives
 * `old batches`, and `clip` gives `clips`.
 */
export function pluralNoun(phrase) {
  const words = phrase.split(" ");
  const last = words.pop();
  const plural = PLURAL_WORDS.nouns[last] ?? `${last}s`;

  return [...words, plural].join(" ");
}

/**
 * Return `predicate` for several subjects, such as `are used by no scene file`
 * for `is used by no scene file`, or `null` when it can't be changed safely.
 *
 * Only the first word changes, and it must be a verb in `plural_words.json`. A
 * predicate whose next word is `a` or `an` gives `null` too, because
 * `isn't a video` would need `aren't videos`, a change of the noun as well.
 */
export function pluralPredicate(predicate) {
  const [first, ...rest] = predicate.split(" ");
  const verbs = PLURAL_WORDS.verbs;
  if (!Object.hasOwn(verbs, first) || ["a", "an"].includes(rest[0])) {
    return null;
  }

  return [verbs[first], ...rest].join(" ");
}

/**
 * Return `text` with each `it` and `its` as `them` and `their`, for an action
 * that now answers several places. Only lowercase whole words change, so the
 * text must use them for the places and nothing else.
 */
export function pluralPronouns(text) {
  return text.replace(/\b(it|its)\b/g, (word) => PLURAL_WORDS.pronouns[word]);
}

/** Return `words` in backticks, joined by commas. */
export const quoted = (words) => words.map((word) => `\`${word}\``).join(", ");

/** Return `text` with a period, unless it already ends a sentence. */
export const sentence = (text) => (/[.!?:]$/.test(text) ? text : `${text}.`);

/** Return PascalCase text in snake_case, such as `north_court`. */
export function snakeCase(pascal) {
  return pascal.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Return `text` with a capital at the start of every word. */
export const titleCase = (text) => text.split(" ").map(capitalize).join(" ");

/** Return `text` with its first letter in lowercase. */
export function uncapitalize(text) {
  return `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}
