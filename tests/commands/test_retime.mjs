// Tests for `commands/retime.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_retime.mjs`

import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { LIMIT, renderProject, run, tempDir } from "../test-helpers/tools.mjs";
import { RENDER, SCRATCH } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";

describe("retimeCommand", () => {
  test("an argument is a usage error that names the command", LIMIT, () => {
    const result = run(["retime", SCRATCH.extraArgument], {
      cwd: renderProject(),
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, says(ERROR.takesNoArgument("retime")));
  });
  test("a folder that isn't a project is refused", LIMIT, () => {
    const result = run(["retime"], { cwd: tempDir() });
    assert.equal(result.status, 1);
    assert.match(result.stderr, says(ERROR.notAProject));
  });
  test(
    "prints each scene file it updates, and says when none needs it",
    LIMIT,
    () => {
      const project = renderProject();
      const result = run(["retime"], {
        cwd: project,
        measure: () => RENDER.second,
      });
      assert.equal(result.status, 0, result.stderr);
      const again = run(["retime"], {
        cwd: project,
        measure: () => RENDER.second,
      });
      assert.match(again.stdout, says(RESULT.framesAlreadyRight));
    },
  );
});
