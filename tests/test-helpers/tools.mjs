// Temporary projects, fakes, and expected-value helpers shared by the suites.
// Expected values are built here rather than taken from `ace-weaver`, so a bug
// in `ace-weaver` can't hide inside an expected value.

import {
  CLIPS,
  CONTENT,
  DERIVED,
  FAKE_TEMPLATE,
  KEPT,
  LISTS,
  NOW,
  PATHS,
  RENDER,
  SPEC,
  STANDARD,
} from "./fixture_values.mjs";
import {
  compIdFor,
  projectFolderName,
  renderSlug,
  titleFor,
} from "../../core/project_name.mjs";
import { deliverablesList } from "../../core/composition.mjs";
import {
  FFMPEG,
  KIT_VALUES_FILE,
  MONOGRAM,
  PROJECT_TESTS_DIR,
  SIGN_OFF_FONT,
} from "../../project_paths.mjs";
import { fileURLToPath } from "node:url";
import { jsonText } from "../../adapters/json_file.mjs";
import { lastFrameName } from "../../core/clip_name.mjs";
import { main } from "../../ace_weaver.mjs";
import {
  MONOGRAM_EXAMPLE_FILE,
  TEMPLATE_DIR,
} from "../../adapters/ace_weaver_paths.mjs";
import { renderSettings } from "../../core/command_line.mjs";
import { runCheck } from "../../controllers/check.mjs";
import { runPreview } from "../../controllers/preview.mjs";
import { runRender } from "../../controllers/render.mjs";
import { sceneFiles } from "../../adapters/project/scene.mjs";
import { settingsText } from "../../adapters/settings.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const LIMIT = { timeout: 10_000 };

// Tests that encode media with FFmpeg or run Remotion get longer limits.
export const LONG_LIMIT = { timeout: 30_000 };
export const LONGEST_LIMIT = { timeout: 60_000 };

// Tests that run FFmpeg, `ffprobe`, or the Remotion CLI need the template's
// installed packages. Without them those tests skip, and one test in
// `tests/adapters/test_ffmpeg.mjs` fails with the install command, so a missing
// install shows as one clear failure instead of several stack traces.
export const TEMPLATE_FFMPEG = path.join(path.dirname(TEMPLATE_DIR), FFMPEG);

export const PACKAGES = fs.existsSync(TEMPLATE_FFMPEG);

export const NEEDS_PACKAGES = PACKAGES
  ? {}
  : { skip: "needs the template's packages" };

// Copies of the data files `ace-weaver` reads, kept in
// `tests/test-helpers/ace-weaver-fixtures/`. No test reads a real data file:
// `node check_lists.mjs` checks the real files, and that each copy here still
// equals its real file.
export const FIXTURE = fileURLToPath(
  new URL("./ace-weaver-fixtures", import.meta.url),
);

export const ALLOWED_VALUES = path.join(FIXTURE, "allowed_values.json");

export const CLIP_EXTENSIONS = path.join(FIXTURE, "clip_extensions.json");

// Scene File Among the Fixtures
export const FIXTURE_TIMELINE = JSON.parse(
  fs.readFileSync(path.join(FIXTURE, "scenes.json"), "utf8"),
);

export const SCENE_SCHEMA = path.join(FIXTURE, "scene_schema.json");

// The Template's `Root.tsx`, Which Every Project Copies Unchanged
export const ROOT_TEMPLATE = templateSrc("Root.tsx");

export const [a, b, c, d, e] = KEPT.tilePaths;

// ------------------------------------------------------------
// Running `ace-weaver`
// ------------------------------------------------------------

export const DEMO = {
  slug: DERIVED.slug,
  venue: STANDARD.venue,
  demo: true,
  now: NOW,
};

// The disk never fills, so no test depends on this machine's free space.
const PLENTY = () => Infinity;

/**
 * Run `ace-weaver` with `argv`, and return its status and its output. Every
 * `new` gets a temporary `--root` unless the test names one or passes its own
 * settings file, and the small template unless the test names one. Without
 * this, a test that expects a usage error would scaffold into the working
 * directory, or a real WIP root, if the check it targets were broken.
 */
export function run(argv, overrides = {}) {
  const stdout = capture();
  const stderr = capture();
  const needsRoot =
    argv[0] === "new" &&
    !argv.some((a) => a.startsWith("--root")) &&
    !("settingsFile" in overrides);
  const args = needsRoot ? [...argv, `--root=${tempDir()}`] : argv;
  const status = main(args, {
    stdout,
    stderr,
    now: NOW,
    templateDir: fakeTemplate(),
    fontDir: fakeFonts(),
    skillsDir: fakeSkills(),
    monogramFile: MONOGRAM_EXAMPLE_FILE,
    ...tempSettings(),
    freeSpace: PLENTY,
    ...overrides,
  });

  return { status, stdout: stdout.text, stderr: stderr.text };
}

/** Return a stand-in for an output stream, which keeps its text. */
export function capture() {
  let text = "";

  return {
    write: (chunk) => (text += chunk),
    get text() {
      return text;
    },
  };
}

/** Return a keyboard that gives `answers` in order, and then none. */
export function scripted(answers) {
  const asked = [];

  return {
    asked,
    read: (question) => (
      asked.push(question),
      answers.length > 0
        ? { answer: answers.shift(), keyboard: true }
        : { answer: undefined, keyboard: false }
    ),
  };
}

/** Return a temporary `settings.json` that holds these WIP roots. */
export function settingsWith(roots) {
  return tempSettings({ wip_roots: roots }).settingsFile;
}

/** Return what a settings file holds. */
export function settingsIn(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export const unplugged = () => path.join(tempDir(), PATHS.absent);

// ------------------------------------------------------------
// Temporary Files and Folders
// ------------------------------------------------------------

// Every temporary folder is deleted when the suite ends. `/tmp` can live in
// memory, where a few runs of leftovers would take more than a gigabyte.
const madeFolders = [];

process.on("exit", () =>
  madeFolders.forEach((dir) =>
    fs.rmSync(dir, { recursive: true, force: true }),
  ),
);

/** Make an empty temporary folder, which is deleted when the suite ends. */
export function tempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ace-weaver-test-"));
  madeFolders.push(dir);

  return dir;
}

/**
 * Run `body` with a fake program `name` first on `PATH`. The fake records its
 * arguments, one per line, in the returned `argsFile`, then exits with
 * `status`. `PATH` is restored afterwards.
 */
export function withFakeProgram(name, status, body) {
  const dir = tempDir();
  const argsFile = path.join(dir, "args.txt");
  const program = path.join(dir, name);
  fs.writeFileSync(
    program,
    `#!/bin/sh\nprintf '%s\\n' "$@" > '${argsFile}'\nexit ${status}\n`,
  );
  fs.chmodSync(program, 0o755);
  const saved = process.env.PATH;
  process.env.PATH = `${dir}${path.delimiter}${saved}`;
  try {
    return body(argsFile);
  } finally {
    process.env.PATH = saved;
  }
}

/**
 * Write the invented `LISTS` as a temporary `settings.json`, and return it as
 * the override a command takes. No test reads the real settings.
 */
export function tempSettings(changes = {}) {
  const settingsFile = path.join(tempDir(), "settings.json");
  fs.writeFileSync(
    settingsFile,
    settingsText({
      chrome_path: PATHS.chrome,
      sign_off_text: STANDARD.signOffText,
      wip_roots: [],
      session_types: LISTS.sessionTypes,
      sports: LISTS.shotTypes.sports,
      universal_shot_types: LISTS.shotTypes.universal,
      venues: LISTS.venues,
      ...changes,
    }),
  );

  return { settingsFile };
}

/** Make a small Skills folder holding one Skill. */
export function fakeSkills() {
  const dir = tempDir();
  fs.mkdirSync(path.join(dir, FAKE_TEMPLATE.skill));
  fs.writeFileSync(
    path.join(dir, FAKE_TEMPLATE.skill, "SKILL.md"),
    CONTENT.standard,
  );

  return dir;
}

/**
 * Make a small font folder shaped like `ace-weaver`'s: one family with its
 * license.
 */
export function fakeFonts() {
  const dir = tempDir();
  fs.mkdirSync(path.join(dir, "space-grotesk"));
  fs.writeFileSync(
    path.join(dir, "space-grotesk", "SpaceGrotesk[wght].ttf"),
    CONTENT.standard,
  );
  fs.writeFileSync(
    path.join(dir, "space-grotesk", "OFL.txt"),
    CONTENT.standard,
  );

  return dir;
}

/**
 * Make a small template shaped like the real one: a `src/` file, a package, and
 * a `node_modules/.bin/` holding a symlink, plus one stray symlink elsewhere.
 */
export function fakeTemplate() {
  const dir = tempDir();
  fs.mkdirSync(path.join(dir, "src"));
  const { packageName, packageMain, symlink } = FAKE_TEMPLATE;
  fs.writeFileSync(path.join(dir, "src", "Root.tsx"), CONTENT.standard);
  fs.writeFileSync(path.join(dir, "package.json"), "{}\n");
  fs.mkdirSync(path.join(dir, "node_modules", packageName), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(dir, "node_modules", packageName, packageMain),
    CONTENT.standard,
  );
  fs.mkdirSync(path.join(dir, "node_modules", ".bin"));
  fs.symlinkSync(
    `../${packageName}/${packageMain}`,
    path.join(dir, "node_modules", ".bin", packageName),
  );
  fs.symlinkSync("Root.tsx", path.join(dir, "src", symlink));

  return dir;
}

/**
 * Make a fake template that also carries `allowed_values.json` and
 * `clip_extensions.json`, which the demo reads.
 */
export function demoTemplate() {
  const dir = fakeTemplate();
  fs.copyFileSync(ALLOWED_VALUES, path.join(dir, "src", "allowed_values.json"));
  fs.copyFileSync(
    CLIP_EXTENSIONS,
    path.join(dir, "src", "clip_extensions.json"),
  );

  return dir;
}

// ------------------------------------------------------------
// Video Projects
// ------------------------------------------------------------

// The project test file has this name, and `node --test` prints this summary
// after a run.
export const PROJECT_TEST = "test_project_kit.mjs";

// `project.json` That `fakeProject` Writes, Before Its Overrides
export const SETTINGS = Object.freeze({
  index: STANDARD.index,
  date: STANDARD.date,
  sport: STANDARD.sport,
  venue: STANDARD.venue,
  session_type: STANDARD.sessionType,
  fps: STANDARD.fps,
  sign_off_text: STANDARD.signOffText,
  extra_shot_types: [],
  ace_weaver: {
    created_with: STANDARD.version,
    updated_with: STANDARD.version,
  },
});

/**
 * Make a project folder with the parts `ace-weaver enumerate` reads: `clips/`,
 * the project's own `allowed_values.json`, and `project.json`.
 */
export function fakeProject(clips, name = DERIVED.folderName, settings = {}) {
  const project = path.join(tempDir(), name);
  fs.mkdirSync(path.join(project, "public", "clips"), { recursive: true });
  fs.mkdirSync(path.join(project, "remotion", "src"), { recursive: true });
  fs.copyFileSync(
    ALLOWED_VALUES,
    path.join(project, "remotion", "src", "allowed_values.json"),
  );
  fs.copyFileSync(
    CLIP_EXTENSIONS,
    path.join(project, "remotion", "src", "clip_extensions.json"),
  );
  fs.copyFileSync(
    path.join(TEMPLATE_DIR, "src", "kit_values.json"),
    path.join(project, "remotion", "src", "kit_values.json"),
  );
  for (const [file, content] of Object.entries(clips)) {
    fs.writeFileSync(path.join(project, "public", "clips", file), content);
  }
  fs.mkdirSync(path.join(project, "public", "scenes"), { recursive: true });
  fs.writeFileSync(
    path.join(project, "public", "project.json"),
    `${JSON.stringify({ ...SETTINGS, ...settings }, null, 2)}\n`,
  );

  return project;
}

/**
 * Make a project in sync with its `project.json`: scene files with matching ids
 * and titles, `deliverables.json` and `Root.tsx`, and finished renders.
 * `edit` then changes `project.json` by hand, as a person would before
 * `ace-weaver fix`. The index, date, and venues are invented, so the tests name
 * no real place.
 */
export function syncedProject({ cuts = 0, start = {}, edit = {} } = {}) {
  const settings = { ...SETTINGS, ...start };
  const project = fakeProject({}, projectFolderName(settings), settings);
  const base = compIdFor(settings.sport, settings.venue, STANDARD.compactDate);
  const scenes =
    cuts === 0
      ? [["scenes/scenes.json", base]]
      : Array.from({ length: cuts }, (_, i) => [
          `scenes/scenes_video_${i + 1}.json`,
          `${base}Video${i + 1}`,
        ]);
  for (const [scenePath, id] of scenes) {
    fs.writeFileSync(
      path.join(project, "public", scenePath),
      jsonText({
        comp_id: id,
        title: titleFor(settings.sport, settings.venue),
      }),
    );
  }
  fs.writeFileSync(
    path.join(project, "remotion", "src", "deliverables.json"),
    jsonText(
      deliverablesList(
        scenes.map(([scenePath, name]) => ({ name, scenePath })),
      ),
    ),
  );
  fs.writeFileSync(
    path.join(project, "remotion", "src", "Root.tsx"),
    ROOT_TEMPLATE,
  );
  fs.mkdirSync(path.join(project, "render", "batches"), { recursive: true });
  const cut = cuts === 0 ? "" : "_video_1";
  for (const suffix of ["", "_normalized", "_declicked"]) {
    fs.writeFileSync(
      path.join(
        project,
        "render",
        `${renderSlug(settings)}_${STANDARD.compactDate}${cut}${suffix}.mp4`,
      ),
      "",
    );
  }
  fs.writeFileSync(
    path.join(project, "render", `_${STANDARD.sport}_render.log`),
    "",
  );
  fs.writeFileSync(
    path.join(project, "public", "project.json"),
    `${JSON.stringify({ ...settings, ...edit }, null, 2)}\n`,
  );

  return project;
}

/**
 * Make a project `ace-weaver check` finds nothing wrong with: the synced
 * project, the fixture scene file (whose `comp_id` and title match `STANDARD`),
 * every clip, `-last.png`, background, and bed it names, the sign-off font, the
 * monogram, and the packages folder.
 */
export function cleanProject() {
  const project = syncedProject();
  fs.writeFileSync(
    path.join(project, "public", "scenes", "scenes.json"),
    `${JSON.stringify(FIXTURE_TIMELINE, null, 2)}\n`,
  );
  for (const clipPath of timelineClips(FIXTURE_TIMELINE)) {
    fs.writeFileSync(path.join(project, "public", clipPath), "");
    fs.writeFileSync(
      path.join(
        project,
        "public",
        "clips",
        lastFrameName(path.basename(clipPath)),
      ),
      "",
    );
  }
  for (const file of [FIXTURE_TIMELINE.background, FIXTURE_TIMELINE.bed]) {
    fs.mkdirSync(path.join(project, "public", path.dirname(file)), {
      recursive: true,
    });
    fs.writeFileSync(path.join(project, "public", file), "");
  }
  fs.mkdirSync(path.join(project, "public", path.dirname(SIGN_OFF_FONT)), {
    recursive: true,
  });
  fs.writeFileSync(path.join(project, "public", SIGN_OFF_FONT), "");
  fs.writeFileSync(path.join(project, "public", MONOGRAM), "");

  // Empty files stand in for the title fonts, because `launchCheck()` asks
  // only whether each exists.
  const kit = JSON.parse(
    fs.readFileSync(path.join(project, KIT_VALUES_FILE), "utf8"),
  );
  for (const { path: font } of kit.TITLE_FONTS) {
    fs.mkdirSync(path.join(project, "public", path.dirname(font)), {
      recursive: true,
    });
    fs.writeFileSync(path.join(project, "public", font), "");
  }
  fs.mkdirSync(path.join(project, "remotion", "node_modules"));
  fs.mkdirSync(path.join(project, PROJECT_TESTS_DIR));
  fs.writeFileSync(path.join(project, PROJECT_TESTS_DIR, PROJECT_TEST), "");

  return project;
}

/**
 * Run `ace-weaver render check` on a project. The type check, the tests, and
 * the measuring are replaced, because the real ones need the template's
 * packages.
 */
export function check(project, extra = {}) {
  return runCheck({
    projectPath: project,
    ...tempSettings(),
    sceneSchemaFile: SCENE_SCHEMA,
    typeCheck: passes,
    runTests: passes,
    measure: storedMeasure(project),
    ...extra,
  });
}

/**
 * Return a measurer that gives each clip the `clip_frames` its project's scene
 * files store, so a test project measures as if every count were fresh.
 */
export function storedMeasure(project) {
  const frames = new Map();
  const scenesDir = path.join(project, "public", "scenes");
  const files = fs.existsSync(scenesDir) ? fs.readdirSync(scenesDir) : [];
  for (const file of files.filter((name) => name.endsWith(".json"))) {
    try {
      const timeline = JSON.parse(
        fs.readFileSync(path.join(scenesDir, file), "utf8"),
      );
      for (const tile of (timeline.scenes ?? []).flatMap(
        (s) => s.tiles ?? [],
      )) {
        if (typeof tile.clip_path === "string") {
          frames.set(tile.clip_path, tile.clip_frames);
        }
      }
    } catch {
      // A broken scene file is what some tests check, and it is never measured.
    }
  }

  return (clipPath) => frames.get(clipPath);
}

/** Return the result of a type check or a test run that passes. */
export const passes = () => ({ status: 0, output: "" });

export function clipContents(project) {
  return Object.fromEntries(
    fs
      .readdirSync(path.join(project, "public", "clips"))
      .sort()
      .map((f) => [
        f,
        fs.readFileSync(path.join(project, "public", "clips", f), "utf8"),
      ]),
  );
}

export function editTimeline(project, edit) {
  const file = path.join(project, "public", "scenes", "scenes.json");
  const timeline = JSON.parse(fs.readFileSync(file, "utf8"));
  edit(timeline);
  fs.writeFileSync(file, `${JSON.stringify(timeline, null, 2)}\n`);
}

export function readSettings(project) {
  return JSON.parse(
    fs.readFileSync(path.join(project, "public", "project.json"), "utf8"),
  );
}

export function timelineClips(timeline) {
  return timeline.scenes
    .flatMap((s) => s.tiles)
    .filter((t) => !t.placeholder)
    .map((t) => t.clip_path);
}

// ------------------------------------------------------------
// Rendering
// ------------------------------------------------------------

// The invented `loudnorm` report looks as FFmpeg prints it after the measuring
// pass.
export const LOUDNESS = Object.freeze({
  input_i: "-21.80",
  input_tp: "-6.10",
  input_lra: "4.20",
  input_thresh: "-32.00",
  target_offset: "0.30",
});

/**
 * Make a project whose scene files give each deliverable `frames` total frames,
 * with everything the checks before a render ask for: the packages folder, the
 * Kit's values file, and every font it names, as empty files.
 */
export function renderProject(frames = [RENDER.frames]) {
  const project = syncedProject({
    cuts: frames.length === 1 ? 0 : frames.length,
  });
  fs.mkdirSync(path.join(project, "remotion", "node_modules"), {
    recursive: true,
  });
  const kitFile = path.join(TEMPLATE_DIR, "src", "kit_values.json");
  fs.copyFileSync(
    kitFile,
    path.join(project, "remotion", "src", "kit_values.json"),
  );
  const kit = JSON.parse(fs.readFileSync(kitFile, "utf8"));
  for (const file of [
    kit.MONOGRAM_PATH,
    kit.SIGN_OFF_FONT_PATH,
    ...kit.TITLE_FONTS.map((f) => f.path),
  ]) {
    fs.mkdirSync(path.dirname(path.join(project, "public", file)), {
      recursive: true,
    });
    fs.writeFileSync(path.join(project, "public", file), "");
  }
  for (const scenePath of sceneFiles(project)) {
    const file = path.join(project, "public", scenePath);
    const i =
      frames.length === 1 ? 0 : Number(/(\d+)\.json$/.exec(scenePath)[1]) - 1;
    fs.writeFileSync(
      file,
      JSON.stringify({
        ...JSON.parse(fs.readFileSync(file, "utf8")),
        total_frames: frames[i],
        scenes: sceneList(frames[i]),
      }),
    );
  }

  return project;
}

/**
 * Return a body scene with `tiles` and the sign-off, `total` frames in all. A
 * body scene with no tile keeps its length when `ace-weaver render` measures.
 */
export function sceneList(total, tiles = []) {
  const signOff = SPEC.SIGN_OFF_SECONDS * SPEC.DEFAULT_FPS;

  return [
    {
      scene_index: 1,
      layout: "1",
      comp_start_frame: 0,
      comp_end_frame: total - signOff,
      tiles,
    },
    {
      scene_index: 2,
      layout: "sign-off",
      comp_start_frame: total - signOff,
      comp_end_frame: total,
      tiles: [],
    },
  ];
}

export const previewRun = (args) => runWithTools(runPreview, args);

// `runRender` and `runPreview` with the steps at their start stubbed: each clip
// measures as long as its scene file says, and nothing is composed or
// extracted. Takes the request and the replaced tools in one object.
export const renderRun = (args) => runWithTools(runRender, args);

/**
 * Run `runRender` or `runPreview` with the steps at their start stubbed: each
 * clip measures as long as its scene file says, and nothing is composed or
 * extracted. Takes the request and the replaced tools in one object.
 */
function runWithTools(
  start,
  { projectPath, options, dryRun, inUnit, scenes, videos, ...tools },
) {
  const lengths = new Map();
  for (const scenePath of sceneFiles(projectPath)) {
    let timeline;
    try {
      timeline = JSON.parse(
        fs.readFileSync(path.join(projectPath, "public", scenePath), "utf8"),
      );
    } catch {
      // A test broke this file on purpose, so it has no clip to measure.
      continue;
    }
    for (const tile of (timeline.scenes ?? []).flatMap(
      (scene) => scene.tiles ?? [],
    )) {
      lengths.set(tile.clip_path, tile.clip_frames);
    }
  }

  return start(
    { projectPath, options, dryRun, inUnit, scenes, videos },
    {
      measure: (clip) => lengths.get(clip),
      extract: () => {},
      compose: () => {},
      selfTest: () => {},
      renderAudio: ({ file }) => {
        fs.writeFileSync(path.join(projectPath, file), "");

        return 0;
      },
      freeSpace: PLENTY,
      settingsFile: path.join(tempDir(), "settings.json"),
      ...tools,
    },
  );
}

export const batchJobs = (jobs) => jobs.filter((j) => j.kind === "batch");

/** Write a fake batch for `job`, just big enough to pass the size check. */
export function writeBatch(project, job) {
  const bytes = Buffer.alloc(SPEC.MIN_BYTES_PER_FRAME * job.count);
  fs.writeFileSync(path.join(project, job.file), bytes);
}

/**
 * Return a fake `systemctl`. `active` says whether the unit runs, and every
 * call is kept.
 */
export function fakeSystemctl(active) {
  const calls = [];
  const fn = (args) => {
    calls.push(args.join(" "));
    if (args[0] === "is-active") {
      return {
        status: active() ? 0 : 3,
        stdout: active() ? "active" : "inactive",
      };
    }

    return { status: 0, stdout: "" };
  };

  return { fn, calls };
}

export const SETTINGS_DEFAULT = () => renderSettings({});

// ------------------------------------------------------------
// Small Helpers
// ------------------------------------------------------------

export function clip(
  path,
  layout,
  slot = null,
  frames = CLIPS.frames,
  anchor = "mc",
) {
  return { path, layout, slot, frames, anchor };
}

export function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

export const isFolder = (folder) => fs.existsSync(folder);

/**
 * Return the composition id of the standard project with `parts` changed, to
 * build an expected value.
 */
export function compIdOf(parts = {}) {
  const { sport, venue, compactDate } = { ...STANDARD, ...parts };

  return `${pascal(sport)}${pascal(venue)}${compactDate}`;
}

/**
 * Return the folder name of the standard project with `parts` changed, to
 * build an expected value.
 */
export function folderOf(parts = {}) {
  const { index, date, sport, venue, sessionType } = { ...STANDARD, ...parts };

  return `${index}-${date}-${sport}-${venue}-${sessionType}`;
}

/** Return kebab-case text in PascalCase, to build an expected value. */
export function pascal(kebab) {
  return kebab
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join("");
}

/**
 * Return the start of the finished file names of the standard project with
 * `parts` changed, to build an expected value.
 */
export function renderBaseOf(parts = {}) {
  const { sport, venue, compactDate } = { ...STANDARD, ...parts };
  const snake = (kebab) => kebab.replaceAll("-", "_");

  return `${snake(sport)}_${snake(venue)}_${compactDate}`;
}

/**
 * Return every file under `dir` with its content, to prove that a run changed
 * nothing.
 */
export function snapshot(dir) {
  return tree(dir).map((entry) =>
    entry.endsWith("/")
      ? entry
      : `${entry}: ${fs.readFileSync(path.join(dir, entry), "utf8")}`,
  );
}

export const stemOf = (name) => name.slice(0, name.lastIndexOf("."));

export function templateSrc(file) {
  return fs.readFileSync(path.join(TEMPLATE_DIR, "src", file), "utf8");
}

/**
 * Return every file and folder under `dir`, relative and sorted, with the
 * symlinks marked.
 */
export function tree(dir) {
  const out = [];
  const walk = (folder) => {
    for (const name of fs.readdirSync(folder).sort()) {
      const full = path.join(folder, name);
      const stat = fs.lstatSync(full);
      const rel = path.relative(dir, full);
      if (stat.isSymbolicLink()) {
        out.push(`${rel} -> link`);
      } else if (stat.isDirectory()) {
        out.push(`${rel}/`);
        walk(full);
      } else {
        out.push(rel);
      }
    }
  };
  walk(dir);

  return out;
}

/** Return kebab-case text as capital words, to build an expected title. */
export function upper(kebab) {
  return kebab.replaceAll("-", " ").toUpperCase();
}
