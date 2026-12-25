// Tests for `adapters/project/project.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/project/test_project.mjs`

import { AceWeaverError } from "../../../errors.mjs";
import { describe, test } from "node:test";
import {
  fakeProject,
  LIMIT,
  SETTINGS,
  syncedProject,
  tempDir,
} from "../../test-helpers/tools.mjs";
import {
  isProject,
  projectFolder,
  readProject,
  readProjectUnchecked,
  writeProject,
} from "../../../adapters/project/project.mjs";
import { SECOND, SPEC } from "../../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";

describe("writeProject", () => {
  test("and readProject round-trip the settings", LIMIT, () => {
    const project = fakeProject([]);
    writeProject(project, { ...SETTINGS, venue: SECOND.venue });
    assert.equal(readProject(project).venue, SECOND.venue);
  });
});

describe("readProject", () => {
  test(
    "names each missing key, and readProjectUnchecked doesn't mind",
    LIMIT,
    () => {
      const project = fakeProject([]);
      writeProject(project, { fps: SPEC.DEFAULT_FPS });
      assert.throws(
        () => readProject(project),
        (e) => e instanceof AceWeaverError && /sport/.test(e.message),
      );
      assert.equal(readProjectUnchecked(project).fps, SPEC.DEFAULT_FPS);
    },
  );
});

describe("projectFolder", () => {
  test("returns a project's folder and refuses any other", LIMIT, () => {
    const project = fakeProject([]);
    assert.equal(projectFolder(project), project);
    assert.throws(() => projectFolder(tempDir()), AceWeaverError);
  });
});

describe("isProject", () => {
  test("is true only for a folder with public/project.json", LIMIT, () => {
    assert.equal(isProject(syncedProject()), true);
    assert.equal(isProject(tempDir()), false);
  });
});

describe("readProjectUnchecked", () => {
  test("reads a file that lacks keys, which readProject refuses", LIMIT, () => {
    const project = syncedProject();
    const { fps: _fps, ...lacking } = SETTINGS;
    writeProject(project, lacking);
    assert.deepEqual(readProjectUnchecked(project), lacking);
  });
});
