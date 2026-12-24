// Tests for `commands/scenes.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_scenes.mjs`

import {
  CLIPS,
  DERIVED,
  KEPT,
  SECOND,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import { fakeProject, LIMIT, run } from "../test-helpers/tools.mjs";
import { says } from "../test-helpers/wording.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("scenesCommand", () => {
  test(
    "an option another command owns is a usage error naming the options scenes takes",
    LIMIT,
    () => {
      for (const flag of [
        `--sport=${SECOND.sport}`,
        `--venue=${STANDARD.venue}`,
        `--session-type=${KEPT.oneWordSessionType}`,
      ]) {
        const result = run(["scenes", flag], { cwd: fakeProject({}) });
        assert.equal(result.status, 2);
        assert.match(
          result.stderr,
          says("`scenes` takes only `--force`, `--dry-run`, not "),
        );
      }
    },
  );
  test(
    "prints the scene count and the length, then the prompt between its two marker lines",
    LIMIT,
    () => {
      const project = fakeProject({ [CLIPS.standard]: "" }, DERIVED.folderName);
      const result = run(["scenes"], {
        cwd: project,
        measure: () => CLIPS.frames,
      });
      assert.equal(result.status, 0, result.stderr);

      // Clip, Then the 3 s Sign-Off
      const total = CLIPS.frames / STANDARD.fps + SPEC.SIGN_OFF_SECONDS;
      const seconds = total.toFixed(1);
      assert.match(result.stdout, says(`with 1 body scene, ${seconds} s.\n`));
      const lines = result.stdout.split("\n");
      const start = lines.findIndex((line) => line.includes(" START: "));
      const end = lines.findIndex((line) => line.includes(" END: "));
      const prompt = lines.slice(start + 1, end).join("\n");
      const scenes = fs.readFileSync(
        path.join(project, "public", "scenes", "scenes.json"),
        "utf8",
      );
      assert.ok(prompt.endsWith(scenes.trimEnd()));
      assert.doesNotMatch(prompt, /\{\{/);
      const [, first, last] = /with "(.+)" and ends with the last "(.)"/.exec(
        result.stdout,
      );
      assert.ok(prompt.startsWith(first));
      assert.ok(prompt.endsWith(last));
    },
  );
  test(
    "a dry run prints the prompt too, and writes no scene file",
    LIMIT,
    () => {
      const project = fakeProject({ [CLIPS.standard]: "" }, DERIVED.folderName);
      const result = run(["scenes", "--dry-run"], {
        cwd: project,
        measure: () => CLIPS.frames,
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, / START: /);
      assert.match(result.stdout, / END: /);
      assert.equal(
        fs.existsSync(path.join(project, "public", "scenes", "scenes.json")),
        false,
      );
    },
  );
});
