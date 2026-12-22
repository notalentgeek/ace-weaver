// Tests for `core/composition.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_composition.mjs`

import { AceWeaverError } from "../../errors.mjs";
import { DERIVED } from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  escape,
  LIMIT,
  TEMPLATES,
  templateSrc,
} from "../test-helpers/tools.mjs";
import {
  rootText,
  thinFileText,
  WRITTEN_BY_ACE_WEAVER,
} from "../../core/composition.mjs";
import assert from "node:assert/strict";

describe("rootText", () => {
  test(
    "Root.tsx for one ProjectDeliverable equals the template's Root.tsx",
    LIMIT,
    () => {
      assert.equal(
        rootText(TEMPLATES.root, [
          { name: "ProjectDeliverable", scenePath: "scenes/scenes.json" },
        ]),
        templateSrc("Root.tsx"),
      );
    },
  );
  test(
    "both template files start with the line that marks them as ace-weaver's",
    LIMIT,
    () => {
      assert.ok(templateSrc("Root.tsx").startsWith(WRITTEN_BY_ACE_WEAVER));
      assert.ok(
        templateSrc("ProjectDeliverable.tsx").startsWith(WRITTEN_BY_ACE_WEAVER),
      );
    },
  );
  describe("with several deliverables", () => {
    const text = rootText(TEMPLATES.root, [
      { name: DERIVED.compIdVideo1, scenePath: "scenes/scenes_video_1.json" },
      { name: DERIVED.compIdVideo2, scenePath: "scenes/scenes_video_2.json" },
    ]);
    test("imports each thin file under its own alias, in order", LIMIT, () => {
      assert.match(
        text,
        new RegExp(
          String.raw`import \{\n {2}${escape(DERIVED.compIdVideo1)},\n {2}SCENE_PATH as ${escape(DERIVED.compIdVideo1)}ScenePath,\n\} from "\.\/${escape(DERIVED.compIdVideo1)}";\nimport \{\n {2}${escape(DERIVED.compIdVideo2)},`,
        ),
      );
    });
    test(
      "lists one composition per deliverable, id equal to the component",
      LIMIT,
      () => {
        assert.deepEqual(
          [...text.matchAll(/id="([^"]+)"\n {8}component=\{([^}]+)\}/g)].map(
            (m) => [m[1], m[2]],
          ),
          [
            [DERIVED.compIdVideo1, DERIVED.compIdVideo1],
            [DERIVED.compIdVideo2, DERIVED.compIdVideo2],
          ],
        );
      },
    );
  });
  test("stops with an error when the composition entry is gone", LIMIT, () => {
    const broken = TEMPLATES.root.replace("<Composition", "<Sequence");
    assert.throws(() => rootText(broken, []), AceWeaverError);
  });
});

describe("thinFileText", () => {
  test(
    "the thin file for ProjectDeliverable equals the template's",
    LIMIT,
    () => {
      const scenes = "scenes/scenes.json";
      const text = thinFileText(TEMPLATES.thin, "ProjectDeliverable", scenes);
      assert.equal(text, templateSrc("ProjectDeliverable.tsx"));
    },
  );
  test("stops with an error when the scene path is gone", LIMIT, () => {
    const gone = "scenes/other.json";
    const broken = TEMPLATES.thin.replace("scenes/scenes.json", gone);
    assert.throws(
      () => thinFileText(broken, "ProjectDeliverable", "scenes/scenes.json"),
      AceWeaverError,
    );
  });
});
