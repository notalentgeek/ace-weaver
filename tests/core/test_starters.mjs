// Tests for `core/starters.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_starters.mjs`

import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import { LISTS, STANDARD, STARTERS } from "../test-helpers/fixture_values.mjs";
import {
  personalFindings,
  personalTerms,
  planStarters,
  usedRecipes,
} from "../../core/starters.mjs";
import assert from "node:assert/strict";

const terms = personalTerms({ venue: STANDARD.venue, venues: LISTS.venues });

describe("usedRecipes", () => {
  test("takes the stem of the bed and the background", LIMIT, () => {
    assert.deepEqual(
      usedRecipes([
        {
          bed: `audio/${STARTERS.bed}.wav`,
          background: `backgrounds/${STARTERS.background}.mp4`,
        },
      ]),
      { beds: [STARTERS.bed], backgrounds: [STARTERS.background] },
    );
  });
  test(
    "names a bed two deliverables share once, and keeps both of two beds",
    LIMIT,
    () => {
      const background = `backgrounds/${STARTERS.background}.mp4`;
      assert.deepEqual(
        usedRecipes([
          { bed: `audio/${STARTERS.bed}.wav`, background },
          { bed: `audio/${STARTERS.secondBed}.wav`, background },
          { bed: `audio/${STARTERS.bed}.wav`, background },
        ]),
        {
          beds: [STARTERS.bed, STARTERS.secondBed],
          backgrounds: [STARTERS.background],
        },
      );
    },
  );
  test("skips a bed or a background that is null", LIMIT, () => {
    assert.deepEqual(usedRecipes([{ bed: null, background: null }]), {
      beds: [],
      backgrounds: [],
    });
  });
});

describe("personalTerms", () => {
  test(
    "holds each venue in its kebab, snake, and spaced forms, and its uncommon words",
    LIMIT,
    () => {
      assert.deepEqual(personalTerms({ venue: "north-court", venues: [] }), [
        "north",
        "north court",
        "north-court",
        "north_court",
      ]);
    },
  );
  test("adds the project's venue to the listed venues", LIMIT, () => {
    const found = personalTerms({
      venue: STANDARD.venue,
      venues: [STARTERS.commonVenue],
    });
    assert.ok(found.includes(STANDARD.venue));
    assert.ok(found.includes(STARTERS.commonVenue));
  });
  test(
    "leaves out a common word, which counts only in the whole venue",
    LIMIT,
    () => {
      const found = personalTerms({ venue: STARTERS.commonVenue, venues: [] });
      assert.ok(!found.includes("city"));
      assert.ok(!found.includes("center"));
    },
  );
});

describe("personalFindings", () => {
  for (const { text, match } of STARTERS.personal) {
    test(`finds ${JSON.stringify(match)} on its line`, LIMIT, () => {
      assert.deepEqual(personalFindings("dusk.scd", `// Bed\n${text}`, terms), [
        { place: "dusk.scd:2", match },
      ]);
    });
  }
  test("finds a venue in the file name, as line 0", LIMIT, () => {
    assert.deepEqual(
      personalFindings("north_court_dusk.scd", STARTERS.clean, terms),
      [{ place: "north_court_dusk.scd", match: "north_court" }],
    );
  });
  test("finds nothing in a clean recipe", LIMIT, () => {
    assert.deepEqual(personalFindings("dusk.scd", STARTERS.clean, terms), []);
  });
  test("finds nothing in a common word used without its venue", LIMIT, () => {
    const commonTerms = personalTerms({
      venue: STARTERS.commonVenue,
      venues: [],
    });
    assert.deepEqual(
      personalFindings("dusk.scd", STARTERS.commonText, commonTerms),
      [],
    );
  });
});

describe("planStarters", () => {
  const recipe = (present, same) => ({ from: "a", to: "b", present, same });
  test("copies a recipe whose name is new", LIMIT, () => {
    const r = recipe(false, false);
    assert.deepEqual(planStarters([r]), {
      copies: [r],
      skips: [],
      clashes: [],
    });
  });
  test("skips a recipe already copied with the same content", LIMIT, () => {
    const r = recipe(true, true);
    assert.deepEqual(planStarters([r]), {
      copies: [],
      skips: [r],
      clashes: [],
    });
  });
  test("reports a clash for the same name with other content", LIMIT, () => {
    const r = recipe(true, false);
    assert.deepEqual(planStarters([r]), {
      copies: [],
      skips: [],
      clashes: [r],
    });
  });
  test("sorts a mix of recipes, keeping their order", LIMIT, () => {
    const recipes = [
      recipe(false, false),
      recipe(true, true),
      recipe(false, false),
    ];
    assert.deepEqual(planStarters(recipes), {
      copies: [recipes[0], recipes[2]],
      skips: [recipes[1]],
      clashes: [],
    });
  });
});
