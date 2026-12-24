// Route of `ace-weaver background`

import { ERROR } from "../log_strings.mjs";
import { parseSeconds } from "../core/command_line.mjs";
import { runBackground } from "../controllers/background.mjs";
import { UsageError } from "../errors.mjs";
import path from "node:path";

/** Run `ace-weaver background` and return the exit status. */
export function backgroundCommand({
  cwd,
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  if (positionals.length !== 1) {
    throw new UsageError(ERROR.backgroundTakesOne(positionals.length));
  }
  const lines = runBackground({
    ...overrides,
    projectPath: findProject(),
    sketch: path.resolve(cwd, positionals[0]),
    seconds: parseSeconds(options.seconds),
    name: options.name ?? null,
    dryRun: options["dry-run"],
  });
  for (const line of lines) {
    stdout.write(`${line}\n`);
  }

  return 0;
}
