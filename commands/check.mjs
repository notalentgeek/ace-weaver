// Route of `ace-weaver check`

import { checkReport, checkStatus } from "../core/finding.mjs";
import { refuseArguments } from "../core/command_line.mjs";
import { runCheck } from "../controllers/check.mjs";

/**
 * Run `ace-weaver check` and return the exit status: 1 with an error or a
 * broken convention.
 */
export function checkCommand({ findProject, overrides, positionals, stdout }) {
  refuseArguments("check", positionals);
  const findings = runCheck({ ...overrides, projectPath: findProject() });
  stdout.write(`${checkReport(findings).join("\n")}\n`);

  return checkStatus(findings);
}
