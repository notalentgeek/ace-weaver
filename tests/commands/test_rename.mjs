// Tests for `commands/rename.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_rename.mjs`

import { describe } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  escape,
  folderOf,
  LIMIT,
  run,
  syncedProject,
  tempDir,
} from "../test-helpers/tools.mjs";
import { SECOND, STANDARD } from "../test-helpers/fixture_values.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

describe("renameCommand", () => {
  test(
    "refuses a folder with no project.json and points at ace-weaver new",
    LIMIT,
    () => {
      const folder = tempDir();
      const result = run(["rename", `--sport=${SECOND.sport}`], {
        cwd: folder,
      });
      assert.equal(result.status, 1);
      assert.match(result.stderr, says(ERROR.notAProjectToRename));
      assert.deepEqual(fs.readdirSync(folder), []);
    },
  );
  test("needs at least one name part", LIMIT, () => {
    const result = run(["rename"], { cwd: syncedProject() });
    assert.equal(result.status, 2);
    assert.match(result.stderr, says(ERROR.renameNeedsAPart));
  });
  test("refuses an option rename doesn't take", LIMIT, () => {
    assert.equal(
      run(["rename", `--sport=${SECOND.sport}`, "--force"], {
        cwd: syncedProject(),
      }).status,
      2,
    );
  });
  test(
    "-y renames and prints the table, the count, and the next folder",
    LIMIT,
    () => {
      const result = run(["rename", `--venue=${SECOND.venue}`, "-y"], {
        cwd: syncedProject(),
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(
        result.stdout,
        new RegExp(
          `\\| project\\.json venue +\\| ${escape(STANDARD.venue)} +\\| ${escape(SECOND.venue)} +\\|`,
        ),
      );
      assert.match(
        result.stdout,
        says(RESULT.nextFolder(folderOf({ venue: SECOND.venue }))),
      );
    },
  );
});
