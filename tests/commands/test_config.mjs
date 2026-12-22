// Tests for `commands/config.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_config.mjs`

import { DERIVED, SCRATCH, STANDARD } from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  LIMIT,
  run,
  scripted,
  settingsWith,
  tempDir,
  unplugged,
} from "../test-helpers/tools.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("configCommand", () => {
  test(
    "config monogram saves the logo and prints where, and a second file is a usage error",
    LIMIT,
    () => {
      const dir = tempDir();
      const file = path.join(dir, SCRATCH.monogram);
      fs.writeFileSync(file, SCRATCH.svgText);
      const monogramFile = path.join(dir, "config", "monogram.svg");
      const saved = run(["config", "monogram", file], { monogramFile });
      assert.equal(saved.status, 0, saved.stderr);
      assert.match(saved.stdout, /^Saved the logo as /);
      assert.equal(fs.readFileSync(monogramFile, "utf8"), SCRATCH.svgText);
      const twice = run(["config", "monogram", file, file], { monogramFile });
      assert.equal(twice.status, 2);
      assert.match(twice.stderr, says(ERROR.monogramTakesOne(2)));
    },
  );
  test(
    "new without --root asks for the WIP root and creates the project there",
    LIMIT,
    () => {
      const [gone, root] = [unplugged(), tempDir()];
      const { read } = scripted([""]);
      const result = run(
        [
          "new",
          DERIVED.slug,
          `--index=${STANDARD.index}`,
          `--date=${STANDARD.date}`,
        ],
        { settingsFile: settingsWith([gone, root]), choose: read },
      );
      assert.equal(result.status, 0, result.stderr);
      assert.ok(
        fs.existsSync(
          path.join(root, DERIVED.folderName, "public", "project.json"),
        ),
      );
    },
  );
  test(
    "new without --root and with no root set is a usage error that creates nothing",
    LIMIT,
    () => {
      const result = run(["new", DERIVED.slug], {
        settingsFile: settingsWith([]),
        choose: () => assert.fail("asked"),
      });
      assert.equal(result.status, 2);
      assert.match(result.stderr, says(ERROR.noWipRoot));
    },
  );
  test(
    "config wip-roots prints the roots, and other settings are a usage error",
    LIMIT,
    () => {
      const a = tempDir();
      const file = settingsWith([a]);
      assert.equal(
        run(["config", "wip-roots"], { settingsFile: file }).stdout,
        `${RESULT.listed(0, a, [RESULT.isDefault])}\n`,
      );
      const other = run(["config", "fps"], { settingsFile: file });
      assert.equal(other.status, 2);
      assert.match(other.stderr, says(ERROR.unknownSetting("fps")));
      assert.equal(
        run(["config", "--force"], { settingsFile: file }).status,
        2,
      );
    },
  );
});
