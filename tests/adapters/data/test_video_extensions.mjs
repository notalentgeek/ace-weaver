// Tests for `adapters/data/video_extensions.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/data/test_video_extensions.mjs`

import { AceWeaverError } from "../../../errors.mjs";
import { describe, test } from "node:test";
import { LIMIT, tempDir, VIDEO_EXTENSIONS } from "../../test-helpers/tools.mjs";
import { readVideoExtensions } from "../../../adapters/data/video_extensions.mjs";
import { writeJson } from "../../../adapters/json_file.mjs";
import assert from "node:assert/strict";
import path from "node:path";

describe("readVideoExtensions", () => {
  test("returns lowercase extensions without a dot", LIMIT, () => {
    const extensions = readVideoExtensions(VIDEO_EXTENSIONS);
    assert.ok(extensions.length > 0);
    for (const extension of extensions) {
      assert.match(extension, /^[a-z0-9]+$/);
    }
  });
  test("refuses a file without the list", LIMIT, () => {
    const file = path.join(tempDir(), "video_extensions.json");
    writeJson(file, {});
    assert.throws(() => readVideoExtensions(file), AceWeaverError);
  });
});
