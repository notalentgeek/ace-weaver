// Tests for `controllers/bed.mjs`
// Run in the `ace-weaver` folder: `node --test tests/controllers/test_bed.mjs`
//
// SuperCollider is replaced by a fake `render` that writes an invented tone
// where the recipe's `recordNRT` path points, and the image step by a no-op.

import {
  copyRender,
  foldRender,
  prepareSupercolliderImage,
  readRecipe,
  runBed,
} from "../../controllers/bed.mjs";
import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  LIMIT,
  renderProject,
  tempDir,
  withFakeProgram,
} from "../test-helpers/tools.mjs";
import { MEDIA, SPEC } from "../test-helpers/fixture_values.mjs";
import { parseWav } from "../../core/wav.mjs";
import { toneWav } from "../test-helpers/tone.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Folding 35 s of stereo audio takes about a second.
const SLOW = { timeout: 30_000 };

const LOOP_SAMPLES = SPEC.BED_LOOP_SECONDS * SPEC.BED_SAMPLE_RATE;

/** Write a recipe holding `text`, and return its path. */
function recipeFile(text = MEDIA.recipes.none) {
  const file = path.join(tempDir(), `${MEDIA.stem}.scd`);
  fs.writeFileSync(file, text);

  return file;
}

/**
 * Write the tone where the recipe's render lands, as `sclang` would. Like
 * `sclang`, it can't create `rendered/`, so a missing folder fails the write.
 */
const fakeRender = ({ folder, name }) =>
  fs.writeFileSync(
    path.join(folder, "rendered", `${path.basename(name, ".scd")}.wav`),
    toneWav({ tailLevel: 0.5 }),
  );

const bedFile = (project, stem = MEDIA.stem) =>
  path.join(project, "public", "audio", `${stem}.wav`);

const request = (project, changes = {}) => ({
  allowCrackle: false,
  dryRun: false,
  name: null,
  noFold: false,
  prepareImage: () => {},
  projectPath: project,
  recipe: recipeFile(),
  render: fakeRender,
  ...changes,
});

describe("runBed", () => {
  test("folds the render into a one-loop bed in public/audio/", SLOW, () => {
    const project = renderProject();
    runBed(request(project));
    const bed = parseWav(fs.readFileSync(bedFile(project)));
    assert.equal(bed.channels[0].length, LOOP_SAMPLES);
  });
  test("renders outside public/, in render/bed-check/", SLOW, () => {
    const project = renderProject();
    runBed(request(project));
    const work = path.join(project, "render", "bed-check", MEDIA.stem);
    assert.ok(fs.existsSync(path.join(work, `${MEDIA.stem}_x3.wav`)));
    assert.ok(
      !fs.existsSync(path.join(project, "public", "audio", "rendered")),
    );
  });
  test("names the bed after --name", SLOW, () => {
    const project = renderProject();
    runBed(request(project, { name: MEDIA.otherName }));
    assert.ok(fs.existsSync(bedFile(project, MEDIA.otherName)));
  });
  test("--no-fold copies the 35 s render as it is", SLOW, () => {
    const project = renderProject();
    const lines = runBed(request(project, { noFold: true }));
    const bed = parseWav(fs.readFileSync(bedFile(project)));
    assert.ok(bed.channels[0].length > LOOP_SAMPLES);
    assert.equal(lines.at(-1), RESULT.bedCopied(bedFile(project)));
  });
  test("a dry run renders nothing and writes nothing", LIMIT, () => {
    const project = renderProject();
    let rendered = false;
    const lines = runBed(
      request(project, { dryRun: true, render: () => (rendered = true) }),
    );
    assert.equal(rendered, false);
    assert.ok(!fs.existsSync(bedFile(project)));
    assert.equal(lines.at(-1), RESULT.dryRun);
  });
  test("a render that writes no file is an error naming the path", LIMIT, () =>
    assert.throws(
      () => runBed(request(renderProject(), { render: () => {} })),
      says(ERROR.bedNoRender),
    ),
  );
});

describe("readRecipe", () => {
  test("returns the text of a silent recipe", LIMIT, () =>
    assert.equal(readRecipe(recipeFile(), false), MEDIA.recipes.none),
  );
  test("refuses a recipe with an audible crackle", LIMIT, () =>
    assert.throws(
      () => readRecipe(recipeFile(MEDIA.recipes.loud), false),
      says(ERROR.bedLoud),
    ),
  );
  test("accepts it with --allow-crackle", LIMIT, () =>
    assert.equal(
      readRecipe(recipeFile(MEDIA.recipes.loud), true),
      MEDIA.recipes.loud,
    ),
  );
  test("refuses a missing recipe", LIMIT, () =>
    assert.throws(
      () => readRecipe(path.join(tempDir(), `${MEDIA.stem}.scd`), false),
      says(ERROR.noRecipe),
    ),
  );
});

describe("prepareSupercolliderImage", () => {
  test("builds nothing when Docker holds the image", LIMIT, () =>
    withFakeProgram("docker", 0, (argsFile) => {
      prepareSupercolliderImage();
      assert.match(fs.readFileSync(argsFile, "utf8"), /^image\ninspect\n/);
    }),
  );
});

describe("foldRender", () => {
  test(
    "writes the bed and the listening file, and returns the lines",
    SLOW,
    () => {
      const dir = tempDir();
      const paths = {
        raw: path.join(dir, MEDIA.files.raw),
        output: path.join(dir, MEDIA.files.bed),
        listen: path.join(dir, MEDIA.files.listen),
      };
      fs.writeFileSync(paths.raw, toneWav());
      const lines = foldRender(paths);
      assert.ok(fs.existsSync(paths.output) && fs.existsSync(paths.listen));
      assert.equal(lines.at(-1), RESULT.bedDone(paths.output, paths.listen));
    },
  );
});

describe("copyRender", () => {
  test("copies the render byte for byte", LIMIT, () => {
    const dir = tempDir();
    const paths = {
      raw: path.join(dir, MEDIA.files.raw),
      output: path.join(dir, MEDIA.files.bed),
    };
    fs.writeFileSync(paths.raw, toneWav({ seconds: 1 }));
    copyRender(paths);
    assert.deepEqual(fs.readFileSync(paths.output), fs.readFileSync(paths.raw));
  });
});
