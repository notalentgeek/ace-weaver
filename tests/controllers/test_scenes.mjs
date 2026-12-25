// Tests for `controllers/scenes.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_scenes.mjs`

import {
  CLIP_EXTENSIONS,
  clipContents,
  compIdOf,
  escape,
  fakeProject,
  LIMIT,
  readSettings,
  settingsIn,
  snapshot,
  stemOf,
  tempSettings,
  upper,
} from "../test-helpers/tools.mjs";
import {
  CLIPS,
  CONTENT,
  DERIVED,
  FILES,
  IMAGES,
  KEPT,
  LISTS,
  SECOND,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  ERROR,
  PROBLEM,
  QUESTION,
  RESULT,
  says,
} from "../test-helpers/wording.mjs";
import { noKeyboard } from "../../adapters/terminal.mjs";
import { playedSeconds } from "../../core/image_frames.mjs";
import { pngBytes, webpBytes } from "../test-helpers/images.mjs";
import { runEnumerate } from "../../controllers/enumerate.mjs";
import { runScenes } from "../../controllers/scenes.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runScenes", () => {
  const setUp = (clips, settings = {}) =>
    fakeProject(
      Object.fromEntries(clips.map((n) => [n, n])),
      DERIVED.folderName,
      { date: STANDARD.date, ...settings },
    );
  const scenes = (project, extra = {}) =>
    runScenes({
      clipExtensionsFile: CLIP_EXTENSIONS,
      ...tempSettings(),
      projectPath: project,
      force: false,
      dryRun: false,
      measure: () => CLIPS.frames,
      ...tempSettings(),
      ...extra,
    });

  test("lists every bad name in one error and changes nothing", LIMIT, () => {
    // A capital layout is renamed to lowercase first, so only the other two are
    // bad.
    const names = [
      KEPT.badClipNames.capitalLayout,
      `2-${UNLISTED.typo}.mp4`,
      KEPT.badClipNames.digitInShotType,
      FILES.notVideo,
    ];
    const project = setUp(names);
    assert.throws(
      () => scenes(project),
      (e) =>
        new RegExp(escape(names[1])).test(e.message) &&
        new RegExp(escape(names[2])).test(e.message) &&
        !new RegExp(escape(stemOf(names[0]))).test(e.message),
    );
    assert.deepEqual(Object.keys(clipContents(project)), [...names].sort());
    assert.ok(
      !fs.existsSync(path.join(project, "public", "scenes", "scenes.json")),
    );
  });
  test(
    "refuses two clips with one number, or two names that lowercase alike",
    LIMIT,
    () => {
      assert.throws(
        () => scenes(setUp([CLIPS.standard, CLIPS.sameNumber])),
        /has the number 1/,
      );
      assert.throws(
        () => scenes(setUp([CLIPS.capitalized, CLIPS.standard])),
        /the same as/,
      );
    },
  );
  test(
    "refuses to overwrite scenes.json without --force, and overwrites with it",
    LIMIT,
    () => {
      const project = setUp([CLIPS.standard]);
      fs.writeFileSync(
        path.join(project, "public", "scenes", "scenes.json"),
        CONTENT.second,
      );
      assert.throws(() => scenes(project), says(ERROR.sceneFileExists));
      assert.equal(
        fs.readFileSync(
          path.join(project, "public", "scenes", "scenes.json"),
          "utf8",
        ),
        CONTENT.second,
      );
      scenes(project, { force: true });
      const sceneFile = path.join(project, "public", "scenes", "scenes.json");
      const written = JSON.parse(fs.readFileSync(sceneFile, "utf8"));
      assert.equal(written.comp_id, DERIVED.compId);
    },
  );
  test(
    "measures a still by its name and an animation by its frames",
    LIMIT,
    () => {
      const { still, animated } = IMAGES.sceneClips;
      const project = setUp([]);
      const clips = path.join(project, "public", "clips");
      fs.writeFileSync(path.join(clips, still), pngBytes());
      fs.writeFileSync(
        path.join(clips, animated),
        webpBytes(IMAGES.delays.webp),
      );
      const { timeline, fps } = scenes(project, { measure: undefined });
      const frames = Object.fromEntries(
        timeline.scenes
          .flatMap((scene) => scene.tiles)
          .map((tile) => [tile.clip_path, tile.clip_frames]),
      );
      assert.deepEqual(frames, {
        [`clips/${still}`]: IMAGES.still.seconds * fps,
        [`clips/${animated}`]: Math.floor(
          playedSeconds(IMAGES.delays.webp) * fps,
        ),
      });
    },
  );
  test("a dry run renames nothing and writes nothing", LIMIT, () => {
    const project = setUp([CLIPS.capitalized]);
    const { renames } = scenes(project, { dryRun: true });
    assert.equal(renames.length, 1);
    assert.deepEqual(Object.keys(clipContents(project)), [CLIPS.capitalized]);
    assert.ok(
      !fs.existsSync(path.join(project, "public", "scenes", "scenes.json")),
    );
  });
  test(
    "measures each clip under the name it has before the rename",
    LIMIT,
    () => {
      const seen = [];
      scenes(setUp([CLIPS.capitalized]), {
        measure: (p) => (seen.push(p), CLIPS.frames),
      });
      assert.deepEqual(seen, [path.join("clips", CLIPS.capitalized)]);
    },
  );
  test(
    "builds the id and the title from project.json, not the folder name",
    LIMIT,
    () => {
      const { timeline } = scenes(
        setUp([CLIPS.standard], {
          sport: SECOND.sport,
          venue: SECOND.venue,
          date: SECOND.date,
        }),
      );
      assert.equal(
        timeline.comp_id,
        compIdOf({
          sport: SECOND.sport,
          venue: SECOND.venue,
          compactDate: SECOND.compactDate,
        }),
      );
      assert.deepEqual(timeline.title, {
        word_a: upper(SECOND.sport),
        word_b: `@${upper(SECOND.venue)}`,
      });
    },
  );
  test(
    "a sport settings.json doesn't list keeps its new shot types in project.json without asking",
    LIMIT,
    () => {
      for (const ask of [() => assert.fail("asked"), noKeyboard]) {
        const files = tempSettings();
        const before = fs.readFileSync(files.settingsFile, "utf8");
        const project = setUp([CLIPS.standard, CLIPS.second], {
          sport: UNLISTED.sport,
        });
        const { lines } = scenes(project, { ...files, ask });
        assert.deepEqual(readSettings(project).extra_shot_types, [
          CLIPS.secondShotType,
        ]);
        assert.equal(fs.readFileSync(files.settingsFile, "utf8"), before);
        const [shot, sport] = [CLIPS.secondShotType, UNLISTED.sport];
        const kept = RESULT.keptForUnlistedSport(shot, "project.json", sport);
        assert.deepEqual(lines, [kept]);
      }
    },
  );
  test("refuses a project.json an older ace-weaver wrote", LIMIT, () => {
    const project = setUp([CLIPS.standard]);
    fs.writeFileSync(
      path.join(project, "public", "project.json"),
      `{"fps": ${STANDARD.fps}, "composition_date": "${STANDARD.compactDate}"}\n`,
    );
    assert.throws(
      () => scenes(project),
      says(
        PROBLEM.keysMissing([
          "index",
          "date",
          "sport",
          "venue",
          "session_type",
          "sign_off_text",
          "extra_shot_types",
        ]),
      ),
    );
  });
});

describe("runScenes with a shot type no list holds", () => {
  // Name That Doesn't Shadow the Imported `CLIPS`, Which `measure` Reads
  const NEW_SHOT_CLIPS = [
    `1-1-mc-fill-${UNLISTED.shotType}-${UNLISTED.secondShotType}.mp4`,
    `2-1-mc-fill-${UNLISTED.shotType}.mp4`,
    `3-${CLIPS.standard.slice(2)}`,
  ];
  const setUp = (clips = NEW_SHOT_CLIPS) =>
    fakeProject(
      Object.fromEntries(clips.map((n) => [n, n])),
      DERIVED.folderName,
    );
  const scenes = (project, extra) =>
    runScenes({
      clipExtensionsFile: CLIP_EXTENSIONS,
      ...tempSettings(),
      projectPath: project,
      force: true,
      dryRun: false,
      measure: () => CLIPS.frames,
      ...extra,
    });
  const asker = (yes, keyboard = true) => {
    const questions = [];

    return {
      questions,
      ask: (question) => (questions.push(question), { yes, keyboard }),
    };
  };

  test(
    "asks once per new shot type, the later words too, naming the first clip, with yes as the default",
    LIMIT,
    () => {
      const { questions, ask } = asker(true);
      scenes(setUp(), { ...tempSettings(), ask });
      assert.equal(questions.length, 2);
      assert.match(
        questions[0],
        says(
          `\`${UNLISTED.shotType}\` isn't ${QUESTION.aShotType(STANDARD.sport, `1-1-mc-fill-${UNLISTED.shotType}-${UNLISTED.secondShotType}.mp4`)}. Add \`${UNLISTED.shotType}\` to `,
        ),
      );
      assert.match(
        questions[1],
        says(
          `\`${UNLISTED.secondShotType}\` isn't ${QUESTION.aShotType(STANDARD.sport, `1-1-mc-fill-${UNLISTED.shotType}-${UNLISTED.secondShotType}.mp4`)}. Add \`${UNLISTED.secondShotType}\` to `,
        ),
      );
    },
  );
  test(
    "yes adds each to settings.json, in order, and leaves project.json alone",
    LIMIT,
    () => {
      const files = tempSettings();
      const project = setUp();
      const { lines } = scenes(project, { ...files, ask: asker(true).ask });
      const { sports, venues } = settingsIn(files.settingsFile);
      const sorted = [
        ...LISTS.shotTypes.sports[STANDARD.sport],
        UNLISTED.shotType,
        UNLISTED.secondShotType,
      ].sort(new Intl.Collator().compare);
      assert.deepEqual(sports[STANDARD.sport], sorted);
      assert.deepEqual(venues, LISTS.venues);
      assert.deepEqual(readSettings(project).extra_shot_types, []);
      assert.equal(lines.length, 2);
      assert.match(lines[0], says(`Added \`${UNLISTED.shotType}\` to `));
    },
  );
  test(
    "no keeps each in extra_shot_types, and the next run asks nothing",
    LIMIT,
    () => {
      const files = tempSettings();
      const before = fs.readFileSync(files.settingsFile, "utf8");
      const project = setUp();
      const { lines } = scenes(project, { ...files, ask: asker(false).ask });
      assert.equal(fs.readFileSync(files.settingsFile, "utf8"), before);
      assert.deepEqual(readSettings(project).extra_shot_types, [
        UNLISTED.shotType,
        UNLISTED.secondShotType,
      ]);
      assert.deepEqual(lines, [
        RESULT.keptInProject(UNLISTED.shotType, "project.json"),
        RESULT.keptInProject(UNLISTED.secondShotType, "project.json"),
      ]);
      const again = scenes(project, {
        ...files,
        ask: () => assert.fail("asked again"),
      });
      assert.deepEqual(again.lines, []);
    },
  );
  test(
    "without a keyboard a new shot type stops the run before any change, naming each clip",
    LIMIT,
    () => {
      const files = tempSettings();
      const before = fs.readFileSync(files.settingsFile, "utf8");
      const project = setUp([
        ...NEW_SHOT_CLIPS,
        `4-1-mc-fill-${UNLISTED.typo}.mp4`,
      ]);
      const noKeyboard =
        /No keyboard is attached to ask about a new shot type, so nothing was changed/;
      const newClip = `1-1-mc-fill-${UNLISTED.shotType}-${UNLISTED.secondShotType}.mp4`;
      const newShot = says(`\`${newClip}\` has \`${UNLISTED.shotType}\``);
      const typoLine = says(
        PROBLEM.unknownShotTypeLine(
          `4-1-mc-fill-${UNLISTED.typo}.mp4`,
          UNLISTED.typo,
          QUESTION.aShotType(STANDARD.sport),
          QUESTION.didYouMean(UNLISTED.typoOf),
        ),
      );
      assert.throws(
        () => scenes(project, { ...files }),
        ({ message }) =>
          noKeyboard.test(message) &&
          newShot.test(message) &&
          typoLine.test(message),
      );
      assert.equal(fs.readFileSync(files.settingsFile, "utf8"), before);
      assert.deepEqual(readSettings(project).extra_shot_types, []);
      assert.ok(
        !fs.existsSync(path.join(project, "public", "scenes", "scenes.json")),
      );
    },
  );
  test(
    "a shot type one letter from a known one names the likely typo in the question",
    LIMIT,
    () => {
      const { questions, ask } = asker(false);
      scenes(setUp([`1-1-mc-fill-${UNLISTED.typo}.mp4`]), {
        ...tempSettings(),
        ask,
      });
      assert.match(
        questions[0],
        says(
          `isn't ${QUESTION.aShotType(STANDARD.sport, `1-1-mc-fill-${UNLISTED.typo}.mp4`)}.${QUESTION.didYouMean(UNLISTED.typoOf)} Add \`${UNLISTED.typo}\``,
        ),
      );
    },
  );
  test("a dry run asks nothing and writes nothing", LIMIT, () => {
    const files = tempSettings();
    const before = fs.readFileSync(files.settingsFile, "utf8");
    const project = setUp();
    const { lines } = scenes(project, {
      ...files,
      dryRun: true,
      ask: () => assert.fail("asked"),
    });
    assert.equal(fs.readFileSync(files.settingsFile, "utf8"), before);
    assert.deepEqual(readSettings(project).extra_shot_types, []);
    assert.match(lines[0], says(`Would offer \`${UNLISTED.shotType}\` to `));
  });
  test(
    "ace-weaver enumerate lists the project's extra shot types beside the shared ones",
    LIMIT,
    () => {
      const project = fakeProject({ [CLIPS.standard]: "" }, undefined, {
        extra_shot_types: [UNLISTED.shotType],
      });
      const { instructions } = runEnumerate({
        clipExtensionsFile: CLIP_EXTENSIONS,
        ...tempSettings(),
        projectPath: project,
        dryRun: true,
      });
      const known = [
        ...LISTS.shotTypes.universal,
        ...LISTS.shotTypes.sports[STANDARD.sport],
        UNLISTED.shotType,
      ].sort(new Intl.Collator().compare);
      const at = known.indexOf(UNLISTED.shotType);
      assert.match(
        instructions,
        new RegExp(
          escape(` ${known[at - 1]}, ${UNLISTED.shotType}, ${known[at + 1]}`),
        ),
      );
    },
  );
});

test("a group of clips that can't fit saves no new shot type", LIMIT, () => {
  const project = fakeProject({
    [`1-3ah-mc-fill-${UNLISTED.shotType}.mp4`]: "",
    [`2-3ah-mc-fill-${CLIPS.secondShotType}.mp4`]: "",
  });
  const files = tempSettings();
  const before = snapshot(project);
  assert.throws(() =>
    runScenes({
      projectPath: project,
      dryRun: false,
      ...files,
      measure: () => CLIPS.frames,
      ask: () => ({ yes: true, keyboard: true }),
    }),
  );
  assert.deepEqual(snapshot(project), before);
  assert.deepEqual(
    settingsIn(files.settingsFile).sports,
    LISTS.shotTypes.sports,
  );
});
