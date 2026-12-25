// Tests for `controllers/list_offer.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_list_offer.mjs`

import { AceWeaverError } from "../../errors.mjs";
import {
  addToList,
  offerShotTypes,
  offerToLists,
} from "../../controllers/list_offer.mjs";
import {
  CLIPS,
  LISTS,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  LIMIT,
  readSettings,
  settingsIn,
  syncedProject,
  tempSettings,
} from "../test-helpers/tools.mjs";
import { noKeyboard } from "../../adapters/terminal.mjs";
import assert from "node:assert/strict";

describe("addToList", () => {
  test(
    "puts a new value at the end of its list, and adds nothing twice",
    LIMIT,
    () => {
      const { settingsFile } = tempSettings();
      assert.equal(
        addToList({ kind: "venue", value: UNLISTED.venue }, settingsFile),
        true,
      );
      assert.deepEqual(settingsIn(settingsFile).venues, [
        ...LISTS.venues,
        UNLISTED.venue,
      ]);
      addToList({ kind: "sport", value: UNLISTED.sport }, settingsFile);
      assert.equal(
        Object.keys(settingsIn(settingsFile).sports).at(-1),
        UNLISTED.sport,
      );
      assert.equal(
        addToList({ kind: "venue", value: UNLISTED.venue }, settingsFile),
        false,
      );
      addToList(
        { kind: "session type", value: UNLISTED.sessionType },
        settingsFile,
      );
      assert.ok(
        settingsIn(settingsFile).session_types.includes(UNLISTED.sessionType),
      );
    },
  );
});

describe("offerToLists", () => {
  const addition = { kind: "venue", value: UNLISTED.venue };
  const offer = (settingsFile, options) =>
    offerToLists([addition], { settingsFile, dryRun: false, ...options });
  test("yes adds the value, and no keeps it out of the list", LIMIT, () => {
    const { settingsFile } = tempSettings();
    assert.deepEqual(
      offer(settingsFile, { ask: () => ({ yes: false, keyboard: true }) })
        .declined,
      [addition],
    );
    assert.deepEqual(settingsIn(settingsFile).venues, LISTS.venues);
    assert.deepEqual(
      offer(settingsFile, { ask: () => ({ yes: true, keyboard: true }) }).added,
      [addition],
    );
    assert.ok(settingsIn(settingsFile).venues.includes(UNLISTED.venue));
  });
  test("a dry run asks nothing and writes nothing", LIMIT, () => {
    const { settingsFile } = tempSettings();
    const { lines } = offer(settingsFile, {
      dryRun: true,
      ask: () => assert.fail("asked"),
    });
    assert.equal(lines.length, 1);
    assert.deepEqual(settingsIn(settingsFile).venues, LISTS.venues);
  });
  test(
    "without a keyboard, a value that needs a person stops the run before any change",
    LIMIT,
    () => {
      const { settingsFile } = tempSettings();
      const shotType = {
        kind: "shot type",
        value: UNLISTED.shotType,
        sport: STANDARD.sport,
        clip: CLIPS.standard,
      };
      assert.throws(
        () =>
          offerToLists([shotType], {
            settingsFile,
            dryRun: false,
            ask: noKeyboard,
            needsPerson: true,
          }),
        AceWeaverError,
      );
      assert.deepEqual(settingsIn(settingsFile).sports, LISTS.shotTypes.sports);
    },
  );
});

describe("offerShotTypes", () => {
  const parsed = [
    { clean: `1-1-${UNLISTED.shotType}.mp4`, shotTypes: [UNLISTED.shotType] },
  ];
  const known = LISTS.shotTypes.sports[STANDARD.sport];
  const offer = (changes) => {
    const project = syncedProject();
    const files = tempSettings();
    const lines = offerShotTypes({
      parsed,
      known,
      sport: STANDARD.sport,
      sportListed: true,
      project: readSettings(project),
      projectPath: project,
      ask: () => ({ yes: true, keyboard: true }),
      dryRun: false,
      ...files,
      ...changes,
    });

    return { lines, project, files };
  };
  test("yes adds the shot type to its sport", LIMIT, () => {
    const { files } = offer({});
    assert.ok(
      settingsIn(files.settingsFile).sports[STANDARD.sport].includes(
        UNLISTED.shotType,
      ),
    );
  });
  test("no keeps it in the project only", LIMIT, () => {
    const { project } = offer({ ask: () => ({ yes: false, keyboard: true }) });
    assert.deepEqual(readSettings(project).extra_shot_types, [
      UNLISTED.shotType,
    ]);
  });
  test(
    "a sport no list holds keeps it in the project without asking",
    LIMIT,
    () => {
      const { project } = offer({
        sportListed: false,
        ask: () => assert.fail("asked"),
      });
      assert.deepEqual(readSettings(project).extra_shot_types, [
        UNLISTED.shotType,
      ]);
    },
  );
  test("a known shot type gives nothing to offer", LIMIT, () => {
    assert.deepEqual(
      offer({
        parsed: [{ clean: CLIPS.standard, shotTypes: [known[0]] }],
        ask: () => assert.fail("asked"),
      }).lines,
      [],
    );
  });
});
