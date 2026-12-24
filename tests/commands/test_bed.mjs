// Tests for `commands/bed.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_bed.mjs`

import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { LIMIT, renderProject, run } from "../test-helpers/tools.mjs";
import { MEDIA } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/** Return a project holding a recipe of `text` in its folder. */
function projectWithRecipe(text = MEDIA.recipes.none) {
  const project = renderProject();
  fs.writeFileSync(path.join(project, `${MEDIA.stem}.scd`), text);

  return project;
}

describe("bedCommand", () => {
  test("without a recipe is a usage error", LIMIT, () => {
    const result = run(["bed"], { cwd: renderProject() });
    assert.equal(result.status, 2);
    assert.match(result.stderr, says(ERROR.bedTakesOne(0)));
  });
  test(
    "a recipe with an audible crackle fails before any render",
    LIMIT,
    () => {
      const result = run(["bed", `${MEDIA.stem}.scd`, "--dry-run"], {
        cwd: projectWithRecipe(MEDIA.recipes.loud),
      });
      assert.equal(result.status, 1);
      assert.match(result.stderr, says(ERROR.bedLoud));
    },
  );
  test("--allow-crackle lets it through", LIMIT, () => {
    const result = run(
      ["bed", `${MEDIA.stem}.scd`, "--allow-crackle", "--dry-run"],
      { cwd: projectWithRecipe(MEDIA.recipes.loud) },
    );
    assert.equal(result.status, 0, result.stderr);
  });
  test(
    "a dry run prints the plan, reading the recipe from the current folder",
    LIMIT,
    () => {
      const result = run(["bed", `${MEDIA.stem}.scd`, "--dry-run"], {
        cwd: projectWithRecipe(),
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, says(RESULT.bedPlan));
      assert.match(result.stdout, says(RESULT.dryRun));
    },
  );
});
