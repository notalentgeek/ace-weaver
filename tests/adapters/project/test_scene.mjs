// Tests for `adapters/project/scene.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/project/test_scene.mjs`

import { AceWeaverError } from "../../../errors.mjs";
import { describe, test } from "node:test";
import {
  editTimeline,
  LIMIT,
  renderProject,
  tempDir,
} from "../../test-helpers/tools.mjs";
import { KEPT, RENDER, SECOND } from "../../test-helpers/fixture_values.mjs";
import {
  readDeliverables,
  readScene,
  renderedSceneFiles,
  sceneFiles,
  writeScene,
} from "../../../adapters/project/scene.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("renderedSceneFiles", () => {
  test("every split file in number order wins over scenes.json", LIMIT, () => {
    const [low, high] = [SECOND.index, KEPT.twoDigitNumber];
    assert.deepEqual(
      renderedSceneFiles([
        "scenes.json",
        `scenes_video_${high}.json`,
        `scenes_video_${low}.json`,
        "project.json",
      ]),
      [`scenes/scenes_video_${low}.json`, `scenes/scenes_video_${high}.json`],
    );
  });
  test("scenes.json alone, or nothing", LIMIT, () => {
    assert.deepEqual(renderedSceneFiles(["scenes.json", "project.json"]), [
      "scenes/scenes.json",
    ]);
    assert.deepEqual(renderedSceneFiles(["project.json"]), []);
  });
});

describe("readDeliverables", () => {
  test(
    "reads each rendered scene file, with its id and its length",
    LIMIT,
    () => {
      const project = renderProject([RENDER.frames, RENDER.second]);
      assert.deepEqual(
        readDeliverables(project).map((d) => [d.scenePath, d.totalFrames]),
        [
          ["scenes/scenes_video_1.json", RENDER.frames],
          ["scenes/scenes_video_2.json", RENDER.second],
        ],
      );
    },
  );
  test("leaves the files of other videos unread", LIMIT, () => {
    const project = renderProject([RENDER.frames, RENDER.second]);
    fs.writeFileSync(
      path.join(project, "public", "scenes", "scenes_video_2.json"),
      KEPT.notJson,
    );
    assert.equal(readDeliverables(project, [1])[1].totalFrames, null);
    assert.throws(() => readDeliverables(project), AceWeaverError);
  });
  test(
    "refuses a project without a scene file, and one without a length",
    LIMIT,
    () => {
      const project = renderProject();
      editTimeline(project, (t) => delete t.total_frames);
      assert.throws(() => readDeliverables(project), AceWeaverError);
      fs.rmSync(path.join(project, "public", "scenes", "scenes.json"));
      assert.throws(() => readDeliverables(project), AceWeaverError);
    },
  );
});

describe("readScene", () => {
  test("reads a scene file named from public/", LIMIT, () => {
    const project = renderProject();
    assert.equal(
      readScene(project, "scenes/scenes.json").total_frames,
      RENDER.frames,
    );
  });
});

describe("writeScene", () => {
  test("writes what readScene reads back", LIMIT, () => {
    const project = renderProject();
    writeScene(project, "scenes/scenes.json", { total_frames: RENDER.second });
    assert.deepEqual(readScene(project, "scenes/scenes.json"), {
      total_frames: RENDER.second,
    });
  });
});

describe("sceneFiles", () => {
  test(
    "lists every scene file, the numbered ones first, and none without the folder",
    LIMIT,
    () => {
      const project = renderProject([RENDER.frames, RENDER.second]);
      fs.writeFileSync(
        path.join(project, "public", "scenes", "scenes.json"),
        "{}",
      );
      assert.deepEqual(sceneFiles(project), [
        "scenes/scenes_video_1.json",
        "scenes/scenes_video_2.json",
        "scenes/scenes.json",
      ]);
      assert.deepEqual(sceneFiles(tempDir()), []);
    },
  );
});
