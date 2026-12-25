// This file decides what a clip's file name says: its number, its layout, its
// anchor, its fit, a still's duration, and its shot types.

import { AceWeaverError } from "../errors.mjs";
import { ERROR, PROBLEM } from "../log_strings.mjs";
import { GUIDE } from "../strings.mjs";
import { kebabCase, nearMatch } from "../helpers/text.mjs";
import { NUMBERED_ORDER } from "../helpers/sort_orders.mjs";
import { splitName } from "../helpers/file_name.mjs";
import { TILE_COUNTS } from "./timeline.mjs";
import path from "node:path";

// The kind of a clip `kinds` doesn't name: a video, which plays its own length
const VIDEO_KIND = Object.freeze({ kind: "video", format: "video" });

// The demo shows one group of each layout, in this order.
export const DEMO_LAYOUTS = Object.freeze(["1", "2h", "2v", "3a", "3b", "4"]);

// ------------------------------------------------------------
// Numbering and Labeling Clips
// ------------------------------------------------------------

/**
 * Decide the new name of every clip among `names`, from plain values.
 *
 * A clip is a video or an image, by its extension in `clipExtensions`, and both
 * kinds share one order. Clips sort by their sanitized stem, with numbers read
 * as numbers. Two stems that sanitize alike keep a stable order by their
 * original names. Every clip becomes `<n>-.<ext>`, and every other name is
 * skipped. That includes the `-last.png` frames, because `ace-weaver render`
 * makes those.
 */
export function planEnumerate(names, clipExtensions) {
  const clips = [];
  const skipped = [];
  for (const name of names) {
    const isClip =
      clipExtensions.includes(splitName(name).extension) &&
      !name.endsWith("-last.png");
    (isClip ? clips : skipped).push(name);
  }
  clips.sort(
    (a, b) =>
      NUMBERED_ORDER.compare(
        kebabCase(splitName(a).stem),
        kebabCase(splitName(b).stem),
      ) || (a < b ? -1 : a > b ? 1 : 0),
  );
  const renames = clips.map((from, i) => ({
    from,
    to: `${i + 1}-.${splitName(from).extension}`,
  }));

  return { renames, skipped: skipped.sort(NUMBERED_ORDER.compare) };
}

/**
 * Return the label instructions `ace-weaver enumerate` prints after renaming.
 */
export function labelInstructions({ layouts, sport, known }) {
  const tokens = layouts.flatMap((layout) =>
    layout === "3a" || layout === "3b"
      ? [layout, `${layout}h`, `${layout}v`]
      : [layout],
  );

  return GUIDE.labels({ tokens, sport, known });
}

// ------------------------------------------------------------
// Reading a Clip Name
// ------------------------------------------------------------

/**
 * Parse the name of every clip, in number order, or raise `AceWeaverError`
 * naming every bad one. Two names that become the same name, and two clips with
 * one number, are bad too.
 */
export function parseClipNames(names, context) {
  const bad = [];
  const parsed = [];
  const seen = new Map();
  const refuse = () => {
    if (bad.length > 0) {
      throw new AceWeaverError(ERROR.badClipNames(bad));
    }
  };
  for (const name of names) {
    const clean = cleanClipName(name);
    if (seen.has(clean)) {
      bad.push(
        PROBLEM.atPlaceLine(
          name,
          PROBLEM.sameCleanName(clean, seen.get(clean)),
        ),
      );
    }
    seen.set(clean, name);
    const result = parseClipName(clean, context);
    if (typeof result === "string") {
      bad.push(PROBLEM.atPlaceLine(name, result));
    } else {
      parsed.push({ ...result, name, clean });
    }
  }
  refuse();
  if (parsed.length === 0) {
    throw new AceWeaverError(ERROR.noLabeledClip);
  }
  const numbers = new Map();
  for (const clip of parsed) {
    if (numbers.has(clip.number)) {
      bad.push(
        PROBLEM.atPlaceLine(
          clip.name,
          PROBLEM.repeatedNumber(clip.number, numbers.get(clip.number)),
        ),
      );
    }
    numbers.set(clip.number, clip.name);
  }
  refuse();

  return parsed.sort((a, b) => a.number - b.number);
}

/**
 * Return the name a clip gets on disk: a kebab-case stem and a lowercase
 * extension.
 */
export function cleanClipName(name) {
  const { extension, stem } = splitName(name);

  return `${kebabCase(stem)}.${extension}`;
}

/**
 * Parse one sanitized clip name, or return the problem as a string.
 *
 * The name is `<n>-<layout>-<anchor>-<fit>-<shot-types>.<ext>`, and every
 * section sits in a fixed place, so no word is ever read as two kinds. The
 * anchor is one of the 25 codes, and the fit one of `fits`. A still image adds
 * its duration after the fit, read by `readDuration()`, and `kinds` maps a name
 * to its kind; a name it doesn't hold is a video. Everything after is shot
 * types, split by `splitShotTypes()`.
 */
export function parseClipName(name, { anchors, fits, kinds, known, layouts }) {
  const parts = splitName(name).stem.split("-");
  if (!/^\d+$/.test(parts[0])) {
    return PROBLEM.noClipNumber;
  }
  const token = parts[1];
  if (token === undefined || token === "") {
    return PROBLEM.noLayoutToken;
  }
  const layout = token.replace(/^(3[ab])[hv]$/, "$1");
  if (!layouts.includes(layout) || layout === "sign-off") {
    return PROBLEM.unknownLayout(token);
  }
  const [anchor, fit, ...rest] = parts.slice(2);
  if (!anchors.includes(anchor)) {
    return PROBLEM.unknownAnchor(anchor);
  }
  if (!fits.includes(fit)) {
    return PROBLEM.unknownFit(fit, fits);
  }
  const duration = readDuration(name, rest, kinds?.[name] ?? VIDEO_KIND);
  if (typeof duration === "string") {
    return duration;
  }
  const { seconds, shotWords } = duration;
  if (shotWords.join("") === "") {
    return PROBLEM.noShotType;
  }
  const shotTypes = splitShotTypes(shotWords.join("-"), known);
  if (typeof shotTypes === "string") {
    return shotTypes;
  }
  const slot = /^3[ab][hv]$/.test(token) ? token.at(-1) : null;

  return {
    number: Number(parts[0]),
    layout,
    slot,
    anchor,
    fit,
    seconds,
    shotTypes,
  };
}

/**
 * Read the duration at the front of `rest`, the words after the fit. Return
 * `{ seconds, shotWords }`, with `seconds` as `null` for a clip that plays its
 * own length, or the problem as a string.
 *
 * Only a still carries a duration, a whole number from 1 up. Cleaning a name
 * turns the dot or comma of `2.5` into a hyphen, so two numbers in a row are
 * read as one number with a fraction.
 */
export function readDuration(name, rest, { format, kind }) {
  const { extension, stem } = splitName(name);
  const fixed = (words) =>
    `${[...stem.split("-").slice(0, 4), ...words].join("-")}.${extension}`;
  const isNumber = (word) => /^\d+$/.test(word ?? "");
  const count = isNumber(rest[0]) ? (isNumber(rest[1]) ? 2 : 1) : 0;
  const written = rest.slice(0, count).join(".");
  const shotWords = rest.slice(count);
  if (kind !== "still") {
    if (count === 0) {
      return { seconds: null, shotWords };
    }
    const what = kind === "animated" ? `an animated ${format}` : "a video";

    return PROBLEM.durationOnPlaying(what, written, fixed(shotWords));
  }
  if (count === 0) {
    return PROBLEM.noDuration(format, fixed(["5", ...shotWords]));
  }
  const seconds = Number(written);
  if (count === 2 || seconds < 1 || /^0/.test(written)) {
    const example = String(Math.max(1, Math.round(seconds)));

    return PROBLEM.durationNotWhole(
      format,
      written,
      fixed([example, ...shotWords]),
    );
  }

  return { seconds, shotWords };
}

/**
 * Split the words after a clip's anchor into shot types, or return the problem
 * as a string.
 *
 * One clip carries several shot types, the first being the primary shot type.
 * At each position the known shot type with the most hyphen parts wins, so
 * `drop-shot-volley-moonball` gives `drop-shot`, `volley`, `moonball`. A word
 * no list holds is one new shot type, which the caller offers to the list, so
 * it must be lowercase letters only, like every listed shot type.
 */
export function splitShotTypes(text, known) {
  const words = text.split("-");
  const most = Math.max(1, ...known.map((word) => word.split("-").length));
  const shotTypes = [];
  for (let i = 0; i < words.length;) {
    let size = Math.min(most, words.length - i);
    while (size > 0 && !known.includes(words.slice(i, i + size).join("-"))) {
      size -= 1;
    }
    if (size === 0) {
      if (!/^[a-z]+$/.test(words[i])) {
        return PROBLEM.badShotType(words[i]);
      }
      size = 1;
    }
    shotTypes.push(words.slice(i, i + size).join("-"));
    i += size;
  }

  return shotTypes;
}

// ------------------------------------------------------------
// Anchors and Shot Types
// ------------------------------------------------------------

/** Return the 25 anchor codes from `allowed_values.json`'s rows and columns. */
export function anchorCodes(allowed) {
  return Object.keys(allowed.anchor_rows).flatMap((row) =>
    Object.keys(allowed.anchor_columns).map((column) => row + column),
  );
}

/**
 * Return the shot types a project may use: its sport's, the universal ones, and
 * its own extras.
 */
export function knownShotTypes(catalog, sport, extras) {
  return [...(catalog.sports[sport] ?? []), ...catalog.universal, ...extras];
}

/**
 * Return every shot type of the clips that `known` lacks, each once, with the
 * first clip that carries it and any known shot type one letter away.
 */
export function unlistedShotTypes({ parsed, known, sport }) {
  const firstClips = new Map();
  for (const clip of parsed) {
    for (const shotType of clip.shotTypes) {
      if (!known.includes(shotType) && !firstClips.has(shotType)) {
        firstClips.set(shotType, clip.clean);
      }
    }
  }

  return [...firstClips].map(([value, clip]) => ({
    kind: "shot type",
    value,
    sport,
    clip,
    near: nearMatch(value, known),
  }));
}

// ------------------------------------------------------------
// Last Frame
// ------------------------------------------------------------

/**
 * Return the name of a clip's last frame, such as `1-1-rally-last.png` for
 * `1-1-rally.mov`.
 */
export function lastFrameName(name) {
  return `${splitName(name).stem}-last.png`;
}

/**
 * Return the `-last.png` a clip path needs, such as `clips/1-1-rally-last.png`.
 */
export function lastFramePath(clipPath) {
  return path.posix.join(
    path.posix.dirname(clipPath),
    lastFrameName(path.posix.basename(clipPath)),
  );
}

// ------------------------------------------------------------
// Demo Clips
// ------------------------------------------------------------

/**
 * Return the 15 demo clip names, numbered from 1. There is one group of each
 * layout, and the names carry the sport's shot types in turn.
 */
export function demoClipNames(known) {
  let n = 0;

  return DEMO_LAYOUTS.flatMap((layout) =>
    Array.from({ length: TILE_COUNTS[layout] }, () => {
      n += 1;

      return `${n}-${layout}-mc-fill-${known[(n - 1) % known.length]}.mp4`;
    }),
  );
}

/**
 * Return the layout and the shot type of a demo clip name. The name isn't
 * checked, because `ace-weaver` wrote it as
 * `<n>-<layout>-<anchor>-<fit>-<shot>.mp4`.
 */
export function parseClipNameLoose(name) {
  const [, layout, , , ...shotParts] = splitName(name).stem.split("-");

  return { layout, shotType: shotParts.join("-") };
}
