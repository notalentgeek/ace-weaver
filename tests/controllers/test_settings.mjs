// Tests for `controllers/settings.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_settings.mjs`

import { AceWeaverError } from "../../errors.mjs";
import { describe, test } from "node:test";
import { LIMIT, tempDir, tempSettings } from "../test-helpers/tools.mjs";
import { prepareSettings } from "../../controllers/settings.mjs";
import { SETTINGS_EXAMPLE_FILE } from "../../adapters/settings.mjs";
import { writeJson } from "../../adapters/json_file.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("prepareSettings", () => {
  test(
    "a complete settings file prints nothing and stays as it is",
    LIMIT,
    () => {
      const { settingsFile } = tempSettings();
      const before = fs.readFileSync(settingsFile, "utf8");
      assert.equal(prepareSettings({ settingsFile }), "");
      assert.equal(fs.readFileSync(settingsFile, "utf8"), before);
    },
  );
  test(
    "a missing settings file becomes a copy of the example, and a line says so",
    LIMIT,
    () => {
      const settingsFile = path.join(tempDir(), "settings.json");
      assert.match(prepareSettings({ settingsFile }), /^Created .*\n$/);
      assert.equal(
        fs.readFileSync(settingsFile, "utf8"),
        fs.readFileSync(SETTINGS_EXAMPLE_FILE, "utf8"),
      );
    },
  );
  test("a dry run names the missing file and writes nothing", LIMIT, () => {
    const settingsFile = path.join(tempDir(), "settings.json");
    assert.match(prepareSettings({ dryRun: true, settingsFile }), /is missing/);
    assert.ok(!fs.existsSync(settingsFile));
  });
  test("a key an older file lacks is named in a warning", LIMIT, () => {
    const { settingsFile } = tempSettings();
    writeJson(settingsFile, { wip_roots: [] });
    const text = prepareSettings({ settingsFile });
    assert.match(text, /^Warning: .*`venues`/);
    assert.ok(!text.includes("`wip_roots`"));
  });
  test(
    "a folder that can't be written is named with the way out, not a system error",
    LIMIT,
    () => {
      const locked = tempDir();
      fs.chmodSync(locked, 0o555);
      const settingsFile = path.join(locked, "ace-weaver", "settings.json");
      try {
        assert.throws(
          () => prepareSettings({ settingsFile }),
          (error) =>
            error instanceof AceWeaverError &&
            /^Can't create .*permission denied.*ACE_WEAVER_SETTINGS/.test(
              error.message,
            ),
        );
      } finally {
        fs.chmodSync(locked, 0o755);
      }
    },
  );
});
