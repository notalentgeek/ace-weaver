// This file decides how `ace-weaver fix` brings a project made by an older
// `ace-weaver` up to date: the clip names, the scene files, the project's
// `allowed_values.json`, and the version stamp in `project.json`. It works
// from plain values, and returns the changes as data.

import { lastFrameName } from "./clip_name.mjs";
import { splitName } from "../helpers/file_name.mjs";

// What a clip name without an anchor meant before the anchor was mandatory.
const OLD_ANCHOR = "mc";

// What a clip name without a fit meant before the fit existed: the clip
// filled its tile.
const OLD_FIT = "fill";

// A Kit older than the fit can only fill a tile, so a project brought up to
// date by `ace-weaver fix` keeps its own Kit and lists that one fit.
export const OLD_KIT_FITS = Object.freeze([OLD_FIT]);

/**
 * Return a clip name with the anchor and the fit written out, or the name
 * unchanged when it already has both or isn't a labeled clip. A name written
 * before both were mandatory meant `mc` and `fill` where it left them out, so
 * `3-1-rally.mp4` becomes `3-1-mc-fill-rally.mp4` and `2-2h-lc-rally.mp4`
 * becomes `2-2h-lc-fill-rally.mp4`.
 */
export function fullClipName(name, { anchors, fits }) {
  const { extension, stem } = splitName(name);
  const [number, layout, ...rest] = stem.split("-");
  if (!/^\d+$/.test(number) || !layout || rest.length === 0) {
    return name;
  }
  if (anchors.includes(rest[0]) && fits.includes(rest[1])) {
    return name;
  }
  const anchor = anchors.includes(rest[0]) ? rest.shift() : OLD_ANCHOR;

  return `${[number, layout, anchor, OLD_FIT, ...rest].join("-")}.${extension}`;
}

/**
 * Return the name of a clip's held last frame with the anchor and the fit
 * written out, keeping the `-last.png` ending.
 */
function fullLastFrameName(name, context) {
  const stem = name.slice(0, -"-last.png".length);
  const clip = fullClipName(`${stem}.mp4`, context);

  return lastFrameName(clip);
}

/**
 * Return the tile with its clip path renamed by `renamed(name)` and with a
 * `fit` after its anchor, keeping the order of the other keys.
 */
function migrateTile(tile, renamed) {
  const clipName = tile.clip_path?.startsWith("clips/")
    ? tile.clip_path.slice("clips/".length)
    : null;
  const clipPath =
    clipName === null ? tile.clip_path : `clips/${renamed(clipName)}`;
  const migrated = {};
  for (const [key, value] of Object.entries(tile)) {
    migrated[key] = key === "clip_path" ? clipPath : value;
    if (key === "anchor" && !("fit" in tile)) {
      migrated.fit = OLD_FIT;
    }
  }
  if (!("fit" in migrated)) {
    migrated.fit = OLD_FIT;
  }

  return migrated;
}

/**
 * Return the timeline with every tile migrated by `migrateTile`. A file or a
 * scene without its list is returned as it is, and left to `ace-weaver check`,
 * which names what is wrong with it.
 */
function migrateTimeline(timeline, renamed) {
  if (!Array.isArray(timeline.scenes)) {
    return timeline;
  }
  const scenes = timeline.scenes.map((scene) =>
    Array.isArray(scene.tiles)
      ? { ...scene, tiles: scene.tiles.map((t) => migrateTile(t, renamed)) }
      : scene,
  );

  return { ...timeline, scenes };
}

/**
 * Plan every change that brings an older project up to date, from plain
 * values. `clipNames` lists `public/clips/`, `scenes` holds each scene file's
 * path and timeline, and `allowed` is the project's `allowed_values.json`.
 * `anchors` are the 25 codes and `fits` the fits the running `ace-weaver`
 * knows. Returns the clip renames, the scene files that change, the new
 * `allowed_values.json` or `null`, and the new `project.json` or `null`.
 *
 * The version stamp is added when absent, with `created_with: null` because
 * the version that made the project wasn't recorded. `updated_with` becomes
 * `version` whenever anything else changes.
 */
export function planMigration({
  allowed,
  anchors,
  clipNames,
  fits,
  scenes,
  settings,
  version,
}) {
  const context = { anchors, fits };
  const renames = clipNames
    .map((from) => ({
      from,
      to: from.endsWith("-last.png")
        ? fullLastFrameName(from, context)
        : fullClipName(from, context),
    }))
    .filter(({ from, to }) => from !== to);
  const renamed = (name) => fullClipName(name, context);
  const changedScenes = scenes
    .map(({ scenePath, timeline }) => ({
      scenePath,
      timeline: migrateTimeline(timeline, renamed),
      before: timeline,
    }))
    .filter(
      ({ timeline, before }) =>
        JSON.stringify(timeline) !== JSON.stringify(before),
    )
    .map(({ scenePath, timeline }) => ({ scenePath, timeline }));
  const newAllowed = Array.isArray(allowed.tile_fits)
    ? null
    : { ...allowed, tile_fits: [...OLD_KIT_FITS] };
  const changed =
    renames.length > 0 || changedScenes.length > 0 || newAllowed !== null;
  const stamp = settings.ace_weaver;
  let newSettings = null;
  if (stamp === undefined) {
    newSettings = {
      ...settings,
      ace_weaver: { created_with: null, updated_with: version },
    };
  } else if (changed && stamp.updated_with !== version) {
    newSettings = {
      ...settings,
      ace_weaver: { ...stamp, updated_with: version },
    };
  }

  return {
    renames,
    scenes: changedScenes,
    allowed: newAllowed,
    settings: newSettings,
  };
}

/**
 * Compare two versions such as `0.2.0` and `0.10.1` part by part as numbers:
 * negative when `a` is older, positive when newer, 0 when equal. A missing
 * part counts as 0.
 */
export function compareVersions(a, b) {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }

  return 0;
}
