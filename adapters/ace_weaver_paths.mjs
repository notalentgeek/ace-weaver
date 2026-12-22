// This file holds the places of `ace-weaver`'s own files on this machine. They
// are found from this file's own place, so `ace-weaver` works from any folder.

import { fileURLToPath } from "node:url";
import path from "node:path";

export const ACE_WEAVER_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

export const ACE_WEAVER_FILE = path.join(ACE_WEAVER_ROOT, "ace_weaver.mjs");
export const DATA_DIR = path.join(ACE_WEAVER_ROOT, "data");
export const FONT_DIR = path.join(DATA_DIR, "fonts");
export const TEMPLATE_DIR = path.join(ACE_WEAVER_ROOT, "templates", "remotion");

export const TEMPLATE_ALLOWED_VALUES_FILE = path.join(
  TEMPLATE_DIR,
  "src",
  "allowed_values.json",
);

export const TEMPLATE_KIT_VALUES_FILE = path.join(
  TEMPLATE_DIR,
  "src",
  "kit_values.json",
);

// Git ignores `monogram.svg`, because it is a person's own mark. The example is
// a plain square with the same canvas, stroke, and height.
export const MONOGRAM_FILE = path.join(DATA_DIR, "svg", "monogram.svg");

export const MONOGRAM_EXAMPLE_FILE = path.join(
  DATA_DIR,
  "svg",
  "monogram.svg.example",
);

export const README_FILE = path.join(ACE_WEAVER_ROOT, "README.md");
export const SCENES_EXAMPLE_FILE = path.join(
  ACE_WEAVER_ROOT,
  "scenes.json.example",
);

// Copies of Real Files That the `ace-weaver` Tests and the Kit Tests Read
export const FIXTURE_DIR = path.join(
  ACE_WEAVER_ROOT,
  "tests",
  "test-helpers",
  "ace-weaver-fixtures",
);

export const KIT_FIXTURE_DIR = path.join(
  TEMPLATE_DIR,
  "tests",
  "test-helpers",
  "kit-fixtures",
);

export const DEMO_FFMPEG = path.join(
  TEMPLATE_DIR,
  "node_modules",
  "ffmpeg-static",
  "ffmpeg",
);

/**
 * Return `file` as it is shown to a person: from `ace-weaver`'s folder when it
 * is inside, such as `settings.json`, and in full otherwise.
 */
export function shownPath(file) {
  const relative = path.relative(ACE_WEAVER_ROOT, file);

  return relative.startsWith("..") || path.isAbsolute(relative)
    ? file
    : relative;
}
