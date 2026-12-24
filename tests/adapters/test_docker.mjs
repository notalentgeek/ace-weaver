// Tests for `adapters/docker.mjs`
// Run in the `ace-weaver` folder: `node --test tests/adapters/test_docker.mjs`

import { buildImage, dockerUser, imageExists } from "../../adapters/docker.mjs";
import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import { LIMIT, withFakeProgram } from "../test-helpers/tools.mjs";
import { MEDIA, SPEC } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";

describe("dockerUser", () => {
  test("is this process's user and group, as <uid>:<gid>", LIMIT, () =>
    assert.equal(dockerUser(), `${process.getuid()}:${process.getgid()}`),
  );
});

describe("imageExists", () => {
  test("is true when docker image inspect succeeds", LIMIT, () =>
    withFakeProgram("docker", 0, () =>
      assert.equal(imageExists(SPEC.SUPERCOLLIDER_IMAGE), true),
    ),
  );
  test("is false when it fails", LIMIT, () =>
    withFakeProgram("docker", 1, () =>
      assert.equal(imageExists(SPEC.SUPERCOLLIDER_IMAGE), false),
    ),
  );
});

describe("buildImage", () => {
  test("builds the tag from the folder", LIMIT, () =>
    withFakeProgram("docker", 0, (argsFile) => {
      buildImage(SPEC.SUPERCOLLIDER_IMAGE, MEDIA.imageFolder);
      assert.deepEqual(fs.readFileSync(argsFile, "utf8").trim().split("\n"), [
        "build",
        "-t",
        SPEC.SUPERCOLLIDER_IMAGE,
        MEDIA.imageFolder,
      ]);
    }),
  );
  test("a failed build is an error naming the tag", LIMIT, () =>
    withFakeProgram("docker", 1, () =>
      assert.throws(
        () => buildImage(SPEC.SUPERCOLLIDER_IMAGE, MEDIA.imageFolder),
        says(ERROR.dockerFailed),
      ),
    ),
  );
});
