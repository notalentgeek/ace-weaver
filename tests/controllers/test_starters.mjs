// Tests for `controllers/starters.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_starters.mjs`
//
// Each test uses a project in a temporary folder and a fake Skills folder, so
// the real Skills are never written.

import {
  checkRecipes,
  recipesOf,
  runStarters,
} from "../../controllers/starters.mjs";
import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  LIMIT,
  renderProject,
  tempDir,
  tempSettings,
} from "../test-helpers/tools.mjs";
import { RENDER, STARTERS } from "../test-helpers/fixture_values.mjs";
import { SOUND_SKILL, VISUAL_SKILL } from "../../core/starters.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/**
 * Return a project whose scene files name one bed and one background, with
 * both recipes written. `sketch` is the sketch's text, and `cuts` makes that
 * many scene files.
 */
function projectWithRecipes({ cuts = 1, sketch = STARTERS.clean } = {}) {
  const project = renderProject(Array(cuts).fill(RENDER.frames));
  const scenes = path.join(project, "public", "scenes");
  for (const name of fs.readdirSync(scenes)) {
    const file = path.join(scenes, name);
    fs.writeFileSync(
      file,
      JSON.stringify({
        ...JSON.parse(fs.readFileSync(file, "utf8")),
        bed: `audio/${STARTERS.bed}.wav`,
        background: `backgrounds/${STARTERS.background}.mp4`,
      }),
    );
  }
  const recipe = path.join(project, "public", "audio", "recipe");
  fs.mkdirSync(recipe, { recursive: true });
  fs.writeFileSync(path.join(recipe, `${STARTERS.bed}.scd`), STARTERS.clean);
  const sketchDir = sketchFolder(project);
  fs.mkdirSync(sketchDir, { recursive: true });
  fs.writeFileSync(path.join(sketchDir, `${STARTERS.background}.pde`), sketch);

  return project;
}

/** Return the background's sketch folder in `project`. */
function sketchFolder(project) {
  return path.join(
    project,
    "public",
    "backgrounds",
    "recipe",
    STARTERS.background,
  );
}

/** Return a fake Skills folder holding the two drafting Skills. */
function fakeSkillsDir() {
  const dir = path.join(tempDir(), ".claude", "skills");
  for (const skill of [SOUND_SKILL, VISUAL_SKILL]) {
    fs.mkdirSync(path.join(dir, skill), { recursive: true });
    fs.writeFileSync(path.join(dir, skill, "SKILL.md"), STARTERS.other);
  }

  return dir;
}

/** Return the arguments of `runStarters` for `project`. */
function request(project, skillsDir, changes = {}) {
  return {
    ...tempSettings(),
    dryRun: false,
    projectPath: project,
    skillsDir,
    writable: () => true,
    ...changes,
  };
}

/** Return every file under `folder`, relative to it, with its text. */
function snapshot(folder) {
  return fs
    .readdirSync(folder, { recursive: true })
    .filter((name) => fs.statSync(path.join(folder, name)).isFile())
    .sort()
    .map((name) => [name, fs.readFileSync(path.join(folder, name), "utf8")]);
}

const bedTarget = (skills) =>
  path.join(skills, SOUND_SKILL, `${STARTERS.bed}.scd`);

const sketchTarget = (skills) =>
  path.join(skills, VISUAL_SKILL, STARTERS.background);

describe("runStarters", () => {
  test(
    "copies the bed's recipe and the sketch folder into the Skills",
    LIMIT,
    () => {
      const skills = fakeSkillsDir();
      const lines = runStarters(request(projectWithRecipes(), skills));
      assert.equal(fs.readFileSync(bedTarget(skills), "utf8"), STARTERS.clean);
      assert.equal(
        fs.readFileSync(
          path.join(sketchTarget(skills), `${STARTERS.background}.pde`),
          "utf8",
        ),
        STARTERS.clean,
      );
      assert.match(lines.at(-1), says(RESULT.startersCommit));
    },
  );
  test("writes the copies as plain files, never executable", LIMIT, () => {
    const skills = fakeSkillsDir();
    const project = projectWithRecipes();
    const recipe = path.join(project, "public", "audio", "recipe");
    fs.chmodSync(path.join(recipe, `${STARTERS.bed}.scd`), 0o755);
    runStarters(request(project, skills));
    assert.equal(fs.statSync(bedTarget(skills)).mode & 0o777, 0o644);
  });
  test("keeps an earlier project's starter beside the new ones", LIMIT, () => {
    const skills = fakeSkillsDir();
    const earlier = path.join(skills, SOUND_SKILL, `${STARTERS.secondBed}.scd`);
    fs.writeFileSync(earlier, STARTERS.other);
    runStarters(request(projectWithRecipes(), skills));
    assert.equal(fs.readFileSync(earlier, "utf8"), STARTERS.other);
    assert.ok(fs.existsSync(bedTarget(skills)));
  });
  test("a second run skips both and changes nothing", LIMIT, () => {
    const skills = fakeSkillsDir();
    const project = projectWithRecipes();
    runStarters(request(project, skills));
    const before = snapshot(skills);
    const lines = runStarters(request(project, skills));
    assert.deepEqual(snapshot(skills), before);
    assert.equal(
      lines.filter((line) => says(RESULT.starterSame).test(line)).length,
      2,
    );
  });
  test("a name with other content stops before any copy", LIMIT, () => {
    const skills = fakeSkillsDir();
    fs.writeFileSync(bedTarget(skills), STARTERS.other);
    const before = snapshot(skills);
    assert.throws(
      () => runStarters(request(projectWithRecipes(), skills)),
      (error) => says(ERROR.startersClash).test(error.message),
    );
    assert.deepEqual(snapshot(skills), before);
  });
  test("a missing recipe stops before any copy", LIMIT, () => {
    const skills = fakeSkillsDir();
    const project = projectWithRecipes();
    fs.rmSync(path.join(project, "public", "audio", "recipe"), {
      recursive: true,
    });
    const before = snapshot(skills);
    assert.throws(
      () => runStarters(request(project, skills)),
      (error) => says(ERROR.startersMissing).test(error.message),
    );
    assert.deepEqual(snapshot(skills), before);
  });
  test("a personal detail stops before any copy", LIMIT, () => {
    const skills = fakeSkillsDir();
    const project = projectWithRecipes({
      sketch: STARTERS.personal[0].text,
    });
    const before = snapshot(skills);
    assert.throws(
      () => runStarters(request(project, skills)),
      (error) =>
        says(ERROR.startersPersonal).test(error.message) &&
        error.message.includes(STARTERS.personal[0].match),
    );
    assert.deepEqual(snapshot(skills), before);
  });
  test(
    "an ace-weaver it can't write to copies nothing and says why",
    LIMIT,
    () => {
      const skills = fakeSkillsDir();
      const before = snapshot(skills);
      const lines = runStarters(
        request(projectWithRecipes(), skills, { writable: () => false }),
      );
      assert.deepEqual(snapshot(skills), before);
      assert.match(lines[0], says(RESULT.startersSkipped));
    },
  );
  test("a dry run lists both copies and changes nothing", LIMIT, () => {
    const skills = fakeSkillsDir();
    const before = snapshot(skills);
    const lines = runStarters(
      request(projectWithRecipes(), skills, { dryRun: true }),
    );
    assert.deepEqual(snapshot(skills), before);
    assert.equal(lines.length, 3);
    assert.match(lines.at(-1), says(RESULT.dryRun));
  });
  test("copies a shader sketch's data folder with it", LIMIT, () => {
    const skills = fakeSkillsDir();
    const project = projectWithRecipes();
    const data = path.join(sketchFolder(project), "data");
    fs.mkdirSync(data);
    fs.writeFileSync(path.join(data, STARTERS.shaderFile), STARTERS.shader);
    runStarters(request(project, skills));
    assert.equal(
      fs.readFileSync(
        path.join(sketchTarget(skills), "data", STARTERS.shaderFile),
        "utf8",
      ),
      STARTERS.shader,
    );
  });
  test("a project whose scene files name no bed copies nothing", LIMIT, () => {
    const skills = fakeSkillsDir();
    const lines = runStarters(request(renderProject(), skills));
    assert.deepEqual(lines, [RESULT.startersNone]);
  });
});

describe("recipesOf", () => {
  test(
    "names one recipe per bed and per background, across two deliverables",
    LIMIT,
    () => {
      const skills = fakeSkillsDir();
      const recipes = recipesOf(projectWithRecipes({ cuts: 2 }), skills);
      assert.deepEqual(
        recipes.map((r) => [r.folder, r.to]),
        [
          [false, bedTarget(skills)],
          [true, sketchTarget(skills)],
        ],
      );
    },
  );
});

describe("checkRecipes", () => {
  test("passes clean recipes", LIMIT, () => {
    const project = projectWithRecipes();
    const recipes = recipesOf(project, fakeSkillsDir());
    assert.doesNotThrow(() =>
      checkRecipes(project, recipes, tempSettings().settingsFile),
    );
  });
  test("names the file and the line of a personal detail", LIMIT, () => {
    const project = projectWithRecipes({
      sketch: `// Sketch\n${STARTERS.personal[4].text}`,
    });
    const recipes = recipesOf(project, fakeSkillsDir());
    assert.throws(
      () => checkRecipes(project, recipes, tempSettings().settingsFile),
      (error) =>
        error.message.includes(
          `${STARTERS.background}.pde:2: ${STARTERS.personal[4].match}`,
        ),
    );
  });
});
