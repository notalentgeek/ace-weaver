// Tests for `controllers/compositions.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_compositions.mjs`

import {
  CONTENT,
  DERIVED,
  FAKE_TEMPLATE,
  KEPT,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, PROBLEM, QUESTION, says } from "../test-helpers/wording.mjs";
import { fakeProject, LIMIT, ROOT_TEMPLATE } from "../test-helpers/tools.mjs";
import { runCompositions } from "../../controllers/compositions.mjs";
import { WRITTEN_BY_ACE_WEAVER } from "../../core/composition.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runCompositions", () => {
  // A project with the scene files, the Kit, a file a person wrote, and the
  // thin file an older `ace-weaver` wrote for one scene file.
  const projectWithScenes = (scenes) => {
    const project = fakeProject({});
    for (const [file, compId] of Object.entries(scenes)) {
      fs.writeFileSync(
        path.join(project, "public", "scenes", file),
        JSON.stringify({ comp_id: compId }),
      );
    }
    const src = path.join(project, "remotion", "src");
    fs.writeFileSync(
      path.join(src, FAKE_TEMPLATE.oldThinFile),
      `${WRITTEN_BY_ACE_WEAVER} ${CONTENT.standard}`,
    );
    fs.writeFileSync(path.join(src, "ProjectKit.tsx"), CONTENT.standard);
    fs.writeFileSync(path.join(src, FAKE_TEMPLATE.handWritten), CONTENT.second);

    return project;
  };
  const src = (project) =>
    fs.readdirSync(path.join(project, "remotion", "src")).sort();
  const read = (project, file) =>
    fs.readFileSync(path.join(project, "remotion", "src", file), "utf8");
  const SPLIT = {
    "scenes.json": DERIVED.compId,
    "scenes_video_1.json": DERIVED.compIdVideo1,
    "scenes_video_2.json": DERIVED.compIdVideo2,
  };

  test(
    "lists each split scene file in deliverables.json and copies Root.tsx",
    LIMIT,
    () => {
      const project = projectWithScenes(SPLIT);
      runCompositions({ projectPath: project });
      assert.deepEqual(JSON.parse(read(project, "deliverables.json")), [
        {
          comp_id: DERIVED.compIdVideo1,
          scene_path: "scenes/scenes_video_1.json",
        },
        {
          comp_id: DERIVED.compIdVideo2,
          scene_path: "scenes/scenes_video_2.json",
        },
      ]);
      assert.equal(read(project, "Root.tsx"), ROOT_TEMPLATE);
    },
  );
  test(
    "offers only the thin files an older ace-weaver wrote, and keeps them on no",
    LIMIT,
    () => {
      const project = projectWithScenes(SPLIT);
      const asked = [];
      const { orphans, deleted } = runCompositions({
        projectPath: project,
        confirm: (q) => (asked.push(q), false),
      });
      assert.deepEqual(orphans, [FAKE_TEMPLATE.oldThinFile]);
      assert.deepEqual(deleted, []);
      assert.equal(asked.length, 1);
      assert.match(
        asked[0],
        says(QUESTION.deleteOldDeliverables([FAKE_TEMPLATE.oldThinFile])),
      );
      assert.ok(src(project).includes(FAKE_TEMPLATE.oldThinFile));
    },
  );
  test(
    "deletes the old thin files on yes, and never ProjectKit.tsx or a hand-written file",
    LIMIT,
    () => {
      const project = projectWithScenes(SPLIT);
      runCompositions({ projectPath: project, confirm: () => true });
      assert.deepEqual(
        src(project),
        [
          FAKE_TEMPLATE.handWritten,
          "ProjectKit.tsx",
          "Root.tsx",
          "allowed_values.json",
          "clip_extensions.json",
          "deliverables.json",
          "kit_values.json",
        ].sort(),
      );
    },
  );
  test("asks nothing when no old thin file exists", LIMIT, () => {
    const project = projectWithScenes(SPLIT);
    fs.rmSync(path.join(project, "remotion", "src", FAKE_TEMPLATE.oldThinFile));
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
      assert.ok(!src(repeated).includes("deliverables.json"));
      assert.throws(
        () => runCompositions({ projectPath: fakeProject({}) }),
        says(ERROR.noSceneFile),
      );
    },
  );
});

test(
  "a broken scene file the render doesn't need is left out of deliverables.json",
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
