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
import { ERROR, PROBLEM, says } from "../test-helpers/wording.mjs";
import { fakeProject, LIMIT, ROOT_TEMPLATE } from "../test-helpers/tools.mjs";
import { runCompositions } from "../../controllers/compositions.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runCompositions", () => {
  // A project with the scene files, the Kit, and a file a person wrote.
  const projectWithScenes = (scenes) => {
    const project = fakeProject({});
    for (const [file, compId] of Object.entries(scenes)) {
      fs.writeFileSync(
        path.join(project, "public", "scenes", file),
        JSON.stringify({ comp_id: compId }),
      );
    }
    const src = path.join(project, "remotion", "src");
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
    "writes deliverables.json and Root.tsx, and leaves every other file alone",
    LIMIT,
    () => {
      const project = projectWithScenes(SPLIT);
      runCompositions({ projectPath: project });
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
  test("a dry run writes nothing", LIMIT, () => {
    const project = projectWithScenes(SPLIT);
    const before = src(project);
    runCompositions({ projectPath: project, dryRun: true });
    assert.deepEqual(src(project), before);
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
