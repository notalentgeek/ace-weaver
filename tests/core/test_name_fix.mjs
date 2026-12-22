// Tests for `core/name_fix.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_name_fix.mjs`

import { AceWeaverError } from "../../errors.mjs";
import {
  DERIVED,
  KEPT,
  SECOND,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  discrepancyTable,
  nameChanges,
  oldNamePattern,
} from "../../core/name_fix.mjs";
import { LIMIT, pascal, SETTINGS, TEMPLATES } from "../test-helpers/tools.mjs";
import { titleFor } from "../../core/project_name.mjs";
import assert from "node:assert/strict";

// Names of a Project in Sync, as `ace-weaver fix` Reads Them From Disk
function names() {
  return {
    scenes: [
      {
        scenePath: "scenes/scenes.json",
        timeline: {
          comp_id: DERIVED.compId,
          title: titleFor(STANDARD.sport, STANDARD.venue),
        },
      },
    ],
    rendered: ["scenes/scenes.json"],
    sources: [],
    root: null,
    renders: [`${DERIVED.renderSlug}_${STANDARD.compactDate}.mp4`],
    folder: DERIVED.folderName,
  };
}

describe("discrepancyTable", () => {
  test(
    "lines up the place, the value before, and the value after",
    LIMIT,
    () => {
      const { before, after } = KEPT.narrowValues;
      const place = "folder name";
      const widths = [place.length, "Before".length, "After".length];
      const row = (cells) =>
        `| ${cells.map((cell, i) => cell.padEnd(widths[i])).join(" | ")} |`;
      assert.equal(
        discrepancyTable([{ place, before, after }]),
        [
          row(["Place", "Before", "After"]),
          row(widths.map((width) => "-".repeat(width))),
          row([place, before, after]),
        ].join("\n"),
      );
    },
  );
});

describe("nameChanges", () => {
  const change = (settings) =>
    nameChanges({ ...SETTINGS, ...settings }, names(), TEMPLATES);
  test("finds nothing in a project in sync", LIMIT, () => {
    assert.deepEqual(change({}), []);
  });
  test(
    "finds every derived name of a new venue, the folder last",
    LIMIT,
    () => {
      assert.deepEqual(
        change({ venue: SECOND.venue }).map((c) => c.kind),
        ["comp_id", "title", "render", "folder"],
      );
    },
  );
  test("refuses a broken project file", LIMIT, () => {
    assert.throws(() => change({ index: 0 }), AceWeaverError);
  });
});

describe("oldNamePattern", () => {
  const sport = pascal(STANDARD.sport);
  const venueName = `${sport}${pascal(STANDARD.venue)}`;
  const venueChange = {
    kind: "comp_id",
    before: DERIVED.compId,
    after: `${sport}${pascal(SECOND.venue)}${STANDARD.compactDate}`,
  };
  test("finds the old name in both cases, and no longer name", LIMIT, () => {
    const pattern = oldNamePattern([venueChange]);
    for (const text of [DERIVED.compId, `${DERIVED.renderSlug}_2`]) {
      assert.match(text, pattern);
    }
    assert.doesNotMatch(`${venueName}yard`, pattern);
  });
  test("is null when only the date changed", LIMIT, () => {
    assert.equal(
      oldNamePattern([
        { ...venueChange, after: `${venueName}${SECOND.compactDate}` },
      ]),
      null,
    );
  });
});
