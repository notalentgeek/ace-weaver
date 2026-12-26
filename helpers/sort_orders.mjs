// The two sort orders live in one place, so every list agrees.

/**
 * A to Z as a person sorts, with capitals ignored unless two words are equal.
 */
export const COLLATOR = new Intl.Collator();

// The same order reads numbers as numbers, so `clip-9` sorts before `clip-10`.
export const NUMBERED_ORDER = new Intl.Collator(undefined, { numeric: true });
