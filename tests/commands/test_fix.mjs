// Tests for `commands/fix.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_fix.mjs`

import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  LIMIT,
  renderProject,
  run,
  snapshot,
  syncedProject,
  tempDir,
} from "../test-helpers/tools.mjs";
import { SCRATCH, SECOND } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";

describe("fixCommand", () => {
  test("an argument is a usage error that names the command", LIMIT, () => {
    const result = run(["fix", SCRATCH.extraArgument], {
      cwd: renderProject(),
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, says(ERROR.takesNoArgument("fix")));
  });
  test("a folder that isn't a project is refused", LIMIT, () => {
    const result = run(["fix"], { cwd: tempDir() });
    assert.equal(result.status, 1);
    assert.match(result.stderr, says(ERROR.notAProject));
  });
  test("a project with nothing to fix exits 0", LIMIT, () => {
    const result = run(["fix"], { cwd: syncedProject() });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, says(RESULT.noDiscrepancies));
  });
  test(
    "without a keyboard, a project with something to fix exits 1 and changes nothing",
    LIMIT,
    () => {
      const project = syncedProject({ edit: { venue: SECOND.venue } });
      const before = snapshot(project);
      const result = run(["fix"], { cwd: project });
      assert.equal(result.status, 1);
      assert.match(result.stderr, says(ERROR.noKeyboardToFix));
      assert.deepEqual(snapshot(project), before);
    },
  );
});
