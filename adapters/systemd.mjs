// Talks to systemd: the unit that runs a render under memory limits.

import {
  CPU_WEIGHT,
  MEMORY_HIGH,
  MEMORY_MAX,
  PROGRAM_TIMEOUT_SECONDS,
} from "../values.mjs";
import { runProgram } from "./program.mjs";

/** Pause for a number of seconds. */
export function pause(seconds) {
  // Waits on a value nothing changes, which blocks without a second program.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);
}

/** Return the unit name for a project folder. */
export function renderUnitName(folderName) {
  return `ace-weaver-render-${folderName}`;
}

/** Start a unit with `systemd-run`, and return its exit status. */
export function startUnit(args) {
  return runProgram("systemd-run", args, {
    stdio: "inherit",
    timeoutSeconds: PROGRAM_TIMEOUT_SECONDS,
  }).status;
}

/** Run `systemctl --user` with `args`. */
export function systemctlUser(args) {
  const result = runProgram("systemctl", ["--user", ...args], {
    timeoutSeconds: PROGRAM_TIMEOUT_SECONDS,
  });

  return { status: result.status, stdout: result.stdout.trim() };
}

/**
 * Return the `systemd-run` arguments that start the render unit.
 *
 * `--unit` makes a transient service that outlives the terminal, where
 * `--scope` would die with it. `PATH` and `HOME` are passed by `--setenv`,
 * because a user unit doesn't inherit the shell's `PATH`, and without it Node
 * from nvm isn't found. `MemoryHigh` and `MemoryMax` cap the unit; `CPUWeight`
 * lets other work go first only while it needs the CPU.
 */
export function systemdRunArgs({
  command = "render",
  aceWeaverPath,
  env,
  node,
  passOn,
  projectPath,
  unit,
}) {
  return [
    "--user",
    `--unit=${unit}`,
    `--description=${unit}`,
    `--working-directory=${projectPath}`,
    `--setenv=PATH=${env.PATH ?? ""}`,
    `--setenv=HOME=${env.HOME ?? ""}`,
    "-p",
    `MemoryHigh=${MEMORY_HIGH}`,
    "-p",
    `MemoryMax=${MEMORY_MAX}`,
    "-p",
    `CPUWeight=${CPU_WEIGHT}`,

    // Without `OOMPolicy=continue`, a render that runs out of memory stops the
    // whole unit, `ace-weaver`'s loop included, so no retry or warning is
    // written. With it, only the killed process ends, and the loop retries the
    // batch.
    "-p",
    "OOMPolicy=continue",
    node,
    aceWeaverPath,
    command,
    "--in-unit",
    ...passOn,
  ];
}

/**
 * Return whether `systemd-run --user` can be used on this machine. The program
 * alone isn't enough: a container or a remote login can have it without a user
 * session to start a unit in. `run` starts a program; tests replace it.
 */
export function systemdUsable(run = runProgram) {
  const works = (program, args) =>
    run(program, args, { timeoutSeconds: PROGRAM_TIMEOUT_SECONDS }).status ===
    0;

  return (
    works("systemd-run", ["--version"]) &&
    works("systemctl", ["--user", "show", "--property=Version"])
  );
}

/** Return whether the unit is running. */
export function unitActive(systemctl, unit) {
  return systemctl(["is-active", unit]).stdout === "active";
}
