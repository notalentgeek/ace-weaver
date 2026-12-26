// Tests for `core/clip_name.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_clip_name.mjs`

import { AceWeaverError } from "../../errors.mjs";
import { ALLOWED_VALUES, LIMIT, stemOf } from "../test-helpers/tools.mjs";
import {
  anchorCodes,
  cleanClipName,
  demoClipNames,
  knownShotTypes,
  labelInstructions,
  lastFrameName,
  lastFramePath,
  parseClipName,
  parseClipNameLoose,
  parseClipNames,
  planEnumerate,
  readDuration,
  splitShotTypes,
  unlistedShotTypes,
} from "../../core/clip_name.mjs";
import {
  CLIPS,
  FILES,
  IMAGES,
  KEPT,
  LISTS,
  SECOND,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { PROBLEM, says } from "../test-helpers/wording.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";

const allowedValues = JSON.parse(fs.readFileSync(ALLOWED_VALUES, "utf8"));

const CONTEXT = {
  layouts: allowedValues.layouts,
  anchors: anchorCodes(allowedValues),
  fits: allowedValues.tile_fits,
  known: [
    ...LISTS.shotTypes.sports[STANDARD.sport],
    ...LISTS.shotTypes.universal,
  ],
};

describe("planEnumerate", () => {
  const VIDEO_EXTENSIONS = ["mov", "mp4"];
  const targets = (names) =>
    planEnumerate(names, VIDEO_EXTENSIONS).renames.map(
      (r) => `${r.from} -> ${r.to}`,
    );

  // Each name in `sorted` is renamed to its place, then its extension in
  // lowercase.
  const expected = ({ sorted }) =>
    sorted.map(
      (name, i) =>
        `${name} -> ${i + 1}-.${name.split(".").at(-1).toLowerCase()}`,
    );
  const ORDERS = KEPT.enumerateOrders;

  test(
    "reads numbers as numbers, so clip 9 comes before clip 10",
    LIMIT,
    () => {
      assert.deepEqual(
        targets(ORDERS.numbersAsNumbers.names),
        expected(ORDERS.numbersAsNumbers),
      );
    },
  );
  test("ignores capitals and separators when sorting", LIMIT, () => {
    assert.deepEqual(
      targets(ORDERS.capitalsAndSeparators.names),
      expected(ORDERS.capitalsAndSeparators),
    );
  });
  test("keeps each video's extension, in lowercase", LIMIT, () => {
    assert.deepEqual(
      targets(ORDERS.capitalExtensions.names),
      expected(ORDERS.capitalExtensions),
    );
  });
  test(
    "breaks a tie between names that sanitize alike by the original name",
    LIMIT,
    () => {
      assert.deepEqual(
        targets(ORDERS.sanitizedTie.names),
        expected(ORDERS.sanitizedTie),
      );
    },
  );
  test("skips every file whose extension isn't listed", LIMIT, () => {
    const plan = planEnumerate(
      [FILES.sidecar, FILES.notVideo, CLIPS.standard, FILES.noExtension],
      VIDEO_EXTENSIONS,
    );
    assert.deepEqual(plan.skipped, [
      FILES.sidecar,
      FILES.notVideo,
      FILES.noExtension,
    ]);
    assert.equal(plan.renames.length, 1);
  });
  test("a labeled folder keeps its order and loses its labels", LIMIT, () => {
    const [ten, two, one] = KEPT.labeledFolder;
    assert.deepEqual(targets(KEPT.labeledFolder), [
      `${one} -> 1-.mov`,
      `${two} -> 2-.mp4`,
      `${ten} -> 3-.mp4`,
    ]);
  });
  test(
    "is idempotent: a second plan over its own output renames nothing",
    LIMIT,
    () => {
      const names = [
        ...ORDERS.numbersAsNumbers.names,
        ...ORDERS.capitalExtensions.names,
      ];
      const { renames } = planEnumerate(names, VIDEO_EXTENSIONS);
      const once = renames.map((r) => r.to);
      const twice = planEnumerate(once, VIDEO_EXTENSIONS).renames;
      assert.ok(twice.every((r) => r.from === r.to));
    },
  );
  test(
    "numbers images and videos in one order, and skips `-last.png` frames",
    LIMIT,
    () => {
      const [image, video, lastFrame, notes] = IMAGES.enumerated;
      const plan = planEnumerate(IMAGES.enumerated, [
        ...VIDEO_EXTENSIONS,
        "png",
      ]);
      assert.deepEqual(
        plan.renames.map((r) => `${r.from} -> ${r.to}`),
        [`${video} -> 1-.mov`, `${image} -> 2-.png`],
      );
      assert.deepEqual(plan.skipped, [lastFrame, notes]);
    },
  );
});

describe("labelInstructions", () => {
  test(
    "lists the layout tokens with the 3a and 3b slot variants, and the shot types",
    LIMIT,
    () => {
      const known = LISTS.shotTypes.universal;
      const text = labelInstructions({
        layouts: ["1", "2h", "3a", "3b", "4"],
        sport: STANDARD.sport,
        known,
      });
      assert.match(text, /Layout {6}1, 2h, 3a, 3ah, 3av, 3b, 3bh, 3bv, 4\n/);
      assert.match(
        text,
        says(
          `Known Shot Types for ${STANDARD.sport}:\n              ${known.join(", ")}\n`,
        ),
      );
      assert.match(text, /<n>-<layout>-<anchor>-<fit>-<shot-types>\.<ext>/);
      assert.match(text, /Fit {9}fill crops/);
    },
  );
});

describe("parseClipName", () => {
  for (const { name, ...expected } of KEPT.parsedClips) {
    test(`reads ${name}`, LIMIT, () =>
      assert.deepEqual(parseClipName(name, CONTEXT), expected),
    );
  }

  // Return the section at a given place of the name, and the last word before
  // the extension.
  const section = (name, place) => stemOf(name).split("-")[place];
  const token = (name) => section(name, 1);
  const FITS = allowedValues.tile_fits;
  const lastWord = (name) => stemOf(name).split("-").at(-1);
  const BAD = KEPT.badClipNames;
  const bad = [
    [BAD.noNumber, /clip number/],
    [BAD.noLayout, says(PROBLEM.noLayoutToken)],
    [
      BAD.shotTypeAsLayout,
      says(PROBLEM.unknownLayout(token(BAD.shotTypeAsLayout))),
    ],
    [BAD.unknownLayout, says(PROBLEM.unknownLayout(token(BAD.unknownLayout)))],
    [BAD.doubledSlot, says(PROBLEM.unknownLayout(token(BAD.doubledSlot)))],
    [
      BAD.signOffAsLayout,
      says(PROBLEM.unknownLayout(token(BAD.signOffAsLayout))),
    ],
    [BAD.noAnchor, says(PROBLEM.unknownAnchor(section(BAD.noAnchor, 2)))],
    [
      BAD.lookalikeAnchor,
      says(PROBLEM.unknownAnchor(section(BAD.lookalikeAnchor, 2))),
    ],
    [BAD.noFit, says(PROBLEM.unknownFit(section(BAD.noFit, 3), FITS))],
    [
      BAD.unknownFit,
      says(PROBLEM.unknownFit(section(BAD.unknownFit, 3), FITS)),
    ],
    [BAD.anchorOnly, says(PROBLEM.unknownFit(undefined, FITS))],
    [BAD.noShotType, says(PROBLEM.noShotType)],
    [
      BAD.digitInShotType,
      says(PROBLEM.badShotType(lastWord(BAD.digitInShotType))),
    ],
    [BAD.digitWord, says(PROBLEM.badShotType(lastWord(BAD.digitWord)))],
  ];
  for (const [name, problem] of bad) {
    test(`refuses ${name}`, LIMIT, () =>
      assert.match(parseClipName(name, CONTEXT), problem),
    );
  }
  test("reads a still's seconds before its shot types", LIMIT, () => {
    const { name, seconds, shotWords } = IMAGES.still;
    const kinds = { [name]: IMAGES.kinds.stillPng };
    const clip = parseClipName(name, { ...CONTEXT, kinds });
    assert.equal(clip.seconds, seconds);
    assert.deepEqual(clip.shotTypes, shotWords);
  });
  test("reads a name `kinds` doesn't hold as a video", LIMIT, () => {
    assert.match(
      parseClipName(IMAGES.videoWithDuration, CONTEXT),
      /plays its own length/,
    );
  });
});

describe("readDuration", () => {
  // Words After the Fit, as `parseClipName()` Passes Them
  const after = (name) => stemOf(name).split("-").slice(4);
  const { kinds } = IMAGES;

  test("reads a still's whole number of seconds", LIMIT, () => {
    const { name, seconds, shotWords } = IMAGES.still;
    assert.deepEqual(readDuration(name, after(name), kinds.stillPng), {
      seconds,
      shotWords,
    });
  });
  test("gives an animation or a video no seconds", LIMIT, () => {
    const { name, shotWords } = IMAGES.animated;
    assert.deepEqual(readDuration(name, after(name), kinds.animatedWebp), {
      seconds: null,
      shotWords,
    });
    assert.equal(
      readDuration(CLIPS.standard, after(CLIPS.standard), kinds.video).seconds,
      null,
    );
  });
  for (const { name, kind, problem } of IMAGES.refused) {
    const [message, ...parts] = problem;
    test(`refuses ${name} as a ${kinds[kind].kind}`, LIMIT, () => {
      assert.equal(
        readDuration(name, after(name), kinds[kind]),
        PROBLEM[message](...parts),
      );
    });
  }
});

describe("splitShotTypes", () => {
  test(
    "takes the known shot type with the most hyphen parts first at each position",
    LIMIT,
    () => {
      for (const { text, parts } of KEPT.splitShotTypeCases) {
        assert.deepEqual(splitShotTypes(text, KEPT.splitShotTypes), parts);
      }
    },
  );
});

describe("demoClipNames", () => {
  const [a, b, c] = LISTS.shotTypes.sports[STANDARD.sport];
  const names = demoClipNames([a, b, c]);
  test(
    "writes one group of every layout, 15 clips numbered from 1",
    LIMIT,
    () => {
      assert.equal(names.length, 15);
      assert.deepEqual(
        names.map((n) => n.split("-")[1]),
        [
          "1",
          "2h",
          "2h",
          "2v",
          "2v",
          "3a",
          "3a",
          "3a",
          "3b",
          "3b",
          "3b",
          "4",
          "4",
          "4",
          "4",
        ],
      );
      assert.deepEqual(
        names.map((n) => Number(n.split("-")[0])),
        Array.from({ length: 15 }, (_, i) => i + 1),
      );
    },
  );
  test("labels the clips with the shot types in turn", LIMIT, () => {
    assert.deepEqual(names.slice(0, 4), [
      `1-1-mc-fill-${a}.mp4`,
      `2-2h-mc-fill-${b}.mp4`,
      `3-2h-mc-fill-${c}.mp4`,
      `4-2v-mc-fill-${a}.mp4`,
    ]);
  });
});

describe("parseClipNames", () => {
  test("returns the clips in number order, with both names", LIMIT, () => {
    const clips = parseClipNames([CLIPS.second, CLIPS.capitalized], CONTEXT);
    assert.deepEqual(
      clips.map((clip) => [clip.name, clip.clean]),
      [
        [CLIPS.capitalized, CLIPS.standard],
        [CLIPS.second, CLIPS.second],
      ],
    );
  });
  test("names every bad clip in one error", LIMIT, () => {
    const { noLayout, noNumber } = KEPT.badClipNames;
    assert.throws(
      () => parseClipNames([noNumber, noLayout], CONTEXT),
      (error) =>
        error.message.includes(noNumber) && error.message.includes(noLayout),
    );
  });
  test(
    "refuses no clip, a repeated number, and two names that become one",
    LIMIT,
    () => {
      for (const names of [
        [],
        [CLIPS.standard, CLIPS.sameNumber],
        [CLIPS.standard, CLIPS.capitalized],
      ]) {
        assert.throws(() => parseClipNames(names, CONTEXT), AceWeaverError);
      }
    },
  );
});

describe("cleanClipName", () => {
  test("gives a kebab-case stem and a lowercase extension", LIMIT, () => {
    assert.equal(
      cleanClipName("1-1-mc-fill Drop_Shot.MOV"),
      "1-1-mc-fill-drop-shot.mov",
    );
    assert.equal(cleanClipName(CLIPS.standard), CLIPS.standard);
  });
});

describe("anchorCodes", () => {
  test("joins every row with every column, 25 codes in all", LIMIT, () => {
    const codes = anchorCodes(allowedValues);
    assert.equal(new Set(codes).size, 25);
    assert.deepEqual(codes.slice(0, 2), ["tl", "tnl"]);
  });
});

describe("knownShotTypes", () => {
  test("joins the sport's, the universal, and the project's own", LIMIT, () => {
    const universal = LISTS.shotTypes.universal;
    const catalog = {
      universal,
      sports: { [STANDARD.sport]: [CLIPS.secondShotType] },
    };
    assert.deepEqual(
      knownShotTypes(catalog, STANDARD.sport, [UNLISTED.shotType]),
      [CLIPS.secondShotType, ...universal, UNLISTED.shotType],
    );
    assert.deepEqual(knownShotTypes(catalog, SECOND.sport, []), universal);
  });
});

describe("unlistedShotTypes", () => {
  const TYPO_CLIPS = [1, 2].map((n) => `${n}-1-${UNLISTED.typo}.mp4`);
  test(
    "names each new word once, with its first clip and a near match",
    LIMIT,
    () => {
      const parsed = [
        {
          clean: TYPO_CLIPS[0],
          shotTypes: [UNLISTED.typo, CLIPS.secondShotType],
        },
        { clean: TYPO_CLIPS[1], shotTypes: [UNLISTED.typo] },
      ];
      assert.deepEqual(
        unlistedShotTypes({
          parsed,
          known: CONTEXT.known,
          sport: STANDARD.sport,
        }),
        [
          {
            kind: "shot type",
            value: UNLISTED.typo,
            sport: STANDARD.sport,
            clip: TYPO_CLIPS[0],
            near: UNLISTED.typoOf,
          },
        ],
      );
    },
  );
});

describe("lastFrameName", () => {
  test(
    "names the PNG the way the Kit expects, for any extension",
    LIMIT,
    () => {
      for (const name of [KEPT.labeledFolder[2], CLIPS.standard]) {
        assert.equal(lastFrameName(name), `${stemOf(name)}-last.png`);
      }
    },
  );
  test("puts -last.png in place of any extension", LIMIT, () => {
    const stem = stemOf(CLIPS.standard);
    assert.equal(lastFrameName(`${stem}.mov`), `${stem}-last.png`);
  });
});

describe("lastFramePath", () => {
  test("keeps the folder of the clip", LIMIT, () => {
    assert.equal(
      lastFramePath(`clips/${CLIPS.standard}`),
      `clips/${stemOf(CLIPS.standard)}-last.png`,
    );
  });
});

describe("parseClipNameLoose", () => {
  test("returns the layout and the whole shot type", LIMIT, () => {
    assert.deepEqual(parseClipNameLoose("4-2v-mc-fill-drop-shot.mp4"), {
      layout: "2v",
      shotType: "drop-shot",
    });
  });
});
