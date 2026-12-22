// Works on plain objects.

/** Return the entries of `object` whose keys are in `keys`. */
export function pick(object, keys) {
  return Object.fromEntries(
    Object.entries(object).filter(([key]) => keys.includes(key)),
  );
}
