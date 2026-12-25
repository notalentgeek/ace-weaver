// Tests for `controllers/new.mjs`
// Run in the `ace-weaver` folder: `node --test tests/controllers/test_new.mjs`

import { AceWeaverError, UsageError } from "../../errors.mjs";
import { chooseRoot, chooseSlugParts, runNew } from "../../controllers/new.mjs";
import {
  CONTENT,
  DERIVED,
  FAKE_TEMPLATE,
  FILES,
  KEPT,
  LISTS,
  NOW,
  PATHS,
  SCRATCH,
  SECOND,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import {
  DEMO,
  demoTemplate,
  fakeFonts,
  fakeSkills,
  fakeTemplate,
  isFolder,
  LIMIT,
  run,
  scripted,
  settingsIn,
  tempDir,
  tempSettings,
  tree,
  unplugged,
} from "../test-helpers/tools.mjs";
import { describe } from "node:test";
import {
  ERROR,
  QUESTION,
  RESULT,
  says,
  WARNING,
} from "../test-helpers/wording.mjs";
import { TEMPLATE_DIR } from "../../adapters/ace_weaver_paths.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("chooseRoot", () => {
  test("Enter takes the first root that is plugged in", LIMIT, () => {
    const [gone, a] = [unplugged(), tempDir()];
    const { read } = scripted([""]);
    assert.deepEqual(chooseRoot([gone, a], { choose: read, isFolder }), {
      root: a,
      lines: [],
    });
  });
  test(
    "takes a typed number, and asks again after a root that isn't plugged in",
    LIMIT,
    () => {
      const [a, gone, b] = [tempDir(), unplugged(), tempDir()];
      const { asked, read } = scripted(["1", "x", "2"]);
      assert.equal(
        chooseRoot([a, gone, b], { choose: read, isFolder }).root,
        b,
      );
      assert.equal(asked.length, 3);
      assert.match(asked[0], says("Which WIP root holds the project? [0] "));
    },
  );
  test(
    "without a keyboard takes the default with a warning, and a dry run asks nothing",
    LIMIT,
    () => {
      const a = tempDir();
      const { lines } = chooseRoot([a], {
        choose: () => ({ keyboard: false }),
        isFolder,
      });
      assert.deepEqual(lines, [WARNING.shown(WARNING.wipRootByDefault(0, a))]);
      const dry = chooseRoot([a], {
        choose: () => assert.fail("asked"),
        isFolder,
        dryRun: true,
      });
      assert.deepEqual(dry, { root: a, lines: [RESULT.wouldUseWipRoot(0, a)] });
    },
  );
  test("refuses no roots, and roots that are all unplugged", LIMIT, () => {
    assert.throws(
      () => chooseRoot([], { choose: () => assert.fail("asked"), isFolder }),
      says(ERROR.noWipRoot),
    );
    assert.throws(
      () =>
        chooseRoot([unplugged()], {
          choose: () => assert.fail("asked"),
          isFolder,
        }),
      says("No WIP root is plugged in"),
    );
  });
});

describe("runNew", () => {
  test(
    "copies the project's packages after the template, and a dry run doesn't",
    LIMIT,
    () => {
      for (const dryRun of [false, true]) {
        const copied = [];
        const { plan } = runNew({
          ...tempSettings(),
          version: STANDARD.version,
          slug: DERIVED.slug,
          root: tempDir(),
          dryRun,
          templateDir: fakeTemplate(),
          fontDir: fakeFonts(),
          skillsDir: fakeSkills(),
          now: NOW,
          packages: ({ projectPath }) => copied.push(projectPath),
        });
        assert.deepEqual(copied, dryRun ? [] : [plan.projectPath]);
      }
    },
  );
  test(
    "--demo stops with the manual command when the project has no FFmpeg",
    LIMIT,
    () => {
      assert.throws(
        () =>
          runNew({
            ...tempSettings(),
            version: STANDARD.version,
            ...DEMO,
            root: tempDir(),
            dryRun: false,
            templateDir: demoTemplate(),
            fontDir: fakeFonts(),
            skillsDir: fakeSkills(),
            packages: () => {},
          }),
        (error) =>
          error instanceof AceWeaverError &&
          /npm ci --no-bin-links/.test(error.message),
      );
    },
  );
  test(
    "creates the folder set, a template copy without node_modules or symlinks, and project.json",
    LIMIT,
    () => {
      const root = tempDir();
      const templateDir = fakeTemplate();
      fs.mkdirSync(
        path.join(root, `${SECOND.index}-${STANDARD.date}-${DERIVED.slug}`),
      );
      const { plan } = runNew({
        ...tempSettings(),
        version: STANDARD.version,
        slug: DERIVED.slug,
        root,
        dryRun: false,
        templateDir,
        fontDir: fakeFonts(),
        skillsDir: fakeSkills(),
        now: NOW,
      });
      assert.equal(
        plan.folderName,
        `${SECOND.index + 1}-${STANDARD.date}-${DERIVED.slug}`,
      );
      assert.deepEqual(tree(plan.projectPath), [
        ".claude/",
        ".claude/skills/",
        `.claude/skills/${FAKE_TEMPLATE.skill}/`,
        `.claude/skills/${FAKE_TEMPLATE.skill}/SKILL.md`,
        "public/",
        "public/audio/",
        "public/audio/recipe/",
        "public/backgrounds/",
        "public/backgrounds/recipe/",
        "public/clips/",
        "public/fonts/",
        "public/fonts/space-grotesk/",
        "public/fonts/space-grotesk/OFL.txt",
        "public/fonts/space-grotesk/SpaceGrotesk[wght].ttf",
        "public/monogram.svg",
        "public/project.json",
        "public/scenes/",
        "raw/",
        "remotion/",
        "remotion/package.json",
        "remotion/src/",
        "remotion/src/Root.tsx",
        "render/",
        "resolve/",
      ]);
      assert.equal(
        fs.readFileSync(
          path.join(plan.projectPath, "public", "project.json"),
          "utf8",
        ),
        `{\n  "index": ${SECOND.index + 1},\n  "date": "${STANDARD.date}",\n  "sport": "${STANDARD.sport}",\n  "venue": "${STANDARD.venue}",\n  "session_type": "${STANDARD.sessionType}",\n  "fps": ${STANDARD.fps},\n  "sign_off_text": "${STANDARD.signOffText}",\n  "extra_shot_types": [],\n  "ace_weaver": {\n    "created_with": "${STANDARD.version}",\n    "updated_with": "${STANDARD.version}"\n  }\n}\n`,
      );
    },
  );
  test("copies the given monogram, and keeps one already there", LIMIT, () => {
    const monogramFile = path.join(tempDir(), SCRATCH.monogram);
    fs.writeFileSync(monogramFile, CONTENT.standard);
    const request = {
      ...tempSettings(),
      slug: DERIVED.slug,
      root: tempDir(),
      index: String(STANDARD.index),
      date: STANDARD.date,
      dryRun: false,
      templateDir: fakeTemplate(),
      fontDir: fakeFonts(),
      skillsDir: fakeSkills(),
      monogramFile,
      now: NOW,
    };
    const { plan } = runNew(request);
    const copy = path.join(plan.projectPath, "public", "monogram.svg");
    assert.equal(fs.readFileSync(copy, "utf8"), CONTENT.standard);
    fs.writeFileSync(copy, CONTENT.second);
    runNew(request);
    assert.equal(fs.readFileSync(copy, "utf8"), CONTENT.second);
  });
  test(
    "a reused project keeps its audio recipe folder and gains the background one",
    LIMIT,
    () => {
      const root = tempDir();
      const project = path.join(root, DERIVED.folderName);
      const audioRecipe = path.join(project, "public", "audio", "recipe");
      const backgroundRecipe = path.join(
        project,
        "public",
        "backgrounds",
        "recipe",
      );
      fs.mkdirSync(audioRecipe, { recursive: true });
      const { lines } = runNew({
        ...tempSettings(),
        version: STANDARD.version,
        slug: DERIVED.slug,
        root,
        index: String(STANDARD.index),
        date: STANDARD.date,
        dryRun: true,
        templateDir: fakeTemplate(),
        fontDir: fakeFonts(),
        skillsDir: fakeSkills(),
        now: NOW,
      });
      assert.ok(lines.includes(RESULT.stepKept(true, `${audioRecipe}/`)));
      assert.ok(
        lines.includes(RESULT.stepCreated(true, `${backgroundRecipe}/`)),
      );
    },
  );
  test(
    "a reused project keeps every file it holds and gains only what is missing",
    LIMIT,
    () => {
      const root = tempDir();
      const templateDir = fakeTemplate();
      const project = path.join(root, DERIVED.folderName);
      fs.mkdirSync(path.join(project, "remotion", "src"), { recursive: true });
      fs.mkdirSync(path.join(project, "public", "scenes"), { recursive: true });
      fs.writeFileSync(path.join(project, FILES.raw), CONTENT.second);
      fs.writeFileSync(
        path.join(project, "remotion", "src", "Root.tsx"),
        CONTENT.second,
      );
      fs.writeFileSync(
        path.join(project, "public", "project.json"),
        `{"fps": ${SECOND.fps}}\n`,
      );
      fs.mkdirSync(path.join(project, "public", "fonts", "space-grotesk"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(project, "public", "fonts", "space-grotesk", "OFL.txt"),
        CONTENT.second,
      );
      const { plan } = runNew({
        ...tempSettings(),
        version: STANDARD.version,
        slug: DERIVED.slug,
        root,
        index: String(STANDARD.index),
        date: STANDARD.date,
        dryRun: false,
        templateDir,
        fontDir: fakeFonts(),
        skillsDir: fakeSkills(),
        now: NOW,
      });
      assert.equal(plan.reuse, true);
      assert.equal(
        fs.readFileSync(path.join(project, FILES.raw), "utf8"),
        CONTENT.second,
      );
      assert.equal(
        fs.readFileSync(
          path.join(project, "remotion", "src", "Root.tsx"),
          "utf8",
        ),
        CONTENT.second,
      );
      assert.equal(
        fs.readFileSync(path.join(project, "public", "project.json"), "utf8"),
        `{"fps": ${SECOND.fps}}\n`,
      );
      assert.ok(fs.existsSync(path.join(project, "remotion", "package.json")));
      assert.ok(
        fs.statSync(path.join(project, "public", "audio")).isDirectory(),
      );
      assert.equal(
        fs.readFileSync(
          path.join(project, "public", "fonts", "space-grotesk", "OFL.txt"),
          "utf8",
        ),
        CONTENT.second,
      );
      assert.ok(
        fs.existsSync(
          path.join(
            project,
            "public",
            "fonts",
            "space-grotesk",
            "SpaceGrotesk[wght].ttf",
          ),
        ),
      );
    },
  );
  test(
    "without a slug, builds it from the wizard's answers and offers a new venue to its list",
    LIMIT,
    () => {
      const root = tempDir();
      const lists = tempSettings();
      const sports = Object.keys(LISTS.shotTypes.sports);
      const answers = [
        String(sports.indexOf(STANDARD.sport)),
        String(LISTS.venues.length),
        UNLISTED.twoWordVenue,
        String(LISTS.sessionTypes.indexOf(STANDARD.sessionType)),
      ];

      // The keyboard runs out after the answers, so a wrong question stops the
      // run.
      const choose = () =>
        answers.length > 0
          ? { answer: answers.shift(), keyboard: true }
          : { answer: undefined, keyboard: false };
      const { plan, lines } = runNew({
        ...lists,
        root,
        dryRun: false,
        templateDir: fakeTemplate(),
        fontDir: fakeFonts(),
        skillsDir: fakeSkills(),
        now: NOW,
        choose,
        ask: () => ({ yes: true, keyboard: true }),
      });
      const slug = `${STANDARD.sport}-${UNLISTED.twoWordVenue}-${STANDARD.sessionType}`;
      assert.equal(
        plan.folderName,
        `${STANDARD.index}-${STANDARD.date}-${slug}`,
      );
      const projectFile = path.join(plan.projectPath, "public", "project.json");
      const written = JSON.parse(fs.readFileSync(projectFile, "utf8"));
      assert.equal(written.venue, UNLISTED.twoWordVenue);
      assert.ok(
        settingsIn(lists.settingsFile).venues.includes(UNLISTED.twoWordVenue),
      );
      assert.ok(
        lines.some((line) =>
          line.startsWith(`Added \`${UNLISTED.twoWordVenue}\``),
        ),
      );
      assert.deepEqual(answers, []);
    },
  );
  test("a dry run changes nothing", LIMIT, () => {
    const root = tempDir();
    const templateDir = fakeTemplate();
    const before = tree(root);
    const { lines } = runNew({
      ...tempSettings(),
      version: STANDARD.version,
      slug: DERIVED.slug,
      root,
      dryRun: true,
      templateDir,
      fontDir: fakeFonts(),
      skillsDir: fakeSkills(),
      now: NOW,
    });
    assert.deepEqual(tree(root), before);
    assert.equal(lines.length, 17);
    assert.ok(lines.every((line) => line.startsWith("Would ")));
  });
  test("a dry run against the real template changes nothing", LIMIT, () => {
    const root = tempDir();
    const result = run(["new", DERIVED.slug, `--root=${root}`, "--dry-run"], {
      templateDir: TEMPLATE_DIR,
    });
    assert.equal(result.status, 0);
    assert.deepEqual(fs.readdirSync(root), []);
    assert.match(result.stdout, says(RESULT.dryRun));
  });
  test("a missing root stops before any change", LIMIT, () => {
    const parent = tempDir();
    assert.throws(
      () =>
        runNew({
          ...tempSettings(),
          version: STANDARD.version,
          slug: DERIVED.slug,
          root: path.join(parent, PATHS.absent),
          dryRun: false,
          templateDir: fakeTemplate(),
          fontDir: fakeFonts(),
          skillsDir: fakeSkills(),
          now: NOW,
        }),
      AceWeaverError,
    );
    assert.deepEqual(fs.readdirSync(parent), []);
  });
  test(
    "a file where the project folder belongs stops before any change",
    LIMIT,
    () => {
      const root = tempDir();
      fs.writeFileSync(path.join(root, DERIVED.folderName), "");
      assert.throws(
        () =>
          runNew({
            ...tempSettings(),
            version: STANDARD.version,
            slug: DERIVED.slug,
            root,
            index: String(STANDARD.index),
            dryRun: false,
            templateDir: fakeTemplate(),
            fontDir: fakeFonts(),
            skillsDir: fakeSkills(),
            now: NOW,
          }),
        AceWeaverError,
      );
      assert.deepEqual(fs.readdirSync(root), [DERIVED.folderName]);
    },
  );
});

describe("chooseSlugParts", () => {
  const lists = {
    sports: Object.keys(LISTS.shotTypes.sports),
    venues: LISTS.venues,
    sessionTypes: LISTS.sessionTypes,
  };
  const at = (values, value) => String(values.indexOf(value));

  // Answers Given in Order, Then No Keyboard
  const scripted = (answers) => {
    const asked = [];

    return {
      asked,
      choose: (question) => (
        asked.push(question),
        answers.length > 0
          ? { answer: answers.shift(), keyboard: true }
          : { answer: undefined, keyboard: false }
      ),
    };
  };
  test(
    "takes each part by its number, and lists the new-value choice last",
    LIMIT,
    () => {
      const { asked, choose } = scripted([
        at(lists.sports, STANDARD.sport),
        at(lists.venues, STANDARD.venue),
        at(lists.sessionTypes, STANDARD.sessionType),
      ]);
      assert.deepEqual(chooseSlugParts(lists, { choose }), {
        sport: STANDARD.sport,
        venue: STANDARD.venue,
        sessionType: STANDARD.sessionType,
      });
      assert.equal(asked.length, 3);
      assert.match(asked[0], says(`Known Sports:\n  0) ${lists.sports[0]}\n`));
      assert.match(
        asked[0],
        says(
          `${QUESTION.typeANewValue(lists.sports.length, "sport")}\nWhich sport? [0] `,
        ),
      );
      assert.match(asked[2], /Which session type\? \[0\] $/);
    },
  );
  test("Enter takes number 0, the default", LIMIT, () => {
    const { choose } = scripted(["", "", ""]);
    assert.deepEqual(chooseSlugParts(lists, { choose }), {
      sport: lists.sports[0],
      venue: lists.venues[0],
      sessionType: lists.sessionTypes[0],
    });
  });
  test(
    "the last number asks for a new value, typed in kebab-case",
    LIMIT,
    () => {
      const { asked, choose } = scripted([
        String(lists.sports.length),
        UNLISTED.sport,
        String(lists.venues.length),
        UNLISTED.twoWordVenue,
        String(lists.sessionTypes.length),
        UNLISTED.sessionType,
      ]);
      assert.deepEqual(chooseSlugParts(lists, { choose }), {
        sport: UNLISTED.sport,
        venue: UNLISTED.twoWordVenue,
        sessionType: UNLISTED.sessionType,
      });
      assert.equal(asked[1], QUESTION.newValue("sport"));
    },
  );
  test(
    "asks again after an answer that isn't a listed number, or a new value that isn't kebab-case",
    LIMIT,
    () => {
      const answers = [
        ...KEPT.badWizardAnswers,
        String(lists.sports.length),
        KEPT.notKebabValue,
        at(lists.sports, STANDARD.sport),
      ];
      const { asked, choose } = scripted(answers);
      const sport = {
        venue: STANDARD.venue,
        sessionType: STANDARD.sessionType,
      };
      assert.equal(
        chooseSlugParts(lists, { choose, ...sport }).sport,
        STANDARD.sport,
      );
      assert.equal(asked.length, KEPT.badWizardAnswers.length + 3);
      assert.match(
        asked[1],
        says(
          RESULT.chooseANumber(lists.sports.length, KEPT.badWizardAnswers[0]),
        ),
      );
      assert.match(
        asked.at(-1),
        says(`must be lowercase kebab-case, not \`${KEPT.notKebabValue}\``),
      );
    },
  );
  test("a part given as a flag isn't asked", LIMIT, () => {
    const given = {
      sport: SECOND.sport,
      venue: SECOND.venue,
      sessionType: STANDARD.sessionType,
    };
    assert.deepEqual(
      chooseSlugParts(lists, { choose: () => assert.fail("asked"), ...given }),
      given,
    );
  });
  test(
    "without a keyboard stops with the slug help, naming every list",
    LIMIT,
    () => {
      assert.throws(
        () => chooseSlugParts(lists, { choose: () => ({ keyboard: false }) }),
        (error) =>
          error instanceof UsageError &&
          /needs a slug, such as .*, or a keyboard to choose one\.\nA slug is <sport>-<venue>-<session-type>/.test(
            error.message,
          ),
      );
    },
  );
});
