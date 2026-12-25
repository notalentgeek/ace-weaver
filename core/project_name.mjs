// This file decides a project's name: its index, date, sport, venue, and
// session type, and every name derived from them.

import { AceWeaverError, UsageError } from "../errors.mjs";
import { DEFAULT_FPS } from "../values.mjs";
import { ERROR, PROBLEM } from "../log_strings.mjs";
import { GUIDE, RESULT } from "../strings.mjs";
import {
  inPublic,
  MONOGRAM,
  PROJECT_FILE,
  PROJECT_SKILLS_FOLDER,
  publicPath,
} from "../project_paths.mjs";
import { isFilledText } from "../helpers/text.mjs";
import { longestPrefix, pascalCase } from "../helpers/text.mjs";
import path from "node:path";

export const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
export const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// The pattern matches a project folder name and captures its index. The
// index may be padded (`01-`), so the capture is read as a number, never
// compared as text.
const PROJECT_FOLDER_PATTERN = /^(\d+)-\d{4}-\d{2}-\d{2}-[a-z0-9]/;

// Folders at the Top of a Project
const PROJECT_FOLDERS = Object.freeze([
  "public",
  "raw",
  "remotion",
  "render",
  "resolve",
]);

// `public/` holds only the files a render reads. This is because Remotion
// copies the whole folder on every render call, so `raw/`, `render/`, and
// `remotion/node_modules/` stay outside it. Each `recipe/` folder holds the
// code that made the media beside it: the Processing sketch of a background,
// and the SuperCollider recipe of a bed. A recipe is small text, so the copy
// Remotion makes costs almost nothing.
const PUBLIC_FOLDERS = Object.freeze([
  "audio",
  "audio/recipe",
  "backgrounds",
  "backgrounds/recipe",
  "clips",
  "fonts",
  "scenes",
]);

// The folders of `public/` that hold a folder of their own, here `audio` and
// `backgrounds`. `ace-weaver new` lists one level inside each, so a reused
// project's `recipe/` folders are kept rather than reported as new.
export const PUBLIC_PARENTS = Object.freeze([
  ...new Set(
    PUBLIC_FOLDERS.filter((name) => name.includes("/")).map(
      (name) => name.split("/")[0],
    ),
  ),
]);

const SLUG_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+){2,}$/;

// ------------------------------------------------------------
// Planning a New Project
// ------------------------------------------------------------

/**
 * Decide everything `ace-weaver new` will do, from plain values.
 *
 * `siblings` lists the folder names already in the root, and `existing` lists
 * the entries already inside the project folder, empty when the folder is
 * absent. The plan is only data, so the dry run and the real run print the same
 * lines.
 */
export function planNew({
  date,
  existing,
  index,
  name,
  root,
  siblings,
  signOffText,
  slug,
  version,
}) {
  const resolvedIndex = index ?? nextIndex(siblings);
  const folderName = folderNameFor({
    slug,
    index: resolvedIndex,
    date,
    siblings,
  });
  const projectPath = path.join(root, folderName);
  const present = new Set(existing);
  const reuse = siblings.includes(folderName);
  const steps = [];
  steps.push({ kind: "folder", target: projectPath, exists: reuse });
  for (const name of PROJECT_FOLDERS) {
    if (name === "remotion") {
      continue;
    }
    steps.push({
      kind: "folder",
      target: path.join(projectPath, name),
      exists: present.has(name),
    });
  }
  for (const name of PUBLIC_FOLDERS) {
    steps.push({
      kind: "folder",
      target: publicPath(projectPath, name),
      exists: present.has(inPublic(name)),
    });
  }
  steps.push({
    kind: "template",
    target: path.join(projectPath, "remotion"),
    exists: present.has("remotion"),
  });
  steps.push({
    kind: "skills",
    target: path.join(projectPath, PROJECT_SKILLS_FOLDER),
    exists: present.has(".claude"),
  });
  steps.push({
    kind: "fonts",
    target: publicPath(projectPath, "fonts"),
    exists: false,
  });
  steps.push({
    kind: "monogram",
    target: publicPath(projectPath, MONOGRAM),
    exists: present.has(inPublic(MONOGRAM)),
  });
  steps.push({
    kind: "project-json",
    target: publicPath(projectPath, PROJECT_FILE),
    exists: present.has(inPublic(PROJECT_FILE)),
    content: projectJson({
      index: resolvedIndex,
      date: date.iso,
      ...name,
      signOffText,
      version,
    }),
  });

  return { folderName, projectPath, reuse, steps };
}

/** Return the highest project index among `names`, plus 1, or 1 for none. */
export function nextIndex(names) {
  let highest = 0;
  for (const name of names) {
    const match = PROJECT_FOLDER_PATTERN.exec(name);
    if (match) {
      highest = Math.max(highest, Number(match[1]));
    }
  }

  return highest + 1;
}

/** Return the project folder name: `<index>-<YYYY-MM-DD>-<slug>`. */
export function folderNameFor({ date, index, siblings, slug }) {
  return `${index ?? nextIndex(siblings)}-${date.iso}-${slug}`;
}

/** Return the text of a new `project.json`. */
function projectJson({
  index,
  date,
  sport,
  venue,
  sessionType,
  signOffText,
  version,
}) {
  const settings = {
    index,
    date,
    sport,
    venue,
    session_type: sessionType,
    fps: DEFAULT_FPS,
    sign_off_text: signOffText,
    extra_shot_types: [],
    ace_weaver: { created_with: version, updated_with: version },
  };

  return `${JSON.stringify(settings, null, 2)}\n`;
}

/** Describe one plan step as the line printed for it. */
export function describeStep(step, dryRun) {
  const { target } = step;
  switch (step.kind) {
    case "folder":
      return step.exists
        ? RESULT.stepKept(dryRun, `${target}/`)
        : RESULT.stepCreated(dryRun, `${target}/`);
    case "template":
      return step.exists
        ? RESULT.stepFilled(dryRun, `${target}/`)
        : RESULT.stepTemplate(dryRun, `${target}/`);
    case "skills":
      return RESULT.stepSkills(dryRun, `${target}/`);
    case "fonts":
      return RESULT.stepFonts(dryRun, `${target}/`);
    case "monogram":
      return step.exists
        ? RESULT.stepKept(dryRun, target)
        : RESULT.stepMonogram(dryRun, target);
    case "project-json":
      return step.exists
        ? RESULT.stepKept(dryRun, target)
        : RESULT.stepWritten(dryRun, target);
    default:
      throw new AceWeaverError(ERROR.unknownPlanStep(step.kind));
  }
}

// ------------------------------------------------------------
// Reading a Slug
// ------------------------------------------------------------

/**
 * Split a slug into its sport, venue, and session type, or raise `UsageError`.
 *
 * A pattern alone can't split a slug: `tennis-harbor-group-session` has a
 * one-word venue and a two-word session type, `squash-north-court-league` the
 * reverse, and `beach-tennis` is one sport. So the split comes from the known
 * lists, or from `sport`, `venue`, and `sessionType` when the caller gives
 * them. The three flags work alike: a given value doesn't need to be listed,
 * and it is checked only against the slug.
 */
export function splitSlug({
  slug,
  sports,
  venues,
  sessionTypes = [],
  sport,
  venue,
  sessionType,
}) {
  for (const [flag, value] of [
    ["--sport", sport],
    ["--venue", venue],
    ["--session-type", sessionType],
  ]) {
    if (value !== undefined && !KEBAB.test(value)) {
      throw new UsageError(ERROR.notKebab(flag, value));
    }
  }
  const foundSport = sport ?? longestPrefix(slug, sports);
  if (foundSport === undefined) {
    throw new UsageError(
      ERROR.noKnownSport(slug, slugHelp({ sports, venues, sessionTypes })),
    );
  }
  if (!slug.startsWith(`${foundSport}-`)) {
    throw new UsageError(ERROR.sportNotFirst(foundSport, slug));
  }
  const rest = slug.slice(foundSport.length + 1);
  let found = venue;
  if (found === undefined && sessionType !== undefined) {
    if (!rest.endsWith(`-${sessionType}`)) {
      throw new UsageError(ERROR.sessionTypeNotLast(sessionType, slug));
    }
    found = rest.slice(0, -sessionType.length - 1);
  }
  if (found === undefined) {
    found = longestPrefix(rest, venues);
    if (found === undefined) {
      throw new UsageError(
        ERROR.noKnownVenue(
          slug,
          foundSport,
          slugHelp({ sports, venues, sessionTypes }),
        ),
      );
    }
  }
  if (!rest.startsWith(`${found}-`)) {
    throw new UsageError(ERROR.venueNotAfterSport(found, slug));
  }
  const type = rest.slice(found.length + 1);
  if (sessionType !== undefined && type !== sessionType) {
    throw new UsageError(ERROR.venueLeavesOtherType(found, type, sessionType));
  }

  return { sport: foundSport, venue: found, sessionType: type };
}

/**
 * Return the lines that follow a bad-slug error. They hold the slug pattern, an
 * example, every known sport, venue, and session type, and how to use a value
 * no list holds.
 *
 * The example takes the first value of each list, so `ace-weaver` always
 * accepts it. No value is guessed from the bad slug, because such a guess,
 * offered to a list, would add a fake sport or venue to it.
 */
export function slugHelp({ sports, venues, sessionTypes }) {
  const example =
    sports.length > 0 && venues.length > 0 && sessionTypes.length > 0
      ? `${sports[0]}-${venues[0]}-${sessionTypes[0]}`
      : "";

  return GUIDE.slug({ example, sports, venues, sessionTypes });
}

/** Return the slug unchanged, or raise `UsageError` naming what is wrong. */
export function validateSlug(slug) {
  if (slug === undefined) {
    throw new UsageError(ERROR.needsSlug);
  }
  if (/^\d/.test(slug)) {
    throw new UsageError(ERROR.slugStartsWithDigit(slug));
  }
  if (!SLUG_PATTERN.test(slug)) {
    throw new UsageError(ERROR.badSlug(slug));
  }

  return slug;
}

/** Return the sport, venue, and session type of `name` that no list holds. */
export function unlistedNameParts(name, { sports, venues, sessionTypes }) {
  return [
    ["sport", name.sport, sports],
    ["venue", name.venue, venues],
    ["session type", name.sessionType, sessionTypes],
  ]
    .filter(([, value, list]) => !list.includes(value))
    .map(([kind, value]) => ({ kind, value }));
}

// ------------------------------------------------------------
// Names Derived From `project.json`
// ------------------------------------------------------------

/**
 * Return the composition id, such as `TennisNorthCourt20000101`. The date is
 * the folder date in compact form, which is the composition date.
 */
export function compIdFor(sport, venue, compositionDate) {
  return `${pascalCase(sport)}${pascalCase(venue)}${compositionDate}`;
}

/** Return the folder name `project.json` asks for. */
export function projectFolderName(settings) {
  const { index, date, sport, venue, session_type: sessionType } = settings;

  return `${index}-${date}-${sport}-${venue}-${sessionType}`;
}

/**
 * Return the render slug `project.json` asks for, such as `tennis_north_court`.
 */
export function renderSlug(settings) {
  return `${settings.sport}_${settings.venue}`.replaceAll("-", "_");
}

/** Return the title lines, such as `TENNIS` and `@NORTH COURT`. */
export function titleFor(sport, venue) {
  return {
    word_a: sport.replaceAll("-", " ").toUpperCase(),
    word_b: `@${venue.replaceAll("-", " ").toUpperCase()}`,
  };
}

// ------------------------------------------------------------
// Checking `project.json`
// ------------------------------------------------------------

/**
 * Return the problems with the name keys of a `project.json`, as strings.
 * `ace-weaver fix` changes the names to match the file, so a broken file stops
 * it.
 */
export function projectProblems(settings) {
  const problems = [];
  if (!Number.isInteger(settings.index) || settings.index < 1) {
    problems.push(PROBLEM.badIndexLine(JSON.stringify(settings.index)));
  }
  const date =
    typeof settings.date === "string" ? DATE_PATTERN.exec(settings.date) : null;
  const day = date && new Date(Date.UTC(+date[1], +date[2] - 1, +date[3]));
  if (!date || day.getUTCMonth() !== +date[2] - 1) {
    problems.push(PROBLEM.badDateLine(JSON.stringify(settings.date)));
  }
  for (const key of ["sport", "venue", "session_type"]) {
    if (typeof settings[key] !== "string" || !KEBAB.test(settings[key])) {
      problems.push(PROBLEM.notKebabLine(key, JSON.stringify(settings[key])));
    }
  }
  if (!isFilledText(settings.sign_off_text)) {
    problems.push(
      PROBLEM.badSignOffTextLine(JSON.stringify(settings.sign_off_text)),
    );
  }

  return problems;
}
