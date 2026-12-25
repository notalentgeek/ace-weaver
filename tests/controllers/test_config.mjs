// Tests for `controllers/config.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_config.mjs`

import { ACE_WEAVER_FILE } from "../../adapters/ace_weaver_paths.mjs";
import { AceWeaverError, UsageError } from "../../errors.mjs";
import {
  CONTENT,
  KEPT,
  LISTS,
  SCRATCH,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  isFolder,
  LIMIT,
  LONG_LIMIT,
  run,
  scripted,
  settingsIn,
  settingsWith,
  tempDir,
  tempSettings,
} from "../test-helpers/tools.mjs";
import {
  runConfigList,
  runConfigMonogram,
  runConfigRoots,
  runConfigWizard,
} from "../../controllers/config.mjs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// A real terminal, made by util-linux `script`: on one, Node's standard
// input is non-blocking, so a read of it fails at once. The answers are
// typed with pauses, as a person would, and the wizard must wait for each.
const SCRIPT = spawnSync("script", ["--version"]).status === 0;

const readRoots = (file) => JSON.parse(fs.readFileSync(file, "utf8")).wip_roots;

describe("runConfigRoots", () => {
  test("add, default, and delete each change settings.json once", LIMIT, () => {
    const [a, b] = [tempDir(), tempDir()];
    const file = settingsWith([a]);
    const run1 = runConfigRoots({
      action: "add",
      argument: b,
      settingsFile: file,
    });
    assert.equal(run1[0], RESULT.addedWipRoot(1, b));
    runConfigRoots({ action: "default", argument: "1", settingsFile: file });
    assert.deepEqual(readRoots(file), [b, a]);
    runConfigRoots({ action: "delete", argument: "1", settingsFile: file });
    assert.deepEqual(readRoots(file), [b]);
  });
  test("a dry run changes nothing", LIMIT, () => {
    const [a, b] = [tempDir(), tempDir()];
    const file = settingsWith([a, b]);
    const before = fs.readFileSync(file, "utf8");
    const lines = runConfigRoots({
      action: "default",
      argument: "1",
      settingsFile: file,
      dryRun: true,
    });
    assert.equal(lines[0], RESULT.wouldHave(RESULT.madeDefault(1, b)));
    assert.equal(fs.readFileSync(file, "utf8"), before);
  });
  test(
    "lists the roots, and creates settings.json on the first add",
    LIMIT,
    () => {
      const file = path.join(tempDir(), "settings.json");
      assert.deepEqual(runConfigRoots({ settingsFile: file }), [
        RESULT.noWipRootSet,
      ]);
      const a = tempDir();
      runConfigRoots({ action: "add", argument: a, settingsFile: file });
      assert.deepEqual(readRoots(file), [a]);
    },
  );
  test(
    "move, sort, and order reorder the roots, by number or by path",
    LIMIT,
    () => {
      const [a, b, c] = [tempDir(), tempDir(), tempDir()];
      const file = settingsWith([a, b, c]);
      runConfigRoots({
        action: "move",
        argument: c,
        extras: ["0"],
        settingsFile: file,
      });
      assert.deepEqual(readRoots(file), [c, a, b]);
      runConfigRoots({ action: "order", argument: b, settingsFile: file });
      assert.deepEqual(readRoots(file), [b, c, a]);
      runConfigRoots({ action: "sort", settingsFile: file });
      assert.deepEqual(
        readRoots(file),
        [a, b, c].sort(new Intl.Collator().compare),
      );
    },
  );
  test(
    "refuses an unknown action, an extra argument, and a broken file",
    LIMIT,
    () => {
      const file = settingsWith([tempDir()]);
      assert.throws(
        () =>
          runConfigRoots({ action: KEPT.unknownOption, settingsFile: file }),
        says(ERROR.unknownWipRootAction),
      );
      assert.throws(
        () =>
          runConfigRoots({
            action: "delete",
            argument: "0",
            extras: ["1"],
            settingsFile: file,
          }),
        UsageError,
      );
      fs.writeFileSync(file, '{ "wip_roots": 1 }\n');
      assert.throws(
        () => runConfigRoots({ settingsFile: file }),
        says(ERROR.badWipRoots),
      );
    },
  );
});

describe("runConfigWizard", () => {
  test(
    "adds, sets the default, and deletes, saving each change, until q",
    LIMIT,
    () => {
      const [a, b] = [tempDir(), tempDir()];
      const file = settingsWith([a]);
      let text = "";
      const { read } = scripted(["a", b, "s", "1", "d", "1", "q"]);
      runConfigWizard({
        read,
        write: (chunk) => (text += chunk),
        settingsFile: file,
        isFolder,
      });
      assert.deepEqual(readRoots(file), [b]);
      assert.match(text, says(RESULT.addedWipRoot(1, b)));
      assert.match(text, says(RESULT.madeDefault(1, b)));
      assert.match(text, says(RESULT.deletedWipRoot(1, a)));
    },
  );
  test("o orders a list, and keeps going after a bad list name", LIMIT, () => {
    const file = settingsWith([tempDir()]);
    let text = "";
    const { read } = scripted([
      "o",
      UNLISTED.typo,
      "o",
      "venues",
      `move 1 0`,
      "q",
    ]);
    runConfigWizard({
      read,
      write: (chunk) => (text += chunk),
      settingsFile: file,
      isFolder,
    });
    assert.match(text, says(RESULT.chooseAList(UNLISTED.typo)));
    assert.deepEqual(settingsIn(file).venues, [
      LISTS.venues[1],
      LISTS.venues[0],
    ]);
  });
  test("a root added after a list was ordered keeps the order", LIMIT, () => {
    const file = settingsWith([]);
    const { read } = scripted(["o", "venues", "move 1 0", "a", tempDir(), "q"]);
    runConfigWizard({
      read,
      write: () => {},
      settingsFile: file,
      isFolder,
    });
    assert.deepEqual(settingsIn(file).venues, [
      LISTS.venues[1],
      LISTS.venues[0],
    ]);
    assert.equal(settingsIn(file).wip_roots.length, 1);
  });
  test("names a bad choice or a bad number and keeps going", LIMIT, () => {
    const file = settingsWith([tempDir()]);
    let text = "";
    const { read } = scripted(["x", "d", "5", "q"]);
    runConfigWizard({
      read,
      write: (chunk) => (text += chunk),
      settingsFile: file,
      isFolder,
    });
    assert.match(text, says(RESULT.chooseALetter("x")));
    assert.match(text, says(ERROR.badWipRootNumber(1, "5")));
    assert.equal(readRoots(file).length, 1);
  });
  test(
    "without a keyboard prints the roots and the direct commands, and changes nothing",
    LIMIT,
    () => {
      const file = settingsWith([tempDir()]);
      const before = fs.readFileSync(file, "utf8");
      let text = "";
      runConfigWizard({
        read: () => ({ keyboard: false }),
        write: (chunk) => (text += chunk),
        settingsFile: file,
        isFolder,
      });
      assert.match(text, /^WIP Roots:\n {2}0\) /);
      assert.match(text, says(RESULT.noKeyboardForWizard));
      assert.equal(fs.readFileSync(file, "utf8"), before);
    },
  );
  test("a dry run saves nothing", LIMIT, () => {
    const [a, b] = [tempDir(), tempDir()];
    const file = settingsWith([a]);
    const before = fs.readFileSync(file, "utf8");
    let text = "";
    const { read } = scripted(["a", b, "q"]);
    runConfigWizard({
      read,
      write: (chunk) => (text += chunk),
      settingsFile: file,
      isFolder,
      dryRun: true,
    });
    assert.equal(fs.readFileSync(file, "utf8"), before);
    assert.match(text, says("Would have added WIP root 1"));
  });
});

test(
  "the wizard waits for each answer on a real terminal",
  { ...LONG_LIMIT, ...(SCRIPT ? {} : { skip: "needs util-linux script" }) },
  () => {
    const [a, b] = [tempDir(), tempDir()];
    const file = settingsWith([a, b]);
    const runner = path.join(tempDir(), SCRATCH.script);
    fs.writeFileSync(
      runner,
      `const aceWeaver = await import(${JSON.stringify(ACE_WEAVER_FILE)});\nprocess.exitCode = aceWeaver.main(["config"], { settingsFile: ${JSON.stringify(file)} });\n`,
    );
    const typed =
      'sleep 1; printf "s\\n"; sleep 0.5; printf "1\\n"; sleep 0.5; printf "q\\n"; sleep 0.5';
    const result = spawnSync(
      "bash",
      [
        "-c",
        `(${typed}) | script -q -c ${JSON.stringify(`node ${runner}`)} /dev/null`,
      ],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, says(RESULT.noKeyboardForWizard));
    assert.deepEqual(readRoots(file), [b, a]);
  },
);

describe("runConfigList", () => {
  const sports = Object.keys(LISTS.shotTypes.sports);
  const sportsOf = (files) =>
    Object.keys(settingsIn(files.settingsFile).sports);
  test("prints the list with number 0 marked as the default", LIMIT, () => {
    const lines = runConfigList({ list: "venues", ...tempSettings() });
    assert.deepEqual(
      lines,
      LISTS.venues.map((venue, i) =>
        RESULT.listed(i, venue, i === 0 ? [RESULT.isDefault] : []),
      ),
    );
  });
  test("moves a sport and keeps its shot types", LIMIT, () => {
    const files = tempSettings();
    const last = sports.at(-1);
    const lines = runConfigList({
      list: "sports",
      action: "move",
      args: [String(sports.length - 1), "0"],
      ...files,
    });
    assert.equal(lines[0], RESULT.moved(last, 0));
    assert.deepEqual(sportsOf(files), [last, ...sports.slice(0, -1)]);
    assert.deepEqual(
      settingsIn(files.settingsFile).sports[last],
      LISTS.shotTypes.sports[last],
    );
  });
  test("orders the session types and sorts them back", LIMIT, () => {
    const files = tempSettings();
    const reversed = [...LISTS.sessionTypes].reverse();
    runConfigList({
      list: "session-types",
      action: "order",
      args: [reversed[0]],
      ...files,
    });
    assert.deepEqual(settingsIn(files.settingsFile).session_types, reversed);
    runConfigList({ list: "session-types", action: "sort", ...files });
    assert.deepEqual(
      settingsIn(files.settingsFile).session_types,
      LISTS.sessionTypes,
    );
  });
  test(
    "a dry run changes no file, and a bad action is a usage error",
    LIMIT,
    () => {
      const files = tempSettings();
      const before = Object.values(files).map((file) =>
        fs.readFileSync(file, "utf8"),
      );
      const lines = runConfigList({
        list: "sports",
        action: "sort",
        files,
        dryRun: true,
      });
      assert.equal(lines[0], RESULT.wouldHave(RESULT.sorted));
      assert.deepEqual(
        Object.values(files).map((file) => fs.readFileSync(file, "utf8")),
        before,
      );
      assert.throws(
        () => runConfigList({ list: "venues", action: "add", ...files }),
        says(ERROR.unknownListAction("venues", "add")),
      );
    },
  );
  test("ace-weaver config venues order runs through main", LIMIT, () => {
    const files = tempSettings();
    const result = run(["config", "venues", "order", LISTS.venues[1]], files);
    assert.equal(result.status, 0, result.stderr);
    assert.match(
      result.stdout,
      says(
        `${RESULT.putFirst([LISTS.venues[1]])}\n  0) ${LISTS.venues[1]}  (Default)\n`,
      ),
    );
    assert.equal(
      run(["config", "venues", "order", UNLISTED.typo], files).status,
      2,
    );
  });
});

describe("runConfigMonogram", () => {
  // Writes the logo `text` under `name` in a new temporary folder, and names
  // the place a saved logo goes, which doesn't exist yet.
  const setUp = (text = SCRATCH.svgText, name = SCRATCH.monogram) => {
    const dir = tempDir();
    const file = path.join(dir, name);
    fs.writeFileSync(file, text);

    return { file, monogramFile: path.join(dir, "config", "monogram.svg") };
  };
  test("saves a copy of an SVG, with its folder", LIMIT, () => {
    const { file, monogramFile } = setUp();
    const lines = runConfigMonogram({ args: [file], monogramFile });
    assert.equal(fs.readFileSync(monogramFile, "utf8"), SCRATCH.svgText);
    assert.match(lines[0], /^Saved the logo as /);
    assert.equal(lines[1], RESULT.monogramUsed);
  });
  test("accepts an SVG that opens with an XML prolog", LIMIT, () => {
    const { file, monogramFile } = setUp(SCRATCH.svgWithProlog);
    runConfigMonogram({ args: [file], monogramFile });
    assert.ok(fs.existsSync(monogramFile));
  });
  test("a dry run says what it would do, and writes nothing", LIMIT, () => {
    const { file, monogramFile } = setUp();
    const lines = runConfigMonogram({
      args: [file],
      monogramFile,
      dryRun: true,
    });
    assert.match(lines[0], /^Would have saved the logo as /);
    assert.equal(lines.length, 1);
    assert.ok(!fs.existsSync(monogramFile));
  });
  test("needs exactly one file", LIMIT, () => {
    const { file, monogramFile } = setUp();
    for (const args of [[], [file, file]]) {
      assert.throws(
        () => runConfigMonogram({ args, monogramFile }),
        (error) =>
          error instanceof UsageError &&
          says(ERROR.monogramTakesOne(args.length)).test(error.message),
      );
    }
  });
  test("refuses a file that doesn't exist", LIMIT, () => {
    const { monogramFile } = setUp();
    const absent = path.join(tempDir(), SCRATCH.monogram);
    assert.throws(
      () => runConfigMonogram({ args: [absent], monogramFile }),
      AceWeaverError,
    );
    assert.ok(!fs.existsSync(monogramFile));
  });
  test(
    "refuses a file not named .svg, and a .svg that isn't one",
    LIMIT,
    () => {
      for (const [text, name] of [
        [SCRATCH.svgText, SCRATCH.markdown],
        [CONTENT.standard, SCRATCH.monogram],
      ]) {
        const { file, monogramFile } = setUp(text, name);
        assert.throws(
          () => runConfigMonogram({ args: [file], monogramFile }),
          (error) =>
            error instanceof AceWeaverError &&
            says(ERROR.notSvg(file)).test(error.message),
        );
        assert.ok(!fs.existsSync(monogramFile));
      }
    },
  );
});
