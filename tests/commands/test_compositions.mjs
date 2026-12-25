// Tests for `commands/compositions.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/commands/test_compositions.mjs`

import {
  CONTENT,
  DERIVED,
  FAKE_TEMPLATE,
} from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import { fakeProject, LIMIT, run } from "../test-helpers/tools.mjs";
import { RESULT } from "../test-helpers/wording.mjs";
import { test } from "node:test";
import { WRITTEN_BY_ACE_WEAVER } from "../../core/composition.mjs";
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
      path.join(project, "remotion", "src", FAKE_TEMPLATE.oldThinFile),
      `${WRITTEN_BY_ACE_WEAVER} ${CONTENT.standard}`,
    );
    const result = run(["compositions"], {
      cwd: project,
      confirm: () => false,
    });
    assert.equal(
      result.stdout,
      [
        RESULT.listedDeliverable(
          false,
          DERIVED.compId,
          "scenes/scenes.json",
        ).trimEnd(),
        RESULT.rootFile(false).trimEnd(),
        RESULT.keptThinFile(FAKE_TEMPLATE.oldThinFile).trimEnd(),
        "",
      ].join("\n"),
    );
  });
});
