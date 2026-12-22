// Tests for `controllers/enumerate.mjs` Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_enumerate.mjs`

import {
  clipContents,
  fakeProject,
  LIMIT,
  tempDir,
  tempSettings,
  VIDEO_EXTENSIONS,
} from "../test-helpers/tools.mjs";
import {
  CLIPS,
  CONTENT,
  DERIVED,
  FILES,
  KEPT,
  LISTS,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import { ERROR, PROBLEM, RESULT, says } from "../test-helpers/wording.mjs";
import { runEnumerate } from "../../controllers/enumerate.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runEnumerate", () => {
  const [ten, nine] = FILES.exported;
  test(
    "renames each video to its number and keeps every file's content",
    LIMIT,
    () => {
      const project = fakeProject({
        [ten]: CONTENT.standard,
        [nine]: CONTENT.second,
        [FILES.sidecar]: CONTENT.standard,
      });
      runEnumerate({
        videoExtensionsFile: VIDEO_EXTENSIONS,
        ...tempSettings(),
        projectPath: project,
        dryRun: false,
      });
      assert.deepEqual(clipContents(project), {
        "1-.mov": CONTENT.second,
        "2-.mp4": CONTENT.standard,
        [FILES.sidecar]: CONTENT.standard,
      });
    },
  );
  test("swaps names without one clip overwriting another", LIMIT, () => {
    // `0-` sorts before `1-`, so the clip already named `1-.mp4` must move to
    // `2-.mp4` first.
    const project = fakeProject({
      [CLIPS.unlabeled]: CONTENT.second,
      [`0-${CLIPS.standard}`]: CONTENT.standard,
    });
    runEnumerate({
      videoExtensionsFile: VIDEO_EXTENSIONS,
      ...tempSettings(),
      projectPath: project,
      dryRun: false,
    });
    assert.deepEqual(clipContents(project), {
      [CLIPS.unlabeled]: CONTENT.standard,
      [CLIPS.secondUnlabeled]: CONTENT.second,
    });
  });
  test("a dry run renames nothing", LIMIT, () => {
    const files = { [ten]: CONTENT.standard, [nine]: CONTENT.second };
    const project = fakeProject(files);
    const { lines } = runEnumerate({
      videoExtensionsFile: VIDEO_EXTENSIONS,
      ...tempSettings(),
      projectPath: project,
      dryRun: true,
    });
    assert.deepEqual(clipContents(project), files);
    assert.deepEqual(lines, [
      RESULT.enumerateRenamed(true, nine, "1-.mov"),
      RESULT.enumerateRenamed(true, ten, "2-.mp4"),
    ]);
  });
  test(
    "reads the sport from project.json, not the folder name, for the shot-type list",
    LIMIT,
    () => {
      const project = fakeProject(
        { [CLIPS.standard]: "" },
        DERIVED.folderName,
        { sport: KEPT.twoWordSport },
      );
      const { instructions } = runEnumerate({
        videoExtensionsFile: VIDEO_EXTENSIONS,
        ...tempSettings(),
        projectPath: project,
        dryRun: true,
      });
      const known = [
        ...LISTS.shotTypes.universal,
        ...LISTS.shotTypes.sports[KEPT.twoWordSport],
      ].sort(new Intl.Collator().compare);
      assert.match(
        instructions,
        says(
          `Known Shot Types for ${KEPT.twoWordSport}:\n              ${known.join(", ")}\n`,
        ),
      );
    },
  );
  test("a folder with no clips folder stops before any change", LIMIT, () => {
    assert.throws(
      () =>
        runEnumerate({
          videoExtensionsFile: VIDEO_EXTENSIONS,
          ...tempSettings(),
          projectPath: tempDir(),
          dryRun: false,
        }),
      says(ERROR.folderMissing),
    );
  });
  test(
    "a project.json an older ace-weaver wrote renames nothing and names every missing key",
    LIMIT,
    () => {
      const files = { [CLIPS.standard]: CONTENT.standard };
      const project = fakeProject(files);
      fs.writeFileSync(
        path.join(project, "public", "project.json"),
        `{"fps": ${STANDARD.fps}, "composition_date": "${STANDARD.compactDate}"}\n`,
      );
      assert.throws(
        () =>
          runEnumerate({
            videoExtensionsFile: VIDEO_EXTENSIONS,
            ...tempSettings(),
            projectPath: project,
            dryRun: false,
          }),
        says(
          PROBLEM.keysMissing([
            "index",
            "date",
            "sport",
            "venue",
            "session_type",
            "sign_off_text",
            "extra_shot_types",
          ]),
        ),
      );
      assert.deepEqual(clipContents(project), files);
    },
  );
});
