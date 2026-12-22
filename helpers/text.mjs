// Reads and changes plain text: counts with their noun, capitals, the cases of
// a name, and words that are close to each other.

import { COLLATOR } from "./sort_orders.mjs";

/** Return `text` with its first letter as a capital. */
export function capitalize(text) {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** Return a count with its noun, such as `1 batch` or `2 batches`. */
export function counted(count, one, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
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
