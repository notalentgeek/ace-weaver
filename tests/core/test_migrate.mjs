// Tests for `core/migrate.mjs`
// Run in the `ace-weaver` folder: `node --test tests/core/test_migrate.mjs`

import { anchorCodes } from "../../core/clip_name.mjs";
import {
  compareVersions,
  fullClipName,
  OLD_KIT_FITS,
  planMigration,
} from "../../core/migrate.mjs";
import { describe, test } from "node:test";
import { FIXTURE, LIMIT, SETTINGS } from "../test-helpers/tools.mjs";
import { KEPT, SECOND, STANDARD } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const allowed = JSON.parse(
  fs.readFileSync(path.join(FIXTURE, "allowed_values.json"), "utf8"),
);
const CONTEXT = { anchors: anchorCodes(allowed), fits: allowed.tile_fits };
const { keptNames, migratedNames, versionOrder } = KEPT;

// The scene file has one tile per clip and was written before `fit` existed.
function oldScene(clipNames) {
  return {
    comp_id: "TestVideo1",
    scenes: [
      {
        scene_index: 1,
        layout: "1",
        tiles: clipNames.map((name, i) => ({
          tile_index: i + 1,
          clip_path: `clips/${name}`,
          anchor: "mc",
          clip_frames: 1,
          placeholder: false,
          layout_override_reason: null,
        })),
      },
    ],
  };
}

// A project made today has nothing to bring up to date, so its plan is empty.
function plan(changes = {}) {
  return planMigration({
    ...CONTEXT,
    allowed,
    clipNames: [],
    scenes: [],
    settings: SETTINGS,
    version: STANDARD.version,
    ...changes,
  });
}

describe("fullClipName", () => {
  for (const { from, to } of migratedNames.filter(
    (n) => !n.from.endsWith(".png"),
  )) {
    test(`writes ${from} as ${to}`, LIMIT, () =>
      assert.equal(fullClipName(from, CONTEXT), to),
    );
  }
  for (const name of keptNames) {
    test(`leaves ${name} alone`, LIMIT, () =>
      assert.equal(fullClipName(name, CONTEXT), name),
    );
  }
});

describe("planMigration", () => {
  test("changes nothing in a project made today", LIMIT, () => {
    assert.deepEqual(plan(), {
      renames: [],
      scenes: [],
      allowed: null,
      settings: null,
    });
  });

  test("renames every short clip and its last frame", LIMIT, () => {
    const { renames } = plan({
      clipNames: [...migratedNames.map((n) => n.from), ...keptNames],
    });
    assert.deepEqual(renames, migratedNames);
  });

  test(
    "gives every tile its new clip path and a fit after its anchor",
    LIMIT,
    () => {
      const [{ from, to }] = migratedNames;
      const { scenes } = plan({
        scenes: [
          { scenePath: "scenes/scenes.json", timeline: oldScene([from]) },
        ],
      });
      const [tile] = scenes[0].timeline.scenes[0].tiles;
      assert.equal(tile.clip_path, `clips/${to}`);
      assert.equal(tile.fit, "fill");
      assert.deepEqual(Object.keys(tile).slice(1, 4), [
        "clip_path",
        "anchor",
        "fit",
      ]);
    },
  );

  test("leaves a scene file already up to date out of the plan", LIMIT, () => {
    const timeline = oldScene([keptNames[0]]);
    timeline.scenes[0].tiles[0].fit = "fill";
    const { scenes } = plan({
      scenes: [{ scenePath: "scenes/scenes.json", timeline }],
    });
    assert.deepEqual(scenes, []);
  });

  test(
    "leaves a scene file without a scenes list to ace-weaver check",
    LIMIT,
    () => {
      const { scenes } = plan({
        scenes: [{ scenePath: "scenes/scenes.json", timeline: {} }],
      });
      assert.deepEqual(scenes, []);
    },
  );

  test(
    "lists fill only for a project whose Kit predates the fit",
    LIMIT,
    () => {
      const { tile_fits: _, ...old } = allowed;
      assert.deepEqual(plan({ allowed: old }).allowed, {
        ...old,
        tile_fits: [...OLD_KIT_FITS],
      });
    },
  );

  test(
    "adds a stamp with an unrecorded created_with when absent",
    LIMIT,
    () => {
      const { ace_weaver: _, ...old } = SETTINGS;
      assert.deepEqual(plan({ settings: old }).settings.ace_weaver, {
        created_with: null,
        updated_with: STANDARD.version,
      });
    },
  );

  test(
    "moves updated_with forward only when something else changes",
    LIMIT,
    () => {
      const older = {
        ...SETTINGS,
        ace_weaver: { created_with: "0.1.0", updated_with: "0.1.0" },
      };
      assert.equal(plan({ settings: older }).settings, null);
      const moved = plan({
        settings: older,
        clipNames: [migratedNames[0].from],
      }).settings;
      assert.deepEqual(moved.ace_weaver, {
        created_with: "0.1.0",
        updated_with: STANDARD.version,
      });
    },
  );
});

describe("compareVersions", () => {
  test("orders versions part by part as numbers", LIMIT, () => {
    for (let i = 1; i < versionOrder.length; i++) {
      assert.ok(compareVersions(versionOrder[i - 1], versionOrder[i]) < 0);
      assert.ok(compareVersions(versionOrder[i], versionOrder[i - 1]) > 0);
    }
  });

  test("calls a version equal to itself and a missing part 0", LIMIT, () => {
    assert.equal(compareVersions(SECOND.version, SECOND.version), 0);
    assert.equal(compareVersions("1.0", "1.0.0"), 0);
  });
});
