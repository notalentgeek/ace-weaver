// Tests for `commands/clean.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_clean.mjs`

import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  fakeSystemctl,
  LIMIT,
  renderProject,
  run,
  tempDir,
} from "../test-helpers/tools.mjs";
import { SCRATCH } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("cleanCommand", () => {
  test("an argument is a usage error that names the command", LIMIT, () => {
    const result = run(["clean", SCRATCH.extraArgument], {
      cwd: renderProject(),
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, says(ERROR.takesNoArgument("clean")));
  });
  test("a folder that isn't a project is refused", LIMIT, () => {
    const result = run(["clean"], { cwd: tempDir() });
    assert.equal(result.status, 1);
    assert.match(result.stderr, says(ERROR.notAProject));
  });
  test("says when the packages are already gone", LIMIT, () => {
    const project = renderProject();
    fs.rmSync(path.join(project, "remotion", "node_modules"), {
      recursive: true,
      force: true,
    });
    const result = run(["clean"], {
      cwd: project,
      systemctl: fakeSystemctl(() => false).fn,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, says(RESULT.packagesGone));
  });
});
