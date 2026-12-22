// Route of `ace-weaver new`

import { ERROR } from "../log_strings.mjs";
import { RESULT } from "../strings.mjs";
import { runNew } from "../controllers/new.mjs";
import { UsageError } from "../errors.mjs";
import path from "node:path";

/** Run `ace-weaver new` and return the exit status. */
export function newCommand({
  ask,
  choose,
  options,
  overrides,
  positionals,
  stdout,
}) {
  if (positionals.length > 1) {
    throw new UsageError(ERROR.newTakesOneSlug(positionals.length));
  }
  const { demoPlan, lines, plan } = runNew({
    slug: positionals[0],
    root: options.root,
    index: options.index,
    date: options.date,
    demo: options.demo,
    sport: options.sport,
    venue: options.venue,
    sessionType: options["session-type"],
    dryRun: options["dry-run"],
    ask: (question) => ask(question, true),
    choose,
    ...overrides,
  });
  stdout.write(`${lines.join("\n")}\n`);
  stdout.write(
    options["dry-run"]
      ? RESULT.dryRunNew(plan.folderName)
      : RESULT.projectReady(
          plan.reuse,
          plan.projectPath,
          newNextStep({ projectPath: plan.projectPath, demoPlan }),
        ),
  );

  return 0;
}

/**
 * Return the next-step lines `ace-weaver new` prints after it scaffolds a
 * project.
 */
export function newNextStep({ demoPlan, projectPath }) {
  const remotionPath = path.join(projectPath, "remotion");
  if (!demoPlan) {
    return RESULT.nextExport(remotionPath);
  }

  // The whole demo is rendered, because a shorter frame range leaves out the
  // later layouts and the sign-off.
  return RESULT.nextRenderDemo(
    remotionPath,
    demoPlan.timeline.total_frames,
    projectPath,
  );
}
