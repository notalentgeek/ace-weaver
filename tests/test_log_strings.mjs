// Guards the wording rules: a message is a full sentence, its text lives in a
// strings file, a count of 1 takes a singular noun, and the status words of the
// render log stay as they are.
// Run in the `ace-weaver` folder: `node --test tests/test_log_strings.mjs`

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
import * as WORDING from "./test-helpers/wording.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// Program names keep their own case, so they may open a sentence.
const OPENS = /^(`|\[?[A-Z]|ffprobe |systemd-run |systemctl |x )/;

// Every message becomes text, each gap filled with a list of one invented word.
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
  test("a count of 1 is never followed by a plural noun", LIMIT, () => {
    // Words that may follow a 1 although they end in "s": verbs, and the
    // units `s` and `fps`.
    const singular = new Set(["fps", "has", "is", "s", "was"]);
    for (const [group, messages] of Object.entries(WORDING)) {
      if (typeof messages !== "object" || messages === null) {
        continue;
      }
      for (const [name, message] of Object.entries(messages)) {
        if (typeof message !== "function") {
          continue;
        }
        let text;
        try {
          text = message(...Array(message.length).fill(1));
        } catch {
          // A message that needs a list or a name can't take a 1 in every
          // gap, so it is skipped here.
          continue;
        }
        for (const [, word] of String(text).matchAll(
          /(?<![\d.])1 ([a-z-]+s)\b/g,
        )) {
          assert.ok(singular.has(word), `${group}.${name}: 1 ${word}`);
        }
      }
    }
  });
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
