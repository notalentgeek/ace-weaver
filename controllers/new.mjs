// Steps of `ace-weaver new`

import { AceWeaverError, UsageError } from "../errors.mjs";
import {
  aceWeaverVersion,
  FONT_DIR,
  MONOGRAM_EXAMPLE_FILE,
  MONOGRAM_FILE,
  shownPath,
  SKILLS_DIR,
  TEMPLATE_DIR,
} from "../adapters/ace_weaver_paths.mjs";
import {
  applyStep,
  assertDirectory,
  exists,
  isFolderOnDisk,
  listNames,
} from "../adapters/file_system.mjs";
import {
  describeStep,
  folderNameFor,
  KEBAB,
  planNew,
  PUBLIC_PARENTS,
  slugHelp,
  splitSlug,
  unlistedNameParts,
  validateSlug,
} from "../core/project_name.mjs";
import { ERROR, WARNING } from "../log_strings.mjs";
import { FFMPEG, inPublic, publicPath } from "../project_paths.mjs";
import { FOLDER, QUESTION, RESULT } from "../strings.mjs";
import { localDate } from "../helpers/date.mjs";
import { noKeyboard } from "../adapters/terminal.mjs";
import { offerToLists } from "./list_offer.mjs";
import {
  parseDate,
  parseIndex,
  parseRootNumber,
} from "../core/command_line.mjs";
import { planDemo, writeDemo } from "./demo.mjs";
import { preparePackages } from "./packages.mjs";
import { readKnownLists } from "./known_lists.mjs";
import { readSettings, SETTINGS_FILE } from "../adapters/settings.mjs";
import { rootLines } from "../core/list.mjs";
import path from "node:path";

/**
 * Run `ace-weaver new`: validate, plan, then act unless `dryRun` is set.
 *
 * Every input is checked before the first change, so a bad date never leaves a
 * half-made folder behind. Returns the plan and the printed lines.
 */
export function runNew({
  slug,
  root,
  index,
  date,
  dryRun,
  demo = false,
  sport,
  venue,
  sessionType,
  templateDir = TEMPLATE_DIR,
  fontDir = FONT_DIR,
  skillsDir = SKILLS_DIR,
  monogramFile = exists(MONOGRAM_FILE) ? MONOGRAM_FILE : MONOGRAM_EXAMPLE_FILE,
  ask = noKeyboard,
  demoFfmpeg,
  encode,
  packages = preparePackages,
  say = () => {},
  now = new Date(),
  settingsFile = SETTINGS_FILE,
  choose = () => ({ answer: undefined, keyboard: false }),
  isFolder = isFolderOnDisk,
  version = aceWeaverVersion(),
}) {
  const lists = readKnownLists(settingsFile);

  // Without a slug, the wizard asks for each part, and the slug is built from
  // the answers. The answers are passed on as flags, so a two-word venue or a
  // new value splits the way it was chosen.
  const given =
    slug === undefined
      ? {
          ...chooseSlugParts(lists, { choose, sport, venue, sessionType }),
          fromWizard: true,
        }
      : { slug, sport, venue, sessionType };
  if (given.fromWizard) {
    given.slug = `${given.sport}-${given.venue}-${given.sessionType}`;
  }
  validateSlug(given.slug);
  slug = given.slug;
  const name = splitSlug({ ...lists, ...given });
  const parsedIndex = index === undefined ? undefined : parseIndex(index);
  const parsedDate = parseDate(date ?? localDate(now));

  // Without `--root`, the WIP roots in `settings.json` are offered, every input
  // having been checked first.
  const chosen =
    root === undefined
      ? chooseRoot(readSettings(settingsFile).wip_roots, {
          choose,
          isFolder,
          dryRun,
        })
      : { root, lines: [] };
  const rootPath = path.resolve(chosen.root);
  assertDirectory(rootPath, FOLDER.root);
  assertDirectory(templateDir, FOLDER.template);
  assertDirectory(fontDir, FOLDER.font);

  const siblings = listNames(rootPath);
  const projectPath = path.join(
    rootPath,
    folderNameFor({ slug, index: parsedIndex, date: parsedDate, siblings }),
  );
  if (exists(projectPath)) {
    assertDirectory(projectPath, FOLDER.project);
  }

  // Entries inside `public/` are listed as `public/<name>`, so `planNew` can
  // tell a reused project's `public/clips/` from a stray `clips/` at the top.
  // The parents of nested folders are listed one level deeper, such as
  // `public/audio/recipe`.
  const existing = [
    ...listNames(projectPath),
    ...listNames(publicPath(projectPath)).map(inPublic),
    ...PUBLIC_PARENTS.flatMap((parent) =>
      listNames(publicPath(projectPath, parent)).map((name) =>
        inPublic(`${parent}/${name}`),
      ),
    ),
  ];
  const plan = planNew({
    slug,
    root: rootPath,
    index: parsedIndex,
    date: parsedDate,
    siblings,
    existing,
    name,
    signOffText: readSettings(settingsFile).sign_off_text,
    version,
  });

  const demoPlan = demo
    ? planDemo({
        projectPath,
        sport: name.sport,
        venue: name.venue,
        settingsFile,
        templateDir,
        compositionDate: parsedDate.compact,
      })
    : null;
  if (demoPlan !== null) {
    const taken = demoPlan.files.filter((file) =>
      exists(path.join(projectPath, file)),
    );
    if (taken.length > 0) {
      throw new AceWeaverError(ERROR.demoWouldOverwrite(taken));
    }
    if (
      !dryRun &&
      encode === undefined &&
      demoFfmpeg !== undefined &&
      !exists(demoFfmpeg)
    ) {
      throw new AceWeaverError(ERROR.packagesMissing(demoFfmpeg, templateDir));
    }
  }

  const lines = [
    ...chosen.lines,
    ...plan.steps.map((step) => describeStep(step, dryRun)),
  ];
  if (!dryRun) {
    for (const step of plan.steps) {
      // A reused project gets the template and Skill files it lacks.
      if (step.exists && !["skills", "template"].includes(step.kind)) {
        continue;
      }
      applyStep(step, { fontDir, monogramFile, skillsDir, templateDir });
    }

    // The packages are copied from the shared folder, so only the first
    // project of a lock file waits for a download.
    packages({ projectPath, say });
  }
  if (demoPlan !== null) {
    for (const file of demoPlan.files) {
      lines.push(RESULT.stepWritten(dryRun, path.join(projectPath, file)));
    }
    if (!dryRun) {
      const ffmpeg = demoFfmpeg ?? path.join(projectPath, FFMPEG);
      if (encode === undefined && !exists(ffmpeg)) {
        const remotionPath = path.join(projectPath, "remotion");

        throw new AceWeaverError(ERROR.packagesMissing(ffmpeg, remotionPath));
      }
      writeDemo({ projectPath, demoPlan, demoFfmpeg: ffmpeg, encode });
    }
  }

  // The project already uses every part of its name; only the lists wait. A
  // demo's name parts are made up, so they never join the lists.
  const unlisted = unlistedNameParts(name, lists);
  const offer = demo
    ? { lines: [], declined: unlisted }
    : offerToLists(unlisted, { ask, dryRun, settingsFile });
  lines.push(...offer.lines);
  for (const { value } of offer.declined) {
    lines.push(RESULT.keptOutOfList(value, shownPath(settingsFile)));
  }

  return { plan, lines, demoPlan };
}

/**
 * Ask for the sport, the venue, and the session type of a new project, for
 * `ace-weaver new` run without a slug. Each question lists the known values,
 * numbered from 0 in the list's own order, and a last number to type a new
 * value; Enter takes number 0, the default; a new value isn't added to a list
 * here, because `ace-weaver new` offers it afterwards like any unlisted part of
 * a slug. A part already given as a flag isn't asked. `choose(question)`
 * returns `{ answer, keyboard }`. Without a keyboard there is nobody to choose,
 * so the run stops as if no slug was given. Returns
 * `{ sport, venue, sessionType }`.
 */
export function chooseSlugParts(lists, { choose, sport, venue, sessionType }) {
  const parts = [
    ["sport", "sports", lists.sports, sport],
    ["venue", "venues", lists.venues, venue],
    ["session type", "session types", lists.sessionTypes, sessionType],
  ];
  const chosen = [];
  for (const [kind, plural, values, flag] of parts) {
    if (flag !== undefined) {
      chosen.push(flag);

      continue;
    }
    const lines = values.map((value, i) => `  ${i}) ${value}`);
    lines.push(QUESTION.typeANewValue(values.length, kind));
    const question = QUESTION.chooseValue(plural, lines.join("\n"), kind);
    let value;
    let note = "";
    while (value === undefined) {
      let { answer, keyboard } = choose(
        note === "" ? question : `${note}\n${question}`,
      );
      if (!keyboard) {
        throw new UsageError(ERROR.needsSlugOrKeyboard(slugHelp(lists)));
      }
      note = "";

      // Enter takes number 0, the default.
      if (answer === "") {
        answer = "0";
      }
      if (!/^\d+$/.test(answer) || Number(answer) > values.length) {
        note = RESULT.chooseANumber(values.length, answer);

        continue;
      }
      if (Number(answer) < values.length) {
        value = values[Number(answer)];

        continue;
      }

      // A new value that isn't lowercase kebab-case goes back to the list.
      const typed = choose(QUESTION.newValue(kind));
      if (!typed.keyboard) {
        throw new UsageError(ERROR.noKeyboardToType(kind));
      }
      if (KEBAB.test(typed.answer)) {
        value = typed.answer;
      } else {
        note = RESULT.notKebab(kind, typed.answer);
      }
    }
    chosen.push(value);
  }
  const [chosenSport, chosenVenue, chosenSessionType] = chosen;

  return {
    sport: chosenSport,
    venue: chosenVenue,
    sessionType: chosenSessionType,
  };
}

/**
 * Choose the WIP root for `ace-weaver new`. `choose(question)` returns
 * `{ answer, keyboard }`. The default is the first root that is plugged in; an
 * empty answer takes it, and without a keyboard it is taken with a warning. A
 * root that isn't plugged in is refused and asked again. Returns
 * `{ root, lines }`.
 */
export function chooseRoot(roots, { choose, dryRun, isFolder }) {
  if (roots.length === 0) {
    throw new UsageError(ERROR.noWipRoot);
  }
  const fallback = roots.findIndex((root) => isFolder(root));
  if (fallback === -1) {
    throw new AceWeaverError(
      ERROR.noWipRootPluggedIn(rootLines(roots, isFolder).join("\n")),
    );
  }
  if (dryRun) {
    return {
      root: roots[fallback],
      lines: [RESULT.wouldUseWipRoot(fallback, roots[fallback])],
    };
  }
  const question = QUESTION.chooseWipRoot(
    rootLines(roots, isFolder).join("\n"),
    fallback,
  );
  for (;;) {
    const { answer, keyboard } = choose(question);
    if (!keyboard) {
      return {
        root: roots[fallback],
        lines: [
          WARNING.shown(WARNING.wipRootByDefault(fallback, roots[fallback])),
        ],
      };
    }
    if (answer === "") {
      return { root: roots[fallback], lines: [] };
    }
    let index;
    try {
      index = parseRootNumber(answer, roots);
    } catch {
      continue;
    }
    if (isFolder(roots[index])) {
      return { root: roots[index], lines: [] };
    }
  }
}
