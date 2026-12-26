// Tests for `adapters/ace_weaver_paths.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_ace_weaver_paths.mjs`

import {
  ACE_WEAVER_ROOT,
  aceWeaverVersion,
  isWritableCheckout,
  shownPath,
  userCacheDir,
  userConfigDir,
} from "../../adapters/ace_weaver_paths.mjs";
import { CONFIG, KIT_SPEC, PATHS } from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { LIMIT, tempDir } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// The Kit loads every font by a path under the project's `fonts/`, and
// `ace-weaver new` fills that folder from `data/fonts/`. `node check_lists.mjs`
// checks that `data/fonts/` holds every path the Kit names.
describe("ace-weaver's font folder against the Kit", () => {
  // The Kit's font paths come from the tests' copy of its values.
  const kitPaths = [
    ...KIT_SPEC.TITLE_FONTS.map((font) => font.path),
    KIT_SPEC.SIGN_OFF_FONT_PATH,
  ];
  test(
    "the Kit names eleven font files: the ten title fonts and Space Grotesk",
    LIMIT,
    () => {
      assert.equal(new Set(kitPaths).size, 11);
    },
  );
  test(
    "every font path the Kit loads sits in one family folder under fonts/",
    LIMIT,
    () => {
      for (const relative of kitPaths) {
        assert.match(relative, /^fonts\/[a-z0-9-]+\/[^/]+$/);
      }
    },
  );
});

describe("shownPath", () => {
  test(
    "is short inside the folder of ace-weaver, and whole outside",
    LIMIT,
    () => {
      assert.equal(
        shownPath(path.join(ACE_WEAVER_ROOT, "settings.json")),
        "settings.json",
      );
      assert.equal(shownPath(PATHS.target), PATHS.target);
    },
  );
});

describe("userConfigDir", () => {
  const { home } = CONFIG;
  test(
    "is ~/.config/ace-weaver on Linux and macOS without XDG_CONFIG_HOME",
    LIMIT,
    () => {
      for (const platform of ["linux", "darwin"]) {
        const dir = userConfigDir({ env: {}, home, platform });
        assert.equal(dir, `${home}/.config/ace-weaver`);
      }
    },
  );
  test("follows an absolute XDG_CONFIG_HOME", LIMIT, () => {
    const env = { XDG_CONFIG_HOME: CONFIG.xdgConfigHome };
    const dir = userConfigDir({ env, home, platform: "linux" });
    assert.equal(dir, `${CONFIG.xdgConfigHome}/ace-weaver`);
  });
  test("ignores an empty or a relative XDG_CONFIG_HOME", LIMIT, () => {
    for (const XDG_CONFIG_HOME of ["", CONFIG.relativeXdg]) {
      const env = { XDG_CONFIG_HOME };
      const dir = userConfigDir({ env, home, platform: "linux" });
      assert.equal(dir, `${home}/.config/ace-weaver`);
    }
  });
  test("is %APPDATA%\\ace-weaver on Windows", LIMIT, () => {
    const env = { APPDATA: CONFIG.appData };
    const dir = userConfigDir({
      env,
      home: CONFIG.windowsHome,
      platform: "win32",
    });
    assert.equal(dir, `${CONFIG.appData}\\ace-weaver`);
  });
  test("falls back to AppData\\Roaming without APPDATA", LIMIT, () => {
    const home = CONFIG.windowsHome;
    const dir = userConfigDir({ env: {}, home, platform: "win32" });
    assert.equal(dir, `${home}\\AppData\\Roaming\\ace-weaver`);
  });
});

describe("userCacheDir", () => {
  const { home } = CONFIG;
  test(
    "is ~/.cache/ace-weaver on Linux and macOS without XDG_CACHE_HOME",
    LIMIT,
    () => {
      for (const platform of ["linux", "darwin"]) {
        assert.equal(
          userCacheDir({ env: {}, home, platform }),
          `${home}/.cache/ace-weaver`,
        );
      }
    },
  );
  test(
    "follows an absolute XDG_CACHE_HOME, and ignores a relative one",
    LIMIT,
    () => {
      const absolute = { XDG_CACHE_HOME: CONFIG.xdgCacheHome };
      assert.equal(
        userCacheDir({ env: absolute, home, platform: "linux" }),
        `${CONFIG.xdgCacheHome}/ace-weaver`,
      );
      const relative = { XDG_CACHE_HOME: CONFIG.relativeXdg };
      assert.equal(
        userCacheDir({ env: relative, home, platform: "linux" }),
        `${home}/.cache/ace-weaver`,
      );
    },
  );
  test("is %LOCALAPPDATA%\\ace-weaver\\cache on Windows", LIMIT, () => {
    const env = { LOCALAPPDATA: CONFIG.localAppData };
    assert.equal(
      userCacheDir({ env, home: CONFIG.windowsHome, platform: "win32" }),
      `${CONFIG.localAppData}\\ace-weaver\\cache`,
    );
    assert.equal(
      userCacheDir({ env: {}, home: CONFIG.windowsHome, platform: "win32" }),
      `${CONFIG.windowsHome}\\AppData\\Local\\ace-weaver\\cache`,
    );
  });
});

describe("aceWeaverVersion", () => {
  test("gives the version in MAJOR.MINOR.PATCH form", LIMIT, () => {
    assert.match(aceWeaverVersion(), /^\d+\.\d+\.\d+$/);
  });
});

describe("isWritableCheckout", () => {
  /** Return a Skills folder inside a fake tool folder, with `.git` or not. */
  function skillsIn(withGit) {
    const root = tempDir();
    const skills = path.join(root, ".claude", "skills");
    fs.mkdirSync(skills, { recursive: true });
    if (withGit) {
      fs.mkdirSync(path.join(root, ".git"));
    }

    return skills;
  }
  test("a Git checkout that can be written to is writable", LIMIT, () => {
    assert.equal(isWritableCheckout(skillsIn(true)), true);
  });
  test("a folder without .git, such as an npm install, isn't", LIMIT, () => {
    assert.equal(isWritableCheckout(skillsIn(false)), false);
  });
  test("a read-only Skills folder isn't", LIMIT, (t) => {
    const skills = skillsIn(true);
    fs.chmodSync(skills, 0o555);
    t.after(() => fs.chmodSync(skills, 0o755));
    assert.equal(isWritableCheckout(skills), false);
  });
});
