// Tests for `helpers/text.mjs`
// Run in the `ace-weaver` folder: `node --test tests/helpers/test_text.mjs`

import {
  agreeing,
  capitalize,
  counted,
  escapePattern,
  isFilledText,
  kebabCase,
  longestPrefix,
  nearMatch,
  pascalCase,
  pluralNoun,
  pluralPredicate,
  pluralPronouns,
  quoted,
  sentence,
  snakeCase,
  titleCase,
  uncapitalize,
} from "../../helpers/text.mjs";
import { describe, test } from "node:test";
import { KEPT, STANDARD, UNLISTED } from "../test-helpers/fixture_values.mjs";
import { LIMIT, stemOf } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";

// The standard venue as words is the input of the case helpers.
const FIRST_WORD = STANDARD.venue.split("-")[0];
const SPACED = STANDARD.venue.replaceAll("-", " ");

describe("agreeing", () => {
  test(
    "gives the verb for one, and its plural for any other number",
    LIMIT,
    () => {
      assert.deepEqual(
        [0, 1, 2].map((n) => agreeing(n, "is")),
        ["are", "is", "are"],
      );
      assert.equal(agreeing(2, "has"), "have");
    },
  );
});

describe("counted", () => {
  test(
    "names one thing in the singular, and any other number in the plural",
    LIMIT,
    () => {
      assert.deepEqual(
        [0, 1, 2].map((n) => counted(n, "clip")),
        ["0 clips", "1 clip", "2 clips"],
      );
      assert.deepEqual(
        [1, 2].map((n) => counted(n, "batch")),
        ["1 batch", "2 batches"],
      );
    },
  );
});

describe("pluralNoun", () => {
  test(
    "adds an s, takes an irregular plural from the dictionary, and changes only the last word",
    LIMIT,
    () => {
      assert.equal(pluralNoun("clip"), "clips");
      assert.equal(pluralNoun("discrepancy"), "discrepancies");
      assert.equal(pluralNoun("old batch"), "old batches");
    },
  );
});

describe("pluralPredicate", () => {
  test("changes the first verb for several subjects", LIMIT, () => {
    assert.equal(
      pluralPredicate("is used by no scene file"),
      "are used by no scene file",
    );
    assert.equal(pluralPredicate("isn't readable"), "aren't readable");
  });
  test(
    "gives null for an unknown first word, and before a or an",
    LIMIT,
    () => {
      assert.equal(pluralPredicate("it took over 5 s"), null);
      assert.equal(pluralPredicate("isn't a video"), null);
      assert.equal(pluralPredicate("is an animation"), null);
    },
  );
});

describe("pluralPronouns", () => {
  test(
    "turns it and its into them and their, as whole words only",
    LIMIT,
    () => {
      assert.equal(
        pluralPronouns("Give it the extension of its format, then edit it."),
        "Give them the extension of their format, then edit them.",
      );
      assert.equal(
        pluralPronouns("Split items, and wait."),
        "Split items, and wait.",
      );
    },
  );
});

describe("isFilledText", () => {
  test("refuses spaces, and anything that isn't text", LIMIT, () => {
    assert.equal(isFilledText(STANDARD.signOffText), true);
    for (const value of ["", " ", 1, null, undefined]) {
      assert.equal(isFilledText(value), false);
    }
  });
});

describe("sentence", () => {
  test("adds a period only where none of . ! ? : ends the text", LIMIT, () => {
    assert.equal(sentence("It failed"), "It failed.");
    for (const ended of [
      "It failed.",
      "It failed!",
      "Did it fail?",
      "It failed:",
    ]) {
      assert.equal(sentence(ended), ended);
    }
  });
});

describe("quoted", () => {
  test("puts each word in backticks, joined by commas", LIMIT, () => {
    assert.equal(quoted(["a", "b"]), "`a`, `b`");
    assert.equal(quoted([]), "");
  });
});

describe("escapePattern", () => {
  test(
    "makes a pattern that finds the text itself and nothing else",
    LIMIT,
    () => {
      const special = ".*+?^${}()|[]\\";
      assert.match(special, new RegExp(`^${escapePattern(special)}$`));
      assert.doesNotMatch("aXb", new RegExp(`^${escapePattern("a.b")}$`));
    },
  );
});

describe("longestPrefix", () => {
  test(
    "takes the longest word followed by a hyphen, in either order",
    LIMIT,
    () => {
      const venue = STANDARD.venue;
      for (const words of [
        [FIRST_WORD, venue],
        [venue, FIRST_WORD],
      ]) {
        assert.equal(longestPrefix(`${venue}-game`, words), venue);
      }
      assert.equal(
        longestPrefix(`${FIRST_WORD}ern-game`, [FIRST_WORD]),
        undefined,
      );
    },
  );
});

describe("kebabCase", () => {
  const cases = [
    ...KEPT.sanitizedStems.map(({ stem, sanitized }) => [stem, sanitized]),
    [KEPT.messyStem, `${STANDARD.sport}-smash`],
    [stemOf(KEPT.parsedClips[1].name), stemOf(KEPT.parsedClips[1].name)],
  ];
  for (const [stem, expected] of cases) {
    test(`turns "${stem}" into "${expected}"`, LIMIT, () =>
      assert.equal(kebabCase(stem), expected),
    );
  }
});

describe("nearMatch", () => {
  const known = KEPT.nearMatchKnown;
  test(
    "finds a known word one added, removed, or changed letter away",
    LIMIT,
    () => {
      for (const [target, words] of Object.entries(KEPT.nearMatches)) {
        for (const word of words) {
          assert.equal(
            nearMatch(word, known),
            target === "none" ? undefined : target,
            word,
          );
        }
      }
    },
  );
  test(
    "finds nothing for a known word or a word far from every one",
    LIMIT,
    () => {
      assert.equal(nearMatch(known[0], known), undefined);
      assert.equal(nearMatch(UNLISTED.shotType, known), undefined);
    },
  );
});

describe("capitalize", () => {
  test("changes the first letter only", LIMIT, () => {
    assert.equal(capitalize(SPACED), "North court");
    assert.equal(capitalize(""), "");
  });
});

describe("pascalCase", () => {
  test("joins the words with a capital each", LIMIT, () => {
    assert.equal(pascalCase(STANDARD.venue), "NorthCourt");
  });
});

describe("snakeCase", () => {
  test("splits at each capital", LIMIT, () => {
    assert.equal(snakeCase(pascalCase(STANDARD.venue)), "north_court");
    assert.equal(snakeCase("Court2Side"), "court2_side");
  });
});

describe("titleCase", () => {
  test("changes the first letter of every word", LIMIT, () => {
    assert.equal(titleCase(SPACED), "North Court");
    assert.equal(titleCase(""), "");
  });
});

describe("uncapitalize", () => {
  test("changes the first letter only", LIMIT, () => {
    assert.equal(uncapitalize(KEPT.notKebabValue), "north Court");
    assert.equal(uncapitalize(""), "");
  });
});
