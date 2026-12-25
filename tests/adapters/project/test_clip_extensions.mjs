// Tests for `adapters/project/clip_extensions.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/project/test_clip_extensions.mjs`

import { AceWeaverError } from "../../../errors.mjs";
import {
  clipExtensionsFile,
  readClipExtensions,
} from "../../../adapters/project/clip_extensions.mjs";
import { describe, test } from "node:test";
import { LIMIT, tempDir } from "../../test-helpers/tools.mjs";
import { TEMPLATE_DIR } from "../../../adapters/ace_weaver_paths.mjs";
import { writeJson } from "../../../adapters/json_file.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Write `data` as a new Remotion folder's file, and return the folder.
function remotionWith(data) {
  const remotionPath = tempDir();
  fs.mkdirSync(path.join(remotionPath, "src"));
  writeJson(clipExtensionsFile(remotionPath), data);

  return remotionPath;
}

describe("clipExtensionsFile", () => {
  test("names the file in the folder's `src`", LIMIT, () => {
    assert.equal(
      clipExtensionsFile(TEMPLATE_DIR),
      path.join(TEMPLATE_DIR, "src", "clip_extensions.json"),
    );
  });
});

describe("readClipExtensions", () => {
  test("returns lowercase extensions without a dot", LIMIT, () => {
    const lists = readClipExtensions(TEMPLATE_DIR);
    for (const kind of ["image", "video"]) {
      assert.ok(lists[kind].length > 0);
      for (const extension of lists[kind]) {
        assert.match(extension, /^[a-z0-9]+$/);
      }
    }
  });
  test("reads a folder without the file as video-only", LIMIT, () => {
    assert.deepEqual(readClipExtensions(tempDir()), {
      image: [],
      video: ["mov", "mp4"],
    });
  });
  for (const kind of ["image", "video"]) {
    test(`refuses a file without the ${kind} list`, LIMIT, () => {
      const other = kind === "image" ? "video" : "image";
      const remotionPath = remotionWith({ [other]: ["mp4"] });
      assert.throws(() => readClipExtensions(remotionPath), AceWeaverError);
    });
  }
  test("refuses an extension in both lists", LIMIT, () => {
    const remotionPath = remotionWith({
      image: ["gif"],
      video: ["gif", "mp4"],
    });
    assert.throws(
      () => readClipExtensions(remotionPath),
      (error) => error instanceof AceWeaverError && /`gif`/.test(error.message),
    );
  });
});
