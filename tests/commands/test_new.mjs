// Tests for `commands/new.mjs`
// Run in the `ace-weaver` folder: `node --test tests/commands/test_new.mjs`

import {
  CLIPS,
  DERIVED,
  LISTS,
  NOW,
  PATHS,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import {
  DEMO,
  demoTemplate,
  escape,
  fakeFonts,
  fakeSkills,
  fakeTemplate,
  folderOf,
  LIMIT,
  readSettings,
  run,
  settingsIn,
  tempDir,
  tempSettings,
} from "../test-helpers/tools.mjs";
import { describe } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { newNextStep } from "../../commands/new.mjs";
import { runNew } from "../../controllers/new.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("newCommand", () => {
  describe("main new with a value no list holds", () => {
    const SLUG = `${UNLISTED.sport}-${UNLISTED.venue}-${UNLISTED.sessionType}`;
    test(
      "--sport sets a sport no list holds, and the default adds every unlisted part",
      LIMIT,
      () => {
        const root = tempDir();
        const files = tempSettings();
        const result = run(
          [
            "new",
            SLUG,
            `--sport=${UNLISTED.sport}`,
            `--venue=${UNLISTED.venue}`,
            `--root=${root}`,
            `--index=${STANDARD.index}`,
            `--date=${STANDARD.date}`,
          ],
          files,
        );
        assert.equal(result.status, 0, result.stderr);
        const settings = readSettings(
          path.join(root, `${STANDARD.index}-${STANDARD.date}-${SLUG}`),
        );
        assert.deepEqual(
          [settings.sport, settings.venue, settings.session_type],
          [UNLISTED.sport, UNLISTED.venue, UNLISTED.sessionType],
        );
        assert.deepEqual(
          settingsIn(files.settingsFile).sports[UNLISTED.sport],
          [],
        );
        assert.ok(
          settingsIn(files.settingsFile).venues.includes(UNLISTED.venue),
        );
        assert.ok(
          settingsIn(files.settingsFile).session_types.includes(
            UNLISTED.sessionType,
          ),
        );

        // The test process has no terminal, so each addition warns.
        assert.equal(
          result.stdout.match(/no keyboard is attached to ask/g).length,
          3,
        );
      },
    );
    test(
      "an unlisted sport without --sport is a usage error that explains the slug and lists the known values",
      LIMIT,
      () => {
        const root = tempDir();
        const result = run(["new", SLUG, `--root=${root}`]);
        assert.equal(result.status, 2);
        const help = "A slug is <sport>-<venue>-<session-type>";
        assert.match(result.stderr, says(ERROR.noKnownSport(SLUG, help)));
        assert.match(
          result.stderr,
          new RegExp(
            `  Sports: +${escape(Object.keys(LISTS.shotTypes.sports).join(", "))}\n`,
          ),
        );
        assert.match(
          result.stderr,
          new RegExp(`  Venues: +${escape(LISTS.venues.join(", "))}\n`),
        );
        assert.match(
          result.stderr,
          says(`  Session Types: ${LISTS.sessionTypes.join(", ")}\n`),
        );

        // No value is guessed from the bad slug, because a person might copy it
        // into a list.
        assert.doesNotMatch(
          result.stderr,
          new RegExp(`--sport=${escape(UNLISTED.sport.split("-")[0])}\\b`),
        );
        assert.deepEqual(fs.readdirSync(root), []);
      },
    );
    test(
      "no keeps the value out of its list, and the project still uses it",
      LIMIT,
      () => {
        const root = tempDir();
        const files = tempSettings();
        const before = fs.readFileSync(files.settingsFile, "utf8");
        const { lines } = runNew({
          slug: `${STANDARD.sport}-${UNLISTED.venue}-${STANDARD.sessionType}`,
          venue: UNLISTED.venue,
          root,
          index: String(STANDARD.index),
          date: STANDARD.date,
          dryRun: false,
          now: NOW,
          templateDir: fakeTemplate(),
          fontDir: fakeFonts(),
          skillsDir: fakeSkills(),
          ...files,
          ask: () => ({ yes: false, keyboard: true }),
        });
        assert.equal(fs.readFileSync(files.settingsFile, "utf8"), before);
        const folder = path.join(root, folderOf({ venue: UNLISTED.venue }));
        assert.equal(readSettings(folder).venue, UNLISTED.venue);
        assert.match(lines.at(-1), says(RESULT.keptOutOfList));
      },
    );
    test("a dry run offers nothing and writes no list", LIMIT, () => {
      const files = tempSettings();
      const before = fs.readFileSync(files.settingsFile, "utf8");
      const result = run(
        [
          "new",
          SLUG,
          `--sport=${UNLISTED.sport}`,
          `--venue=${UNLISTED.venue}`,
          `--root=${tempDir()}`,
          "--dry-run",
        ],
        files,
      );
      assert.equal(result.status, 0, result.stderr);
      assert.equal(fs.readFileSync(files.settingsFile, "utf8"), before);
      assert.equal(result.stdout.match(/^Would offer /gm).length, 3);
    });
    test(
      "--demo with a sport no list holds labels its clips with the universal shot types",
      LIMIT,
      () => {
        const root = tempDir();
        const result = run(
          [
            "new",
            SLUG,
            "--demo",
            `--sport=${UNLISTED.sport}`,
            `--venue=${UNLISTED.venue}`,
            `--root=${root}`,
            "--dry-run",
          ],
          { templateDir: demoTemplate() },
        );
        assert.equal(result.status, 0, result.stderr);
        assert.match(
          result.stdout,
          new RegExp(
            escape(`clips/1-1-mc-fill-${LISTS.shotTypes.universal[0]}.mp4`),
          ),
        );
      },
    );
  });
  describe("main new with a venue", () => {
    test(
      "--venue sets the venue no list holds, and project.json stores it",
      LIMIT,
      () => {
        const root = tempDir();
        const result = run([
          "new",
          `${STANDARD.sport}-${UNLISTED.twoWordVenue}-${STANDARD.sessionType}`,
          `--venue=${UNLISTED.twoWordVenue}`,
          `--root=${root}`,
          `--index=${STANDARD.index}`,
          `--date=${STANDARD.date}`,
        ]);
        assert.equal(result.status, 0, result.stderr);
        const folder = folderOf({ venue: UNLISTED.twoWordVenue });
        const file = path.join(root, folder, "public", "project.json");
        const settings = JSON.parse(fs.readFileSync(file, "utf8"));
        assert.equal(settings.venue, UNLISTED.twoWordVenue);
        assert.equal(settings.session_type, STANDARD.sessionType);
      },
    );
    test(
      "an unlisted venue without --venue is a usage error that creates nothing",
      LIMIT,
      () => {
        const root = tempDir();
        const result = run([
          "new",
          `${STANDARD.sport}-${UNLISTED.venue}-${STANDARD.sessionType}`,
          `--root=${root}`,
        ]);
        assert.equal(result.status, 2);
        assert.match(result.stderr, says(ERROR.noKnownVenue));
        assert.match(
          result.stderr,
          /add --sport=<sport>, --venue=<venue>, or --session-type=<type>/,
        );
        assert.deepEqual(fs.readdirSync(root), []);
      },
    );
    test("--demo needs no --venue when the venue is listed", LIMIT, () => {
      const root = tempDir();
      const result = run(
        ["new", DEMO.slug, "--demo", `--root=${root}`, "--dry-run"],
        { templateDir: demoTemplate() },
      );
      assert.equal(result.status, 0, result.stderr);
    });
  });
});

describe("newNextStep", () => {
  const project = path.join(PATHS.root, DERIVED.folderName);
  const demoPlan = {
    timeline: { comp_id: DERIVED.compId, total_frames: CLIPS.frames },
  };
  test(
    "a demo's next step renders every frame with ace-weaver render, and offers ace-weaver preview",
    LIMIT,
    () => {
      const text = newNextStep({ projectPath: project, demoPlan });
      assert.match(
        text,
        says(
          `Render the whole demo, ${CLIPS.frames} frames, with \`ace-weaver render\` inside \`${project}\``,
        ),
      );
    },
  );
  test("a project without a demo is told to export the clips", LIMIT, () => {
    assert.equal(
      newNextStep({ projectPath: project, demoPlan: null }),
      RESULT.nextExport,
    );
  });
});
