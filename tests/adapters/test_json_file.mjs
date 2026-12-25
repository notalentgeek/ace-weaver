// Tests for `adapters/json_file.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_json_file.mjs`

import { AceWeaverError } from "../../errors.mjs";
import { CONTENT, PATHS, SCRATCH } from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  jsonList,
  jsonText,
  readJson,
  writeJson,
} from "../../adapters/json_file.mjs";
import { LIMIT, SETTINGS, tempDir } from "../test-helpers/tools.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("writeJson", () => {
  test("and readJson round-trip a value", LIMIT, () => {
    const file = path.join(tempDir(), SCRATCH.json);
    writeJson(file, SETTINGS);
    assert.deepEqual(readJson(file), SETTINGS);
    assert.equal(fs.readFileSync(file, "utf8"), jsonText(SETTINGS));
  });
});

describe("readJson", () => {
  test("names the file it can't read", LIMIT, () => {
    const file = path.join(tempDir(), PATHS.absent);
    const named = (e) =>
      e instanceof AceWeaverError && e.message.includes(file);
    assert.throws(() => readJson(file), named);
    fs.writeFileSync(file, CONTENT.standard);
    assert.throws(() => readJson(file), named);
  });
});

describe("jsonList", () => {
  test("writes a list on one line", LIMIT, () => {
    assert.equal(jsonList(["a", "b"]), '["a", "b"]');
    assert.equal(jsonList([]), "[]");
  });
});

describe("jsonText", () => {
  test("indents by two spaces and ends with a newline", LIMIT, () => {
    assert.equal(jsonText({ a: [1] }), '{\n  "a": [\n    1\n  ]\n}\n');
  });
});
