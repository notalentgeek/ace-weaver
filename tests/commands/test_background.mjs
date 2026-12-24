// Tests for `commands/background.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/commands/test_background.mjs`

import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { LIMIT, renderProject, run } from "../test-helpers/tools.mjs";
import { MEDIA } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/** Return a project holding a sketch folder, with its `.pde`. */
function projectWithSketch() {
  const project = renderProject();
  const sketch = path.join(project, MEDIA.sketch);
  fs.mkdirSync(sketch);
  fs.writeFileSync(path.join(sketch, `${MEDIA.sketch}.pde`), "");

  return project;
}

describe("backgroundCommand", () => {
  test("without a sketch folder is a usage error", LIMIT, () => {
    const result = run(["background"], { cwd: renderProject() });
    assert.equal(result.status, 2);
    assert.match(result.stderr, says(ERROR.backgroundTakesOne(0)));
  });
  test(
    "a --seconds that isn't a number above 0 is a usage error",
    LIMIT,
    () => {
      const result = run(
        ["background", MEDIA.sketch, `--seconds=${MEDIA.badSeconds}`],
        {
          cwd: projectWithSketch(),
        },
      );
      assert.equal(result.status, 2);
      assert.match(result.stderr, says(ERROR.badSeconds(MEDIA.badSeconds)));
    },
  );
  test(
    "a dry run prints the plan, reading the sketch from the current folder",
    LIMIT,
    () => {
      const result = run(["background", MEDIA.sketch, "--dry-run"], {
        cwd: projectWithSketch(),
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, says(RESULT.backgroundPlan));
      assert.match(result.stdout, says(RESULT.dryRun));
    },
  );
});
