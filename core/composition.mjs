// This file writes the text of the generated Remotion files: one thin file per
// deliverable, and `Root.tsx`. Both come from the template files, where the
// example deliverable `ProjectDeliverable` reads `scenes/scenes.json`. Each
// real deliverable takes the template's text with its own name and scene file.

import { AceWeaverError } from "../errors.mjs";
import { ERROR } from "../log_strings.mjs";

// `name_fix.mjs` finds a generated file by this first line. The files of older
// projects carry it too, so the text never changes and takes no backticks.
export const WRITTEN_BY_ACE_WEAVER = "// Written by ace-weaver:";

const TEMPLATE_NAME = "ProjectDeliverable";
const TEMPLATE_SCENE = '"scenes/scenes.json"';

// Two Parts of `Root.tsx` That Repeat Once per Deliverable
const ROOT_ENTRY = /^ {6}<Composition\n[^]*?\/>\n/m;
const ROOT_IMPORT = /^import \{\n {2}ProjectDeliverable,\n[^]*?;\n/m;

/**
 * Return the text of `Root.tsx`, from the template's text. Each deliverable is
 * `{ name, scenePath }`.
 */
export function rootText(template, deliverables) {
  const importBlock = onePart(template, ROOT_IMPORT, "Root.tsx");
  const entry = onePart(template, ROOT_ENTRY, "Root.tsx");
  const imports = deliverables.map(({ name }) => rename(importBlock, name));
  const entries = deliverables.map(({ name }) => rename(entry, name));

  // A function as the replacement keeps a `$` in the text from being read
  // as a pattern.
  return template
    .replace(importBlock, () => imports.join(""))
    .replace(entry, () => entries.join(""));
}

/** Return the text of one thin deliverable file, from the template's text. */
export function thinFileText(template, name, scenePath) {
  onePart(template, new RegExp(TEMPLATE_SCENE), "ProjectDeliverable.tsx");

  return rename(template, name).replace(TEMPLATE_SCENE, () =>
    JSON.stringify(scenePath),
  );
}

/** Return the one part of `template` that `pattern` finds. */
function onePart(template, pattern, file) {
  const found = template.match(pattern);

  if (found === null) {
    throw new AceWeaverError(
      ERROR.templateChanged(`templates/remotion/src/${file}`),
    );
  }

  return found[0];
}

function rename(text, name) {
  return text.replaceAll(TEMPLATE_NAME, name);
}
