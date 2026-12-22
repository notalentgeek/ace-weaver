// Route of `ace-weaver retime`

import { inPublic } from "../project_paths.mjs";
import { pick } from "../helpers/object.mjs";
import { refuseArguments } from "../core/command_line.mjs";
import { RESULT } from "../strings.mjs";
import { runRetime } from "../controllers/remeasure_scenes.mjs";

/** Run `ace-weaver retime` and return the exit status. */
export function retimeCommand({
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("retime", positionals);
  const written = runRetime({
    ...pick(overrides, ["measure"]),
    projectPath: findProject(),
    dryRun: options["dry-run"],
  });
  if (written.length === 0) {
    stdout.write(RESULT.framesAlreadyRight);
  }
  for (const scenePath of written) {
    stdout.write(
      RESULT.updatedSceneFile(options["dry-run"], inPublic(scenePath)),
    );
  }

  return 0;
}
