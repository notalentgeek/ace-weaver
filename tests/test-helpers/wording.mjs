// The wording the tests expect, taken from `ace-weaver`'s own strings files, so
// a reworded message changes in one place. Numbers stay the tests' own copy, in
// `fixture_values.mjs`.

import { escape } from "./tools.mjs";

export * from "../../log_strings.mjs";
export * from "../../strings.mjs";

const ANY = "\u0001";

/**
 * Return a pattern that finds `message` inside a longer text. A message that
 * takes values may be given without them; any value then fits its gaps.
 */
export function says(message) {
  // Array of One, Because Some Messages Join a List of Values
  const text =
    typeof message === "function"
      ? message(...Array(message.length).fill([ANY]))
      : message;

  return new RegExp(escape(text).replaceAll(ANY, "[\\s\\S]*"));
}
