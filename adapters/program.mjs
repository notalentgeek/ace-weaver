// Runs an outside program, always with a time limit. Every other adapter starts
// its programs here, so none can hang a run forever.

import { PROBLEM } from "../log_strings.mjs";
import { spawnSync } from "node:child_process";

/**
 * Run `program` and wait for it. Returns `status`, which is the exit status,
 * `"timeout"`, or the name of the signal that killed the program; `stdout` and
 * `stderr` as text; and `reason`, the words for an error message. `options` are
 * the ones `spawnSync` takes.
 */
export function runProgram(program, args, { timeoutSeconds, ...options }) {
  const result = spawnSync(program, args, {
    encoding: "utf8",
    ...options,
    timeout: timeoutSeconds * 1000,
  });
  const timedOut = result.error?.code === "ETIMEDOUT";
  const status = timedOut ? "timeout" : (result.status ?? result.signal ?? 1);
  const stderr = result.stderr ?? "";
  const reason = timedOut
    ? PROBLEM.overTime(timeoutSeconds)
    : (result.error?.message ?? (stderr.trim() || PROBLEM.exitStatus(status)));

  return { status, stdout: result.stdout ?? "", stderr, reason };
}
