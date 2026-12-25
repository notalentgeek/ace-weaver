// Tests for `helpers/free_path.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/helpers/test_free_path.mjs`

import { describe, test } from "node:test";
import { freePath } from "../../helpers/free_path.mjs";
import { LIMIT } from "../test-helpers/tools.mjs";
import { MEDIA } from "../test-helpers/fixture_values.mjs";
import assert from "node:assert/strict";
import path from "node:path";

const { extension, folder, stem } = MEDIA;
const named = (suffix) => path.join(folder, `${stem}${suffix}${extension}`);
const takenUpTo = (count) => {
  const taken = new Set([named("")]);
  for (let n = 2; n <= count; n += 1) {
    taken.add(named(`_v${n}`));
  }

  return (file) => taken.has(file);
};

describe("freePath", () => {
  test("keeps the plain name when it is free", LIMIT, () =>
    assert.equal(
      freePath(folder, stem, extension, () => false),
      named(""),
    ),
  );
  test("takes `_v2` when only the plain name is taken", LIMIT, () =>
    assert.equal(freePath(folder, stem, extension, takenUpTo(1)), named("_v2")),
  );
  test("takes the first free `_v<n>` after a run of taken ones", LIMIT, () =>
    assert.equal(freePath(folder, stem, extension, takenUpTo(3)), named("_v4")),
  );
});
