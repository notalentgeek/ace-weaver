// The steps of `ace-weaver config`: the WIP roots, and the order of the lists.
// Number 0 of each list is the default.

import { AceWeaverError, UsageError } from "../errors.mjs";
import {
  addRoot,
  deleteRoot,
  makeDefaultRoot,
  orderedLines,
  reorderList,
  rootLines,
} from "../core/list.mjs";
import {
  copyFile,
  exists,
  isFolderOnDisk,
  makeFolder,
  readText,
} from "../adapters/file_system.mjs";
import { ERROR } from "../log_strings.mjs";
import { MONOGRAM_FILE, shownPath } from "../adapters/ace_weaver_paths.mjs";
import { parseRootNumber } from "../core/command_line.mjs";
import { QUESTION, RESULT } from "../strings.mjs";
import {
  readSessionTypes,
  readSettings,
  readShotTypes,
  readVenues,
  SETTINGS_FILE,
  updateSettings,
  writeSessionTypes,
  writeShotTypes,
  writeVenues,
} from "../adapters/settings.mjs";
import path from "node:path";

// Each ordered list is keyed by its config name, with how to read it from the
// settings file, and how to write a new order back.
export const ORDERED_LISTS = {
  sports: {
    read: (settingsFile) => Object.keys(readShotTypes(settingsFile).sports),
    write: (settingsFile, values) => {
      const catalog = readShotTypes(settingsFile);
      writeShotTypes(settingsFile, {
        ...catalog,
        sports: Object.fromEntries(
          values.map((sport) => [sport, catalog.sports[sport]]),
        ),
      });
    },
  },
  venues: {
    read: readVenues,
    write: writeVenues,
  },
  "session-types": {
    read: readSessionTypes,
    write: writeSessionTypes,
  },
};

/**
 * Run one `ace-weaver config <list>` action on the sports, the venues, or the
 * session types: print the list, `move`, `sort`, or `order`. Writes
 * `settings.json` unless `dryRun` is set. Returns the lines to print.
 */
export function runConfigList({
  action,
  args = [],
  dryRun = false,
  list,
  settingsFile = SETTINGS_FILE,
}) {
  const entry = ORDERED_LISTS[list];
  const values = entry.read(settingsFile);
  if (action === undefined) {
    if (args.length > 0) {
      throw new UsageError(ERROR.unknownListAction(list, args[0]));
    }

    return orderedLines(values);
  }
  const result = reorderList(values, action, args);
  if (result === undefined) {
    throw new UsageError(ERROR.unknownListAction(list, action));
  }
  if (!dryRun) {
    entry.write(settingsFile, result.next);
  }

  return [
    dryRun ? RESULT.wouldHave(result.done) : result.done,
    ...orderedLines(result.next),
  ];
}

/**
 * Run `ace-weaver config monogram <file>`: check that `file` is an SVG, then
 * copy it to `monogramFile`, which `ace-weaver new` copies into every new
 * project. Writes nothing when `dryRun` is set. Returns the lines to print.
 */
export function runConfigMonogram({
  args,
  dryRun = false,
  monogramFile = MONOGRAM_FILE,
}) {
  if (args.length !== 1) {
    throw new UsageError(ERROR.monogramTakesOne(args.length));
  }
  const [file] = args;
  if (!exists(file)) {
    throw new AceWeaverError(ERROR.monogramMissing(file));
  }
  if (!isSvg(file)) {
    throw new AceWeaverError(ERROR.notSvg(file));
  }
  const done = RESULT.savedMonogram(shownPath(monogramFile));
  if (dryRun) {
    return [RESULT.wouldHave(done)];
  }
  makeFolder(path.dirname(monogramFile));
  copyFile(file, monogramFile);

  return [done, RESULT.monogramUsed];
}

/**
 * Run one direct `ace-weaver config wip-roots` action: `list`, `add`, `delete`,
 * `default`, `move`, `sort`, or `order`. Writes `settings.json` unless `dryRun`
 * is set. Returns the lines to print.
 */
export function runConfigRoots({
  action,
  argument,
  dryRun = false,
  extras = [],
  isFolder = isFolderOnDisk,
  settingsFile = SETTINGS_FILE,
}) {
  const roots = readSettings(settingsFile).wip_roots;

  // A root is named by its resolved path, as `add` stores it.
  const reordered = reorderList(
    roots,
    action,
    [argument, ...extras].filter((arg) => arg !== undefined),
    (text) => path.resolve(text),
  );
  if (reordered !== undefined) {
    if (!dryRun) {
      updateSettings(settingsFile, { wip_roots: reordered.next });
    }

    return [
      dryRun ? RESULT.wouldHave(reordered.done) : reordered.done,
      ...rootLines(reordered.next, isFolder),
    ];
  }
  if (extras.length > 0) {
    throw new UsageError(
      ERROR.wipRootArguments(action, action === undefined ? 0 : 1),
    );
  }
  let next;
  let done;
  switch (action) {
    case undefined:
      return rootLines(roots, isFolder);
    case "add": {
      next = addRoot(roots, argument, isFolder);
      done = RESULT.addedWipRoot(next.length - 1, next.at(-1));

      break;
    }
    case "delete": {
      const index = parseRootNumber(argument, roots);
      next = deleteRoot(roots, index);
      done = RESULT.deletedWipRoot(index, roots[index]);

      break;
    }
    case "default": {
      const index = parseRootNumber(argument, roots);
      next = makeDefaultRoot(roots, index);
      done = RESULT.madeDefault(index, roots[index]);

      break;
    }
    default:
      throw new UsageError(ERROR.unknownWipRootAction(action));
  }
  if (!dryRun) {
    updateSettings(settingsFile, { wip_roots: next });
  }

  return [dryRun ? RESULT.wouldHave(done) : done, ...rootLines(next, isFolder)];
}

/**
 * Run the `ace-weaver config` wizard: show the WIP roots, then a menu of
 * one-letter choices, until `q`. `read(question)` returns
 * `{ answer, keyboard }`. Each change is saved at once, unless `dryRun` is set.
 * Without a keyboard it prints the roots and the direct commands, and changes
 * nothing.
 */
export function runConfigWizard({
  dryRun = false,
  isFolder = isFolderOnDisk,
  read,
  settingsFile = SETTINGS_FILE,
  write,
}) {
  let roots = readSettings(settingsFile).wip_roots;
  const show = () =>
    write(RESULT.wipRoots(rootLines(roots, isFolder).join("\n")));
  const save = (next, done) => {
    roots = next;
    if (!dryRun) {
      updateSettings(settingsFile, { wip_roots: roots });
    }
    write(`${dryRun ? RESULT.wouldHave(done) : done}\n\n`);
  };
  show();
  for (;;) {
    const { answer, keyboard } = read(QUESTION.configMenu);
    if (!keyboard) {
      write(RESULT.noKeyboardForWizard);

      return;
    }
    const choice = answer.toLowerCase();
    try {
      if (choice === "q") {
        return;
      }
      if (choice === "a") {
        const folder = read(QUESTION.folderToAdd).answer;
        const next = addRoot(roots, folder, isFolder);
        save(next, RESULT.addedWipRoot(next.length - 1, next.at(-1)));
      } else if (choice === "d") {
        const index = parseRootNumber(
          read(QUESTION.numberToDelete).answer,
          roots,
        );
        save(
          deleteRoot(roots, index),
          RESULT.deletedWipRoot(index, roots[index]),
        );
      } else if (choice === "s") {
        const index = parseRootNumber(
          read(QUESTION.numberToMakeDefault).answer,
          roots,
        );
        save(
          makeDefaultRoot(roots, index),
          RESULT.madeDefault(index, roots[index]),
        );
      } else if (choice === "o") {
        const list = read(QUESTION.whichList).answer;
        if (list !== "wip-roots" && !(list in ORDERED_LISTS)) {
          write(RESULT.chooseAList(list));

          continue;
        }
        const values =
          list === "wip-roots" ? roots : ORDERED_LISTS[list].read(settingsFile);
        const shown =
          list === "wip-roots"
            ? rootLines(values, isFolder)
            : orderedLines(values);
        write(`${shown.join("\n")}\n`);
        const [action, ...args] = (read(QUESTION.listAction).answer ?? "")
          .split(/\s+/)
          .filter(Boolean);
        if (list === "wip-roots") {
          const result = reorderList(roots, action, args, (text) =>
            path.resolve(text),
          );
          if (result === undefined) {
            throw new UsageError(ERROR.unknownWizardAction(action ?? ""));
          }
          save(result.next, result.done);
        } else {
          if (action === undefined) {
            throw new UsageError(ERROR.noWizardAction);
          }
          const options = { list, action, args, settingsFile, dryRun };
          write(`${runConfigList(options).join("\n")}\n\n`);

          continue;
        }
      } else {
        write(RESULT.chooseALetter(answer));

        continue;
      }
    } catch (error) {
      if (!(error instanceof UsageError)) {
        throw error;
      }
      write(`${error.message}\n\n`);
    }
    show();
  }
}

/** Return whether `file` is named `.svg` and its first element is `<svg>`. */
function isSvg(file) {
  if (path.extname(file).toLowerCase() !== ".svg") {
    return false;
  }
  const text = readText(file).replace(/<\?xml[^>]*\?>|<!--[\s\S]*?-->/g, "");

  return /^\s*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(text);
}
