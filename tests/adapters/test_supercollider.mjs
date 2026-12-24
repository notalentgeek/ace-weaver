// Tests for `adapters/supercollider.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_supercollider.mjs`

import {
  crackleIsSilent,
  runRecipe,
  supercolliderArgs,
} from "../../adapters/supercollider.mjs";
import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import { LIMIT, withFakeProgram } from "../test-helpers/tools.mjs";
import { MEDIA, SPEC } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";

const request = {
  folder: MEDIA.workFolder,
  name: `${MEDIA.stem}.scd`,
  user: MEDIA.user,
};

describe("supercolliderArgs", () => {
  test(
    "mounts the folder as /project and runs the recipe as the user",
    LIMIT,
    () => {
      const args = supercolliderArgs(request);
      assert.ok(args.includes(`${request.folder}:/project`));
      assert.deepEqual(
        args.slice(args.indexOf("--user"), args.indexOf("--user") + 2),
        ["--user", request.user],
      );
      assert.deepEqual(args.slice(-2), [
        SPEC.SUPERCOLLIDER_IMAGE,
        request.name,
      ]);
    },
  );
});

describe("runRecipe", () => {
  test("a failed render is an error naming the recipe", LIMIT, () =>
    withFakeProgram("docker", 1, () =>
      assert.throws(() => runRecipe(request), says(ERROR.supercolliderFailed)),
    ),
  );
  test("a render that succeeds returns quietly", LIMIT, () =>
    withFakeProgram("docker", 0, () =>
      assert.doesNotThrow(() => runRecipe(request)),
    ),
  );
});

describe("crackleIsSilent", () => {
  for (const [name, expected] of [
    ["none", true],
    ["silentAfter", true],
    ["silentBefore", true],
    ["loud", false],
  ]) {
    test(`a recipe "${name}" is ${expected ? "" : "not "}silent`, LIMIT, () =>
      assert.equal(crackleIsSilent(MEDIA.recipes[name]), expected),
    );
  }
});
