// This file decides which names in a project disagree with `project.json`, and
// what each one becomes.

import { AceWeaverError } from "../errors.mjs";
import {
  compIdFor,
  projectFolderName,
  projectProblems,
  renderSlug,
  titleFor,
} from "./project_name.mjs";
import { deliverablesList } from "./composition.mjs";
import { ERROR } from "../log_strings.mjs";
import { escapePattern, snakeCase } from "../helpers/text.mjs";
import { markdownTable } from "../helpers/markdown_table.mjs";
import { NUMBERED_ORDER } from "../helpers/sort_orders.mjs";
import { PROJECT_FILE } from "../project_paths.mjs";

// A rendered deliverable is named `<slug>_<YYYYMMDD>`, then an optional
// storyline cut, an optional finishing pass, and `.mp4`.
const RENDER_NAME =
  /^([a-z0-9]+(?:_[a-z0-9]+)*?)_(\d{8})((?:_video_\d+)?(?:_normalized|_declicked)?\.mp4)$/;

// ------------------------------------------------------------
// Finding the Discrepancies
// ------------------------------------------------------------

/**
 * Return every discrepancy between the settings and `names`, the derived names
 * on disk. The folder comes last, because every other path is inside it. Each
 * change carries the table row and what to do. `rootTemplate` is the text of
 * the template's `Root.tsx`.
 */
export function nameChanges(settings, names, rootTemplate) {
  const problems = projectProblems(settings);
  if (problems.length > 0) {
    throw new AceWeaverError(ERROR.projectFileBroken(PROJECT_FILE, problems));
  }
  const base = compIdFor(
    settings.sport,
    settings.venue,
    settings.date.replaceAll("-", ""),
  );
  const { changes, targets } = sceneChanges(
    names,
    base,
    titleFor(settings.sport, settings.venue),
  );
  changes.push(...deliverableChanges(names, targets));
  if (names.root !== null && names.root !== rootTemplate) {
    changes.push({
      kind: "root",
      place: "remotion/src/Root.tsx",
      before: "an older Root.tsx",
      after: "the template's Root.tsx",
      text: rootTemplate,
    });
  }
  changes.push(
    ...renderChanges(
      names.renders,
      `${renderSlug(settings)}_${settings.date.replaceAll("-", "")}`,
    ),
  );
  const wanted = projectFolderName(settings);
  if (names.folder !== wanted) {
    changes.push({
      kind: "folder",
      place: "folder name",
      before: names.folder,
      after: wanted,
    });
  }

  return changes;
}

/**
 * Return the changes of each scene file: the composition id and the title. Also
 * return each scene file's target composition id.
 */
function sceneChanges({ scenes }, base, title) {
  const changes = [];
  const targets = new Map();
  for (const { scenePath, timeline } of scenes) {
    const cut = /scenes_video_(\d+)\.json$/.exec(scenePath);
    const target = `${base}${cut ? `Video${cut[1]}` : ""}`;
    targets.set(scenePath, target);
    if (timeline.comp_id !== target) {
      changes.push({
        kind: "comp_id",
        place: `${scenePath} comp_id`,
        before: String(timeline.comp_id),
        after: target,
        scenePath,
      });
    }
    if (
      timeline.title?.word_a !== title.word_a ||
      timeline.title?.word_b !== title.word_b
    ) {
      changes.push({
        kind: "title",
        place: `${scenePath} title`,
        before: titleText(timeline.title),
        after: titleText(title),
        scenePath,
        title,
      });
    }
  }

  return { changes, targets };
}

function titleText(title) {
  return `${title?.word_a} / ${title?.word_b}`;
}

/**
 * Return the change of `deliverables.json` when its entries differ from the
 * rendered scene files under their target ids. `names.deliverables` is the
 * parsed list, or `null` for a project without one.
 */
function deliverableChanges({ deliverables, rendered }, targets) {
  const wanted = deliverablesList(
    rendered.map((scenePath) => ({ name: targets.get(scenePath), scenePath })),
  );
  if (JSON.stringify(deliverables) === JSON.stringify(wanted)) {
    return [];
  }
  const ids = (list) =>
    list.map((entry) => entry.comp_id).join(", ") || "no composition";

  return [
    {
      kind: "deliverables",
      place: "remotion/src/deliverables.json",
      before: deliverables === null ? "missing" : ids(deliverables),
      after: ids(wanted),
      list: wanted,
    },
  ];
}

function renderChanges(renders, stem) {
  const changes = [];
  for (const name of [...renders].sort(NUMBERED_ORDER.compare)) {
    const match = RENDER_NAME.exec(name);
    if (match === null) {
      continue;
    }
    const after = `${stem}${match[3]}`;
    if (after !== name) {
      changes.push({
        kind: "render",
        place: "render/ file",
        before: name,
        after,
      });
    }
  }

  return changes;
}

// ------------------------------------------------------------
// Using the Discrepancies
// ------------------------------------------------------------

/** Return the discrepancies as a Markdown-style table, padded to line up. */
export function discrepancyTable(changes) {
  return markdownTable([
    ["Place", "Before", "After"],
    ...changes.map((c) => [c.place, c.before, c.after]),
  ]);
}

/**
 * Return the pattern that finds the old composition-id prefix and the old
 * render slug a fix replaced, or `null` when it replaced neither. The sport
 * alone isn't searched, because it matches comments and bed names.
 */
export function oldNamePattern(changes) {
  const prefix = (id) => id.replace(/\d{8}(Video\d+)?$/, "");
  const olds = new Set();
  for (const change of changes) {
    if (
      change.kind === "comp_id" &&
      prefix(change.before) !== prefix(change.after)
    ) {
      olds.add(prefix(change.before));
      olds.add(snakeCase(prefix(change.before)));
    }
    if (change.kind === "render") {
      const before = RENDER_NAME.exec(change.before)?.[1];
      const after = RENDER_NAME.exec(change.after)?.[1];
      if (before && before !== after) {
        olds.add(before);
      }
    }
  }
  if (olds.size === 0) {
    return null;
  }

  // An old name followed by another letter is part of a longer name.
  return new RegExp(
    `(?:${[...olds].map(escapePattern).join("|")})(?![A-Za-z])`,
  );
}
