// Tests for `adapters/data/clip_extensions.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/data/test_clip_extensions.mjs`

import { AceWeaverError } from "../../../errors.mjs";
import { CLIP_EXTENSIONS, LIMIT, tempDir } from "../../test-helpers/tools.mjs";
import { describe, test } from "node:test";
import { readClipExtensions } from "../../../adapters/data/clip_extensions.mjs";
import { writeJson } from "../../../adapters/json_file.mjs";
import assert from "node:assert/strict";
import path from "node:path";

describe("readClipExtensions", () => {
  test("returns lowercase extensions without a dot", LIMIT, () => {
    const lists = readClipExtensions(CLIP_EXTENSIONS);
    for (const kind of ["image", "video"]) {
      assert.ok(lists[kind].length > 0);
      for (const extension of lists[kind]) {
        assert.match(extension, /^[a-z0-9]+$/);
      }
    }
  });
  for (const kind of ["image", "video"]) {
    test(`refuses a file without the ${kind} list`, LIMIT, () => {
      const file = path.join(tempDir(), "clip_extensions.json");
      const other = kind === "image" ? "video" : "image";
      writeJson(file, { [other]: ["mp4"] });
      assert.throws(() => readClipExtensions(file), AceWeaverError);
    });
  }
  test("refuses an extension in both lists", LIMIT, () => {
    const file = path.join(tempDir(), "clip_extensions.json");
    writeJson(file, { image: ["gif"], video: ["gif", "mp4"] });
    assert.throws(
      () => readClipExtensions(file),
      (error) => error instanceof AceWeaverError && /`gif`/.test(error.message),
    );
  });
});
