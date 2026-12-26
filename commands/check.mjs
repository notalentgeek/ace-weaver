// Route of `ace-weaver check`, the old name of `ace-weaver render check`, kept
// for one more version

import { checkReport, checkStatus } from "../core/finding.mjs";
import { refuseArguments } from "../core/command_line.mjs";
import { runCheck } from "../controllers/check.mjs";
import { WARNING } from "../log_strings.mjs";

/**
 * Run `ace-weaver render check` under its old name, after a warning on
 * standard error, and return its exit status: 1 when the render couldn't run.
 */
export function checkCommand({
  findProject,
  overrides,
  positionals,
  stderr,
  stdout,
}) {
  refuseArguments("check", positionals);
  stderr.write(`${WARNING.shown(WARNING.checkMoved)}\n`);
  const findings = runCheck({ ...overrides, projectPath: findProject() });
  stdout.write(`${checkReport(findings).join("\n")}\n`);

  return checkStatus(findings);
}
