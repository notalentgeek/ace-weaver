#!/usr/bin/env node
/*!
check_lists: Check the health of `ace-weaver`'s real data files, which the test
suites never read, without printing any value from them.

Usage:
  node check_lists.mjs

Checks:
  settings.json       Holds the same keys as settings.json.example. Every
                      shot list is sorted in Intl.Collator order, without
                      repeats. Every shot type is lowercase kebab-case, and
                      none equals one of the 25 anchor codes. No sport
                      repeats a universal shot type. The venues and the
                      session types are non-empty lists, in any order,
                      without repeats, in lowercase kebab-case.
  settings.json.example
                      Follows the same rules, and names no WIP root.
  scene_schema.json   Accepts scenes.json.example and both scene files in
                      the README.
  README.md           Examples A and B equal the copy the tests use.
  fonts/              Holds every font file kit_values.json names. Every
                      family folder has a license file.
  Test Fixtures       Each copy under tests/test-helpers/ace-weaver-fixtures/
                      and the Kit's kit-fixtures/ equals its real file. The
                      real file of scenes.json is scenes.json.example.

settings.json lives in ~/.config/ace-weaver/, outside the repository. When the
file is missing, only the committed example is checked, and a note says so.

Each problem names the file, the rule, and a row or list position. It never
names a value, because the values describe real places and dates.

Exit Status:
  0  Every check passed.
  1  At least one check failed.

Callers:
  A Person, by Hand, After Editing `settings.json`

Requirements:
  Node.js 22 or Later, Built-In Modules Only
*/

import { anchorCodes } from "./core/clip_name.mjs";
import { COLLATOR } from "./helpers/sort_orders.mjs";
import { fileURLToPath } from "node:url";
import {
  FIXTURE_DIR,
  FONT_DIR,
  KIT_FIXTURE_DIR,
  README_FILE,
  SCENES_EXAMPLE_FILE,
  TEMPLATE_ALLOWED_VALUES_FILE,
  TEMPLATE_CLIP_EXTENSIONS_FILE,
  TEMPLATE_KIT_VALUES_FILE,
} from "./adapters/ace_weaver_paths.mjs";
import { KEBAB } from "./core/project_name.mjs";
import { readJson } from "./adapters/json_file.mjs";
import { SCENE_SCHEMA_FILE } from "./adapters/data/scene_schema.mjs";
import { schemaProblems } from "./core/schema.mjs";
import { SETTINGS_EXAMPLE_FILE, SETTINGS_FILE } from "./adapters/settings.mjs";
import fs from "node:fs";
import path from "node:path";

// ------------------------------------------------------------
// What Is Compared With What
// ------------------------------------------------------------

// The names come from the fixture folder, so a changed font needs no edit here.
const FIXTURE_FONT_FILES = fs
  .readdirSync(path.join(FIXTURE_DIR, "fonts"), {
    recursive: true,
    withFileTypes: true,
  })
  .filter((entry) => entry.isFile())
  .map((entry) =>
    path.relative(FIXTURE_DIR, path.join(entry.parentPath, entry.name)),
  );

// Each fixture the tests read is paired with the real file it copies byte for
// byte.
const FIXTURE_COPIES = Object.freeze([
  ["allowed_values.json", TEMPLATE_ALLOWED_VALUES_FILE],
  ["clip_extensions.json", TEMPLATE_CLIP_EXTENSIONS_FILE],
  ...FIXTURE_FONT_FILES.map((file) => [
    file,
    path.join(path.dirname(FONT_DIR), file),
  ]),
  ["scene_schema.json", SCENE_SCHEMA_FILE],
  ["scenes.json", SCENES_EXAMPLE_FILE],
]);

// The Kit tests have their own fixtures, which `ace-weaver new` copies into
// every project.
const KIT_FIXTURE_COPIES = Object.freeze([
  ["allowed_values.json", TEMPLATE_ALLOWED_VALUES_FILE],
  ["scenes.json", SCENES_EXAMPLE_FILE],
]);

const LICENSE_FILE = /^(LICENSE|OFL\.txt)$/;
const SHOT_WORD = /^[a-z]+(-[a-z]+)*$/;

// ------------------------------------------------------------
// All Checks, in Order
// ------------------------------------------------------------

/** Return every problem with the real files, as lines that name no value. */
export function checkLists(
  settingsFile = SETTINGS_FILE,
  allowedValuesFile = TEMPLATE_ALLOWED_VALUES_FILE,
) {
  return [
    ...(fs.existsSync(settingsFile)
      ? settingsProblems(settingsFile, allowedValuesFile)
      : []),
    ...settingsProblems(SETTINGS_EXAMPLE_FILE, allowedValuesFile),
    ...exampleProblems(),
    ...sceneSchemaProblems(),
    ...readmeProblems(),
    ...fontProblems(),
    ...fixtureProblems(
      FIXTURE_DIR,
      FIXTURE_COPIES,
      "tests/test-helpers/ace-weaver-fixtures",
    ),
    ...fixtureProblems(
      KIT_FIXTURE_DIR,
      KIT_FIXTURE_COPIES,
      "templates/remotion/tests/test-helpers/kit-fixtures",
    ),
  ];
}

// ------------------------------------------------------------
// Settings: Shot Types, Venues, and Session Types
// ------------------------------------------------------------

// The raw JSON is read instead of calling `readSettings()`, because that
// function fills in a missing key and ignores an extra one.
function settingsProblems(file, allowedValuesFile) {
  const name = path.basename(file);
  const settings = readJson(file);
  const universal = settings.universal_shot_types ?? [];
  const sports = Object.values(settings.sports ?? {});
  const codes = anchorCodes(readJson(allowedValuesFile));

  const wordProblems = (words, where) =>
    brokenRules([
      [!isSorted(words), `${name}: ${where} isn't in Intl.Collator order`],
      [hasRepeats(words), `${name}: ${where} repeats a word`],
      [
        !words.every((word) => SHOT_WORD.test(word)),
        `${name}: ${where} holds a word that isn't lowercase kebab-case`,
      ],
      [
        words.some((word) => codes.includes(word)),
        `${name}: ${where} holds a word equal to an anchor code`,
      ],
    ]);
  const sportProblems = (words, i) => [
    ...wordProblems(words, `sport list ${i + 1}`),
    ...brokenRules([
      [
        words.some((word) => universal.includes(word)),
        `${name}: sport list ${i + 1} repeats a universal word`,
      ],
    ]),
  ];

  return [
    ...brokenRules([
      [
        !hasExactKeys(settings, Object.keys(readJson(SETTINGS_EXAMPLE_FILE))),
        `${name}: doesn't hold exactly the keys of settings.json.example`,
      ],
    ]),
    ...wordProblems(universal, "the universal list"),
    ...sports.flatMap(sportProblems),
    ...listProblems(name, settings, "venues"),
    ...listProblems(name, settings, "session_types"),
  ];
}

/** Return the problems of the list of names under `key`. */
function listProblems(name, settings, key) {
  const values = settings[key];
  if (!Array.isArray(values) || values.length === 0) {
    return [`${name}: has no non-empty \`${key}\` list`];
  }

  return brokenRules([
    [hasRepeats(values), `${name}: \`${key}\` repeats a value`],
    [
      !values.every((value) => KEBAB.test(value)),
      `${name}: \`${key}\` holds a value that isn't lowercase kebab-case`,
    ],
  ]);
}

/** Return the problems of a public example that names a real folder. */
function exampleProblems() {
  const { wip_roots: roots } = readJson(SETTINGS_EXAMPLE_FILE);

  return brokenRules([
    [roots.length > 0, "settings.json.example: names a WIP root"],
  ]);
}

// ------------------------------------------------------------
// Scene Schema and README
// ------------------------------------------------------------

function sceneSchemaProblems() {
  const schema = readJson(SCENE_SCHEMA_FILE);
  const refuses = (sceneFile) => schemaProblems(schema, sceneFile).length > 0;

  return brokenRules([
    [
      refuses(readJson(SCENES_EXAMPLE_FILE)),
      "scene_schema.json: refuses scenes.json.example",
    ],
    ...readmeSceneFiles(readText(README_FILE)).map((sceneFile, i) => [
      refuses(sceneFile),
      `scene_schema.json: refuses README scene file ${i + 1}`,
    ]),
  ]);
}

function readmeProblems() {
  const readme = readText(README_FILE);
  const sceneFileCount = readmeSceneFiles(readme).length;
  const examples = readJson(path.join(FIXTURE_DIR, "readme_examples.json"));

  return brokenRules([
    [
      sceneFileCount !== 2,
      `README.md: holds ${sceneFileCount} scene files, not 2`,
    ],
    ...["A", "B"].map((letter) => [
      !isSame(readmeExample(readme, letter), examples[letter]),
      `README.md: Example ${letter} differs from tests/test-helpers/ace-weaver-fixtures/readme_examples.json`,
    ]),
  ]);
}

/** Return every scene file the README shows, in order. */
function readmeSceneFiles(readme) {
  return [...readme.matchAll(/```json\n([\s\S]*?)\n```/g)]
    .map(([, block]) => block)
    .filter((block) => block.includes('"comp_id"'))
    .map((block) => JSON.parse(block));
}

/** Return the clip names and the scene file of README Example `letter`. */
export function readmeExample(text, letter) {
  const section = text
    .split(`### Example ${letter}`)[1]
    .split("\n### ")[0]
    .split("\n## ")[0];
  const clipBlock = section.split("```\n")[1];
  const sceneBlock = section.split("```json\n")[1].split("```")[0];

  return {
    names: clipBlock
      .trim()
      .split("\n")
      .map((line) => path.basename(line)),
    file: JSON.parse(sceneBlock),
  };
}

// ------------------------------------------------------------
// Fonts
// ------------------------------------------------------------

function fontProblems() {
  const { SIGN_OFF_FONT_PATH, TITLE_FONTS } = readJson(
    TEMPLATE_KIT_VALUES_FILE,
  );

  // The Kit names each font from the folder above, as `fonts/<family>/<file>`.
  const isMissing = (fontPath) =>
    !fs.existsSync(path.join(path.dirname(FONT_DIR), fontPath));
  const hasLicense = (family) =>
    fs
      .readdirSync(path.join(FONT_DIR, family))
      .some((file) => LICENSE_FILE.test(file));

  return brokenRules([
    [
      [...TITLE_FONTS.map((font) => font.path), SIGN_OFF_FONT_PATH].some(
        isMissing,
      ),
      "fonts/: a font file kit_values.json names is missing",
    ],
    ...fs
      .readdirSync(FONT_DIR)
      .map((family) => [
        !hasLicense(family),
        `fonts/: family folder ${family} has no license file`,
      ]),
  ]);
}

// ------------------------------------------------------------
// Test Fixtures
// ------------------------------------------------------------

/** Return a problem for each fixture in `dir` that isn't an exact copy. */
function fixtureProblems(dir, copies, shownDir) {
  const isCopy = (copy, real) =>
    fs.existsSync(copy) && fs.readFileSync(copy).equals(fs.readFileSync(real));

  return brokenRules(
    copies.map(([fixture, real]) => [
      !isCopy(path.join(dir, fixture), real),
      `${shownDir}/${fixture}: differs from ${path.basename(real)}`,
    ]),
  );
}

// ------------------------------------------------------------
// Small Helpers
// ------------------------------------------------------------

/** Return the message of each `[isBroken, message]` pair that is broken. */
function brokenRules(rules) {
  return rules.filter(([isBroken]) => isBroken).map(([, message]) => message);
}

function hasExactKeys(object, keys) {
  return isSame(Object.keys(object).sort(), [...keys].sort());
}

function hasRepeats(list) {
  return new Set(list).size !== list.length;
}

function isSame(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function isSorted(list) {
  return list.every(
    (value, i) => i === 0 || COLLATOR.compare(list[i - 1], value) <= 0,
  );
}

function readText(file) {
  return fs.readFileSync(file, "utf8");
}

// ------------------------------------------------------------
// Running the File
// ------------------------------------------------------------

const isRunDirectly =
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) ===
    fs.realpathSync(fileURLToPath(import.meta.url));

function main() {
  if (!fs.existsSync(SETTINGS_FILE)) {
    process.stderr.write(
      "check_lists: note: settings.json is missing, so only settings.json.example was checked.\n",
    );
  }

  const problems = checkLists();
  for (const problem of problems) {
    process.stdout.write(`problem: ${problem}\n`);
  }
  process.stdout.write(
    problems.length === 0
      ? "Every list check passed.\n"
      : `${problems.length} problem(s).\n`,
  );
  process.exitCode = problems.length === 0 ? 0 : 1;
}

if (isRunDirectly) {
  main();
}
