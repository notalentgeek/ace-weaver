// Tests for `controllers/check.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_check.mjs`

import {
  check,
  cleanProject,
  editTimeline,
  escape,
  FIXTURE_TIMELINE,
  LIMIT,
  passes,
  PROJECT_TEST,
  readSettings,
  SETTINGS,
  tempDir,
  tempSettings,
  timelineClips,
} from "../test-helpers/tools.mjs";
import {
  CLIPS,
  FILES,
  IMAGES,
  KEPT,
  LISTS,
  SCRATCH,
  SECOND,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { clipShotTypeFindings } from "../../controllers/check.mjs";
import {
  DELIVERABLE_CEILING_SECONDS,
  DELIVERABLE_WARNING_SECONDS,
  MIN_FPS,
} from "../../values.mjs";
import { describe, test } from "node:test";
import { FIX, PROBLEM, says, WARNING } from "../test-helpers/wording.mjs";
import { gifBytes, pngBytes } from "../test-helpers/images.mjs";
import { lastFrameName } from "../../core/clip_name.mjs";
import {
  MONOGRAM,
  PROJECT_TESTS_DIR,
  SIGN_OFF_FONT,
} from "../../project_paths.mjs";
import { planFix } from "../../controllers/fix.mjs";
import { runRename } from "../../controllers/rename.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// The fixture scene file doesn't use this clip number.
const NEXT_CLIP = timelineClips(FIXTURE_TIMELINE).length + 1;
const UNUSED_CLIP = CLIPS.second.replace(/^\d+/, NEXT_CLIP);

function editSettings(project, edit) {
  return fs.writeFileSync(
    path.join(project, "public", "project.json"),
    `${JSON.stringify({ ...readSettings(project), ...edit }, null, 2)}\n`,
  );
}

const levels = (findings) => findings.map((f) => f.level);

function testSummary(tests, failed) {
  return `# tests ${tests}\n# pass ${tests - failed}\n# fail ${failed}\n`;
}

describe("runCheck", () => {
  test("a clean project has no finding", LIMIT, () => {
    assert.deepEqual(check(cleanProject()), []);
  });
  test(
    "a project.json that isn't JSON is one error, and no later group runs",
    LIMIT,
    () => {
      const project = cleanProject();
      fs.writeFileSync(path.join(project, "public", "project.json"), "{");
      const findings = check(project, {
        typeCheck: () => assert.fail("type-checked"),
      });
      assert.deepEqual(
        findings.map((f) => [f.level, f.place]),
        [["error", "project.json"]],
      );
    },
  );
  test("a project.json lacking a key names the key", LIMIT, () => {
    const project = cleanProject();
    const { fps: _fps, ...rest } = readSettings(project);
    fs.writeFileSync(
      path.join(project, "public", "project.json"),
      JSON.stringify(rest),
    );
    const [only] = check(project);
    assert.equal(only.level, "error");
    assert.match(only.problem, says(PROBLEM.keysMissing(["fps"])));
  });
  test(
    "an impossible date is a warning, and a frame rate below the floor an error",
    LIMIT,
    () => {
      const project = cleanProject();
      editSettings(project, {
        date: KEPT.impossibleDates[0],
        fps: MIN_FPS - 1,
      });
      const findings = check(project);
      assert.deepEqual(levels(findings), ["warning", "error"]);
      assert.match(findings[0].problem, says(PROBLEM.badDateLine));
      assert.match(findings[1].problem, says(PROBLEM.badFpsLine));
    },
  );
  test(
    "a venue no list holds is a warning that points at ace-weaver fix",
    LIMIT,
    () => {
      const project = cleanProject();

      // The venue is changed everywhere, so only the list is missing it.
      const lists = tempSettings({
        venues: LISTS.venues.filter((v) => v !== STANDARD.venue),
      });
      const findings = check(project, lists);
      assert.deepEqual(
        findings.map((f) => [f.level, f.fix]),
        [["warning", FIX.runFixToOffer]],
      );
      assert.match(
        findings[0].problem,
        new RegExp(`venue \`${escape(STANDARD.venue)}\`, which no list holds`),
      );
    },
  );
  test(
    "a sport changed by hand gives one warning per name ace-weaver fix would change",
    LIMIT,
    () => {
      const project = cleanProject();
      editSettings(project, { sport: SECOND.sport });
      const names = check(project).filter((f) => f.fix === FIX.runFix);
      const changes = planFix(project);
      assert.deepEqual(
        names.map((f) => f.place),
        changes.map((c) => c.place),
      );
      assert.ok(names.every((f) => f.level === "warning"));
    },
  );
});

describe("runCheck clips", () => {
  const clipFinding = (project, name) =>
    check(project).filter((f) => f.place === `public/clips/${name}`);

  test("a clip name that doesn't parse is a warning", LIMIT, () => {
    const project = cleanProject();
    const [number, , ...rest] = CLIPS.standard.split("-");
    const name = `${number}0-${rest.join("-")}`;
    fs.writeFileSync(path.join(project, "public", "clips", name), "");
    fs.writeFileSync(
      path.join(project, "public", "clips", lastFrameName(name)),
      "",
    );
    assert.deepEqual(levels(clipFinding(project, name)), [
      "warning",
      "warning",
    ]);
    assert.match(
      clipFinding(project, name)[0].problem,
      says(PROBLEM.unknownLayout),
    );
  });
  test("two clips with one number are a warning on the second", LIMIT, () => {
    const project = cleanProject();
    const [first] = timelineClips(FIXTURE_TIMELINE)
      .map((p) => path.basename(p))
      .sort(new Intl.Collator(undefined, { numeric: true }).compare);
    const shot = LISTS.shotTypes.universal.at(-1);
    const twin = `${first.split("-")[0]}-1-mc-fill-${shot}-${shot}.mp4`;
    fs.writeFileSync(path.join(project, "public", "clips", twin), "");
    fs.writeFileSync(
      path.join(project, "public", "clips", lastFrameName(twin)),
      "",
    );
    const found = check(project).filter((f) =>
      f.problem.includes(PROBLEM.repeatedNumber(first.split("-")[0], twin)),
    );
    assert.deepEqual(levels(found), ["warning"]);
  });
  test(
    "a clip with no -last.png is a warning, because ace-weaver render makes it",
    LIMIT,
    () => {
      const project = cleanProject();
      const clipPath = timelineClips(FIXTURE_TIMELINE)[0];
      fs.rmSync(
        path.join(
          project,
          "public",
          "clips",
          lastFrameName(path.basename(clipPath)),
        ),
      );
      assert.deepEqual(
        check(project).map((f) => [f.level, f.place, f.fix]),
        [["warning", `public/${clipPath}`, FIX.extractLastFrame]],
      );
    },
  );
  test("a file that isn't a video or an image is a warning", LIMIT, () => {
    const project = cleanProject();
    fs.writeFileSync(path.join(project, "public", "clips", FILES.notVideo), "");
    assert.deepEqual(
      clipFinding(project, FILES.notVideo).map((f) => f.problem),
      [PROBLEM.notAClip],
    );
  });
  test(
    "image clips need no -last.png, and a still needs its seconds",
    LIMIT,
    () => {
      const project = cleanProject();
      const clips = path.join(project, "public", "clips");
      const { animated, noDuration, still } = IMAGES.checkedClips;
      fs.writeFileSync(path.join(clips, still), pngBytes());
      fs.writeFileSync(path.join(clips, animated), gifBytes(IMAGES.delays.gif));
      const problems = (name) =>
        clipFinding(project, name).map((f) => f.problem);
      assert.deepEqual(problems(still), [PROBLEM.unusedClip]);
      assert.deepEqual(problems(animated), [PROBLEM.unusedClip]);
      fs.renameSync(path.join(clips, still), path.join(clips, noDuration));
      assert.deepEqual(problems(noDuration), [
        PROBLEM.noDuration("PNG", still),
        PROBLEM.unusedClip,
      ]);
    },
  );
  test(
    "an unreadable image no scene uses is a warning, and the check goes on",
    LIMIT,
    () => {
      const project = cleanProject();
      const name = IMAGES.checkedClips.animated;
      fs.writeFileSync(path.join(project, "public", "clips", name), "");
      const found = clipFinding(project, name);
      assert.deepEqual(
        found.map((f) => [f.level, f.problem, f.fix]),
        [
          ["warning", PROBLEM.unreadableImage("GIF"), FIX.exportImageAgain],
          ["warning", PROBLEM.unusedClip, FIX.addOrMoveOut],
        ],
      );
    },
  );
  test(
    "an image a scene uses that can't be measured is an error",
    LIMIT,
    () => {
      const project = cleanProject();
      const name = IMAGES.checkedClips.animated;
      fs.writeFileSync(path.join(project, "public", "clips", name), "");
      editTimeline(project, (t) => {
        t.scenes[0].tiles[0].clip_path = `clips/${name}`;
      });
      const errors = clipFinding(project, name).filter(
        (f) => f.level === "error",
      );
      assert.deepEqual(
        errors.map((f) => f.fix),
        [FIX.exportOrRename],
      );
      assert.match(errors[0].problem, /^can't be measured: /);
    },
  );
  test(
    "a shot type of another sport is a warning that names the shot type whole",
    LIMIT,
    () => {
      const project = cleanProject();
      const foreign = Object.values(LISTS.shotTypes.sports)
        .flat()
        .find(
          (t) =>
            t.includes("-") &&
            !LISTS.shotTypes.sports[STANDARD.sport].includes(t),
        );
      const name = `${NEXT_CLIP}-1-mc-fill-${foreign}.mp4`;
      fs.writeFileSync(path.join(project, "public", "clips", name), "");
      fs.writeFileSync(
        path.join(project, "public", "clips", lastFrameName(name)),
        "",
      );
      const shot = clipFinding(project, name).find((f) =>
        f.problem.includes("doesn't list"),
      );
      assert.equal(
        shot.problem,
        PROBLEM.unlistedShotTypes([foreign], STANDARD.sport),
      );
    },
  );
  test(
    "ace-weaver rename warns in the same words ace-weaver check uses",
    LIMIT,
    () => {
      const project = cleanProject();
      const lacking = LISTS.shotTypes.sports[STANDARD.sport].find(
        (t) =>
          t.includes("-") && !LISTS.shotTypes.sports[SECOND.sport].includes(t),
      );
      const name = `${NEXT_CLIP}-1-mc-fill-${lacking}.mp4`;
      fs.writeFileSync(path.join(project, "public", "clips", name), "");
      fs.writeFileSync(
        path.join(project, "public", "clips", lastFrameName(name)),
        "",
      );
      const { lines } = runRename({
        projectPath: project,
        parts: { sport: SECOND.sport },
        dryRun: true,
        ...tempSettings(),
        ask: () => assert.fail("asked"),
      });
      editSettings(project, { sport: SECOND.sport });
      const found = check(project).find(
        (f) => f.place === `public/clips/${name}` && f.level === "warning",
      );
      assert.ok(
        lines.includes(
          WARNING.shown(WARNING.fromFinding(found.place, found.problem)),
        ),
      );
    },
  );
});

/** Stand in for a measurer that fails, such as on a clip FFprobe can't read. */
function cantMeasure() {
  throw new Error(SCRATCH.reason);
}

describe("runCheck scene files", () => {
  test("a project with no scene file is an error", LIMIT, () => {
    const project = cleanProject();
    fs.rmSync(path.join(project, "public", "scenes"), { recursive: true });
    fs.mkdirSync(path.join(project, "public", "scenes"));
    const errors = check(project).filter((f) => f.level === "error");
    assert.deepEqual(
      errors.map((f) => [f.place, f.problem, f.fix]),
      [["public/scenes/", PROBLEM.noSceneFile, FIX.runScenes]],
    );
  });
  test("an fps key is a warning and nothing else", LIMIT, () => {
    const project = cleanProject();
    editTimeline(project, (t) => {
      t.fps = STANDARD.fps;
    });
    assert.deepEqual(
      check(project).map((f) => [f.level, f.place]),
      [["warning", "public/scenes/scenes.json"]],
    );
  });
  test(
    "a scene file the schema rejects is an error naming the bad key",
    LIMIT,
    () => {
      const project = cleanProject();
      editTimeline(project, (t) => {
        delete t.bed;
      });
      const errors = check(project).filter(
        (f) => f.place === "public/scenes/scenes.json",
      );
      assert.ok(errors.length > 0 && errors.every((f) => f.level === "error"));
      assert.ok(errors.some((f) => /bed/.test(f.problem)));
    },
  );
  test(
    "a missing clip and a missing bed are errors, as the render's own check finds them",
    LIMIT,
    () => {
      const project = cleanProject();
      const clipPath = timelineClips(FIXTURE_TIMELINE)[0];
      fs.rmSync(path.join(project, "public", clipPath));
      fs.rmSync(path.join(project, "public", FIXTURE_TIMELINE.bed));
      const errors = check(project).filter((f) => f.level === "error");
      assert.deepEqual(
        errors.map((f) => [f.place, f.problem]),
        [
          [`public/${clipPath}`, PROBLEM.clipMissing],
          [
            `public/${FIXTURE_TIMELINE.bed}`,
            PROBLEM.missingWithFallback(PROBLEM.playsSilence),
          ],
        ],
      );
    },
  );
  test(
    "a scene shorter than its longest clip is a warning only when the clips can't be measured, because a render widens it",
    LIMIT,
    () => {
      const project = cleanProject();
      editTimeline(project, (t) => {
        t.scenes[0].tiles[0].clip_frames += 1;
      });
      assert.deepEqual(check(project), []);
      const [first, second] = check(project, { measure: cantMeasure });
      assert.deepEqual(
        [first.level, first.fix, second.level],
        ["warning", FIX.measureClips, "warning"],
      );
      assert.match(second.problem, /^has \d+ frames in scene 1, shorter than/);
    },
  );
  test(
    "over the ceiling and inside the warning band are warnings, because a render still runs",
    LIMIT,
    () => {
      const stored = (seconds) => {
        const project = cleanProject();
        editTimeline(project, (t) => {
          t.total_frames = seconds * STANDARD.fps;
        });

        return check(project, { measure: cantMeasure }).map((f) => f.fix);
      };
      assert.deepEqual(stored(DELIVERABLE_CEILING_SECONDS + 1), [
        FIX.measureClips,
        FIX.split,
      ]);
      assert.deepEqual(stored(DELIVERABLE_WARNING_SECONDS + 1), [
        FIX.measureClips,
        FIX.shortenOrSplit,
      ]);
      assert.deepEqual(stored(DELIVERABLE_WARNING_SECONDS), [FIX.measureClips]);
    },
  );
  test(
    "the lengths come from the clips measured at the current rate, not from counts stored at an older one",
    LIMIT,
    () => {
      const project = cleanProject();
      const file = path.join(project, "public", "project.json");
      const settings = JSON.parse(fs.readFileSync(file, "utf8"));
      const fps = settings.fps * 2;
      fs.writeFileSync(file, JSON.stringify({ ...settings, fps }));
      const longClip = () => (DELIVERABLE_CEILING_SECONDS + 1) * fps;
      assert.deepEqual(
        check(project, { measure: longClip }).map((f) => f.fix),
        [FIX.split],
      );
      assert.deepEqual(
        check(project, { measure: cantMeasure }).map((f) => f.fix),
        [FIX.measureClips],
      );
    },
  );
  test(
    "a clip no scene file uses is a warning, but only once a scene file exists",
    LIMIT,
    () => {
      const project = cleanProject();
      fs.writeFileSync(path.join(project, "public", "clips", UNUSED_CLIP), "");
      fs.writeFileSync(
        path.join(project, "public", "clips", lastFrameName(UNUSED_CLIP)),
        "",
      );
      assert.deepEqual(
        check(project).map((f) => [f.level, f.problem]),
        [["warning", PROBLEM.unusedClip]],
      );
      fs.rmSync(path.join(project, "public", "scenes", "scenes.json"));
      assert.ok(!check(project).some((f) => f.problem === PROBLEM.unusedClip));
    },
  );
});

describe("runCheck remotion", () => {
  test("a missing sign-off font or monogram is an error", LIMIT, () => {
    for (const file of [SIGN_OFF_FONT, MONOGRAM]) {
      const project = cleanProject();
      fs.rmSync(path.join(project, "public", file));
      assert.deepEqual(
        check(project).map((f) => [f.level, f.place]),
        [["error", `public/${file}`]],
      );
    }
  });
  test(
    "missing packages are an error, and the type check doesn't run",
    LIMIT,
    () => {
      const project = cleanProject();
      fs.rmSync(path.join(project, "remotion", "node_modules"), {
        recursive: true,
      });
      const findings = check(project, {
        typeCheck: () => assert.fail("type-checked"),
        runTests: () => assert.fail("tested"),
      });
      assert.deepEqual(
        findings.map((f) => [f.level, f.fix]),
        [
          ["warning", FIX.measureClips],
          ["error", FIX.installPackages],
        ],
      );
    },
  );
  test(
    "missing packages with a lock file are a warning, because the render copies them in",
    LIMIT,
    () => {
      const project = cleanProject();
      fs.rmSync(path.join(project, "remotion", "node_modules"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(project, "remotion", "package-lock.json"),
        "{}",
      );
      const findings = check(project, {
        typeCheck: () => assert.fail("type-checked"),
        runTests: () => assert.fail("tested"),
      });
      assert.deepEqual(
        findings.map((f) => [f.level, f.problem, f.fix]),
        [
          ["warning", PROBLEM.lengthsWithoutPackages, FIX.measureClips],
          ["warning", PROBLEM.packagesComeBack, FIX.installForTypeCheck],
        ],
      );
    },
  );
  test(
    "runs every test_*.mjs file in remotion/tests/ inside remotion/",
    LIMIT,
    () => {
      const project = cleanProject();
      const name = SCRATCH.secondTestName;
      const second = PROJECT_TEST.replace("project_kit", name);
      fs.writeFileSync(path.join(project, PROJECT_TESTS_DIR, second), "");
      fs.writeFileSync(
        path.join(project, PROJECT_TESTS_DIR, FILES.notVideo),
        "",
      );
      const calls = [];
      check(project, {
        runTests: (folder, files) => {
          calls.push([folder, files]);

          return passes();
        },
      });
      assert.deepEqual(calls, [
        [path.join(project, "remotion"), [PROJECT_TEST, second]],
      ]);
    },
  );
  test(
    "a failing project test is one warning with the counts and the command",
    LIMIT,
    () => {
      const findings = check(cleanProject(), {
        runTests: () => ({ status: 1, output: testSummary(CLIPS.frames, 2) }),
      });
      assert.deepEqual(
        findings.map((f) => [f.level, f.place, f.problem, f.fix]),
        [
          [
            "warning",
            `${PROJECT_TESTS_DIR}/`,
            PROBLEM.projectTestsFailed(2, CLIPS.frames),
            FIX.runTests(`node --test tests/${PROJECT_TEST}`),
          ],
        ],
      );
    },
  );
  test("a test run that ends before any test is still a warning", LIMIT, () => {
    const [only] = check(cleanProject(), {
      runTests: () => ({ status: 1, output: "" }),
    });
    assert.equal(only.level, "warning");
    assert.equal(only.problem, PROBLEM.projectTestsDidntRun(1));
  });
  test("a project with no test file gets a warning", LIMIT, () => {
    const project = cleanProject();
    fs.rmSync(path.join(project, PROJECT_TESTS_DIR), { recursive: true });
    assert.deepEqual(
      check(project, { runTests: () => assert.fail("tested") }).map((f) => [
        f.level,
        f.place,
      ]),
      [["warning", `${PROJECT_TESTS_DIR}/`]],
    );
  });
  test(
    "each type error line is one warning, because Remotion bundles without type-checking",
    LIMIT,
    () => {
      const lines = KEPT.typeErrorLines;
      const findings = check(cleanProject(), {
        typeCheck: () => ({ status: 2, output: `${lines.join("\n")}\n` }),
      });
      assert.deepEqual(
        findings.map((f) => [f.level, f.problem]),
        lines.map((line) => ["warning", PROBLEM.typeError(line)]),
      );
    },
  );
});

describe("clipShotTypeFindings", () => {
  test(
    "warns about each clip with a word the sport lacks, and nothing without clips",
    LIMIT,
    () => {
      const project = cleanProject();
      const settings = { ...SETTINGS, sport: SECOND.sport };
      const lacking = LISTS.shotTypes.sports[STANDARD.sport].find(
        (t) => !LISTS.shotTypes.sports[SECOND.sport].includes(t),
      );
      fs.writeFileSync(
        path.join(project, "public", "clips", `9-1-mc-fill-${lacking}.mp4`),
        "",
      );
      const readWith = [
        ...LISTS.shotTypes.sports[STANDARD.sport],
        ...LISTS.shotTypes.universal,
      ];
      const catalog = LISTS.shotTypes;
      const found = clipShotTypeFindings(project, readWith, settings, catalog);
      assert.deepEqual(
        found.map((f) => f.place),
        [`public/clips/9-1-mc-fill-${lacking}.mp4`],
      );
      assert.deepEqual(
        clipShotTypeFindings(tempDir(), readWith, settings, catalog),
        [],
      );
    },
  );
});
