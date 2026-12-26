// This file holds the places of `ace-weaver`'s own files on this machine. They
// are found from this file's own place, so `ace-weaver` works from any folder.

import { fileURLToPath } from "node:url";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const ACE_WEAVER_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

export const ACE_WEAVER_FILE = path.join(ACE_WEAVER_ROOT, "ace_weaver.mjs");

/**
 * Return the running `ace-weaver`'s version, such as `0.2.0`, from its own
 * `package.json`, the one place the version is written.
 */
export function aceWeaverVersion() {
  const file = path.join(ACE_WEAVER_ROOT, "package.json");

  return JSON.parse(fs.readFileSync(file, "utf8")).version;
}

export const DATA_DIR = path.join(ACE_WEAVER_ROOT, "data");
export const FONT_DIR = path.join(DATA_DIR, "fonts");

// The recipe of the Docker image `ace-weaver bed` renders a recipe in.
export const SUPERCOLLIDER_IMAGE_DIR = path.join(
  DATA_DIR,
  "supercollider-image",
);

// The Skills `ace-weaver new` copies into each project's `.claude/skills/`, so
// Claude Code finds them when a session starts in the project folder.
export const SKILLS_DIR = path.join(ACE_WEAVER_ROOT, ".claude", "skills");

export const TEMPLATE_DIR = path.join(ACE_WEAVER_ROOT, "templates", "remotion");

export const TEMPLATE_ALLOWED_VALUES_FILE = path.join(
  TEMPLATE_DIR,
  "src",
  "allowed_values.json",
);

export const TEMPLATE_CLIP_EXTENSIONS_FILE = path.join(
  TEMPLATE_DIR,
  "src",
  "clip_extensions.json",
);

export const TEMPLATE_KIT_VALUES_FILE = path.join(
  TEMPLATE_DIR,
  "src",
  "kit_values.json",
);

// A person's own files, `settings.json` and `monogram.svg`, live here, outside
// the tool's folder, so an update never replaces them.
export const USER_CONFIG_DIR = userConfigDir({
  env: process.env,
  home: os.homedir(),
  platform: process.platform,
});

// The packages `ace-weaver` downloads once and copies into each project live
// here. Deleting the folder loses nothing, because the next run downloads them
// again.
export const USER_CACHE_DIR = userCacheDir({
  env: process.env,
  home: os.homedir(),
  platform: process.platform,
});

// `ace-weaver config monogram` saves a person's own mark here. Without it,
// `ace-weaver new` uses the example: a plain square with the same canvas,
// stroke, and height.
export const MONOGRAM_FILE = path.join(USER_CONFIG_DIR, "monogram.svg");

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

// The `ace-weaver` tests and the Kit tests read these copies of real files.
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

/**
 * Return the folder of a person's own `ace-weaver` files. Windows uses
 * `%APPDATA%\ace-weaver`. Every other system uses `$XDG_CONFIG_HOME/ace-weaver`
 * when that variable holds an absolute path, and `~/.config/ace-weaver`
 * otherwise, as most command-line tools do on Linux and macOS.
 */
export function userConfigDir({ env, home, platform }) {
  if (platform === "win32") {
    const appData = env.APPDATA || path.win32.join(home, "AppData", "Roaming");

    return path.win32.join(appData, "ace-weaver");
  }
  const xdg = env.XDG_CONFIG_HOME;
  const base =
    xdg && path.posix.isAbsolute(xdg) ? xdg : path.posix.join(home, ".config");

  return path.posix.join(base, "ace-weaver");
}

/**
 * Return the folder of the files `ace-weaver` can download again. Windows uses
 * `%LOCALAPPDATA%\ace-weaver\cache`, because a cache stays on one machine.
 * Every other system uses `$XDG_CACHE_HOME/ace-weaver` when that variable holds
 * an absolute path, and `~/.cache/ace-weaver` otherwise.
 */
export function userCacheDir({ env, home, platform }) {
  if (platform === "win32") {
    const local = env.LOCALAPPDATA || path.win32.join(home, "AppData", "Local");

    return path.win32.join(local, "ace-weaver", "cache");
  }
  const xdg = env.XDG_CACHE_HOME;
  const base =
    xdg && path.posix.isAbsolute(xdg) ? xdg : path.posix.join(home, ".cache");

  return path.posix.join(base, "ace-weaver");
}

/**
 * Return whether `skillsDir` sits in a Git checkout and can be written to.
 * An npm install has no `.git` and is often read-only, so
 * `ace-weaver starters` copies nothing there.
 */
export function isWritableCheckout(skillsDir = SKILLS_DIR) {
  const root = path.dirname(path.dirname(skillsDir));
  if (!fs.existsSync(path.join(root, ".git"))) {
    return false;
  }
  try {
    fs.accessSync(skillsDir, fs.constants.W_OK);

    return true;
  } catch {
    return false;
  }
}
