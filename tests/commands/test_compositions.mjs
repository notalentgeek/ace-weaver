// Tests for `commands/compositions.mjs` Run in the `ace-weaver` folder:
// `node --test tests/commands/test_compositions.mjs`

import { DERIVED } from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import {
  fakeProject,
  LIMIT,
  run,
  templateSrc,
} from "../test-helpers/tools.mjs";
import { RESULT } from "../test-helpers/wording.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("compositionsCommand", () => {
  test("prints each file written and each orphan kept", LIMIT, () => {
    const project = fakeProject({});
    fs.writeFileSync(
      path.join(project, "public", "scenes", "scenes.json"),
      JSON.stringify({ comp_id: DERIVED.compId }),
    );
    fs.writeFileSync(
      path.join(project, "remotion", "src", "ProjectDeliverable.tsx"),
      templateSrc("ProjectDeliverable.tsx"),
    );
    const result = run(["compositions"], {
      cwd: project,
      confirm: () => false,
    });
    assert.equal(
      result.stdout,
      [
        RESULT.thinFile(false, DERIVED.compId, "scenes/scenes.json").trimEnd(),
        RESULT.rootFile(false, 1).trimEnd(),
        RESULT.keptThinFile("ProjectDeliverable.tsx").trimEnd(),
        "",
      ].join("\n"),
    );
  });
});
