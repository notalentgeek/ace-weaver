// Route of `ace-weaver scenes`

import { GUIDE, RESULT } from "../strings.mjs";
import { refuseArguments } from "../core/command_line.mjs";
import { runScenes } from "../controllers/scenes.mjs";

/** Run `ace-weaver scenes` and return the exit status. */
export function scenesCommand({
  ask,
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  refuseArguments("scenes", positionals);
  const { fps, lines, prompt, renames, scenePath, text, timeline } = runScenes({
    projectPath: findProject(),
    force: options.force,
    dryRun: options["dry-run"],
    ask: (question) => ask(question, true),
    ...overrides,
  });
  for (const line of lines) {
    stdout.write(`${line}\n`);
  }
  for (const clip of renames) {
    stdout.write(RESULT.renamedClip(options["dry-run"], clip.name, clip.clean));
  }
  const body = timeline.scenes.length - 1;
  const seconds = (timeline.total_frames / fps).toFixed(1);
  if (options["dry-run"]) {
    stdout.write(text);
    stdout.write(RESULT.dryRunScenes(body, seconds));
  } else {
    stdout.write(RESULT.wroteScenes(scenePath, body, seconds));
  }

  // The dry run prints the prompt too, so the `/draft-composition` Skill can
  // read its rules without writing the scene file.
  stdout.write(GUIDE.arrangeScenes(prompt));

  return 0;
}
