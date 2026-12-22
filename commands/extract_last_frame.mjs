// Route of `ace-weaver extract-last-frame`

import { refuseArguments } from "../core/command_line.mjs";
import { RESULT } from "../strings.mjs";
import { runExtractLastFrame } from "../controllers/extract_last_frame.mjs";

/** Run `ace-weaver extract-last-frame` and return the exit status. */
export function extractLastFrameCommand({
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("extract-last-frame", positionals);
  const pairs = runExtractLastFrame({
    ...overrides,
    projectPath: findProject(),
    dryRun: options["dry-run"],
  });
  for (const { clip, png } of pairs) {
    stdout.write(RESULT.lastFrame(options["dry-run"], png, clip));
  }
  if (pairs.length === 0) {
    stdout.write(RESULT.noVideo);
  }

  return 0;
}
