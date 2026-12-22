// Route of `ace-weaver rename`

import { ERROR_LINE } from "../log_strings.mjs";
import { refuseArguments } from "../core/command_line.mjs";
import { runRename } from "../controllers/rename.mjs";

/** Run `ace-weaver rename` and return the exit status. */
export function renameCommand({
  ask,
  cwd,
  options,
  overrides,
  positionals,
  stderr,
  stdout,
}) {
  refuseArguments("rename", positionals);
  const { lines, refused } = runRename({
    ask: (question) => ask(question, true),
    confirm: (question, shown) => {
      stdout.write(`${shown.splice(0).join("\n")}\n`);

      return ask(question, false);
    },
    ...overrides,
    projectPath: cwd,
    parts: {
      index: options.index,
      date: options.date,
      sport: options.sport,
      venue: options.venue,
      sessionType: options["session-type"],
    },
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
