// Tests for `commands/starters.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/commands/test_starters.mjs`

import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { LIMIT, renderProject, run } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";

describe("startersCommand", () => {
  test("an argument is a usage error", LIMIT, () => {
    const result = run(["starters", "extra"], { cwd: renderProject() });
    assert.equal(result.status, 2);
    assert.match(result.stderr, says(ERROR.takesNoArgument));
  });
  test(
    "a project whose scene files name no bed copies nothing and exits 0",
    LIMIT,
    () => {
      const result = run(["starters", "--dry-run"], {
        cwd: renderProject(),
        writable: () => true,
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, says(RESULT.startersNone));
    },
  );
  test(
    "an ace-weaver without .git, such as an npm install, skips and exits 0",
    LIMIT,
    () => {
      const result = run(["starters"], { cwd: renderProject() });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, says(RESULT.startersSkipped));
    },
  );
});
