// Tests for `controllers/fix.mjs`
// Run in the `ace-weaver` folder: `node --test tests/controllers/test_fix.mjs`

import {
  compIdOf,
  escape,
  folderOf,
  LIMIT,
  pascal,
  renderBaseOf,
  run,
  settingsIn,
  snapshot,
  syncedProject,
  TEMPLATES,
  tempSettings,
  upper,
} from "../test-helpers/tools.mjs";
import {
  CONTENT,
  DERIVED,
  KEPT,
  SECOND,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, ERROR_LINE, RESULT, says } from "../test-helpers/wording.mjs";
import { planFix, runFix } from "../../controllers/fix.mjs";
import { takeRenderLock } from "../../adapters/file_system.mjs";
import { thinFileText } from "../../core/composition.mjs";
import { titleFor } from "../../core/project_name.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("planFix", () => {
  test("a project in sync has no discrepancies", LIMIT, () => {
    assert.deepEqual(planFix(syncedProject()), []);
    assert.deepEqual(planFix(syncedProject({ cuts: 2 })), []);
  });
  test(
    "a sport changed by hand finds every derived name, with the folder last",
    LIMIT,
    () => {
      const changes = planFix(syncedProject({ edit: { sport: SECOND.sport } }));
      assert.deepEqual(
        changes.map((c) => [c.place, c.before, c.after]),
        [
          [
            "scenes/scenes.json comp_id",
            DERIVED.compId,
            compIdOf({ sport: SECOND.sport }),
          ],
          [
            "scenes/scenes.json title",
            `${upper(STANDARD.sport)} / @${upper(STANDARD.venue)}`,
            `${upper(SECOND.sport)} / @${upper(STANDARD.venue)}`,
          ],
          [
            "remotion/src/ deliverable",
            `${DERIVED.compId}.tsx`,
            `${compIdOf({ sport: SECOND.sport })}.tsx`,
          ],
          [
            "remotion/src/Root.tsx",
            DERIVED.compId,
            compIdOf({ sport: SECOND.sport }),
          ],

          // `Intl.Collator` Order, Which Sorts the Bare Name After the Suffixed
          // Ones
          [
            "render/ file",
            DERIVED.renderFile,
            `${renderBaseOf({ sport: SECOND.sport })}_declicked.mp4`,
          ],
          [
            "render/ file",
            `${DERIVED.renderSlug}_${STANDARD.compactDate}_normalized.mp4`,
            `${renderBaseOf({ sport: SECOND.sport })}_normalized.mp4`,
          ],
          [
            "render/ file",
            `${DERIVED.renderSlug}_${STANDARD.compactDate}.mp4`,
            `${renderBaseOf({ sport: SECOND.sport })}.mp4`,
          ],
          [
            "folder name",
            DERIVED.folderName,
            folderOf({ sport: SECOND.sport }),
          ],
        ],
      );
    },
  );
  test("several deliverables keep their Video<n> suffix", LIMIT, () => {
    const changes = planFix(
      syncedProject({ cuts: 2, edit: { date: SECOND.date } }),
    );
    const ids = changes.filter((c) => c.kind === "comp_id").map((c) => c.after);
    assert.deepEqual(ids, [
      `${compIdOf({ compactDate: SECOND.compactDate })}Video1`,
      `${compIdOf({ compactDate: SECOND.compactDate })}Video2`,
    ]);
    assert.ok(
      changes.some(
        (c) =>
          c.after ===
          `${DERIVED.renderSlug}_${SECOND.compactDate}_video_1_declicked.mp4`,
      ),
    );
  });
  test("a run stopped halfway is finished by planning again", LIMIT, () => {
    const project = syncedProject({ edit: { venue: SECOND.venue } });
    const sceneFile = path.join(project, "public", "scenes", "scenes.json");
    const timeline = JSON.parse(fs.readFileSync(sceneFile, "utf8"));
    fs.writeFileSync(
      sceneFile,
      JSON.stringify({
        ...timeline,
        comp_id: compIdOf({ venue: SECOND.venue }),
        title: titleFor(STANDARD.sport, SECOND.venue),
      }),
    );
    const places = planFix(project).map((c) => c.place);
    assert.ok(!places.includes("scenes/scenes.json comp_id"));
    assert.ok(places.includes("remotion/src/ deliverable"));
    assert.ok(places.includes("render/ file"));
  });
  test(
    "the template's leftover ProjectDeliverable.tsx is never renamed",
    LIMIT,
    () => {
      const project = syncedProject({
        start: { sport: SECOND.sport },
        edit: { venue: SECOND.venue },
      });

      // The template file names the same scene file, and sorts before
      // `TennisNorthCourt20000101.tsx`, as it does in every new `ace-weaver`
      // project.
      fs.writeFileSync(
        path.join(project, "remotion", "src", "ProjectDeliverable.tsx"),
        thinFileText(
          TEMPLATES.thin,
          "ProjectDeliverable",
          "scenes/scenes.json",
        ),
      );
      const thin = planFix(project).filter((c) => c.kind === "thin");
      assert.deepEqual(
        thin.map((c) => [c.before, c.after]),
        [
          [
            `${compIdOf({ sport: SECOND.sport })}.tsx`,
            `${compIdOf({ sport: SECOND.sport, venue: SECOND.venue })}.tsx`,
          ],
        ],
      );
    },
  );
  test(
    "a broken project.json stops before any change, naming every problem",
    LIMIT,
    () => {
      const project = syncedProject({
        edit: {
          date: KEPT.impossibleDates[0],
          venue: upper(STANDARD.venue),
          index: 0,
        },
      });
      assert.throws(
        () => planFix(project),
        (e) =>
          /project\.json` is broken, so nothing was changed/.test(e.message) &&
          /`index` must be a whole number from 1/.test(e.message) &&
          /`date` must be a real day/.test(e.message) &&
          /`venue` must be lowercase kebab-case/.test(e.message),
      );
    },
  );
  test("files that aren't finished renders are left alone", LIMIT, () => {
    const changes = planFix(syncedProject({ edit: { sport: SECOND.sport } }));
    assert.ok(
      !changes.some(
        (c) =>
          c.before === `_${STANDARD.sport}_render.log` ||
          c.before === "batches",
      ),
    );
  });
});

describe("runFix", () => {
  const fix = (project, extra = {}) =>
    runFix({
      projectPath: project,
      dryRun: false,
      ...tempSettings(),
      ask: () => assert.fail("asked to add"),
      ...extra,
    });
  const yes = () => ({ yes: true, keyboard: true });

  test(
    "a project in sync reports no discrepancies and asks nothing",
    LIMIT,
    () => {
      const { lines, applied } = fix(syncedProject(), {
        confirm: () => assert.fail("asked"),
      });
      assert.deepEqual(lines, [RESULT.noDiscrepancies("project.json")]);
      assert.equal(applied, false);
    },
  );
  test(
    "yes applies every change, renames the folder last, and leaves nothing to fix",
    LIMIT,
    () => {
      const project = syncedProject({ edit: { sport: SECOND.sport } });
      const { lines, applied, projectPath } = fix(project, { confirm: yes });
      assert.equal(applied, true);
      assert.equal(
        path.basename(projectPath),
        folderOf({ sport: SECOND.sport }),
      );
      assert.ok(!fs.existsSync(project));
      assert.deepEqual(lines.slice(-2), [
        RESULT.fixed(8),
        RESULT.nextFolder(folderOf({ sport: SECOND.sport })),
      ]);
      const timeline = JSON.parse(
        fs.readFileSync(
          path.join(projectPath, "public", "scenes", "scenes.json"),
          "utf8",
        ),
      );
      assert.equal(timeline.comp_id, compIdOf({ sport: SECOND.sport }));
      assert.deepEqual(timeline.title, {
        word_a: upper(SECOND.sport),
        word_b: `@${upper(STANDARD.venue)}`,
      });
      const src = path.join(projectPath, "remotion", "src");
      assert.equal(
        fs.readFileSync(
          path.join(src, `${compIdOf({ sport: SECOND.sport })}.tsx`),
          "utf8",
        ),
        thinFileText(
          TEMPLATES.thin,
          compIdOf({ sport: SECOND.sport }),
          "scenes/scenes.json",
        ),
      );
      assert.ok(!fs.existsSync(path.join(src, `${DERIVED.compId}.tsx`)));
      assert.match(
        fs.readFileSync(path.join(src, "Root.tsx"), "utf8"),
        new RegExp(
          String.raw`id="${escape(compIdOf({ sport: SECOND.sport }))}"`,
        ),
      );
      assert.ok(
        fs.existsSync(
          path.join(
            projectPath,
            "render",
            `${renderBaseOf({ sport: SECOND.sport })}_declicked.mp4`,
          ),
        ),
      );
      assert.deepEqual(planFix(projectPath), []);
    },
  );
  test("--yes needs no question", LIMIT, () => {
    const { applied } = fix(syncedProject({ edit: { venue: SECOND.venue } }), {
      yes: true,
      confirm: () => assert.fail("asked"),
    });
    assert.equal(applied, true);
  });
  test("no, a dry run, or a taken target changes nothing", LIMIT, () => {
    const no = syncedProject({ edit: { sport: SECOND.sport } });
    const before = snapshot(no);
    assert.equal(
      fix(no, { confirm: () => ({ yes: false, keyboard: true }) }).lines.at(-1),
      RESULT.nothingChanged,
    );
    assert.deepEqual(snapshot(no), before);

    const dry = syncedProject({ edit: { sport: SECOND.sport } });
    const dryBefore = snapshot(dry);
    const { lines } = fix(dry, {
      dryRun: true,
      confirm: () => assert.fail("asked"),
    });
    assert.equal(lines.at(-1), RESULT.dryRun);
    assert.match(
      lines.join("\n"),
      says(RESULT.foundDiscrepancies(8, "project.json")),
    );
    assert.deepEqual(snapshot(dry), dryBefore);

    const taken = syncedProject({ edit: { sport: SECOND.sport } });
    fs.writeFileSync(
      path.join(
        taken,
        "render",
        `${renderBaseOf({ sport: SECOND.sport })}.mp4`,
      ),
      CONTENT.second,
    );
    const takenBefore = snapshot(taken);
    assert.throws(
      () => fix(taken, { yes: true }),
      new RegExp(
        String.raw`These targets already exist, so nothing was changed:\n.*${escape(renderBaseOf({ sport: SECOND.sport }))}\.mp4`,
      ),
    );
    assert.deepEqual(snapshot(taken), takenBefore);
  });
  test(
    "without a keyboard and without --yes, the table prints, nothing changes, and the run fails",
    LIMIT,
    () => {
      const project = syncedProject({ edit: { sport: SECOND.sport } });
      const before = snapshot(project);
      const result = run(["fix"], { cwd: project });
      assert.equal(result.status, 1);
      assert.match(
        result.stdout,
        new RegExp(
          String.raw`\| scenes\/scenes\.json comp_id +\| ${escape(DERIVED.compId)} +\| ${escape(compIdOf({ sport: SECOND.sport }))} +\|`,
        ),
      );
      assert.equal(
        result.stderr,
        ERROR_LINE(ERROR.noKeyboardToFix("ace-weaver fix --yes", 8)),
      );
      assert.deepEqual(snapshot(project), before);
    },
  );
  test(
    "-y is the short form of --yes, and fix takes no other option",
    LIMIT,
    () => {
      const result = run(["fix", "-y"], {
        cwd: syncedProject({ edit: { venue: SECOND.venue } }),
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(
        result.stdout,
        says(RESULT.nextFolder(folderOf({ index: 1, venue: SECOND.venue }))),
      );
      assert.match(
        run(["fix", "--force"], { cwd: syncedProject() }).stderr,
        says(ERROR.takesOnly("fix", "`--yes`, `--dry-run`", "`--force`")),
      );
    },
  );
  test(
    "a hand-edited value no list holds is offered to its list",
    LIMIT,
    () => {
      const files = tempSettings();
      const questions = [];
      const project = syncedProject({ edit: { venue: UNLISTED.venue } });
      fix(project, {
        ...files,
        yes: true,
        ask: (q) => (questions.push(q), { yes: true, keyboard: true }),
      });
      assert.match(
        questions[0],
        says(
          `\`${UNLISTED.venue}\` isn't a known venue. Add \`${UNLISTED.venue}\` to `,
        ),
      );
      assert.ok(settingsIn(files.settingsFile).venues.includes(UNLISTED.venue));
    },
  );
});

describe("the safety scan after ace-weaver fix", () => {
  test("a fix that leaves no old name reports nothing", LIMIT, () => {
    const { leftovers, refused } = runFix({
      projectPath: syncedProject({ edit: { sport: SECOND.sport } }),
      dryRun: false,
      yes: true,
      ...tempSettings(),
    });
    assert.deepEqual(leftovers, []);
    assert.equal(refused, undefined);
  });
  test(
    "an old name left in a hand-written file is named with its file and line, and the run fails",
    LIMIT,
    () => {
      const SCAN = KEPT.leftoverScan;
      const project = syncedProject({ edit: { sport: SECOND.sport } });
      const hit = `see ${DERIVED.compId} and ${DERIVED.renderSlug}${SCAN.renderSuffix}.mp4`;
      fs.writeFileSync(
        path.join(project, SCAN.note),
        `${SCAN.firstLine}\n${hit}\n`,
      );

      // A longer name that only starts with the old prefix isn't a hit.
      fs.writeFileSync(
        path.join(project, SCAN.otherNote),
        `${pascal(STANDARD.sport)}${pascal(STANDARD.venue)}${SCAN.longerNameEnding}\n`,
      );

      // A dot folder, such as a render's `.cache/`, and a binary file aren't
      // read.
      fs.mkdirSync(path.join(project, SCAN.dotFolder));
      fs.writeFileSync(
        path.join(project, SCAN.dotFolder, SCAN.dotFolderFile),
        `${DERIVED.compId}\n`,
      );
      fs.writeFileSync(
        path.join(project, SCAN.binaryFile),
        Buffer.concat([Buffer.from([0]), Buffer.from(DERIVED.compId)]),
      );
      const { leftovers, refused } = runFix({
        projectPath: project,
        dryRun: false,
        yes: true,
        ...tempSettings(),
      });
      assert.deepEqual(leftovers, [`${SCAN.note}:2: ${hit}`]);
      assert.match(refused, says("The old names still appear after the fix"));
      const again = syncedProject({ edit: { sport: SECOND.sport } });
      fs.writeFileSync(path.join(again, SCAN.note), `${DERIVED.compId}\n`);
      const result = run(["fix", "-y"], { cwd: again });
      assert.equal(result.status, 1);
      assert.match(
        result.stderr,
        says(
          ERROR_LINE(ERROR.oldNamesLeft([`${SCAN.note}:1: ${DERIVED.compId}`])),
        ),
      );
    },
  );
});

describe("a fix that must not go ahead", () => {
  const start = (project, extra = {}) =>
    runFix({
      projectPath: project,
      dryRun: false,
      ...tempSettings(),
      ...extra,
    });
  test(
    "two finished files that would share a name change nothing",
    LIMIT,
    () => {
      const project = syncedProject({ edit: { sport: SECOND.sport } });
      const second = `${DERIVED.renderSlug}_${SECOND.compactDate}.mp4`;
      fs.writeFileSync(path.join(project, "render", second), CONTENT.second);
      const before = snapshot(project);
      assert.throws(
        () => start(project, { yes: true }),
        says("Two files would get the same new name"),
      );
      assert.deepEqual(snapshot(project), before);
    },
  );
  test("a running render keeps every name", LIMIT, () => {
    const project = syncedProject({ edit: { sport: SECOND.sport } });
    takeRenderLock(project, { pid: process.pid });
    const before = snapshot(project);
    assert.throws(
      () => start(project, { yes: true }),
      says(ERROR.renderRunning),
    );
    assert.deepEqual(snapshot(project), before);
  });
  test("without a yes, no list gets the new value", LIMIT, () => {
    for (const confirm of [
      () => ({ yes: false, keyboard: false }),
      () => ({ yes: false, keyboard: true }),
    ]) {
      const files = tempSettings();
      start(syncedProject({ edit: { venue: UNLISTED.venue } }), {
        ...files,
        confirm,
        ask: () => assert.fail("asked about a list"),
      });
      assert.ok(
        !settingsIn(files.settingsFile).venues.includes(UNLISTED.venue),
      );
    }
  });
  test("the question gets the table to show above it", LIMIT, () => {
    let shown = [];
    start(syncedProject({ edit: { sport: SECOND.sport } }), {
      confirm: (_question, lines) => {
        shown = lines.splice(0);

        return { yes: false, keyboard: true };
      },
    });
    assert.ok(shown.some((line) => line.startsWith("| Place")));
  });
});
