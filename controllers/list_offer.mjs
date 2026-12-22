// Offers a value no list holds to its list. The project uses the value first,
// and yes is the default. Without a keyboard, a sport, venue, or session type
// is added with a warning, and a new shot type stops the run, because only a
// person can tell a shot type from a stray word.

import { AceWeaverError } from "../errors.mjs";
import { COLLATOR } from "../helpers/sort_orders.mjs";
import { describeAddition, withShotType, withSport } from "../core/list.mjs";
import { ERROR, PROBLEM, WARNING } from "../log_strings.mjs";
import { PROJECT_FILE } from "../project_paths.mjs";
import { QUESTION, RESULT } from "../strings.mjs";
import {
  readSessionTypes,
  readShotTypes,
  readVenues,
  writeSessionTypes,
  writeShotTypes,
  writeVenues,
} from "../adapters/settings.mjs";
import { shownPath } from "../adapters/ace_weaver_paths.mjs";
import { unlistedShotTypes } from "../core/clip_name.mjs";
import { writeProject } from "../adapters/project/project.mjs";

/**
 * Offer each addition to its list. `ask(question)` returns `{ yes, keyboard }`;
 * without a keyboard it returns yes, the default. With `needsPerson`, a run
 * without a keyboard stops before any change instead. Returns the lines to
 * print and the additions kept out of the lists.
 */
export function offerToLists(
  additions,
  { ask, dryRun, needsPerson = false, settingsFile },
) {
  const lines = [];
  const declined = [];
  const added = [];
  const file = shownPath(settingsFile);
  for (const addition of additions) {
    const { value } = addition;
    if (dryRun) {
      lines.push(RESULT.wouldOffer(value, file));

      continue;
    }
    const { hint, what } = describeAddition(addition);
    const { keyboard, yes } = ask(QUESTION.addToList(value, what, hint, file));
    if (!keyboard && needsPerson) {
      throw needsPersonError(additions);
    }
    if (!yes) {
      declined.push(addition);

      continue;
    }
    const isNew = addToList(addition, settingsFile);
    added.push(addition);
    lines.push(
      isNew
        ? RESULT.addedToList(value, file)
        : RESULT.alreadyInList(value, file),
    );
    if (!keyboard) {
      lines.push(WARNING.shown(WARNING.addedByDefault(value, what, hint)));
    }
  }

  return { lines, declined, added };
}

// Without a keyboard, a new shot type stops the run, naming every clip and
// word, so a stray word never becomes a shot type unseen.
function needsPersonError(additions) {
  const items = additions.map((addition) => {
    const { hint, what } = describeAddition({ ...addition, clip: undefined });

    return PROBLEM.unknownShotTypeLine(
      addition.clip,
      addition.value,
      what,
      hint,
    );
  });

  return new AceWeaverError(ERROR.noKeyboardForShotType(items));
}

/**
 * Add one value to its list in the settings file, and return whether the list
 * lacked it. A new value goes to the end, so no known value changes its number.
 */
export function addToList({ kind, value, sport }, settingsFile) {
  if (kind === "venue" || kind === "session type") {
    const [read, write] =
      kind === "venue"
        ? [readVenues, writeVenues]
        : [readSessionTypes, writeSessionTypes];
    const list = read(settingsFile);
    if (list.includes(value)) {
      return false;
    }
    write(settingsFile, [...list, value]);

    return true;
  }
  const catalog = readShotTypes(settingsFile);
  writeShotTypes(
    settingsFile,
    kind === "sport"
      ? withSport(catalog, value)
      : withShotType(catalog, sport, value),
  );

  return true;
}

/**
 * Offer every shot type no list holds, one question each, naming the first clip
 * that carries it and any known shot type one letter away. Without a keyboard,
 * nothing is offered and the run stops, except for a sport `settings.json`
 * doesn't list.
 *
 * For a sport `settings.json` lists, yes adds the shot type there and no
 * keeps it in the project's `extra_shot_types`, so a later run accepts it
 * without asking. A sport `settings.json` doesn't list has no shot types of
 * its own, so every new one goes to `extra_shot_types` without asking, with or
 * without a keyboard. Returns the lines to print.
 */
export function offerShotTypes({
  parsed,
  known,
  sport,
  sportListed,
  project,
  projectPath,
  ask,
  dryRun,
  settingsFile,
}) {
  const additions = unlistedShotTypes({ parsed, known, sport });
  if (additions.length === 0) {
    return [];
  }
  let lines = [];
  let keep = [];
  if (sportListed) {
    const offer = offerToLists(additions, {
      ask,
      dryRun,
      needsPerson: true,
      settingsFile,
    });
    lines = offer.lines;
    keep = offer.declined;
  } else if (dryRun) {
    lines = additions.map(({ value }) =>
      RESULT.wouldKeepInProject(value, PROJECT_FILE),
    );
  } else {
    keep = additions;
  }
  if (keep.length > 0) {
    const extras = [
      ...new Set([
        ...project.extra_shot_types,
        ...keep.map(({ value }) => value),
      ]),
    ].sort(COLLATOR.compare);
    writeProject(projectPath, { ...project, extra_shot_types: extras });
    for (const { value } of keep) {
      lines.push(
        sportListed
          ? RESULT.keptInProject(value, PROJECT_FILE)
          : RESULT.keptForUnlistedSport(value, PROJECT_FILE, sport),
      );
    }
  }

  return lines;
}
