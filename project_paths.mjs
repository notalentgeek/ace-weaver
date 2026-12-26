// This file holds the names and places inside a video project. Every part of
// `ace-weaver` may import it, because it only joins names and never opens a
// file.

import path from "node:path";

// ------------------------------------------------------------
// Packages
// ------------------------------------------------------------

// FFmpeg and `ffprobe` come from the project's own `remotion/node_modules/`, so
// a project measures and finishes with the versions its `package-lock.json`
// pins. Remotion's bundled FFmpeg lacks `adeclick`, hence `ffmpeg-static`.
export const PACKAGES_FOLDER = path.join("remotion", "node_modules");

export const FFMPEG = path.join(PACKAGES_FOLDER, "ffmpeg-static", "ffmpeg");

export const REMOTION_CLI = path.join(
  PACKAGES_FOLDER,
  "@remotion",
  "cli",
  "remotion-cli.js",
);

// ------------------------------------------------------------
// Project File and Project Tests
// ------------------------------------------------------------

export const PROJECT_FILE = "project.json";

// `ace-weaver` writes the keys of `project.json` in this order. The first five
// are the parts of the folder name, which is derived from them. `sign_off_text`
// is a copy of the one in `settings.json`, taken by `ace-weaver new`.
// `extra_shot_types` holds the shot types this project accepts beyond
// `settings.json`. The key is always present, and empty by default.
export const PROJECT_KEYS = Object.freeze([
  "index",
  "date",
  "sport",
  "venue",
  "session_type",
  "fps",
  "sign_off_text",
  "extra_shot_types",
]);

// `ace-weaver new` copies the project's tests from the template into this
// folder. A file in it named `test_*.mjs` is a test file.
export const PROJECT_TESTS_DIR = "remotion/tests";

// `ace-weaver new` copies `ace-weaver`'s Skills here, and nothing else into
// `.claude/`. Claude Code writes its own files in `.claude/` while it runs,
// such as `settings.local.json`, and those stay out of the copy.
export const PROJECT_SKILLS_FOLDER = path.join(".claude", "skills");

// Skills `ace-weaver new` leaves out of the copy. `/wrap-video` ends by
// deleting the project folder, so a session started inside it would delete
// its own working folder.
export const CHECKOUT_ONLY_SKILLS = Object.freeze(["wrap-video"]);

// The list of deliverables the template's `Root.tsx` reads, which
// `ace-weaver compositions` writes from the scene files.
export const DELIVERABLES_FILE = path.join(
  "remotion",
  "src",
  "deliverables.json",
);

// The spec values the Kit draws with, such as the slide length. Both the Kit
// and `ace-weaver` read it, so each project's copy is the only one.
export const KIT_VALUES_FILE = path.join("remotion", "src", "kit_values.json");

// ------------------------------------------------------------
// Public Folder
// ------------------------------------------------------------

// Remotion serves this folder to a render. `remotion.config.ts` in the template
// sets it with `Config.setPublicDir`, so Studio and every render read the same
// folder. Scene files name media relative to it, such as `clips/1-1-rally.mp4`.
const PUBLIC_FOLDER = "public";

// Every deliverable loads these two files for its sign-off with `staticFile()`.
export const MONOGRAM = "monogram.svg";

export const SIGN_OFF_FONT = path.join(
  "fonts",
  "space-grotesk",
  "SpaceGrotesk[wght].ttf",
);

/** Return a path in `public/` as a person sees it from the project folder. */
export function inPublic(relative) {
  return `${PUBLIC_FOLDER}/${relative}`;
}

/** Return the path of `parts` inside a project's `public/` folder. */
export function publicPath(projectPath, ...parts) {
  return path.join(projectPath, PUBLIC_FOLDER, ...parts);
}

// ------------------------------------------------------------
// Render Folder
// ------------------------------------------------------------

// `ace-weaver background` draws a sketch's frames here, and deletes them once
// they are stitched.
export const BACKGROUND_FRAMES_FOLDER = path.join(
  "render",
  "_background_frames",
);

// `ace-weaver bed` renders a recipe here, outside `public/`, because Remotion
// copies all of `public/` on every render. The raw render and the listening
// file stay until `/wrap-video` deletes the folder.
export const BED_CHECK_FOLDER = path.join("render", "bed-check");

export const PREVIEW_FOLDER = path.join("render", "test_preview");

// The lock keeps a second render of one project from starting.
export const RENDER_LOCK_FILE = path.join("render", "_ace_weaver_render.lock");

// The codes of what each batch was made from sit beside the batches of one
// deliverable.
export const FINGERPRINTS_NAME = "_fingerprints.json";

export const RENDER_LOG_FILE = path.join("render", "_ace_weaver_render.log");

// The status file and the stop flag sit in `render/` with a leading underscore,
// like the other files a finished project no longer needs.
export const RENDER_STATUS_FILE = path.join(
  "render",
  "_ace_weaver_render_status.txt",
);

export const RENDER_STOP_FLAG = path.join(
  "render",
  "_ace_weaver_render_stop.flag",
);
