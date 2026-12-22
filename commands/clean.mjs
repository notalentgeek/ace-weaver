// Route of `ace-weaver clean`

import { pick } from "../helpers/object.mjs";
import { refuseArguments } from "../core/command_line.mjs";
import { runClean } from "../controllers/clean.mjs";

/** Run `ace-weaver clean` and return the exit status. */
export function cleanCommand({
  ask,
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("clean", positionals);
  const lines = runClean({
    confirm: (question) => ask(question, false).yes,
    ...pick(overrides, ["systemctl", "confirm"]),
    projectPath: findProject(),
    yes: options.yes,
    dryRun: options["dry-run"],
  });
  for (const line of lines) {
    stdout.write(`${line}\n`);
  }

  return 0;
}
