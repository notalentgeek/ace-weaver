// Route of `ace-weaver compositions`

import { refuseArguments } from "../core/command_line.mjs";
import { RESULT } from "../strings.mjs";
import { runCompositions } from "../controllers/compositions.mjs";

/** Run `ace-weaver compositions` and return the exit status. */
export function compositionsCommand({
  ask,
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("compositions", positionals);
  const { deleted, deliverables, orphans } = runCompositions({
    confirm: (question) => ask(question, false).yes,
    ...overrides,
    projectPath: findProject(),
    dryRun: options["dry-run"],
  });
  for (const { name, scenePath } of deliverables) {
    stdout.write(RESULT.thinFile(options["dry-run"], name, scenePath));
  }
  stdout.write(RESULT.rootFile(options["dry-run"], deliverables.length));
  for (const n of orphans) {
    stdout.write(
      deleted.includes(n) ? RESULT.deletedThinFile(n) : RESULT.keptThinFile(n),
    );
  }

  return 0;
}
