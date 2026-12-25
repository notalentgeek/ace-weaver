// Tests for `controllers/compositions.mjs` Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_compositions.mjs`

import {
  CONTENT,
  DERIVED,
  FAKE_TEMPLATE,
  KEPT,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, PROBLEM, QUESTION, says } from "../test-helpers/wording.mjs";
import {
  fakeProject,
  LIMIT,
  TEMPLATES,
  templateSrc,
} from "../test-helpers/tools.mjs";
import { rootText, thinFileText } from "../../core/composition.mjs";
import { runCompositions } from "../../controllers/compositions.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runCompositions", () => {
  const projectWithScenes = (scenes) => {
    const project = fakeProject({});
    for (const [file, compId] of Object.entries(scenes)) {
      fs.writeFileSync(
        path.join(project, "public", "scenes", file),
        JSON.stringify({ comp_id: compId }),
      );
    }
    fs.writeFileSync(
      path.join(project, "remotion", "src", "ProjectDeliverable.tsx"),
      templateSrc("ProjectDeliverable.tsx"),
    );
    fs.writeFileSync(
      path.join(project, "remotion", "src", "ProjectKit.tsx"),
      CONTENT.standard,
    );
    fs.writeFileSync(
      path.join(project, "remotion", "src", FAKE_TEMPLATE.handWritten),
      CONTENT.second,
    );

    return project;
  };
  const src = (project) =>
    fs.readdirSync(path.join(project, "remotion", "src")).sort();
  const SPLIT = {
    "scenes.json": DERIVED.compId,
    "scenes_video_1.json": DERIVED.compIdVideo1,
    "scenes_video_2.json": DERIVED.compIdVideo2,
  };

  test(
    "writes a thin file per split scene file and Root.tsx listing them",
    LIMIT,
    () => {
      const project = projectWithScenes(SPLIT);
      runCompositions({ projectPath: project });
      const read = (f) =>
        fs.readFileSync(path.join(project, "remotion", "src", f), "utf8");
      assert.equal(
        read(`${DERIVED.compIdVideo1}.tsx`),
        thinFileText(
          TEMPLATES.thin,
          DERIVED.compIdVideo1,
          "scenes/scenes_video_1.json",
        ),
      );
      assert.equal(
        read("Root.tsx"),
        rootText(TEMPLATES.root, [
          {
            name: DERIVED.compIdVideo1,
            scenePath: "scenes/scenes_video_1.json",
          },
          {
            name: DERIVED.compIdVideo2,
            scenePath: "scenes/scenes_video_2.json",
          },
        ]),
      );
    },
  );
  test(
    "offers only ace-weaver's own orphaned thin files, and keeps them on no",
    LIMIT,
    () => {
      const project = projectWithScenes(SPLIT);
      const asked = [];
      const { orphans, deleted } = runCompositions({
        projectPath: project,
        confirm: (q) => (asked.push(q), false),
      });
      assert.deepEqual(orphans, ["ProjectDeliverable.tsx"]);
      assert.deepEqual(deleted, []);
      assert.equal(asked.length, 1);
      assert.match(
        asked[0],
        says(QUESTION.deleteOldDeliverables(["ProjectDeliverable.tsx"])),
      );
      assert.ok(src(project).includes("ProjectDeliverable.tsx"));
    },
  );
  test(
    "deletes the orphans on yes, and never ProjectKit.tsx or a hand-written file",
    LIMIT,
    () => {
      const project = projectWithScenes(SPLIT);
      runCompositions({ projectPath: project, confirm: () => true });
      assert.deepEqual(
        src(project),
        [
          FAKE_TEMPLATE.handWritten,
          `${DERIVED.compIdVideo1}.tsx`,
          `${DERIVED.compIdVideo2}.tsx`,
          "ProjectKit.tsx",
          "Root.tsx",
          "allowed_values.json",
          "clip_extensions.json",
        ].sort(),
      );
    },
  );
  test("asks nothing when no orphan exists", LIMIT, () => {
    const project = projectWithScenes({ "scenes.json": "ProjectDeliverable" });
    let asked = 0;
    runCompositions({ projectPath: project, confirm: () => (asked++, true) });
    assert.equal(asked, 0);
  });
  test("a dry run writes nothing and asks nothing", LIMIT, () => {
    const project = projectWithScenes(SPLIT);
    const before = src(project);
    let asked = 0;
    runCompositions({
      projectPath: project,
      dryRun: true,
      confirm: () => (asked++, true),
    });
    assert.deepEqual(src(project), before);
    assert.equal(asked, 0);
  });
  test(
    "refuses a bad or repeated comp_id, and a project with no scene file, before writing",
    LIMIT,
    () => {
      const bad = projectWithScenes({
        "scenes_video_1.json": DERIVED.slug,
        "scenes_video_2.json": DERIVED.compId,
      });
      assert.throws(
        () => runCompositions({ projectPath: bad }),
        says(PROBLEM.compIdCase(DERIVED.slug)),
      );
      const repeated = projectWithScenes({
        "scenes_video_1.json": DERIVED.compId,
        "scenes_video_2.json": DERIVED.compId,
      });
      assert.throws(
        () => runCompositions({ projectPath: repeated }),
        says(PROBLEM.compIdRepeated),
      );
      assert.ok(!src(repeated).includes(`${DERIVED.compId}.tsx`));
      assert.throws(
        () => runCompositions({ projectPath: fakeProject({}) }),
        says(ERROR.noSceneFile),
      );
    },
  );
});

test(
  "a broken scene file the render doesn't need is left out of `Root.tsx`",
  LIMIT,
  () => {
    const good = "scenes/scenes_video_2.json";
    for (const broken of [
      KEPT.notJson,
      "{}",
      JSON.stringify({ comp_id: DERIVED.compIdVideo2 }),
    ]) {
      const project = fakeProject({});
      const scenes = path.join(project, "public", "scenes");
      fs.writeFileSync(path.join(scenes, "scenes_video_1.json"), broken);
      fs.writeFileSync(
        path.join(scenes, "scenes_video_2.json"),
        JSON.stringify({ comp_id: DERIVED.compIdVideo2 }),
      );
      assert.deepEqual(
        runCompositions({ projectPath: project, dryRun: false, needed: [good] })
          .deliverables,
        [{ name: DERIVED.compIdVideo2, scenePath: good }],
      );
      assert.throws(() =>
        runCompositions({ projectPath: project, dryRun: true }),
      );
    }
  },
);
