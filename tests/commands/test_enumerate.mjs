// Tests for `commands/enumerate.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/commands/test_enumerate.mjs`

import { CLIPS, DERIVED } from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { fakeProject, LIMIT, run, tempDir } from "../test-helpers/tools.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

describe("enumerateCommand", () => {
  test("prints the renames, then the label pattern, and exits 0", LIMIT, () => {
    const project = fakeProject({ [CLIPS.standard]: "" });
    const result = run(["enumerate"], { cwd: project });
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      says(
        `${RESULT.enumerateRenamed(false, CLIPS.standard, "1-.mp4")}\n\nLabel each clip`,
      ),
    );
  });
  test("a second run keeps every name", LIMIT, () => {
    const project = fakeProject({ [CLIPS.standard]: "" });
    run(["enumerate"], { cwd: project });
    assert.match(
      run(["enumerate"], { cwd: project }).stdout,
      says(`${RESULT.enumerateKept("1-.mp4")}\n`),
    );
  });
  test("an empty clips folder says to export first", LIMIT, () => {
    assert.match(
      run(["enumerate"], { cwd: fakeProject({}) }).stdout,
      says(RESULT.noClipToNumber),
    );
  });
  test(
    "a folder argument is a usage error, since it runs in the current folder",
    LIMIT,
    () => {
      const result = run(["enumerate", DERIVED.folderName], {
        cwd: fakeProject({}),
      });
      assert.equal(result.status, 2);
      assert.match(result.stderr, says(ERROR.takesNoArgument("enumerate")));
    },
  );
  test("a folder that isn't a project is a failure", LIMIT, () => {
    const result = run(["enumerate"], { cwd: tempDir() });
    assert.equal(result.status, 1);
    assert.match(result.stderr, says(ERROR.notAProject));
  });
});
