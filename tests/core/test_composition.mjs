// Tests for `core/composition.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_composition.mjs`

import {
  deliverablesList,
  WRITTEN_BY_ACE_WEAVER,
} from "../../core/composition.mjs";
import { DERIVED } from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { LIMIT, ROOT_TEMPLATE, templateSrc } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";

describe("deliverablesList", () => {
  test("lists each deliverable under the scene file's key names", LIMIT, () => {
    assert.deepEqual(
      deliverablesList([
        { name: DERIVED.compIdVideo1, scenePath: "scenes/scenes_video_1.json" },
        { name: DERIVED.compIdVideo2, scenePath: "scenes/scenes_video_2.json" },
      ]),
      [
        {
          comp_id: DERIVED.compIdVideo1,
          scene_path: "scenes/scenes_video_1.json",
        },
        {
          comp_id: DERIVED.compIdVideo2,
          scene_path: "scenes/scenes_video_2.json",
        },
      ],
    );
  });
  test(
    "gives the template's own list for its example deliverable",
    LIMIT,
    () => {
      assert.deepEqual(
        deliverablesList([
          { name: "ProjectDeliverable", scenePath: "scenes/scenes.json" },
        ]),
        JSON.parse(templateSrc("deliverables.json")),
      );
    },
  );
});

describe("WRITTEN_BY_ACE_WEAVER", () => {
  test("opens the template's Root.tsx, which ace-weaver writes", LIMIT, () => {
    assert.ok(ROOT_TEMPLATE.startsWith(WRITTEN_BY_ACE_WEAVER));
  });
});
