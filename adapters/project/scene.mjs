// Reads and writes a project's scene files.

import { AceWeaverError } from "../../errors.mjs";
import { ERROR } from "../../log_strings.mjs";
import { inPublic, publicPath } from "../../project_paths.mjs";
import { NUMBERED_ORDER } from "../../helpers/sort_orders.mjs";
import { readJson, writeJson } from "../json_file.mjs";
import fs from "node:fs";

/**
 * Read the deliverables of a project: one per rendered scene file. With
 * `videos`, only those numbers are read, so a broken scene file of another one
 * is no problem; the others are listed by path alone.
 */
export function readDeliverables(projectPath, videos = null) {
  const sceneDir = publicPath(projectPath, "scenes");
  const files = renderedSceneFiles(
    fs.existsSync(sceneDir) ? fs.readdirSync(sceneDir) : [],
  );
  if (files.length === 0) {
    throw new AceWeaverError(ERROR.noSceneFile);
  }

  return files.map((scenePath, i) => {
    if (videos !== null && !videos.includes(i + 1)) {
      return { scenePath, compId: null, totalFrames: null };
    }
    const timeline = readScene(projectPath, scenePath);
    if (!Number.isInteger(timeline.total_frames) || timeline.total_frames < 1) {
      throw new AceWeaverError(ERROR.noTotalFrames(inPublic(scenePath)));
    }

    return {
      scenePath,
      compId: timeline.comp_id,
      totalFrames: timeline.total_frames,
    };
  });
}

/** Read one scene file, named relative to `public/`. */
export function readScene(projectPath, scenePath) {
  return readJson(publicPath(projectPath, scenePath));
}

/**
 * Return the scene files a project renders, relative to the project: every
 * `scenes/scenes_video_<n>.json` in number order when any exists, otherwise
 * `scenes/scenes.json`, otherwise none.
 */
export function renderedSceneFiles(names) {
  const split = names
    .filter((n) => /^scenes_video_\d+\.json$/.test(n))
    .sort(NUMBERED_ORDER.compare);
  if (split.length > 0) {
    return split.map((n) => `scenes/${n}`);
  }

  return names.includes("scenes.json") ? ["scenes/scenes.json"] : [];
}

/**
 * Return the scene files of a project, such as `scenes/scenes.json`, in number
 * order.
 */
export function sceneFiles(projectPath) {
  const sceneDir = publicPath(projectPath, "scenes");
  if (!fs.existsSync(sceneDir)) {
    return [];
  }

  return fs
    .readdirSync(sceneDir)
    .filter((n) => n === "scenes.json" || /^scenes_video_\d+\.json$/.test(n))
    .sort(NUMBERED_ORDER.compare)
    .map((n) => `scenes/${n}`);
}

/** Write one scene file, named relative to `public/`. */
export function writeScene(projectPath, scenePath, timeline) {
  writeJson(publicPath(projectPath, scenePath), timeline);
}
