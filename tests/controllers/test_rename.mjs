// Tests for `controllers/rename.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_rename.mjs`

import {
  CLIPS,
  DERIVED,
  KEPT,
  LISTS,
  SECOND,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe } from "node:test";
import {
  escape,
  folderOf,
  LIMIT,
  SETTINGS,
  snapshot,
  syncedProject,
  tempSettings,
  upper,
} from "../test-helpers/tools.mjs";
import { planFix } from "../../controllers/fix.mjs";
import { PROBLEM, RESULT, says, WARNING } from "../test-helpers/wording.mjs";
import { runRename } from "../../controllers/rename.mjs";
import { test } from "node:test";
import { UsageError } from "../../errors.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runRename", () => {
  const rename = (project, parts, extra = {}) =>
    runRename({
      projectPath: project,
      parts,
      dryRun: false,
      ...tempSettings(),
      ask: () => assert.fail("asked to add"),
      ...extra,
    });
  const yes = () => ({ yes: true, keyboard: true });
  const secondFolder = folderOf({ sport: SECOND.sport, venue: SECOND.venue });
  const readSettingsAt = (project) =>
    JSON.parse(
      fs.readFileSync(path.join(project, "public", "project.json"), "utf8"),
    );

  test(
    "puts the project.json rows first in the one table, then every derived name",
    LIMIT,
    () => {
      const { changes } = rename(
        syncedProject(),
        { sport: SECOND.sport, venue: SECOND.venue },
        { dryRun: true },
      );
      assert.deepEqual(
        changes.slice(0, 2).map((c) => [c.place, c.before, c.after]),
        [
          ["project.json sport", STANDARD.sport, SECOND.sport],
          ["project.json venue", STANDARD.venue, SECOND.venue],
        ],
      );
      assert.deepEqual(changes.at(-1).after, secondFolder);
    },
  );
  test(
    "yes writes project.json, applies every change, and leaves nothing to fix",
    LIMIT,
    () => {
      const project = syncedProject();
      const { applied, projectPath, lines } = rename(
        project,
        { sport: SECOND.sport, venue: SECOND.venue },
        { confirm: yes },
      );
      assert.equal(applied, true);
      assert.equal(path.basename(projectPath), secondFolder);
      assert.ok(!fs.existsSync(project));
      assert.deepEqual(readSettingsAt(projectPath), {
        ...SETTINGS,
        sport: SECOND.sport,
        venue: SECOND.venue,
      });
      assert.deepEqual(planFix(projectPath), []);
      assert.equal(lines.at(-1), RESULT.nextFolder(secondFolder));
    },
  );
  test("a part not given keeps its value", LIMIT, () => {
    const { projectPath } = rename(
      syncedProject(),
      { index: String(SECOND.index) },
      { yes: true },
    );
    assert.deepEqual(readSettingsAt(projectPath), {
      ...SETTINGS,
      index: SECOND.index,
    });
    assert.equal(
      path.basename(projectPath),
      `${SECOND.index}-${STANDARD.date}-${DERIVED.slug}`,
    );
  });
  test(
    "no, a dry run, or a taken target changes nothing, project.json included",
    LIMIT,
    () => {
      const no = syncedProject();
      const before = snapshot(no);
      const declined = rename(
        no,
        { sport: SECOND.sport },
        { confirm: () => ({ yes: false, keyboard: true }) },
      );
      assert.equal(declined.lines.at(-1), RESULT.nothingChanged);
      assert.deepEqual(snapshot(no), before);

      const dry = syncedProject();
      const dryBefore = snapshot(dry);
      const previewed = rename(
        dry,
        { sport: SECOND.sport },
        { dryRun: true, confirm: () => assert.fail("asked") },
      );
      assert.equal(previewed.lines.at(-1), RESULT.dryRun);
      assert.deepEqual(snapshot(dry), dryBefore);

      const taken = syncedProject();
      const takenBefore = snapshot(taken);
      fs.mkdirSync(
        path.join(path.dirname(taken), folderOf({ sport: SECOND.sport })),
      );
      assert.throws(
        () => rename(taken, { sport: SECOND.sport }, { yes: true }),
        says("These targets already exist, so nothing was changed"),
      );
      assert.deepEqual(snapshot(taken), takenBefore);
    },
  );
  test(
    "without a keyboard the table prints, nothing changes, and the retry names the same flags",
    LIMIT,
    () => {
      const project = syncedProject();
      const before = snapshot(project);
      const { refused, applied } = rename(project, {
        sport: SECOND.sport,
        venue: SECOND.venue,
      });
      assert.equal(applied, false);
      assert.match(
        refused,
        new RegExp(
          escape(
            `Run \`ace-weaver rename --sport=${SECOND.sport} --venue=${SECOND.venue} --yes\``,
          ),
        ),
      );
      assert.deepEqual(snapshot(project), before);
    },
  );
  test(
    "warns about each clip with a shot type the new sport lacks, naming the shot type whole",
    LIMIT,
    () => {
      const project = syncedProject();
      const lacking = LISTS.shotTypes.sports[STANDARD.sport].find(
        (type) =>
          type.includes("-") &&
          !LISTS.shotTypes.sports[SECOND.sport].includes(type),
      );
      fs.writeFileSync(
        path.join(project, "public", "clips", `1-1-mc-fill-${lacking}.mp4`),
        "",
      );
      fs.writeFileSync(
        path.join(project, "public", "clips", `2-${CLIPS.standard.slice(2)}`),
        "",
      );
      const { lines } = rename(
        project,
        { sport: SECOND.sport },
        { dryRun: true },
      );
      const problem = PROBLEM.unlistedShotTypes([lacking], SECOND.sport);
      const clip = `public/clips/1-1-mc-fill-${lacking}.mp4`;
      assert.deepEqual(
        lines.filter((line) => line.startsWith("Warning:")),
        [WARNING.shown(WARNING.fromFinding(clip, problem))],
      );
    },
  );
  test("refuses bad new values before any change", LIMIT, () => {
    const project = syncedProject();
    const before = snapshot(project);
    assert.throws(() => rename(project, { index: "0" }), UsageError);
    assert.throws(
      () => rename(project, { date: KEPT.impossibleDates[0] }),
      UsageError,
    );
    assert.throws(
      () => rename(project, { venue: upper(SECOND.venue) }),
      says(
        "The new name parts are wrong, so nothing was changed:\n  `venue` must be lowercase kebab-case",
      ),
    );
    assert.deepEqual(snapshot(project), before);
  });
});
