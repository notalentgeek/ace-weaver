// Route of `ace-weaver enumerate`

import { refuseArguments } from "../core/command_line.mjs";
import { RESULT } from "../strings.mjs";
import { runEnumerate } from "../controllers/enumerate.mjs";

/** Run `ace-weaver enumerate` and return the exit status. */
export function enumerateCommand({
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("enumerate", positionals);
  const { instructions, lines, plan } = runEnumerate({
    projectPath: findProject(),
    dryRun: options["dry-run"],
    ...overrides,
  });
  if (lines.length > 0) {
    stdout.write(`${lines.join("\n")}\n`);
  }
  if (plan.renames.length === 0) {
    stdout.write(RESULT.noVideoToNumber);

    return 0;
  }
  stdout.write(
    options["dry-run"] ? RESULT.dryRunRename : `\n${instructions}\n`,
  );

  return 0;
}
