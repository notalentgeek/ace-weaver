// Tests for `adapters/terminal.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_terminal.mjs`

import { capture, LIMIT, tempDir } from "../test-helpers/tools.mjs";
import { describe, test } from "node:test";
import { noKeyboard, terminalLine } from "../../adapters/terminal.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// A file stands in for the terminal here. The config wizard's suite also
// answers on a real terminal, because a stand-in once hid a broken read.
function typed(text) {
  const file = path.join(tempDir(), "tty");
  fs.writeFileSync(file, text);

  return { isTTY: true, ttyPath: file };
}

describe("terminalLine", () => {
  test("shows the question and returns the trimmed line", LIMIT, () => {
    const stdout = capture();
    assert.deepEqual(terminalLine("Sure? ", stdout, typed(" yes \nno\n")), {
      answer: "yes",
      keyboard: true,
    });
    assert.equal(stdout.text, "Sure? ");
  });
});

describe("terminalAsk", () => {
  test("without a terminal nobody is asked", LIMIT, () => {
    const stdout = capture();
    assert.deepEqual(terminalLine("Sure? ", stdout, { isTTY: false }), {
      answer: undefined,
      keyboard: false,
    });
    assert.equal(stdout.text, "");
  });
});

describe("noKeyboard", () => {
  test("answers yes, the default of a list offer", LIMIT, () => {
    assert.deepEqual(noKeyboard(), { yes: true, keyboard: false });
  });
});
