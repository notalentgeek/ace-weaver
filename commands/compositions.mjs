// Route of `ace-weaver compositions`

import { refuseArguments } from "../core/command_line.mjs";
import { RESULT } from "../strings.mjs";
import { runCompositions } from "../controllers/compositions.mjs";

/** Run `ace-weaver compositions` and return the exit status. */
export function compositionsCommand({
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("compositions", positionals);
  const { deliverables } = runCompositions({
    ...overrides,
    projectPath: findProject(),
    dryRun: options["dry-run"],
  });
  for (const { name, scenePath } of deliverables) {
    stdout.write(RESULT.listedDeliverable(options["dry-run"], name, scenePath));
  }
  stdout.write(RESULT.rootFile(options["dry-run"]));

  return 0;
}
