// Finds an output name that doesn't overwrite an earlier file.

import path from "node:path";

/**
 * Return `<folder>/<stem><extension>`, or its first free `_v<n>` form, from 2.
 * `exists` answers whether a path is taken, so the rule stays testable.
 *
 * freePath("/p/audio", "bed", ".wav", (p) => p.endsWith("bed.wav"))
 * -> "/p/audio/bed_v2.wav"
 */
export function freePath(folder, stem, extension, exists) {
  const named = (suffix) => path.join(folder, `${stem}${suffix}${extension}`);
  let n = 2;
  if (!exists(named(""))) {
    return named("");
  }
  while (exists(named(`_v${n}`))) {
    n += 1;
  }

  return named(`_v${n}`);
}
