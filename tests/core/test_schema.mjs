// Tests for `scene_schema.json`, through its byte-for-byte copy in
// `tests/test-helpers/ace-weaver-fixtures/`. `node check_lists.mjs` checks that
// the copy still equals the real schema, and that the real schema accepts
// `scenes.json.example` and the README's scene files.
//
// Run, from the repository root:
//   `node --test tests/core/test_schema.mjs`
//
// `schemaProblems()` implements only the keywords `scene_schema.json` uses. A
// keyword it doesn't know fails the first test, so the schema can't quietly
// grow past what is checked.

import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { KEPT, STANDARD } from "../test-helpers/fixture_values.mjs";
import { PROBLEM, says } from "../test-helpers/wording.mjs";
import { readFileSync } from "node:fs";
import {
  SCHEMA_ANNOTATIONS,
  SCHEMA_KEYWORDS,
  schemaProblems,
} from "../../core/schema.mjs";
import assert from "node:assert/strict";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.resolve(HERE, "../test-helpers/ace-weaver-fixtures");

const schema = readJson("scene_schema.json");
const allowed = readJson("allowed_values.json");
const example = readJson("scenes.json");

const readmeExamples = Object.values(readJson("readme_examples.json")).map(
  ({ file }) => file,
);

const tileCounts = {
  1: 1,
  "2h": 2,
  "2v": 2,
  "3a": 3,
  "3b": 3,
  4: 4,
  "sign-off": 0,
};

function readJson(file) {
  return JSON.parse(readFileSync(path.join(FIXTURE, file), "utf8"));
}

const validate = (rule, value) => schemaProblems(schema, value, rule);

describe("schemaProblems", () => {
  describe("scene_schema.json", () => {
    test("uses only keywords the validator implements", () => {
      // Walks every rule, including ones no example reaches.
      const walk = (rule) => {
        for (const [keyword, value] of Object.entries(rule)) {
          if (keyword === "properties" || keyword === "definitions") {
            Object.values(value).forEach(walk);

            continue;
          }
          assert.ok(
            SCHEMA_ANNOTATIONS.has(keyword) || SCHEMA_KEYWORDS.has(keyword),
            `unknown keyword ${keyword}`,
          );
          if (["items", "if", "then"].includes(keyword)) {
            walk(value);
          }
          if (keyword === "allOf") {
            value.forEach(walk);
          }
        }
      };
      walk(schema);
    });

    test("accepts the invented scene file", () => {
      assert.deepEqual(validate(schema, example), []);
    });

    test("accepts both README example scene files", () => {
      assert.equal(readmeExamples.length, 2);
      readmeExamples.forEach((file) =>
        assert.deepEqual(validate(schema, file), []),
      );
    });

    test("lists the same layouts as allowed_values.json", () => {
      assert.deepEqual(
        schema.definitions.scene.properties.layout.enum,
        allowed.layouts,
      );
    });

    test("lists the same 25 anchor codes as allowed_values.json", () => {
      const codes = Object.keys(allowed.anchor_rows).flatMap((row) =>
        Object.keys(allowed.anchor_columns).map((column) => `${row}${column}`),
      );
      assert.deepEqual(schema.definitions.tile.properties.anchor.enum, codes);
    });

    test("gives every layout its tile count, and only those", () => {
      const rules = schema.definitions.scene.allOf.map((part) => [
        part.if.properties.layout.enum[0],
        part.then.properties.tiles.minItems,
        part.then.properties.tiles.maxItems,
      ]);
      assert.deepEqual(
        rules,
        allowed.layouts.map((layout) => [
          layout,
          tileCounts[layout],
          tileCounts[layout],
        ]),
      );
    });
  });
  describe("scene_schema.json refuses", () => {
    const broken = (change) => {
      const file = structuredClone(example);
      change(file);

      return validate(schema, file);
    };
    const refuses = (change, pattern) => {
      const problems = broken(change);
      assert.ok(
        problems.some((problem) => pattern.test(problem)),
        problems.join("\n") || "no problem found",
      );
    };

    test("a missing key", () =>
      refuses((file) => delete file.bed, /^file has no `bed` key$/));
    const BAD = KEPT.schemaRefusals;
    test("a key the Kit doesn't read", () =>
      refuses(
        (file) => (file.schema_version = BAD.schemaVersion),
        says(PROBLEM.unknownKey("schema_version")),
      ));
    test("audio_volume on a tile", () =>
      refuses(
        (file) => (file.scenes[0].tiles[0].audio_volume = BAD.audioVolume),
        says(PROBLEM.unknownKey("audio_volume")),
      ));
    test("a layout outside the seven tokens", () =>
      refuses(
        (file) => (file.scenes[0].layout = BAD.layout),
        says(`layout is "${BAD.layout}", not one of `),
      ));
    test("an anchor outside the 25 codes", () =>
      refuses(
        (file) => (file.scenes[0].tiles[0].anchor = BAD.anchor),
        says(`anchor is "${BAD.anchor}", not one of `),
      ));
    test("a null clip_frames", () =>
      refuses(
        (file) => (file.scenes[0].tiles[0].clip_frames = null),
        /clip_frames is null, not integer/,
      ));
    test("an fps key, since the frame rate lives only in project.json", () =>
      refuses(
        (file) => (file.fps = STANDARD.fps),
        says(PROBLEM.unknownKey("fps")),
      ));
    test("a frame other than 1080x1920", () =>
      refuses(
        (file) => (file.composition_width = BAD.width),
        says(`composition_width is ${BAD.width}, not one of 1080`),
      ));
    test("a scene with the wrong tile count", () =>
      refuses(
        (file) => file.scenes[0].tiles.pop(),
        says(`scenes[0].tiles ${PROBLEM.tooFewItems(0, 1)}`),
      ));
    test("a sign-off with a tile", () => {
      const last = example.scenes.length - 1;
      refuses(
        (file) =>
          file.scenes[last].tiles.push(
            structuredClone(file.scenes[0].tiles[0]),
          ),
        says(`scenes[${last}].tiles ${PROBLEM.tooManyItems(1, 0)}`),
      );
    });
  });
});
