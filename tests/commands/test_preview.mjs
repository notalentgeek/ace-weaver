// Tests for `commands/preview.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_preview.mjs`

import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import { LIMIT, renderProject, run, tempDir } from "../test-helpers/tools.mjs";
import { SCRATCH } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";

describe("previewCommand", () => {
  test("an argument is a usage error that names the command", LIMIT, () => {
    const result = run(["preview", SCRATCH.extraArgument], {
      cwd: renderProject(),
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, says(ERROR.takesNoArgument("preview")));
  });
  test("a folder that isn't a project is refused", LIMIT, () => {
    const result = run(["preview"], { cwd: tempDir() });
    assert.equal(result.status, 1);
    assert.match(result.stderr, says(ERROR.notAProject));
  });
  test("a bad --videos or --scenes is a usage error", LIMIT, () => {
    const project = renderProject();
    assert.equal(run(["preview", "--videos=x"], { cwd: project }).status, 2);
    assert.equal(run(["preview", "--scenes=a,b"], { cwd: project }).status, 2);
  });
});
