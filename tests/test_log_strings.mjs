// Guards the wording rules: a message is a full sentence, its text lives in a
// strings file, and the status words of the render log stay as they are. Run in
// the `ace-weaver` folder: `node --test tests/test_log_strings.mjs`

import { describe, test } from "node:test";
import {
  ERROR,
  FAILURE,
  FIX,
  INFO,
  PROBLEM,
  WARNING,
} from "./test-helpers/wording.mjs";
import { fileURLToPath } from "node:url";
import { LIMIT } from "./test-helpers/tools.mjs";
import { PROBLEM_LINE } from "../controllers/render_control.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// Program names keep their own case, so they may open a sentence.
const OPENS = /^(`|\[?[A-Z]|ffprobe |systemd-run |systemctl |x )/;

// Every Message as Text, Each Gap Filled With a List of One Invented Word
function texts(group) {
  return Object.entries(group).map(([name, message]) => [
    name,
    typeof message === "function"
      ? message(...Array(message.length).fill(["x"]))
      : message,
  ]);
}

describe("messages", () => {
  for (const [group, messages] of Object.entries({ ERROR, FIX })) {
    test(
      `every ${group} opens with a capital or a name, and its first line ends the sentence`,
      LIMIT,
      () => {
        for (const [name, text] of texts(messages)) {
          assert.match(text, OPENS, name);
          assert.match(text.split("\n")[0], /[.:x]$/, name);
        }
      },
    );
  }
  test(
    "a PROBLEM has no period of its own, and one ending in Line does",
    LIMIT,
    () => {
      for (const [name, text] of texts(PROBLEM)) {
        if (name.endsWith("Line")) {
          assert.match(text, /\.x?$/, name);
        } else {
          assert.doesNotMatch(text, /\.$/, name);
        }
      }
    },
  );
  test(
    "ace-weaver render status finds every failure and warning, and no plain event",
    LIMIT,
    () => {
      for (const [name, text] of texts(FAILURE)) {
        assert.match(`[t] ${text}`, PROBLEM_LINE, name);
      }
      assert.match(`[t] ${WARNING.logged("x")}`, PROBLEM_LINE);
      for (const [name, text] of texts(INFO)) {
        assert.equal(
          PROBLEM_LINE.test(`[t] ${text}`),
          name === "stopFlag",
          name,
        );
      }
    },
  );
});

test("no error is worded outside the strings files", LIMIT, () => {
  const files = fs
    .readdirSync(ROOT, { recursive: true })
    .filter((file) =>
      /^(adapter|command|controller|core)\/.*\.mjs$|^ace-weaver\.mjs$/.test(
        file,
      ),
    );
  const worded = files.filter((file) =>
    /new (AceWeaver|Usage)Error\(\s*["'`]/.test(
      fs.readFileSync(path.join(ROOT, file), "utf8"),
    ),
  );
  assert.deepEqual(worded, []);
});
