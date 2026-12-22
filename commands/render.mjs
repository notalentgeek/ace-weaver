// Route of `ace-weaver render`, `ace-weaver render stop`, and
// `ace-weaver render status`

import { ERROR } from "../log_strings.mjs";
import { parseVideosOption, RENDER_DEFAULTS } from "../core/command_line.mjs";
import { pick } from "../helpers/object.mjs";
import { quoted } from "../helpers/text.mjs";
import { runRender } from "../controllers/render.mjs";
import {
  runRenderStatus,
  runRenderStop,
} from "../controllers/render_control.mjs";
import { UsageError } from "../errors.mjs";

/**
 * Run `ace-weaver render` or one of its two actions, and return the exit
 * status.
 */
export function renderCommand({
  askToStop,
  findProject,
  options,
  overrides,
  positionals,
  stdout,
}) {
  const [action, ...rest] = positionals;
  if (
    rest.length > 0 ||
    (action !== undefined && action !== "stop" && action !== "status")
  ) {
    throw new UsageError(ERROR.unknownRenderAction);
  }
  refuseOptions(action, options);
  let status = 0;
  for (const line of linesFor(action, {
    reportFailure: () => {
      status = 1;
    },
    options,
    findProject,
    askToStop,
    overrides,
  })) {
    stdout.write(`${line}\n`);
  }

  return status;
}

// Each action takes fewer options than the render itself.
function refuseOptions(action, options) {
  const own = action === "stop" ? [] : ["force"];
  const allowed = Object.keys(RENDER_DEFAULTS).concat(
    ["videos", "in-unit", "dry-run"],
    own,
  );
  const named = Object.keys(pick(options, allowed));
  const given = named.filter(
    (k) => options[k] !== undefined && options[k] !== false,
  );
  if (action !== undefined && given.length > 0) {
    const flags = quoted(given.map((k) => `--${k}`));

    throw new UsageError(
      action === "stop"
        ? ERROR.takesOnly("render stop", "`--force`", flags)
        : ERROR.takesNoOption("render status", flags),
    );
  }
  if (options.force && action !== "stop") {
    throw new UsageError(ERROR.forceBelongsToStop);
  }
}

function linesFor(
  action,
  { askToStop, findProject, options, overrides, reportFailure },
) {
  if (action === "stop") {
    return runRenderStop({
      ...pick(overrides, ["systemctl", "wait"]),
      projectPath: findProject(),
      force: options.force,
    });
  }
  if (action === "status") {
    return runRenderStatus({
      ...pick(overrides, ["systemctl", "hasSystemd"]),
      projectPath: findProject(),
    });
  }

  return runRender(
    {
      projectPath: findProject(),
      options,
      dryRun: options["dry-run"],
      inUnit: options["in-unit"],
      videos: parseVideosOption(options.videos),
    },
    { ask: askToStop, reportFailure, ...overrides },
  );
}
