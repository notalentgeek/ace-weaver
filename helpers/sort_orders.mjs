// Two Sort Orders, in One Place So Every List Agrees

/**
 * A to Z as a person sorts, with capitals ignored unless two words are equal.
 */
export const COLLATOR = new Intl.Collator();

// Same Order, With Numbers as Numbers, So `clip-9` Sorts Before `clip-10`
export const NUMBERED_ORDER = new Intl.Collator(undefined, { numeric: true });
