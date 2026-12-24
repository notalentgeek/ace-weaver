// Route of `ace-weaver bed`

import { ERROR } from "../log_strings.mjs";
import { runBed } from "../controllers/bed.mjs";
import { UsageError } from "../errors.mjs";
import path from "node:path";

/** Run `ace-weaver bed` and return the exit status. */
export function bedCommand({
  cwd,
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  if (positionals.length !== 1) {
    throw new UsageError(ERROR.bedTakesOne(positionals.length));
  }
  const lines = runBed({
    ...overrides,
    projectPath: findProject(),
    recipe: path.resolve(cwd, positionals[0]),
    name: options.name ?? null,
    allowCrackle: options["allow-crackle"],
    noFold: options["no-fold"],
    dryRun: options["dry-run"],
  });
  for (const line of lines) {
    stdout.write(`${line}\n`);
  }

  return 0;
}
