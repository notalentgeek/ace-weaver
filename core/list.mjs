// This file decides how the known lists change: the sports, the venues, the
// session types, and the WIP roots.

import { COLLATOR } from "../helpers/sort_orders.mjs";
import { ERROR } from "../log_strings.mjs";
import { moveInList, sortList } from "../helpers/list.mjs";
import { QUESTION, RESULT } from "../strings.mjs";
import { UsageError } from "../errors.mjs";
import path from "node:path";

// ------------------------------------------------------------
// Adding a Value
// ------------------------------------------------------------

/**
 * Return the words that describe one addition, such as "a known tennis shot
 * type (clip `3-1-moonball.mp4`)", and the hint about a near match.
 */
export function describeAddition({ kind, sport, clip, near }) {
  const what =
    kind === "shot type"
      ? QUESTION.aShotType(sport, clip)
      : QUESTION.aKnown(kind);

  return { what, hint: near === undefined ? "" : QUESTION.didYouMean(near) };
}

/**
 * Return the catalog with one more shot type of a sport, each once and sorted.
 */
export function withShotType(catalog, sport, shotType) {
  const shotTypes = [
    ...new Set([...(catalog.sports[sport] ?? []), shotType]),
  ].sort(COLLATOR.compare);

  return { ...catalog, sports: { ...catalog.sports, [sport]: shotTypes } };
}

/** Return the catalog with `sport` in it. A new sport has no shot types yet. */
export function withSport(catalog, sport) {
  return {
    ...catalog,
    sports: { ...catalog.sports, [sport]: catalog.sports[sport] ?? [] },
  };
}

// ------------------------------------------------------------
// Ordering a List
// ------------------------------------------------------------

/**
 * Apply one reordering action, `move <from> <to>`, `sort`, or
 * `order <name>...`, to `values`. `name(text)` turns a typed name into the
 * stored form, such as a resolved path for a WIP root. Returns
 * `{ next, done }`, or `undefined` for an action that isn't a reordering.
 */
export function reorderList(values, action, args, name = (text) => text) {
  const byText = (text) => (/^\d+$/.test(text ?? "") ? text : name(text));
  switch (action) {
    case "move": {
      if (args.length !== 2) {
        throw new UsageError(ERROR.moveTakesTwo);
      }
      const from = listPosition(values, byText(args[0]));
      if (!/^\d+$/.test(args[1])) {
        throw new UsageError(ERROR.moveNeedsNumber(args[1]));
      }
      const to = listPosition(values, args[1]);

      return {
        next: moveInList(values, from, to),
        done: RESULT.moved(values[from], to),
      };
    }
    case "sort":
      if (args.length > 0) {
        throw new UsageError(ERROR.sortTakesNothing);
      }

      return { next: sortList(values), done: RESULT.sorted };
    case "order":
      return {
        next: orderList(values, args.map(name)),
        done: RESULT.putFirst(args.map(name)),
      };
    default:
      return undefined;
  }
}

/**
 * Find a position in `values` from a number or a name, or raise `UsageError`.
 * Text with only digits is a number, and any other text is a name.
 */
export function listPosition(values, text) {
  if (text === undefined || text === "") {
    throw new UsageError(ERROR.positionMissing);
  }
  if (/^\d+$/.test(text)) {
    const position = Number(text);
    if (position >= values.length) {
      throw new UsageError(ERROR.noSuchNumber(text, values.length - 1));
    }

    return position;
  }
  const position = values.indexOf(text);
  if (position === -1) {
    throw new UsageError(ERROR.namesNotInList([text], values));
  }

  return position;
}

/**
 * Return `values` with `names` first, in the order given, and every other value
 * after them in the order it already had. An unknown name, a name given twice,
 * or no name raises `UsageError`, so nothing changes.
 */
export function orderList(values, names) {
  if (names.length === 0) {
    throw new UsageError(ERROR.orderNeedsName);
  }
  const unknown = names.filter((name) => !values.includes(name));
  if (unknown.length > 0) {
    throw new UsageError(ERROR.namesNotInList(unknown, values));
  }
  const twice = names.filter((name, i) => names.indexOf(name) !== i);
  if (twice.length > 0) {
    throw new UsageError(ERROR.givenTwice(twice[0]));
  }

  return [...names, ...values.filter((value) => !names.includes(value))];
}

/**
 * Return the numbered lines of an ordered list, with number 0 marked as the
 * default.
 */
export function orderedLines(values) {
  if (values.length === 0) {
    return [RESULT.emptyList];
  }

  return values.map((value, i) =>
    RESULT.listed(i, value, i === 0 ? [RESULT.isDefault] : []),
  );
}

// ------------------------------------------------------------
// WIP Roots
// ------------------------------------------------------------

/**
 * Return the roots with `folder` added last, or raise when it is no folder or
 * already listed.
 */
export function addRoot(roots, folder, isFolder) {
  if (folder === undefined || folder === "") {
    throw new UsageError(ERROR.wipRootNeedsFolder);
  }
  const resolved = path.resolve(folder);
  if (!isFolder(resolved)) {
    throw new UsageError(ERROR.wipRootNotAFolder(resolved));
  }
  if (roots.includes(resolved)) {
    throw new UsageError(
      ERROR.alreadyWipRoot(resolved, roots.indexOf(resolved)),
    );
  }

  return [...roots, resolved];
}

/** Return the roots without the one at `index`. */
export function deleteRoot(roots, index) {
  return roots.filter((_, i) => i !== index);
}

/**
 * Return the roots with the one at `index` moved to index 0, the rest in order.
 */
export function makeDefaultRoot(roots, index) {
  return [roots[index], ...roots.filter((_, i) => i !== index)];
}

/** Return one line per root: its number, its folder, and its state. */
export function rootLines(roots, isFolder) {
  if (roots.length === 0) {
    return [RESULT.noWipRootSet];
  }

  return roots.map((root, i) => {
    const notes = [
      i === 0 ? RESULT.isDefault : null,
      isFolder(root) ? null : RESULT.notPluggedIn,
    ].filter(Boolean);

    return RESULT.listed(i, root, notes);
  });
}
