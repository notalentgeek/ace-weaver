// Route of `ace-weaver preview`

import {
  parseScenesOption,
  parseVideosOption,
  refuseArguments,
} from "../core/command_line.mjs";
import { runPreview } from "../controllers/preview.mjs";

/** Run `ace-weaver preview` and return the exit status. */
export function previewCommand({
  askToStop,
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("preview", positionals);
  let status = 0;
  const lines = runPreview(
    {
      projectPath: findProject(),
      options,
      dryRun: options["dry-run"],
      inUnit: options["in-unit"],
      scenes: parseScenesOption(options.scenes),
      videos: parseVideosOption(options.videos),
    },
    {
      ask: askToStop,
      reportFailure: () => {
        status = 1;
      },
      ...overrides,
    },
  );
  for (const line of lines) {
    stdout.write(`${line}\n`);
  }

  return status;
}
