// Tests for `commands/extract_last_frame.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/commands/test_extract_last_frame.mjs`

import { CLIPS } from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import {
  fakeProject,
  LIMIT,
  run,
  stemOf,
  tempDir,
} from "../test-helpers/tools.mjs";
import { RESULT } from "../test-helpers/wording.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

describe("extractLastFrameCommand", () => {
  test("prints one line per PNG", LIMIT, () => {
    const result = run(["extract-last-frame", "--dry-run"], {
      cwd: fakeProject({ [CLIPS.standard]: "" }),
    });
    assert.equal(
      result.stdout,
      RESULT.lastFrame(
        true,
        `${stemOf(CLIPS.standard)}-last.png`,
        CLIPS.standard,
      ),
    );
  });
  test("refuses a folder that isn't a project", LIMIT, () => {
    assert.equal(run(["extract-last-frame"], { cwd: tempDir() }).status, 1);
  });
});
