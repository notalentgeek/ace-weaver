// Talks to the file system: files, folders, and the render lock. Every
// controller reaches the disk through these functions, so a test or a reader
// finds each disk access in one place.

import { AceWeaverError } from "../errors.mjs";
import { createHash } from "node:crypto";
import { ERROR } from "../log_strings.mjs";
import { NUMBERED_ORDER } from "../helpers/sort_orders.mjs";
import { RENDER_LOCK_FILE } from "../project_paths.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// ------------------------------------------------------------
// Files
// ------------------------------------------------------------

/** Add `text` at the end of a file. */
export function appendText(file, text) {
  fs.appendFileSync(file, text);
}

/** Write `text` to a new file, and fail when the file already exists. */
export function createText(file, text) {
  fs.writeFileSync(file, text, { flag: "wx" });
}

/** Return whether a file or a folder exists at `target`. */
export function exists(target) {
  return fs.existsSync(target);
}

/** Return the size of a file in bytes. */
export function fileBytes(file) {
  return fs.statSync(file).size;
}

/**
 * Return a short text that changes when a file does: its size and the time it
 * was changed, or `null` without the file. The time is cut to 2 s, because an
 * exFAT drive stores no finer, so a copy on such a drive keeps the stamp.
 */
export function fileStamp(file) {
  if (!fs.existsSync(file)) {
    return null;
  }
  const { mtimeMs, size } = fs.statSync(file);

  return `${size}-${Math.floor(mtimeMs / 2000)}`;
}

/** Return whether `target` is a folder. */
export function isFolderOnDisk(target) {
  return fs.existsSync(target) && fs.statSync(target).isDirectory();
}

/** Return the bytes of a file, such as a WAV render. */
export function readBytes(file) {
  return fs.readFileSync(file);
}

/**
 * Return the text of the two template files that each project's `Root.tsx` and
 * thin files are written from, as `{ root, thin }`.
 */
export function readCompositionTemplates(templateDir) {
  const srcPath = path.join(templateDir, "src");

  return {
    root: readText(path.join(srcPath, "Root.tsx")),
    thin: readText(path.join(srcPath, "ProjectDeliverable.tsx")),
  };
}

/** Return the text of a file. */
export function readText(file) {
  return fs.readFileSync(file, "utf8");
}

/**
 * Write `bytes` to a file, replacing what it held. The bytes go to a second
 * file that then takes the name, so a run cut off half-way leaves the old file
 * whole instead of half a new one.
 */
export function writeBytes(file, bytes) {
  const part = `${file}.part`;
  fs.writeFileSync(part, bytes);
  fs.renameSync(part, file);
}

/** Write `text` to a file the same way as `writeBytes()`. */
export function writeText(file, text) {
  writeBytes(file, text);
}

// ------------------------------------------------------------
// Folders
// ------------------------------------------------------------

/** Raise `AceWeaverError` unless `folder` is a folder; `label` names it. */
export function assertDirectory(folder, label) {
  let stat;
  try {
    stat = fs.statSync(folder);
  } catch {
    throw new AceWeaverError(ERROR.folderMissing(label, folder));
  }
  if (!stat.isDirectory()) {
    throw new AceWeaverError(ERROR.notAFolder(label, folder));
  }
}

/**
 * Return the total size in bytes of every file under `folder`, links not
 * followed.
 */
export function folderBytes(folder) {
  let total = 0;
  for (const name of fs.readdirSync(folder, { recursive: true })) {
    const stat = fs.lstatSync(path.join(folder, name));
    if (stat.isFile()) {
      total += stat.size;
    }
  }

  return total;
}

/**
 * Return the bytes a person's program can still write on the disk that holds
 * `folder`. The folder may not exist yet, so its nearest existing parent is
 * asked.
 */
export function freeBytes(folder) {
  let target = folder;
  while (!fs.existsSync(target)) {
    target = path.dirname(target);
  }
  const { bavail, bsize } = fs.statfsSync(target);

  return bavail * bsize;
}

/**
 * Return the names of the files in a folder, without its subfolders and hidden
 * files. macOS writes a hidden `._1-1-rally.mp4` beside every clip on an exFAT
 * drive, which isn't a video.
 */
export function listFileNames(folder) {
  return fs
    .readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
    .map((entry) => entry.name);
}

/** Return the names in a folder, or none when the folder doesn't exist. */
export function listNames(folder) {
  try {
    return fs.readdirSync(folder);
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

/** Make a folder and its parents; an existing folder is left alone. */
export function makeFolder(folder) {
  fs.mkdirSync(folder, { recursive: true });
}

/**
 * Make `folder` readable by its owner only, with its parent, and raise
 * `AceWeaverError` when either belongs to another user or is a link. In a
 * shared folder such as `/var/tmp`, another user could otherwise make the
 * folder first and read what a render writes there.
 */
export function makePrivateFolder(folder, uid = process.getuid?.()) {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  for (const dir of [path.dirname(folder), folder]) {
    const stat = fs.lstatSync(dir);
    if (stat.isSymbolicLink() || (uid !== undefined && stat.uid !== uid)) {
      throw new AceWeaverError(ERROR.notOwnFolder(dir));
    }
    fs.chmodSync(dir, 0o700);
  }
}

/** Make an empty temporary folder whose name starts with `prefix`. */
export function makeTempFolder(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

// ------------------------------------------------------------
// Copying, Moving, and Removing
// ------------------------------------------------------------

/** Carry out one step of `planNew`. An existing file is never replaced. */
export function applyStep(
  step,
  { fontDir, monogramFile, skillsDir, templateDir },
) {
  switch (step.kind) {
    case "folder":
      fs.mkdirSync(step.target, { recursive: true });

      return;
    case "template":
      // `force: false` with `errorOnExist: false` skips a file already present,
      // which is what keeps a reused project's edits.
      fs.cpSync(templateDir, step.target, {
        recursive: true,
        force: false,
        errorOnExist: false,
        filter: (source) => copyFilter(templateDir, source),
      });
      ownerWritable(step.target);

      return;
    case "skills":
      // An existing Skill file is kept, so a project's own edits survive.
      fs.cpSync(skillsDir, step.target, {
        recursive: true,
        force: false,
        errorOnExist: false,
      });
      ownerWritable(step.target);

      return;
    case "fonts":
      // Each family folder carries its license beside the font file, and every
      // license requires the notice to travel with the font.
      fs.cpSync(fontDir, step.target, {
        recursive: true,
        force: false,
        errorOnExist: false,
      });
      ownerWritable(step.target);

      return;
    case "monogram":
      fs.copyFileSync(monogramFile, step.target, fs.constants.COPYFILE_EXCL);
      ownerWritable(step.target);

      return;
    case "project-json":
      // The `wx` flag refuses to replace a file that appeared after planning.
      fs.writeFileSync(step.target, step.content, { flag: "wx" });

      return;
    default:
      throw new AceWeaverError(ERROR.unknownPlanStep(step.kind));
  }
}

/**
 * Give the owner write access to `target` and everything under it. A copy keeps
 * the source's mode, so files copied from a read-only install would otherwise
 * stay read-only, and the project couldn't receive its packages.
 */
function ownerWritable(target) {
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) {
    return;
  }
  fs.chmodSync(target, stat.mode | 0o200);
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(target)) {
      ownerWritable(path.join(target, name));
    }
  }
}

/** Copy one file. */
export function copyFile(from, to) {
  fs.copyFileSync(from, to);
}

/**
 * Return whether the template copy takes `source`.
 *
 * `node_modules/` is left out, because each project installs its own packages
 * with `npm ci --no-bin-links`. A symlink is never copied, so the project holds
 * none.
 */
export function copyFilter(templateDir, source) {
  if (path.relative(templateDir, source) === "node_modules") {
    return false;
  }

  return !fs.lstatSync(source).isSymbolicLink();
}

/** Copy a folder and everything in it. An existing target is refused. */
export function copyFolder(from, to) {
  fs.cpSync(from, to, { recursive: true, errorOnExist: true, force: false });
}

/**
 * Give a copied file, or every file under a copied folder, mode 644 and every
 * folder mode 755. A file from an exFAT drive shows as executable, and a
 * recipe isn't a program, so without the change Git records the recipe as
 * executable.
 */
export function makePlainFiles(target) {
  if (!fs.statSync(target).isDirectory()) {
    fs.chmodSync(target, 0o644);

    return;
  }
  fs.chmodSync(target, 0o755);
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    makePlainFiles(path.join(target, entry.name));
  }
}

/**
 * Return the path of every file under `folder`, relative to it and sorted, so
 * two folders compare file by file.
 */
export function filesUnder(folder) {
  return fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(folder, path.join(entry.parentPath, entry.name)),
    )
    .sort();
}

/**
 * Return whether two files, or two folders, hold the same content. Two folders
 * match when they hold the same file names and every pair of files matches.
 */
export function sameContent(first, second) {
  if (!fs.statSync(first).isDirectory()) {
    return fs.readFileSync(first).equals(fs.readFileSync(second));
  }
  const names = filesUnder(first);
  if (names.join("\n") !== filesUnder(second).join("\n")) {
    return false;
  }

  return names.every((name) =>
    fs
      .readFileSync(path.join(first, name))
      .equals(fs.readFileSync(path.join(second, name))),
  );
}

/** Rename or move a file or a folder. */
export function move(from, to) {
  fs.renameSync(from, to);
}

/** Delete a file, or a folder with everything in it. A missing one is fine. */
export function remove(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

/**
 * Give files new names in one go. Each goes through a temporary name first, so
 * `2-.mp4` can become `1-.mp4` while another file becomes `2-.mp4` without one
 * overwriting the other. A file that appeared after the plan was made is never
 * overwritten.
 */
export function renameAll(folder, renames) {
  const temp = (i) =>
    path.join(folder, `.ace-weaver-enumerate-${process.pid}-${i}`);
  renames.forEach((r, i) => fs.renameSync(path.join(folder, r.from), temp(i)));
  renames.forEach((r, i) => {
    const target = path.join(folder, r.to);
    if (fs.existsSync(target)) {
      throw new AceWeaverError(
        ERROR.appearedDuringRename(target, temp(i), r.from),
      );
    }
    fs.renameSync(temp(i), target);
  });
}

// A rename that may differ only in capitals goes through a temporary name,
// because a case-insensitive file system treats both names as one file.
export function renameCase(folder, from, to) {
  const temp = path.join(folder, `.ace-weaver-scenes-${process.pid}`);
  fs.renameSync(path.join(folder, from), temp);
  fs.renameSync(temp, path.join(folder, to));
}

// ------------------------------------------------------------
// Render Lock and Temporary Folder
// ------------------------------------------------------------

// What Chrome Adds to the Temporary Folder for Its Socket, and Linux's Limit on
// a Socket Path
const CHROME_SOCKET_TAIL = "/com.google.Chrome.XXXXXX/SingletonSocket";
const SOCKET_PATH_LIMIT = 107;

// Remotion's temporary files are the bundle with its copy of `public/`, and the
// frame extractor's and Chrome's working files. They don't go in `/tmp`,
// because `/tmp` can be a tmpfs in RAM, and files written there count against
// the unit's memory: with `/tmp` in RAM, a render at concurrency 1 went over
// `MemoryHigh` and failed to load a clip, and with the files on disk the same
// batch rendered. They don't go in the project folder either, because Chrome
// puts a socket there, and a socket path over about 108 characters stops Chrome
// from starting. So they go under the home folder, one folder per project,
// emptied before every batch and removed at the end. The name is the index and
// a short code of the project's path, because two WIP roots can each hold a
// project 1, and the full folder name would make the socket path too long. A
// home folder with a long path still makes it too long, so then the files go
// to `/var/tmp`, which is on disk and has a short path.
export function renderTempDir(
  projectPath,
  index,
  home = os.homedir(),
  uid = process.getuid?.() ?? 0,
) {
  const code = createHash("sha256").update(path.resolve(projectPath));
  const name = `${index}-${code.digest("hex").slice(0, 8)}`;
  const preferred = path.join(home, ".cache", "ace-weaver-render", name);
  if (preferred.length + CHROME_SOCKET_TAIL.length <= SOCKET_PATH_LIMIT) {
    return preferred;
  }

  return path.join("/var/tmp", `ace-weaver-${uid}`, name);
}

/**
 * Return the process that renders the project now, or `null`. A lock left by a
 * process that died doesn't count.
 */
export function renderingProcess(projectPath, alive = pidAlive) {
  const file = path.join(projectPath, RENDER_LOCK_FILE);
  if (!fs.existsSync(file)) {
    return null;
  }
  const holder = Number(fs.readFileSync(file, "utf8").trim());

  return Number.isInteger(holder) && holder > 0 && alive(holder)
    ? holder
    : null;
}

/**
 * Take the project's render lock for this process, or raise `AceWeaverError`
 * when a live render holds it. A lock left by a process that died is taken
 * over.
 */
export function takeRenderLock(
  projectPath,
  { alive = pidAlive, pid = process.pid } = {},
) {
  const file = path.join(projectPath, RENDER_LOCK_FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const holder = renderingProcess(projectPath, alive);
  if (holder !== null && holder !== pid) {
    throw new AceWeaverError(ERROR.renderLocked(holder));
  }
  fs.rmSync(file, { force: true });
  fs.writeFileSync(file, `${pid}\n`, { flag: "wx" });

  return () => fs.rmSync(file, { force: true });
}

/** Return whether a process with `pid` is alive. */
function pidAlive(pid) {
  try {
    process.kill(pid, 0);

    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

// ------------------------------------------------------------
// Searching
// ------------------------------------------------------------

// `searchText` skips installed packages, raw camera files, every dot folder
// (version control, and the `.cache/` a Remotion render leaves), media, and any
// other file with a NUL byte, which is binary.
const SEARCH_SKIPPED_FOLDERS = new Set(["node_modules", "raw"]);

const SEARCH_SKIPPED_EXTENSIONS = new Set([
  ".mp4",
  ".mov",
  ".m4v",
  ".mkv",
  ".avi",
  ".wav",
  ".mp3",
  ".aac",
  ".flac",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ttf",
  ".otf",
  ".woff",
  ".woff2",
  ".lrf",
  ".drp",
]);

/** Return the project's test files, such as `test_project_kit.mjs`, sorted. */
export function projectTestFiles(remotionPath) {
  const testPath = path.join(remotionPath, "tests");
  if (!fs.existsSync(testPath)) {
    return [];
  }

  return fs
    .readdirSync(testPath)
    .filter((n) => /^test_.*\.mjs$/.test(n))
    .sort(NUMBERED_ORDER.compare);
}

/**
 * Search every text file under `root` for `pattern`, and return each hit as
 * `<file>:<line>: <text>`.
 */
export function searchText(root, pattern) {
  const hits = [];
  const walk = (folder) => {
    for (const entry of fs
      .readdirSync(folder, { withFileTypes: true })
      .sort((a, b) => NUMBERED_ORDER.compare(a.name, b.name))) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        if (
          !SEARCH_SKIPPED_FOLDERS.has(entry.name) &&
          !entry.name.startsWith(".")
        ) {
          walk(full);
        }

        continue;
      }
      if (
        !entry.isFile() ||
        SEARCH_SKIPPED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
      ) {
        continue;
      }
      const bytes = fs.readFileSync(full);
      if (bytes.subarray(0, 8192).includes(0)) {
        continue;
      }
      bytes
        .toString("utf8")
        .split("\n")
        .forEach((text, i) => {
          if (pattern.test(text)) {
            hits.push(`${path.relative(root, full)}:${i + 1}: ${text.trim()}`);
          }
        });
    }
  };
  walk(root);

  return hits;
}

/**
 * Return every symlink under `folder`, relative to it. Remotion can't bundle
 * one.
 */
export function symlinksUnder(folder) {
  return fs.existsSync(folder)
    ? fs
        .readdirSync(folder, { recursive: true })
        .filter((name) =>
          fs.lstatSync(path.join(folder, name)).isSymbolicLink(),
        )
    : [];
}
