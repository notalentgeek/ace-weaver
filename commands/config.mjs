// `ace-weaver config` routes to the wizard, the WIP roots, and the lists.

import { ERROR } from "../log_strings.mjs";
import {
  ORDERED_LISTS,
  runConfigList,
  runConfigMonogram,
  runConfigRoots,
  runConfigWizard,
} from "../controllers/config.mjs";
import { pick } from "../helpers/object.mjs";
import { UsageError } from "../errors.mjs";

/** Run `ace-weaver config` and return the exit status. */
export function configCommand({
  choose,
  options,
  overrides,
  positionals,
  stdout,
}) {
  const [setting, action, argument, ...extras] = positionals;
  if (setting === undefined) {
    runConfigWizard({
      read: choose,
      write: (text) => stdout.write(text),
      dryRun: options["dry-run"],
      ...pick(overrides, ["settingsFile", "isFolder"]),
      ...(overrides.read ? { read: overrides.read } : {}),
    });

    return 0;
  }
  if (setting === "monogram") {
    const args = [action, argument, ...extras].filter((a) => a !== undefined);
    const lines = runConfigMonogram({
      args,
      dryRun: options["dry-run"],
      ...pick(overrides, ["monogramFile"]),
    });
    stdout.write(`${lines.join("\n")}\n`);

    return 0;
  }
  if (setting in ORDERED_LISTS) {
    const args = [argument, ...extras].filter((arg) => arg !== undefined);
    const lines = runConfigList({
      list: setting,
      action,
      args,
      ...pick(overrides, ["settingsFile"]),
      dryRun: options["dry-run"],
    });
    stdout.write(`${lines.join("\n")}\n`);

    return 0;
  }
  if (setting !== "wip-roots") {
    throw new UsageError(ERROR.unknownSetting(setting));
  }
  const lines = runConfigRoots({
    action,
    argument,
    extras,
    dryRun: options["dry-run"],
    ...pick(overrides, ["settingsFile", "isFolder"]),
  });
  stdout.write(`${lines.join("\n")}\n`);

  return 0;
}
