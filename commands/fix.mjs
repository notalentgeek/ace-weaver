// Route of `ace-weaver fix`

import { ERROR_LINE } from "../log_strings.mjs";
import { refuseArguments } from "../core/command_line.mjs";
import { runFix } from "../controllers/fix.mjs";

/** Run `ace-weaver fix` and return the exit status. */
export function fixCommand({
  ask,
  findProject,
  options,
  overrides,
  positionals,
  stderr,
  stdout,
}) {
  refuseArguments("fix", positionals);
  const { lines, refused } = runFix({
    ask: (question) => ask(question, true),
    confirm: (question, shown) => {
      stdout.write(`${shown.splice(0).join("\n")}\n`);

      return ask(question, false);
    },
    ...overrides,
    projectPath: findProject(),
    dryRun: options["dry-run"],
    yes: options.yes,
  });
  if (lines.length > 0) {
    stdout.write(`${lines.join("\n")}\n`);
  }
  if (refused === undefined) {
    return 0;
  }
  stderr.write(ERROR_LINE(refused));

  return 1;
}
