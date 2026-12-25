// Tests for `core/project_name.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/core/test_project_name.mjs`

import { AceWeaverError, UsageError } from "../../errors.mjs";
import {
  compIdFor,
  describeStep,
  folderNameFor,
  nextIndex,
  planNew,
  projectFolderName,
  projectProblems,
  PUBLIC_PARENTS,
  renderSlug,
  slugHelp,
  splitSlug,
  titleFor,
  unlistedNameParts,
  validateSlug,
} from "../../core/project_name.mjs";
import {
  compIdOf,
  escape,
  LIMIT,
  pascal,
  SETTINGS,
  upper,
} from "../test-helpers/tools.mjs";
import {
  DERIVED,
  KEPT,
  LISTS,
  PATHS,
  SECOND,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import { parseDate } from "../../core/command_line.mjs";
import { PROJECT_KEYS } from "../../project_paths.mjs";
import assert from "node:assert/strict";
import path from "node:path";

describe("validateSlug", () => {
  test(
    "accepts activity, location, and session type in kebab-case",
    LIMIT,
    () => {
      assert.equal(validateSlug(DERIVED.slug), DERIVED.slug);
      assert.equal(validateSlug(KEPT.nonRacketSlug), KEPT.nonRacketSlug);
    },
  );
  test(
    "refuses a slug that starts with an index or a date, naming the flags",
    LIMIT,
    () => {
      for (const slug of [
        `${STANDARD.index}-${DERIVED.slug}`,
        `${STANDARD.date}-${DERIVED.slug}`,
      ]) {
        assert.throws(
          () => validateSlug(slug),
          (e) => e instanceof UsageError && /--index/.test(e.message),
        );
      }
    },
  );
  test(
    "refuses fewer than three words, capitals, underscores, and a missing slug",
    LIMIT,
    () => {
      for (const slug of [
        `${STANDARD.sport}-${KEPT.slugWord}`,
        `${pascal(STANDARD.sport)}-${STANDARD.venue}`,
        DERIVED.renderSlug,
        `${STANDARD.sport}--${STANDARD.venue}`,
        `${STANDARD.sport}-${KEPT.slugWord}-`,
      ]) {
        assert.throws(() => validateSlug(slug), UsageError, slug);
      }
      assert.throws(() => validateSlug(undefined), UsageError);
    },
  );
});

describe("nextIndex", () => {
  test("is 1 when the root holds no project folder", LIMIT, () => {
    assert.equal(nextIndex([]), 1);
    assert.equal(
      nextIndex([
        ...KEPT.notProjectFolders,
        `${STANDARD.date}-${DERIVED.slug}`,
      ]),
      1,
    );
  });
  test(
    "is the highest index plus 1, reading padded indexes as numbers",
    LIMIT,
    () => {
      assert.equal(
        nextIndex([
          `0${DERIVED.folderName}`,
          `${SECOND.index}-${STANDARD.date}-${DERIVED.slug}`,
        ]),
        SECOND.index + 1,
      );

      // A one-digit and a two-digit index sort as text in the wrong order.
      const high = KEPT.twoDigitNumber;
      assert.equal(
        nextIndex([
          `${high - 1}-${STANDARD.date}-${DERIVED.slug}`,
          `${high}-${STANDARD.date}-${DERIVED.slug}`,
        ]),
        high + 1,
      );
    },
  );
  test("ignores names that only start with a number", LIMIT, () => {
    assert.equal(
      nextIndex([
        KEPT.notProjectFolders[2],
        `${SECOND.index}-${KEPT.badDateFormats[1]}-${DERIVED.slug}`,
      ]),
      1,
    );
  });
});

describe("PUBLIC_PARENTS", () => {
  test(
    "names each public folder that holds a recipe folder, once",
    LIMIT,
    () => {
      assert.deepEqual(PUBLIC_PARENTS, ["audio", "backgrounds"]);
    },
  );
});

describe("planNew", () => {
  const date = parseDate(STANDARD.date);
  const name = {
    sport: STANDARD.sport,
    venue: STANDARD.venue,
    sessionType: STANDARD.sessionType,
  };
  const base = {
    slug: DERIVED.slug,
    root: PATHS.root,
    date,
    name,
    signOffText: STANDARD.signOffText,
    version: STANDARD.version,
  };

  test(
    "builds <index>-<date>-<slug> from the next sibling index",
    LIMIT,
    () => {
      const plan = planNew({
        ...base,
        index: undefined,
        siblings: [`${SECOND.index}-${STANDARD.date}-${DERIVED.slug}`],
        existing: [],
      });
      assert.equal(
        plan.folderName,
        `${SECOND.index + 1}-${STANDARD.date}-${DERIVED.slug}`,
      );
      assert.equal(plan.reuse, false);
    },
  );
  test("takes the given index over the siblings", LIMIT, () => {
    const plan = planNew({
      ...base,
      index: STANDARD.index,
      siblings: [`${SECOND.index}-${STANDARD.date}-${DERIVED.slug}`],
      existing: [],
    });
    assert.equal(plan.folderName, DERIVED.folderName);
  });
  test(
    "a sibling with the same slug under another index still gets a new folder",
    LIMIT,
    () => {
      const plan = planNew({
        ...base,
        index: undefined,
        siblings: [`${SECOND.index}-${STANDARD.date}-${DERIVED.slug}`],
        existing: [],
      });
      assert.equal(
        plan.folderName,
        `${SECOND.index + 1}-${STANDARD.date}-${DERIVED.slug}`,
      );
      assert.equal(plan.reuse, false);
    },
  );
  test(
    "plans the project folder, four subfolders, public/ with five folders, the template, the Skills, the fonts, the monogram, and project.json in that order",
    LIMIT,
    () => {
      const plan = planNew({
        ...base,
        index: STANDARD.index,
        siblings: [],
        existing: [],
      });
      const p = `${PATHS.root}/${DERIVED.folderName}`;
      assert.deepEqual(
        plan.steps.map((s) => [s.kind, s.target, s.exists]),
        [
          ["folder", p, false],
          ...["public", "raw", "render", "resolve"].map((n) => [
            "folder",
            `${p}/${n}`,
            false,
          ]),
          ...[
            "audio",
            "audio/recipe",
            "backgrounds",
            "backgrounds/recipe",
            "clips",
            "fonts",
            "scenes",
          ].map((n) => ["folder", `${p}/public/${n}`, false]),
          ["template", `${p}/remotion`, false],
          ["skills", `${p}/.claude/skills`, false],
          ["fonts", `${p}/public/fonts`, false],
          ["monogram", `${p}/public/monogram.svg`, false],
          ["project-json", `${p}/public/project.json`, false],
        ],
      );
    },
  );
  test("marks what an existing project folder already holds", LIMIT, () => {
    const name = DERIVED.folderName;
    const plan = planNew({
      ...base,
      index: STANDARD.index,
      siblings: [name],
      existing: [
        "clips",
        "public",
        "public/audio",
        "public/audio/recipe",
        "public/clips",
        "public/project.json",
        "public/scenes",
        "remotion",
      ],
    });
    assert.equal(plan.reuse, true);

    // Key each step by its path inside the project, because `fonts` names two
    // steps and a base name can't tell `public/audio/recipe` from another
    // `recipe`. The project folder itself has an empty path, so the project
    // folder keeps its name as the key.
    const exists = Object.fromEntries(
      plan.steps.map((s) => [
        path.relative(path.join(PATHS.root, name), s.target) || name,
        s.exists,
      ]),
    );
    assert.deepEqual(exists, {
      [name]: true,
      public: true,
      "public/audio": true,
      "public/audio/recipe": true,
      "public/backgrounds": false,
      "public/backgrounds/recipe": false,
      "public/clips": true,
      "public/fonts": false,
      raw: false,
      render: false,
      resolve: false,
      "public/scenes": true,
      remotion: true,
      ".claude/skills": false,
      "public/monogram.svg": false,
      "public/project.json": true,
    });
  });
  test(
    "project.json holds the five name parts, then fps 30, the sign-off text, empty extra shot types, and the version stamp, in that order",
    LIMIT,
    () => {
      const plan = planNew({
        ...base,
        index: STANDARD.index,
        siblings: [],
        existing: [],
      });
      const settings = JSON.parse(plan.steps.at(-1).content);
      assert.deepEqual(settings, {
        index: STANDARD.index,
        date: STANDARD.date,
        sport: STANDARD.sport,
        venue: STANDARD.venue,
        session_type: STANDARD.sessionType,
        fps: STANDARD.fps,
        sign_off_text: STANDARD.signOffText,
        extra_shot_types: [],
        ace_weaver: {
          created_with: STANDARD.version,
          updated_with: STANDARD.version,
        },
      });
      assert.deepEqual(Object.keys(settings), [...PROJECT_KEYS, "ace_weaver"]);
    },
  );
  test(
    "project.json holds the index taken from the siblings, not a missing one",
    LIMIT,
    () => {
      const plan = planNew({
        ...base,
        index: undefined,
        siblings: [`${SECOND.index}-${STANDARD.date}-${DERIVED.slug}`],
        existing: [],
      });
      assert.equal(
        JSON.parse(plan.steps.at(-1).content).index,
        SECOND.index + 1,
      );
    },
  );
});

describe("describeStep", () => {
  const t = PATHS.target;
  const json = `${t}.json`;
  const cases = [
    [
      { kind: "folder", target: t, exists: false },
      false,
      RESULT.stepCreated(false, `${t}/`),
    ],
    [
      { kind: "folder", target: t, exists: false },
      true,
      RESULT.stepCreated(true, `${t}/`),
    ],
    [
      { kind: "folder", target: t, exists: true },
      false,
      RESULT.stepKept(false, `${t}/`),
    ],
    [
      { kind: "folder", target: t, exists: true },
      true,
      RESULT.stepKept(true, `${t}/`),
    ],
    [
      { kind: "template", target: t, exists: false },
      false,
      RESULT.stepTemplate(false, `${t}/`),
    ],
    [
      { kind: "template", target: t, exists: false },
      true,
      RESULT.stepTemplate(true, `${t}/`),
    ],
    [
      { kind: "template", target: t, exists: true },
      false,
      RESULT.stepFilled(false, `${t}/`),
    ],
    [
      { kind: "template", target: t, exists: true },
      true,
      RESULT.stepFilled(true, `${t}/`),
    ],
    [
      { kind: "project-json", target: json, exists: false },
      false,
      RESULT.stepWritten(false, json),
    ],
    [
      { kind: "project-json", target: json, exists: false },
      true,
      RESULT.stepWritten(true, json),
    ],
    [
      { kind: "project-json", target: json, exists: true },
      false,
      RESULT.stepKept(false, json),
    ],
    [
      { kind: "project-json", target: json, exists: true },
      true,
      RESULT.stepKept(true, json),
    ],
  ];
  for (const [step, dryRun, line] of cases) {
    test(
      `prints "${line}" for a ${step.exists ? "present" : "missing"} ${step.kind}${dryRun ? " in a dry run" : ""}`,
      LIMIT,
      () => {
        assert.equal(describeStep(step, dryRun), line);
      },
    );
  }
  test("refuses an unknown step kind", LIMIT, () => {
    assert.throws(() => describeStep({ kind: "other" }, false), AceWeaverError);
  });
});

describe("compIdFor", () => {
  test("builds a PascalCase id from kebab-case", LIMIT, () => {
    assert.equal(
      compIdFor(KEPT.twoWordSport, STANDARD.venue, STANDARD.compactDate),
      compIdOf({ sport: KEPT.twoWordSport }),
    );
  });
});

describe("titleFor", () => {
  test("builds capital titles from kebab-case", LIMIT, () => {
    assert.deepEqual(titleFor(KEPT.twoWordSport, STANDARD.venue), {
      word_a: upper(KEPT.twoWordSport),
      word_b: `@${upper(STANDARD.venue)}`,
    });
  });
});

describe("slugHelp", () => {
  test(
    "gives the pattern, an example from the first value of each list, and every list",
    LIMIT,
    () => {
      const [sport] = Object.keys(LISTS.shotTypes.sports);
      const text = slugHelp({
        sports: Object.keys(LISTS.shotTypes.sports),
        venues: LISTS.venues,
        sessionTypes: LISTS.sessionTypes,
      });
      assert.match(
        text,
        new RegExp(
          `^A slug is <sport>-<venue>-<session-type>, such as ${escape(`${sport}-${LISTS.venues[0]}-${LISTS.sessionTypes[0]}`)}\\.\n`,
        ),
      );
    },
  );
  test(
    "leaves the example out and says none yet when a list is empty",
    LIMIT,
    () => {
      const text = slugHelp({
        sports: [],
        venues: LISTS.venues,
        sessionTypes: LISTS.sessionTypes,
      });
      assert.match(text, /^A slug is <sport>-<venue>-<session-type>\.\n/);
      assert.match(text, /  Sports: +None Yet\n/);
    },
  );
});

describe("splitSlug", () => {
  const lists = {
    sports: Object.keys(LISTS.shotTypes.sports),
    venues: [
      STANDARD.venue,
      SECOND.venue,
      `${SECOND.venue}-${KEPT.venueExtension}`,
    ],
    sessionTypes: LISTS.sessionTypes,
  };
  const split = (slug, extra = {}) => splitSlug({ slug, ...lists, ...extra });
  test(
    "splits on the longest listed venue, whatever the word counts",
    LIMIT,
    () => {
      assert.deepEqual(
        split(`${SECOND.sport}-${SECOND.venue}-${STANDARD.sessionType}`),
        {
          sport: SECOND.sport,
          venue: SECOND.venue,
          sessionType: STANDARD.sessionType,
        },
      );
      assert.deepEqual(
        split(`${STANDARD.sport}-${STANDARD.venue}-${KEPT.oneWordSessionType}`),
        {
          sport: STANDARD.sport,
          venue: STANDARD.venue,
          sessionType: KEPT.oneWordSessionType,
        },
      );
      assert.deepEqual(
        split(
          `${SECOND.sport}-${SECOND.venue}-${KEPT.venueExtension}-${STANDARD.sessionType}`,
        ),
        {
          sport: SECOND.sport,
          venue: `${SECOND.venue}-${KEPT.venueExtension}`,
          sessionType: STANDARD.sessionType,
        },
      );
      assert.deepEqual(
        split(`${KEPT.twoWordSport}-${STANDARD.venue}-${STANDARD.sessionType}`)
          .sport,
        KEPT.twoWordSport,
      );
    },
  );

  // No two of today's sports overlap, so this guards a future pair such as
  // a `table` sport added beside `table-tennis`.
  test(
    "prefers the longer of two overlapping sports, in either order",
    LIMIT,
    () => {
      const pair = [KEPT.firstWordOfTwoWordSport, KEPT.twoWordSport];
      for (const sports of [pair, pair.toReversed()]) {
        const slug = `${KEPT.twoWordSport}-${STANDARD.venue}-${STANDARD.sessionType}`;
        assert.equal(split(slug, { sports }).sport, KEPT.twoWordSport);
      }
    },
  );
  test(
    "refuses a slug that only starts with the letters of a sport",
    LIMIT,
    () => {
      const slug = `${STANDARD.sport}x-${STANDARD.venue}-${STANDARD.sessionType}`;
      assert.throws(
        () => split(slug),
        says(ERROR.noKnownSport(slug, "A slug is")),
      );
    },
  );
  test(
    "--venue or --session-type sets the split for a venue no list holds",
    LIMIT,
    () => {
      const harbor = {
        sport: STANDARD.sport,
        venue: UNLISTED.twoWordVenue,
        sessionType: STANDARD.sessionType,
      };
      assert.deepEqual(
        split(
          `${STANDARD.sport}-${UNLISTED.twoWordVenue}-${STANDARD.sessionType}`,
          { venue: UNLISTED.twoWordVenue },
        ),
        harbor,
      );
      assert.deepEqual(
        split(
          `${STANDARD.sport}-${UNLISTED.twoWordVenue}-${STANDARD.sessionType}`,
          { sessionType: STANDARD.sessionType },
        ),
        harbor,
      );
      assert.deepEqual(
        split(
          `${STANDARD.sport}-${UNLISTED.twoWordVenue}-${STANDARD.sessionType}`,
          { venue: UNLISTED.twoWordVenue, sessionType: STANDARD.sessionType },
        ),
        harbor,
      );
    },
  );
  test(
    "--sport sets a sport no list holds, like --venue does for a venue",
    LIMIT,
    () => {
      assert.deepEqual(
        split(`${UNLISTED.sport}-${SECOND.venue}-${STANDARD.sessionType}`, {
          sport: UNLISTED.sport,
        }),
        {
          sport: UNLISTED.sport,
          venue: SECOND.venue,
          sessionType: STANDARD.sessionType,
        },
      );
      assert.deepEqual(
        split(
          `${UNLISTED.sport}-${UNLISTED.venue}-${KEPT.oneWordSessionType}`,
          { sport: UNLISTED.sport, venue: UNLISTED.venue },
        ),
        {
          sport: UNLISTED.sport,
          venue: UNLISTED.venue,
          sessionType: KEPT.oneWordSessionType,
        },
      );
    },
  );
  test(
    "--venue overrides a listed venue the slug also starts with",
    LIMIT,
    () => {
      const sessionType = `${KEPT.venueExtension}-${STANDARD.sessionType}`;
      const slug = `${SECOND.sport}-${SECOND.venue}-${sessionType}`;
      const parts = split(slug, { venue: SECOND.venue });
      assert.equal(parts.sessionType, sessionType);
    },
  );
  test(
    "refuses an unknown sport, an unmatched venue, and flags that disagree",
    LIMIT,
    () => {
      assert.throws(
        () =>
          split(`${UNLISTED.sport}-${STANDARD.venue}-${STANDARD.sessionType}`),
        says(
          ERROR.noKnownSport(
            `${UNLISTED.sport}-${STANDARD.venue}-${STANDARD.sessionType}`,
            "A slug is",
          ),
        ),
      );
      assert.throws(
        () => split(DERIVED.slug, { sport: SECOND.sport }),
        says(ERROR.sportNotFirst(SECOND.sport, DERIVED.slug)),
      );
      assert.throws(
        () => split(DERIVED.slug, { sport: pascal(STANDARD.sport) }),
        says(ERROR.notKebab("--sport", pascal(STANDARD.sport))),
      );
      assert.throws(
        () =>
          split(`${STANDARD.sport}-${UNLISTED.venue}-${STANDARD.sessionType}`),
        says(
          ERROR.noKnownVenue(
            `${STANDARD.sport}-${UNLISTED.venue}-${STANDARD.sessionType}`,
            STANDARD.sport,
            "A slug is",
          ),
        ),
      );
      assert.throws(
        () => split(DERIVED.slug, { venue: UNLISTED.venue }),
        says(ERROR.venueNotAfterSport(UNLISTED.venue, DERIVED.slug)),
      );
      assert.throws(
        () => split(DERIVED.slug, { sessionType: KEPT.oneWordSessionType }),
        says(ERROR.sessionTypeNotLast(KEPT.oneWordSessionType, DERIVED.slug)),
      );
      assert.throws(
        () =>
          split(DERIVED.slug, {
            venue: STANDARD.venue.split("-")[0],
            sessionType: STANDARD.sessionType,
          }),
        new RegExp(
          String.raw`leaves \`${escape(STANDARD.venue.split("-").slice(1).join("-"))}-${escape(STANDARD.sessionType)}\` as the session type`,
        ),
      );
      assert.throws(
        () => split(DERIVED.slug, { venue: pascal(STANDARD.venue) }),
        /kebab-case/,
      );
      assert.throws(
        () =>
          split(DERIVED.slug, { sessionType: pascal(STANDARD.sessionType) }),
        /kebab-case/,
      );
    },
  );
  test("every error is a usage error", LIMIT, () => {
    assert.throws(
      () =>
        split(`${STANDARD.sport}-${UNLISTED.venue}-${STANDARD.sessionType}`),
      UsageError,
    );
  });
});

describe("folderNameFor", () => {
  test("takes the given index, or the next one", LIMIT, () => {
    const name = (index, siblings) =>
      folderNameFor({
        date: { iso: STANDARD.date },
        index,
        siblings,
        slug: DERIVED.slug,
      });
    assert.equal(name(7, []), `7-${STANDARD.date}-${DERIVED.slug}`);
    assert.equal(
      name(undefined, [DERIVED.folderName]),
      `${STANDARD.index + 1}-${STANDARD.date}-${DERIVED.slug}`,
    );
  });
});

describe("unlistedNameParts", () => {
  const lists = {
    sports: [STANDARD.sport],
    venues: [STANDARD.venue],
    sessionTypes: [STANDARD.sessionType],
  };
  const name = {
    sport: STANDARD.sport,
    venue: STANDARD.venue,
    sessionType: STANDARD.sessionType,
  };
  test("returns only the parts no list holds, with their kind", LIMIT, () => {
    assert.deepEqual(unlistedNameParts(name, lists), []);
    const [part, ...rest] = unlistedNameParts(
      { ...name, venue: UNLISTED.venue },
      lists,
    );
    assert.deepEqual([part.kind, part.value], ["venue", UNLISTED.venue]);
    assert.deepEqual(rest, []);
  });
});

describe("projectFolderName", () => {
  test("joins the index, the date, and the three name parts", LIMIT, () => {
    assert.equal(projectFolderName(SETTINGS), DERIVED.folderName);
  });
});

describe("renderSlug", () => {
  test("is the sport and the venue in snake_case", LIMIT, () => {
    assert.equal(
      renderSlug({ sport: KEPT.twoWordSport, venue: STANDARD.venue }),
      "table_tennis_north_court",
    );
  });
});

describe("projectProblems", () => {
  test(
    "finds nothing in a good project, and one problem per bad key",
    LIMIT,
    () => {
      assert.deepEqual(projectProblems(SETTINGS), []);
      for (const bad of [
        { index: 0 },
        { date: KEPT.impossibleDates[0] },
        { sport: pascal(STANDARD.sport) },
        { venue: "" },
        { session_type: 7 },
        { sign_off_text: " " },
      ]) {
        assert.equal(projectProblems({ ...SETTINGS, ...bad }).length, 1);
      }
    },
  );
});
