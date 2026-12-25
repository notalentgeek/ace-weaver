// Tests for `adapters/settings.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_settings.mjs`

import { AceWeaverError } from "../../errors.mjs";
import {
  CONFIG,
  KEPT,
  LISTS,
  PATHS,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import {
  createSettings,
  missingSettings,
  readChromePath,
  readSessionTypes,
  readSettings,
  readShotTypes,
  readVenues,
  SETTINGS_EXAMPLE_FILE,
  settingsFileFor,
  settingsText,
  updateSettings,
  writeSessionTypes,
  writeShotTypes,
  writeVenues,
} from "../../adapters/settings.mjs";
import { describe, test } from "node:test";
import {
  LIMIT,
  settingsIn,
  tempDir,
  tempSettings,
} from "../test-helpers/tools.mjs";
import { writeJson } from "../../adapters/json_file.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("readSettings", () => {
  test("returns what the file holds", LIMIT, () => {
    const { settingsFile } = tempSettings();
    assert.deepEqual(readSettings(settingsFile), settingsIn(settingsFile));
    assert.equal(readChromePath(settingsFile), PATHS.chrome);
  });
  test("reads the example while the file is missing", LIMIT, () => {
    const settingsFile = path.join(tempDir(), "settings.json");
    assert.deepEqual(
      readSettings(settingsFile),
      settingsIn(SETTINGS_EXAMPLE_FILE),
    );
  });
  test("takes a key the file lacks from the example", LIMIT, () => {
    const { settingsFile } = tempSettings();
    writeJson(settingsFile, { venues: LISTS.venues });
    const settings = readSettings(settingsFile);
    assert.deepEqual(settings.venues, LISTS.venues);
    assert.deepEqual(settings.sports, settingsIn(SETTINGS_EXAMPLE_FILE).sports);
    assert.deepEqual(
      missingSettings(settingsFile),
      Object.keys(settings).filter((key) => key !== "venues"),
    );
  });
  test("refuses a value of the wrong kind, naming its key", LIMIT, () => {
    for (const key of Object.keys(settingsIn(SETTINGS_EXAMPLE_FILE))) {
      const { settingsFile } = tempSettings({ [key]: KEPT.notText });
      assert.throws(
        () => readSettings(settingsFile),
        (e) => e instanceof AceWeaverError && e.message.includes(`\`${key}\``),
        key,
      );
    }
  });
});

describe("writeVenues", () => {
  test("round-trip each list in its order, and keep the rest", LIMIT, () => {
    const { settingsFile } = tempSettings();
    const venues = [UNLISTED.venue, ...LISTS.venues];
    const sessionTypes = [UNLISTED.sessionType, ...LISTS.sessionTypes];
    const catalog = {
      ...LISTS.shotTypes,
      sports: { [UNLISTED.sport]: [], ...LISTS.shotTypes.sports },
    };
    writeVenues(settingsFile, venues);
    writeSessionTypes(settingsFile, sessionTypes);
    writeShotTypes(settingsFile, catalog);
    assert.deepEqual(readVenues(settingsFile), venues);
    assert.deepEqual(readSessionTypes(settingsFile), sessionTypes);
    assert.deepEqual(readShotTypes(settingsFile), catalog);
    assert.deepEqual(
      Object.keys(readShotTypes(settingsFile).sports),
      Object.keys(catalog.sports),
    );
    assert.equal(readChromePath(settingsFile), PATHS.chrome);
  });
});

describe("settingsText", () => {
  test("keep each list on one line", LIMIT, () => {
    const { settingsFile } = tempSettings();
    updateSettings(settingsFile, { venues: LISTS.venues });
    const text = fs.readFileSync(settingsFile, "utf8");
    assert.equal(text, settingsText(settingsIn(settingsFile)));
    assert.match(text, /^ {2}"venues": \[.*\]$/m);
    assert.match(text, /^ {4}"[a-z-]+": \[.*\],?$/m);
  });
  test(
    "the example is written the way `ace-weaver` writes the file",
    LIMIT,
    () => {
      assert.equal(
        fs.readFileSync(SETTINGS_EXAMPLE_FILE, "utf8"),
        settingsText(settingsIn(SETTINGS_EXAMPLE_FILE)),
      );
    },
  );
});

describe("updateSettings", () => {
  test("replaces the given keys and keeps the rest", LIMIT, () => {
    const { settingsFile } = tempSettings();
    updateSettings(settingsFile, { venues: [UNLISTED.venue] });
    assert.deepEqual(readVenues(settingsFile), [UNLISTED.venue]);
    assert.equal(readChromePath(settingsFile), PATHS.chrome);
  });
});

describe("createSettings", () => {
  test("makes the folder the settings file lives in", LIMIT, () => {
    const file = path.join(tempDir(), "config", "ace-weaver", "settings.json");
    createSettings(file);
    assert.ok(fs.existsSync(file));
  });
  test("writes a copy of the example", LIMIT, () => {
    const file = path.join(tempDir(), "settings.json");
    createSettings(file);
    assert.equal(
      fs.readFileSync(file, "utf8"),
      fs.readFileSync(SETTINGS_EXAMPLE_FILE, "utf8"),
    );
  });
});

describe("missingSettings", () => {
  test("names each key of the example the file lacks", LIMIT, () => {
    const { settingsFile } = tempSettings();
    assert.deepEqual(missingSettings(settingsFile), []);
    writeJson(settingsFile, { venues: LISTS.venues });
    assert.ok(missingSettings(settingsFile).includes("sign_off_text"));
    assert.ok(!missingSettings(settingsFile).includes("venues"));
  });
});

describe("readChromePath", () => {
  test("returns the Chrome of the file", LIMIT, () => {
    assert.equal(readChromePath(tempSettings().settingsFile), PATHS.chrome);
  });
});

describe("readSessionTypes", () => {
  test("returns the session types in their order", LIMIT, () => {
    assert.deepEqual(
      readSessionTypes(tempSettings().settingsFile),
      LISTS.sessionTypes,
    );
  });
});

describe("readShotTypes", () => {
  test("returns the universal shot types and each sport's", LIMIT, () => {
    assert.deepEqual(
      readShotTypes(tempSettings().settingsFile),
      LISTS.shotTypes,
    );
  });
});

describe("readVenues", () => {
  test("returns the venues in their order", LIMIT, () => {
    assert.deepEqual(readVenues(tempSettings().settingsFile), LISTS.venues);
  });
});

describe("writeSessionTypes", () => {
  test("writes the list in the order given", LIMIT, () => {
    const { settingsFile } = tempSettings();
    writeSessionTypes(settingsFile, [
      UNLISTED.sessionType,
      ...LISTS.sessionTypes,
    ]);
    assert.deepEqual(readSessionTypes(settingsFile), [
      UNLISTED.sessionType,
      ...LISTS.sessionTypes,
    ]);
  });
});

describe("writeShotTypes", () => {
  test("keeps the sports in the order given", LIMIT, () => {
    const { settingsFile } = tempSettings();
    const sports = { [UNLISTED.sport]: [], ...LISTS.shotTypes.sports };
    writeShotTypes(settingsFile, { ...LISTS.shotTypes, sports });
    assert.deepEqual(
      Object.keys(readShotTypes(settingsFile).sports),
      Object.keys(sports),
    );
  });
});

describe("settingsFileFor", () => {
  const configDir = `${CONFIG.home}/.config/ace-weaver`;
  test(
    "is settings.json in the folder without ACE_WEAVER_SETTINGS, or with an empty one",
    LIMIT,
    () => {
      for (const env of [{}, { ACE_WEAVER_SETTINGS: "" }]) {
        const file = settingsFileFor({ env, configDir });
        assert.equal(file, `${configDir}/settings.json`);
      }
    },
  );
  test(
    "is the file ACE_WEAVER_SETTINGS names, read from the current folder",
    LIMIT,
    () => {
      const env = { ACE_WEAVER_SETTINGS: CONFIG.otherSettings };
      const file = settingsFileFor({ env, configDir });
      assert.equal(file, path.join(process.cwd(), CONFIG.otherSettings));
    },
  );
});
