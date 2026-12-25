// This file decides the list of a project's deliverables, `deliverables.json`,
// which the template's `Root.tsx` reads to make one composition per scene file.
// `ace-weaver` writes only that list, never code: `Root.tsx` is copied from the
// template unchanged.

// `Root.tsx` starts with this line, and so did the thin deliverable file each
// scene file had before `deliverables.json`. It marks a file `ace-weaver`
// writes, so the text never changes and takes no backticks.
export const WRITTEN_BY_ACE_WEAVER = "// Written by ace-weaver:";

/**
 * Return the entries of `deliverables.json`. Each deliverable is
 * `{ name, scenePath }`, and each entry carries the composition id and the
 * scene file under the names the scene file uses.
 */
export function deliverablesList(deliverables) {
  return deliverables.map(({ name, scenePath }) => ({
    comp_id: name,
    scene_path: scenePath,
  }));
}
