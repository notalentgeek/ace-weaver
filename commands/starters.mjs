// Route of `ace-weaver starters`

import { refuseArguments } from "../core/command_line.mjs";
import { runStarters } from "../controllers/starters.mjs";

/** Run `ace-weaver starters` and return the exit status. */
export function startersCommand({
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("starters", positionals);
  const lines = runStarters({
    ...overrides,
    projectPath: findProject(),
    dryRun: options["dry-run"],
  });
  for (const line of lines) {
    stdout.write(`${line}\n`);
  }

  return 0;
}
