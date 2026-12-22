// Orders lists, and never changes the list it is given.

import { COLLATOR } from "./sort_orders.mjs";

/**
 * Return `values` with the value at `from` moved to `to`; the others keep their
 * order.
 */
export function moveInList(values, from, to) {
  const next = values.filter((_, i) => i !== from);
  next.splice(to, 0, values[from]);

  return next;
}

/**
 * Return `values` sorted A to Z, in the `Intl.Collator` order VS Code's sort
 * uses.
 */
export function sortList(values) {
  return [...values].sort(COLLATOR.compare);
}
