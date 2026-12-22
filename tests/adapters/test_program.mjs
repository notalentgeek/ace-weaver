// Tests `adapters/program.mjs` with Node itself as the outside program. Run in
// the `ace-weaver` folder: `node --test tests/adapters/test_program.mjs`

import { CONTENT, PATHS } from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { LIMIT } from "../test-helpers/tools.mjs";
import { PROBLEM } from "../test-helpers/wording.mjs";
import { runProgram } from "../../adapters/program.mjs";
import assert from "node:assert/strict";

function node(script, timeoutSeconds = 5) {
  return runProgram(process.execPath, ["-e", script], { timeoutSeconds });
}

describe("runProgram", () => {
  test("returns the exit status and both outputs", LIMIT, () => {
    const result = node(
      `process.stdout.write(${JSON.stringify(CONTENT.standard)}); process.stderr.write("why"); process.exit(3)`,
    );
    assert.deepEqual(result, {
      status: 3,
      stdout: CONTENT.standard,
      stderr: "why",
      reason: "why",
    });
  });
  test("stops a program that runs past its limit, and says so", LIMIT, () => {
    const { status, reason } = node("setInterval(() => {}, 1000)", 0.3);
    assert.equal(status, "timeout");
    assert.equal(reason, PROBLEM.overTime(0.3));
  });
  test("names the signal that killed a program", LIMIT, () => {
    assert.equal(
      node("process.kill(process.pid, 'SIGKILL')").status,
      "SIGKILL",
    );
  });
  test("a program that doesn't exist fails with a reason", LIMIT, () => {
    const { status, reason } = runProgram(PATHS.absent, [], {
      timeoutSeconds: 5,
    });
    assert.equal(status, 1);
    assert.match(reason, /ENOENT/);
  });
});
