// Route of `ace-weaver fps`

import { ERROR } from "../log_strings.mjs";
import { PROJECT_FILE } from "../project_paths.mjs";
import { RESULT } from "../strings.mjs";
import { runFps } from "../controllers/fps.mjs";
import { UsageError } from "../errors.mjs";

/** Run `ace-weaver fps` and return the exit status. */
export function fpsCommand({ cwd, options, overrides, positionals, stdout }) {
  if (positionals.length > 1) {
    throw new UsageError(ERROR.fpsTakesOne(positionals.length));
  }
  const { after, before, changed } = runFps({
    ...overrides,
    cwd,
    value: positionals[0],
    dryRun: options["dry-run"],
  });
  if (positionals[0] === undefined) {
    stdout.write(`${before}\n`);
  } else if (!changed) {
    stdout.write(RESULT.fpsUnchanged(after, PROJECT_FILE));
  } else {
    stdout.write(
      RESULT.fpsSet(options["dry-run"], before, after, PROJECT_FILE),
    );
  }

  return 0;
}
