// Tests for the functions in `src/ProjectKit.tsx`. This folder is part of the
// Remotion template, so `ace-weaver new` copies these tests into every project,
// and `ace-weaver check` runs them there against the project's own Kit. The
// repository runs the same file against the template. The file lives here
// rather than under `tests/`, against the rule that tests mirror the source
// tree, because a copy under `tests/` couldn't travel with a project.
//
// Run, from this folder's parent, after `npm ci --no-bin-links`:
//   `node --test tests/test_project_kit.mjs`
//
// `test-helpers/load_kit.mjs` transpiles the Kit and swaps its imports for
// stubs. `fetch` is replaced per test with a function that serves one JSON
// body, which is all `calculateMetadata` reads. Every invented input and edge
// case comes from `test-helpers/fixture_values.mjs`, and every data file from
// `test-helpers/kit-fixtures/`, copies that `node check_lists.mjs` checks in
// the repository of `ace-weaver`. The spec values the tests expect, such as the
// 1080x1920 frame and the 0.3 s fade, come from `SPEC` there, an exact copy of
// `src/kit_values.json`.

import { after, before, beforeEach, describe, test } from "node:test";
import {
  DERIVED,
  KEPT,
  SECOND,
  SPEC,
  STANDARD,
} from "./test-helpers/fixture_values.mjs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadKit } from "./test-helpers/load_kit.mjs";
import { readFileSync, rmSync } from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = path.resolve(HERE, "..");
const FIXTURE = path.join(HERE, "test-helpers", "kit-fixtures");
const TIME_LIMIT = { timeout: 10_000 };
const SCENE_PATH = "scenes/scenes_video_1.json";

let workDir;
let kit;

// `fetch` answers from `served`, keyed by URL. `serve()` sets the scene file's
// body, and `serveProject()` the body of `project.json`, which every test
// starts with at 30 fps. Any other URL throws, so an unexpected fetch fails.
let requested;
let served;

// The `project.json` `ace-weaver new` writes. The Kit reads only
// `fps` and `sign_off_text`.
const PROJECT_SETTINGS = Object.freeze({
  index: STANDARD.index,
  date: STANDARD.date,
  sport: STANDARD.sport,
  venue: STANDARD.venue,
  session_type: STANDARD.sessionType,
  fps: STANDARD.fps,
  sign_off_text: STANDARD.signOffText,
});

// The served timeline has these scene ends: the hook, the title scene, and the
// sign-off.
const [HOOK_END, TITLE_END, TOTAL] = KEPT.timeline.sceneEnds;

const BACKGROUND = escape(KEPT.timeline.background);
const BED = escape(KEPT.timeline.bed);

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

function failLoad() {
  throw new Error(KEPT.loadError);
}

const framesOf = (seconds, fps = STANDARD.fps) => Math.round(seconds * fps);

/**
 * Check that the render stops with `pattern`, and that the message names
 * `project.json`, not the scene file, so the reader knows which file to fix.
 */
function rejectsProjectWith(pattern) {
  return assert.rejects(run, (error) => {
    assert.match(error.message, new RegExp(`^${kit.PROJECT_PATH}: `));
    assert.match(error.message, pattern);

    return true;
  });
}

/**
 * Check that the render stops with `pattern`, and that the message names the
 * scene file.
 */
function rejectsWith(pattern) {
  return assert.rejects(run, (error) => {
    assert.match(error.message, new RegExp(`^${SCENE_PATH}: `));
    assert.match(error.message, pattern);

    return true;
  });
}

function response(body, status) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () =>
      typeof body === "string" ? JSON.parse(body) : structuredClone(body),
  };
}

/**
 * Run `calculateMetadata`. `extra` adds props, such as the `missing` list
 * `ace-weaver render` passes.
 */
function run(extra = {}) {
  return kit.calculateMetadata({
    props: {
      scenePath: SCENE_PATH,
      timeline: null,
      backgroundFrames: null,
      bedFrames: null,
      clipAspects: null,
      signOffText: null,
      ...extra,
    },
    abortSignal: new AbortController().signal,
  });
}

/**
 * Return a scene with one tile whose clip fills it, as `ace-weaver render`
 * writes it.
 */
function scene(index, start, end) {
  return {
    scene_index: index,
    layout: "1",
    comp_start_frame: start,
    comp_end_frame: end,
    bed_active: true,
    title_overlay: index === 2,
    tiles: [
      {
        tile_index: 1,
        clip_path: `clips/${index}-1-mc-fill-${KEPT.timeline.shotType}.mp4`,
        anchor: "mc",
        fit: "fill",
        clip_frames: end - start,
        placeholder: false,
        layout_override_reason: null,
      },
    ],
  };
}

function serve(body, status = 200) {
  served[`/static/${SCENE_PATH}`] = response(body, status);
}

function serveProject(body, status = 200) {
  served[`/static/${kit.PROJECT_PATH}`] = response(body, status);
}

/**
 * Return the fields of a scene file holding only the sign-off, which is 3 s
 * long.
 */
function signOffOnly() {
  const length = framesOf(SPEC.SIGN_OFF_SECONDS);

  return { scenes: [signOffScene(1, 0, length)], total_frames: length };
}

/**
 * Return the 3 s outro as `ace-weaver scenes` writes it, last and with no
 * tiles.
 */
function signOffScene(index, start, end) {
  return {
    ...scene(index, start, end),
    layout: "sign-off",
    bed_active: false,
    title_overlay: false,
    tiles: [],
  };
}

function timeline(overrides = {}) {
  return {
    comp_id: KEPT.timeline.compId,
    composition_width: SPEC.FRAME_WIDTH,
    composition_height: SPEC.FRAME_HEIGHT,
    total_frames: TOTAL,
    title: { ...DERIVED.title },
    bed: KEPT.timeline.bed,
    background: KEPT.timeline.background,
    warnings: {
      near_three_min_cap: false,
      over_three_min_cap: false,
      unplaced_clips: [],
    },
    scenes: [
      scene(1, 0, HOOK_END),
      scene(2, HOOK_END, TITLE_END),
      signOffScene(3, TITLE_END, TOTAL),
    ],
    ...overrides,
  };
}

/** Return the timeline with the first tile of its first scene changed. */
function withFirstTile(changes) {
  const scenes = timeline().scenes;
  Object.assign(scenes[0].tiles[0], changes);

  return timeline({ scenes });
}

/**
 * Return the timeline with one key removed, named by its path from the top
 * level.
 */
function without(keyPath) {
  const body = timeline();
  const parts = keyPath.split(".");
  const last = parts.pop();
  const parent = parts.reduce((object, part) => object[part], body);
  delete parent[last];

  return body;
}

before(async () => {
  ({ kit, workDir } = await loadKit({
    templateDir: TEMPLATE,
    allowedValuesFile: path.join(FIXTURE, "allowed_values.json"),
  }));
});

after(() => {
  if (workDir) {
    rmSync(workDir, { recursive: true, force: true });
  }
});

// Every media file measures `KEPT.mediaSeconds` unless a test says otherwise.
beforeEach(() => {
  globalThis.parseMediaStub = async () => ({
    durationInSeconds: KEPT.mediaSeconds,
  });
  globalThis.parserAborts = 0;
});

beforeEach(() => {
  requested = [];
  served = {};
  serveProject({ ...PROJECT_SETTINGS, fps: STANDARD.fps });
  globalThis.fetch = async (url) => {
    requested.push(url);
    if (!(url in served)) {
      throw new Error(`fetch called for ${url}, which no test served`);
    }

    return served[url];
  };
});

describe("calculateMetadata on a valid file", () => {
  test(
    "returns the scenes' length and the file's frame rate",
    TIME_LIMIT,
    async () => {
      serve(timeline());
      const result = await run();
      assert.equal(result.durationInFrames, TOTAL);
      assert.equal(result.fps, STANDARD.fps);
    },
  );

  test(
    "passes the loaded file on as the timeline prop",
    TIME_LIMIT,
    async () => {
      serve(timeline());
      const result = await run();
      assert.equal(result.props.scenePath, SCENE_PATH);
      assert.deepEqual(result.props.timeline, timeline());
    },
  );

  test(
    "fetches the scene path and the project file through staticFile",
    TIME_LIMIT,
    async () => {
      serve(timeline());
      await run();
      assert.deepEqual(requested, [
        `/static/${SCENE_PATH}`,
        `/static/${kit.PROJECT_PATH}`,
      ]);
    },
  );

  test(
    "takes a frame rate other than 30 from project.json",
    TIME_LIMIT,
    async () => {
      // The sign-off is 3 s at the new rate, as `ace-weaver retime` would write
      // it.
      const end = TITLE_END + framesOf(SPEC.SIGN_OFF_SECONDS, SECOND.fps);
      const scenes = [
        scene(1, 0, HOOK_END),
        scene(2, HOOK_END, TITLE_END),
        signOffScene(3, TITLE_END, end),
      ];
      serve(timeline({ scenes, total_frames: end }));
      serveProject({ ...PROJECT_SETTINGS, fps: SECOND.fps });
      assert.equal((await run()).fps, SECOND.fps);
    },
  );

  test("takes the sign-off text from project.json", TIME_LIMIT, async () => {
    serve(timeline());
    serveProject({ ...PROJECT_SETTINGS, sign_off_text: SECOND.signOffText });
    assert.equal((await run()).props.signOffText, SECOND.signOffText);
  });
});

// The README of `ace-weaver` documents the scene file through
// `scenes.json.example`. The fixture is its copy, so a structure change that
// leaves the example behind fails here once the copy is brought up to date, and
// `node check_lists.mjs` fails while the two differ.
describe("calculateMetadata on the copy of scenes.json.example", () => {
  const EXAMPLE = path.join(FIXTURE, "scenes.json");

  test("accepts the example unchanged", TIME_LIMIT, async () => {
    const body = readFileSync(EXAMPLE, "utf8");
    serve(body);
    const result = await run();
    assert.equal(result.durationInFrames, JSON.parse(body).total_frames);
    assert.equal(result.fps, STANDARD.fps);
  });
});

describe("kit_values.json", () => {
  test("every spec value the Kit exports equals the tests' copy", () => {
    for (const [name, value] of Object.entries(SPEC)) {
      assert.deepEqual(kit[name], value, name);
    }
  });
});

describe("allowed_values.json", () => {
  test("lists the seven layout tokens of SceneLayout", () => {
    assert.deepEqual(
      [...kit.SCENE_LAYOUTS],
      ["1", "2h", "2v", "3a", "3b", "4", "sign-off"],
    );
  });

  test("gives 25 anchor codes, mc among them", () => {
    assert.equal(kit.ANCHOR_CODES.length, 25);
    assert.ok(kit.ANCHOR_CODES.includes(kit.DEFAULT_ANCHOR));
  });

  test("lists the two fits of TileFit", () => {
    assert.deepEqual([...kit.TILE_FITS], ["fill", "whole"]);
  });
});

describe("calculateMetadata on allowed values", () => {
  test("stops on an anchor outside the 25 codes", TIME_LIMIT, async () => {
    serve(withFirstTile({ anchor: KEPT.badAnchor }));
    await rejectsWith(
      new RegExp(
        `scene 1 tile 1 has anchor "${KEPT.badAnchor}", not one of the 25 codes`,
      ),
    );
  });

  test("stops on a fit outside fill and whole", TIME_LIMIT, async () => {
    serve(withFirstTile({ fit: KEPT.badFit }));
    await rejectsWith(
      new RegExp(
        `scene 1 tile 1 has fit "${KEPT.badFit}", not one of fill, whole`,
      ),
    );
  });

  test("stops on a layout outside the seven tokens", TIME_LIMIT, async () => {
    const scenes = timeline().scenes;
    scenes[0].layout = KEPT.badLayout;
    serve(timeline({ scenes }));
    await rejectsWith(
      new RegExp(
        `scene 1 has layout "${KEPT.badLayout}", not one of 1, 2h, 2v, 3a, 3b, 4, sign-off`,
      ),
    );
  });
});

// Expected boxes from the spec values. At the spec values the safe area is
// 1032 x 1620 at (24, 150), a half is 504 x 798, and the second column and
// row start at x = 552 and y = 972.
describe("getTileRect", () => {
  const box = (x, y, w, h) => ({ x, y, w, h });
  const left = SPEC.MARGIN_LEFT;
  const top = SPEC.MARGIN_TOP;
  const width = SPEC.FRAME_WIDTH - SPEC.MARGIN_LEFT - SPEC.MARGIN_RIGHT;
  const height = SPEC.FRAME_HEIGHT - SPEC.MARGIN_TOP - SPEC.MARGIN_BOTTOM;
  const halfWidth = (width - SPEC.GUTTER) / 2;
  const halfHeight = (height - SPEC.GUTTER) / 2;
  const right = left + halfWidth + SPEC.GUTTER;
  const lower = top + halfHeight + SPEC.GUTTER;
  const EXPECTED = {
    1: [box(left, top, width, height)],
    "2h": [
      box(left, top, width, halfHeight),
      box(left, lower, width, halfHeight),
    ],
    "2v": [
      box(left, top, halfWidth, height),
      box(right, top, halfWidth, height),
    ],
    "3a": [
      box(left, top, width, halfHeight),
      box(left, lower, halfWidth, halfHeight),
      box(right, lower, halfWidth, halfHeight),
    ],
    "3b": [
      box(left, top, halfWidth, halfHeight),
      box(right, top, halfWidth, halfHeight),
      box(left, lower, width, halfHeight),
    ],
    4: [
      box(left, top, halfWidth, halfHeight),
      box(right, top, halfWidth, halfHeight),
      box(left, lower, halfWidth, halfHeight),
      box(right, lower, halfWidth, halfHeight),
    ],
  };

  for (const [layout, boxes] of Object.entries(EXPECTED)) {
    test(`places every tile of layout ${layout}`, () => {
      boxes.forEach((expected, position) => {
        assert.deepEqual(kit.getTileRect(layout, position + 1), expected);
      });
    });
  }

  test("covers every body layout in allowed_values.json", () => {
    // `Object.keys` lists integer-like keys such as `1` and `4` first, so the
    // lists are compared sorted.
    const body = kit.SCENE_LAYOUTS.filter((layout) => layout !== "sign-off");
    const bodyLayouts = body.sort();
    assert.deepEqual(Object.keys(kit.TILE_COUNTS).sort(), bodyLayouts);
    assert.deepEqual(Object.keys(EXPECTED).sort(), bodyLayouts);
  });

  test("keeps every tile inside the safe area", () => {
    for (const layout of Object.keys(kit.TILE_COUNTS)) {
      for (let index = 1; index <= kit.TILE_COUNTS[layout]; index++) {
        const { x, y, w, h } = kit.getTileRect(layout, index);
        assert.ok(x >= kit.MARGIN_LEFT && y >= kit.MARGIN_TOP);
        assert.ok(x + w <= kit.MARGIN_LEFT + kit.SAFE_WIDTH);
        assert.ok(y + h <= kit.MARGIN_TOP + kit.SAFE_HEIGHT);
      }
    }
  });

  test("throws on a tile index the layout doesn't hold", () => {
    assert.throws(
      () => kit.getTileRect("2h", 3),
      /layout 2h has no tile 3; it holds 2/,
    );
    assert.throws(() => kit.getTileRect("1", 0), /layout 1 has no tile 0/);
  });
});

describe("calculateMetadata on whole tiles", () => {
  const { wide } = KEPT.wholeClips;
  const sized = (size) => async (options) =>
    options.fields.dimensions
      ? { dimensions: { width: size.width, height: size.height } }
      : { durationInSeconds: KEPT.mediaSeconds };

  test("measures no clip when every tile is fill", TIME_LIMIT, async () => {
    serve(timeline());
    assert.deepEqual((await run()).props.clipAspects, {});
  });

  test(
    "measures a whole tile's clip, once for every tile showing it",
    TIME_LIMIT,
    async () => {
      const scenes = timeline().scenes;
      scenes[0].tiles[0].fit = "whole";
      scenes[1].tiles[0].fit = "whole";
      scenes[1].tiles[0].clip_path = scenes[0].tiles[0].clip_path;
      serve(timeline({ scenes }));
      const asked = [];
      globalThis.parseMediaStub = async (options) => {
        if (options.fields.dimensions) {
          asked.push(options.src);
        }

        return sized(wide)(options);
      };
      const { clipAspects } = (await run()).props;
      assert.deepEqual(clipAspects, {
        [scenes[0].tiles[0].clip_path]: wide.width / wide.height,
      });
      assert.equal(asked.length, 1);
    },
  );

  test(
    "stops on a whole tile's clip with no picture size",
    TIME_LIMIT,
    async () => {
      serve(withFirstTile({ fit: "whole" }));
      globalThis.parseMediaStub = async (options) =>
        options.fields.dimensions
          ? { dimensions: null }
          : { durationInSeconds: KEPT.mediaSeconds };
      await rejectsWith(
        /clip clips\/1-1-mc-fill-rally\.mp4 has no picture size/,
      );
    },
  );
});

describe("calculateMetadata on image clips", () => {
  const { still, animated, delays, width, height } = KEPT.imageClips;
  const decoded = [];

  // Chrome's decoder and image loader, which only a browser has. The decoder
  // reports the animated clip's delays in microseconds, and a still with no
  // duration, as Chrome does.
  beforeEach(() => {
    decoded.length = 0;
    globalThis.ImageDecoder = class {
      constructor({ data }) {
        this.path = data.path;
        const count = this.path === animated ? delays.length : 1;
        this.tracks = {
          ready: Promise.resolve(),
          selectedTrack: { frameCount: count },
        };
      }

      async decode({ frameIndex }) {
        decoded.push(this.path);
        const duration =
          this.path === animated ? delays[frameIndex] * 1000 : null;

        return { image: { duration, close: () => {} } };
      }

      close() {}
    };
    globalThis.Image = class {
      naturalWidth = width;
      naturalHeight = height;

      async decode() {}
    };
    for (const clipPath of [still, animated]) {
      served[`/static/${clipPath}`] = {
        ok: true,
        status: 200,
        body: { path: clipPath },
        headers: new Headers({ "content-type": "image/gif" }),
      };
    }
  });

  // A scene file whose first two scenes show the animated clip and the still.
  const withImages = (changes = {}) => {
    const scenes = timeline().scenes;
    Object.assign(scenes[0].tiles[0], { clip_path: animated }, changes);
    scenes[1].tiles[0].clip_path = still;

    return timeline({ scenes });
  };

  test(
    "reads each image clip's frame delays, and no video's",
    TIME_LIMIT,
    async () => {
      serve(withImages());
      const { imageDelays } = (await run()).props;
      assert.deepEqual(imageDelays, { [animated]: delays, [still]: [0] });
    },
  );

  test(
    "sizes a whole image tile by the browser, not the media parser",
    TIME_LIMIT,
    async () => {
      serve(withImages({ fit: "whole" }));
      globalThis.parseMediaStub = async (options) => {
        assert.ok(!options.fields.dimensions, "asked the media parser");

        return { durationInSeconds: KEPT.mediaSeconds };
      };
      const { clipAspects } = (await run()).props;
      assert.deepEqual(clipAspects, { [animated]: width / height });
    },
  );

  test(
    "stops on an image clip the decoder can't read",
    TIME_LIMIT,
    async () => {
      serve(withImages());
      globalThis.ImageDecoder = class {
        constructor() {
          throw new Error("not an image");
        }
      };
      await rejectsWith(
        /clip clips\/2-1-mc-fill-b-roll\.gif could not be decoded/,
      );
    },
  );
});

describe("isImageClip", () => {
  test("knows an image by its extension, in any capitals", () => {
    const { still, animated } = KEPT.imageClips;
    for (const clipPath of [still, animated, still.toUpperCase()]) {
      assert.equal(kit.isImageClip(clipPath), true);
    }
    assert.equal(kit.isImageClip("clips/1-1-mc-fill-rally.mp4"), false);
  });
});

describe("playedDelays", () => {
  test("plays a delay of 10 ms or less as 100 ms", () => {
    const { delays, played } = KEPT.shortDelays;
    assert.deepEqual(kit.playedDelays(delays), played);
  });
});

describe("imageFrameAt", () => {
  for (const { delays, cases } of KEPT.imageFrames) {
    for (const [seconds, index] of cases) {
      test(`shows frame ${index} of [${delays}] at ${seconds} s`, () => {
        assert.equal(kit.imageFrameAt(delays, seconds), index);
      });
    }
  }
});

describe("fitRect", () => {
  const safeArea = () => kit.getTileRect("1", 1);

  test("keeps the slot's width for a clip wider than the slot", () => {
    const { wide } = KEPT.wholeClips;
    assert.deepEqual(
      kit.fitRect(safeArea(), wide.width / wide.height),
      wide.box,
    );
  });

  test("keeps the slot's height for a clip taller than the slot", () => {
    const { tall } = KEPT.wholeClips;
    assert.deepEqual(
      kit.fitRect(safeArea(), tall.width / tall.height),
      tall.box,
    );
  });

  test("returns the slot unchanged for a clip of the slot's own shape", () => {
    const slot = safeArea();
    assert.deepEqual(kit.fitRect(slot, slot.w / slot.h), slot);
  });

  test("fits inside a half of 2h as well as the full safe area", () => {
    const { inHalf } = KEPT.wholeClips;
    assert.deepEqual(
      kit.fitRect(kit.getTileRect("2h", 1), inHalf.width / inHalf.height),
      inHalf.box,
    );
  });
});

describe("tileRect", () => {
  const tile = (fit) => ({ ...timeline().scenes[0].tiles[0], fit });
  const { wide } = KEPT.wholeClips;

  test("gives a fill tile its slot", () => {
    assert.deepEqual(
      kit.tileRect("1", tile("fill"), null),
      kit.getTileRect("1", 1),
    );
  });

  test("gives a whole tile the clip's own shape in its slot", () => {
    const whole = tile("whole");
    assert.deepEqual(
      kit.tileRect("1", whole, { [whole.clip_path]: wide.width / wide.height }),
      wide.box,
    );
  });

  test("throws on a whole tile with no measured aspect", () => {
    assert.throws(
      () => kit.tileRect("1", tile("whole"), {}),
      /has fit whole but no measured aspect/,
    );
  });
});

describe("ADHD border", () => {
  // 4 edges and 4 corners, less the 4 points each corner shares with an
  // edge: 4 x 24 - 3 + 4 x 8 - 1 = 124 at the spec values.
  const POINT_COUNT =
    4 * SPEC.POINTS_PER_EDGE - 3 + 4 * SPEC.POINTS_PER_CORNER - 1;
  const MAX_INSET = SPEC.AMP_BASE + SPEC.AMP_JITTER;

  const {
    scene: sceneIndex,
    tile: tileIndex,
    seed,
    times,
    seeds,
    wideTile: wide,
    tallTile: tall,
  } = KEPT.border;
  const [t0, t1, t2, t3, t4] = times;
  const [s0, s1, s2, s3] = seeds;

  test(`gives scene ${sceneIndex} tile ${tileIndex} the seed ${seed}`, () => {
    assert.equal(kit.borderSeed(sceneIndex, tileIndex), seed);
  });

  test("returns 124 points for a tile", () => {
    assert.equal(
      kit.computeBorderVertices(t0, s0, wide.w, wide.h).length,
      POINT_COUNT,
    );
  });

  test("moves the top edge down by 0 to 10 px, never outward", () => {
    const vertices = kit.computeBorderVertices(t3, s0, wide.w, wide.h);
    for (const [, y] of vertices.slice(0, SPEC.POINTS_PER_EDGE)) {
      assert.ok(y >= 0 && y <= MAX_INSET, `top-edge point at y = ${y}`);
    }
  });

  test("keeps every point inside the tile", () => {
    const vertices = kit.computeBorderVertices(t4, s3, tall.w, tall.h);
    for (const [x, y] of vertices) {
      assert.ok(
        x >= 0 && x <= tall.w && y >= 0 && y <= tall.h,
        `point at ${x}, ${y}`,
      );
    }
  });

  test("gives the same outline for the same time and seed", () => {
    assert.deepEqual(
      kit.computeBorderVertices(t1, s1, wide.w, wide.h),
      kit.computeBorderVertices(t1, s1, wide.w, wide.h),
    );
  });

  // Each render batch is a new process, so the outline must match across
  // processes, not only within one.
  test("gives the same outline in a separate process", () => {
    const script = `import(${JSON.stringify(pathToFileURL(path.join(workDir, "kit.mjs")).href)}).then((kit) => process.stdout.write(JSON.stringify(kit.computeBorderVertices(${t1}, ${s1}, ${wide.w}, ${wide.h}))))`;
    const other = JSON.parse(
      execFileSync(process.execPath, [
        "--input-type=module",
        "-e",
        script,
      ]).toString(),
    );
    assert.deepEqual(other, kit.computeBorderVertices(t1, s1, wide.w, wide.h));
  });

  test("gives different outlines to different tiles and times", () => {
    const base = kit.computeBorderVertices(t1, s1, wide.w, wide.h);
    assert.notDeepEqual(
      kit.computeBorderVertices(t1, s2, wide.w, wide.h),
      base,
    );
    assert.notDeepEqual(
      kit.computeBorderVertices(t2, s1, wide.w, wide.h),
      base,
    );
  });

  test("writes a clip-path polygon at 0.01 px", () => {
    assert.equal(
      kit.verticesToClipPath(KEPT.polygon.points),
      KEPT.polygon.clipPath,
    );
  });
});

describe("tile helpers", () => {
  test("turns an anchor code into a column-first object-position", () => {
    assert.equal(kit.anchorToObjectPosition("lc"), "50% 75%");
    assert.equal(kit.anchorToObjectPosition("tnl"), "25% 0%");
    assert.equal(kit.anchorToObjectPosition("mc"), "50% 50%");
    assert.equal(kit.anchorToObjectPosition("br"), "100% 100%");
  });

  test("gives every one of the 25 codes a position", () => {
    for (const code of kit.ANCHOR_CODES) {
      assert.match(kit.anchorToObjectPosition(code), /^\d+% \d+%$/, code);
    }
  });

  test("names the clip's -last.png beside it, for any extension and folder", () => {
    for (const { clip, png } of KEPT.lastFramePaths) {
      assert.equal(kit.lastFramePath(clip), png, clip);
    }
  });

  test("holds the last frame for the rest of the tile's time", () => {
    const { clipFrames, tileFrames } = KEPT.tile;
    assert.deepEqual(kit.tilePlayback(clipFrames, tileFrames), {
      playFrames: clipFrames,
      holdFrames: tileFrames - clipFrames,
    });
  });

  test("holds nothing when the clip fills the tile's time", () => {
    const { tileFrames } = KEPT.tile;
    assert.deepEqual(kit.tilePlayback(tileFrames, tileFrames), {
      playFrames: tileFrames,
      holdFrames: 0,
    });
  });
});

describe("scene roles", () => {
  // The title is on scene 2 and the sign-off is last, as `ace-weaver scenes`
  // writes them.
  const signOff = signOffScene(3, TITLE_END, TOTAL);
  const scenes = [
    scene(1, 0, HOOK_END),
    scene(2, HOOK_END, TITLE_END),
    signOff,
  ];

  test("takes the first scene by list position, not scene_index", () => {
    assert.equal(kit.isFirstScene(0), true);
    assert.equal(kit.isFirstScene(1), false);
  });

  test("finds the title scene by title_overlay", () => {
    assert.equal(kit.findTitleScene(scenes), scenes[1]);
    const moved = [scenes[1], scenes[0], signOff];
    assert.equal(kit.findTitleScene(moved), scenes[1]);
  });

  test("finds the sign-off by its layout, wherever it sits", () => {
    assert.equal(kit.findSignOff(scenes), signOff);
    assert.equal(kit.findSignOff([signOff, ...scenes.slice(0, 2)]), signOff);
  });

  test("returns undefined when a role is missing", () => {
    assert.equal(kit.findTitleScene([]), undefined);
    assert.equal(kit.findSignOff(scenes.slice(0, 2)), undefined);
  });
});

describe("clip volume", () => {
  const signOff = signOffScene(
    4,
    TOTAL,
    TOTAL + framesOf(SPEC.SIGN_OFF_SECONDS),
  );
  const scenes = [
    scene(1, 0, HOOK_END),
    scene(2, HOOK_END, TITLE_END),
    scene(3, TITLE_END, TOTAL),
    signOff,
  ];
  const tileOf = (i) => scenes[i].tiles[0];
  const placeholder = (i) => ({ ...tileOf(i), placeholder: true });

  test("plays the first scene at full volume", () => {
    assert.equal(kit.clipVolume(scenes, 0, tileOf(0)), SPEC.CLIP_VOLUME_FIRST);
  });

  test("mutes the title scene", () => {
    assert.equal(kit.clipVolume(scenes, 1, tileOf(1)), SPEC.CLIP_VOLUME_TITLE);
  });

  test("plays every other scene at 0.3", () => {
    assert.equal(kit.clipVolume(scenes, 2, tileOf(2)), SPEC.CLIP_VOLUME_OTHER);
  });

  test("mutes a title placed on the first scene", () => {
    const titleFirst = [
      { ...scenes[0], title_overlay: true },
      ...scenes.slice(1),
    ];
    assert.equal(
      kit.clipVolume(titleFirst, 0, tileOf(0)),
      SPEC.CLIP_VOLUME_TITLE,
    );
  });

  test("mutes a placeholder in every role", () => {
    for (const i of [0, 1, 2]) {
      assert.equal(kit.clipVolume(scenes, i, placeholder(i)), 0);
    }
  });
});

describe("title size", () => {
  const size = (letters) =>
    kit.titleFontSize({
      word_a: DERIVED.title.word_a,
      word_b: "M".repeat(letters),
    });

  test("is the full size while both lines fit", () => {
    assert.equal(size(KEPT.shortTitle), SPEC.TITLE_FONT_SIZE);
  });

  test("shrinks a long line to the safe width", () => {
    const letters = KEPT.longTitle;
    assert.ok(size(letters) < SPEC.TITLE_FONT_SIZE);
    assert.ok(
      size(letters) * letters * SPEC.TITLE_GLYPH_WIDTH <= kit.SAFE_WIDTH,
    );
  });
});

describe("visual fades", () => {
  // At 30 fps the title fades over 9 frames inside a 90-frame hold, and the
  // sign-off over 30 frames inside its 90 frames.
  const cubicIn = (u) => 1 - (1 - u) ** 3;
  const near = (actual, expected) =>
    assert.ok(
      Math.abs(actual - expected) < 1e-9,
      `${actual} is not ${expected}`,
    );
  const start = KEPT.startFrame;
  const fps = STANDARD.fps;
  const hold = framesOf(SPEC.TITLE_HOLD_SECONDS);
  const fade = framesOf(SPEC.TITLE_FADE_SECONDS);

  // A Third of the Way Into a Fade
  const third = fade / 3;

  test("hides the title outside its hold", () => {
    assert.equal(kit.titleOpacity(start - 1, start, fps), 0);
    assert.equal(kit.titleOpacity(start + hold, start, fps), 0);
    assert.equal(kit.titleOpacity(start + 2 * hold, start, fps), 0);
  });

  test("fades the title in on ease-out cubic over 0.3 s", () => {
    assert.equal(kit.titleOpacity(start, start, fps), 0);
    near(kit.titleOpacity(start + third, start, fps), cubicIn(third / fade));
    assert.equal(kit.titleOpacity(start + fade, start, fps), 1);
  });

  test("holds the title fully visible between the fades", () => {
    assert.equal(kit.titleOpacity(start + hold / 2, start, fps), 1);
    assert.equal(kit.titleOpacity(start + hold - fade, start, fps), 1);
  });

  test("fades the title out on (1 - u)^3 over its last 0.3 s", () => {
    near(
      kit.titleOpacity(start + hold - fade + third, start, fps),
      (1 - third / fade) ** 3,
    );
  });

  test("scales the title fade with the frame rate", () => {
    const fadeAtSecond = framesOf(SPEC.TITLE_FADE_SECONDS, SECOND.fps);
    assert.equal(kit.titleOpacity(start + fadeAtSecond, start, SECOND.fps), 1);
    assert.ok(
      kit.titleOpacity(start + fadeAtSecond - 1, start, SECOND.fps) < 1,
    );
  });

  test("fades the sign-off in and out over 1 s each", () => {
    const length = framesOf(SPEC.SIGN_OFF_SECONDS);
    const signOffFade = framesOf(SPEC.SIGN_OFF_FADE_SECONDS);
    assert.equal(kit.signOffOpacity(start, start, fps), 0);
    near(kit.signOffOpacity(start + signOffFade / 2, start, fps), cubicIn(0.5));
    assert.equal(kit.signOffOpacity(start + signOffFade, start, fps), 1);
    assert.equal(
      kit.signOffOpacity(start + length - signOffFade, start, fps),
      1,
    );
    near(
      kit.signOffOpacity(start + length - signOffFade / 2, start, fps),
      0.5 ** 3,
    );
    assert.equal(kit.signOffOpacity(start + length, start, fps), 0);
  });
});

describe("title overlay", () => {
  // Fonts the Canonical Deliverable Specs List
  const SPEC_POOL = SPEC.TITLE_FONTS.map((font) => font.family);

  test("declares the ten spec fonts, sorted as VS Code sorts lines", () => {
    const families = kit.TITLE_FONTS.map((font) => font.family);
    assert.deepEqual(families, SPEC_POOL);
    const collator = new Intl.Collator();
    assert.deepEqual([...families].sort(collator.compare), families);
  });

  // `node check_lists.mjs` checks that `data/fonts/` in the folder
  // of `ace-weaver` holds every file these paths name.
  test("points every font at a file in one family folder under fonts/", () => {
    kit.TITLE_FONTS.forEach(({ family, path: fontPath }) => {
      assert.match(
        fontPath,
        /^fonts\/[a-z0-9-]+\/[^/]+\.(otf|ttf)$/,
        `${family}: ${fontPath}`,
      );
    });
  });

  const start = KEPT.startFrame;
  const fps = STANDARD.fps;
  const interval = framesOf(SPEC.REROLL_INTERVAL_SECONDS);
  const intervalAtSecond = framesOf(SPEC.REROLL_INTERVAL_SECONDS, SECOND.fps);
  const hold = framesOf(SPEC.TITLE_HOLD_SECONDS);

  // How Many Font Changes the Title's Hold Holds
  const ticks = hold / interval;
  const glyphs = [...Array(KEPT.glyphCount).keys()];

  test("changes font every 0.5 s of the title", () => {
    assert.equal(kit.rerollTick(start, start, fps), 0);
    assert.equal(kit.rerollTick(start + interval - 1, start, fps), 0);
    assert.equal(kit.rerollTick(start + interval, start, fps), 1);
    assert.equal(kit.rerollTick(start + hold - 1, start, fps), ticks - 1);
    assert.equal(
      kit.rerollTick(start + intervalAtSecond - 1, start, SECOND.fps),
      0,
    );
    assert.equal(
      kit.rerollTick(start + intervalAtSecond, start, SECOND.fps),
      1,
    );
  });

  test("picks the same font for the same tick and letter every time", () => {
    for (let tick = 0; tick < ticks; tick++) {
      for (const glyph of glyphs) {
        const family = kit.pickTitleFont(tick, glyph);
        assert.ok(SPEC_POOL.includes(family), family);
        assert.equal(kit.pickTitleFont(tick, glyph), family);
      }
    }
  });

  test("gives letters new fonts at each tick and spreads them over the pool", () => {
    const tick0 = glyphs.map((glyph) => kit.pickTitleFont(0, glyph));
    const tick1 = glyphs.map((glyph) => kit.pickTitleFont(1, glyph));
    assert.ok(tick0.some((family, i) => family !== tick1[i]));
    const used = new Set();
    for (let tick = 0; tick < ticks; tick++) {
      glyphs.forEach((glyph) => used.add(kit.pickTitleFont(tick, glyph)));
    }
    assert.equal(used.size, SPEC_POOL.length);
  });

  describe("loadTitleFonts", () => {
    let added;
    let failing;
    beforeEach(() => {
      added = [];
      failing = null;
      globalThis.FontFace = class {
        constructor(family, source, descriptors) {
          Object.assign(this, { family, source, descriptors });
        }
        async load() {
          if (this.family === failing) {
            throw new Error(KEPT.loadError);
          }

          return this;
        }
      };
      globalThis.document = { fonts: { add: (face) => added.push(face) } };
    });
    after(() => {
      delete globalThis.FontFace;
      delete globalThis.document;
    });

    test("registers every font from the project folder at the title weight", async () => {
      await kit.loadTitleFonts();
      assert.deepEqual(
        added.map((face) => face.family),
        SPEC_POOL,
      );
      added.forEach((face, i) => {
        assert.equal(face.source, `url("/static/${SPEC.TITLE_FONTS[i].path}")`);
        assert.deepEqual(face.descriptors, {
          weight: String(SPEC.TITLE_FONT_WEIGHT),
        });
      });
    });

    test("rejects with the family and path of a font that fails", async () => {
      const font = SPEC.TITLE_FONTS.at(-1);
      failing = font.family;
      await assert.rejects(kit.loadTitleFonts(), {
        message: `Title font ${font.family} failed to load from ${font.path}.`,
      });
    });
  });
});

describe("sign-off", () => {
  test("is on screen for 3 s from its start", () => {
    const start = KEPT.startFrame;
    const length = framesOf(SPEC.SIGN_OFF_SECONDS);
    const lengthAtSecond = framesOf(SPEC.SIGN_OFF_SECONDS, SECOND.fps);
    assert.equal(kit.isSignOffFrame(start - 1, start, STANDARD.fps), false);
    assert.equal(kit.isSignOffFrame(start, start, STANDARD.fps), true);
    assert.equal(
      kit.isSignOffFrame(start + length - 1, start, STANDARD.fps),
      true,
    );
    assert.equal(
      kit.isSignOffFrame(start + length, start, STANDARD.fps),
      false,
    );
    assert.equal(
      kit.isSignOffFrame(start + lengthAtSecond - 1, start, SECOND.fps),
      true,
    );
    assert.equal(
      kit.isSignOffFrame(start + lengthAtSecond, start, SECOND.fps),
      false,
    );
  });

  test("points the wordmark at the Space Grotesk file under fonts/", () => {
    assert.equal(kit.SIGN_OFF_FONT_PATH, SPEC.SIGN_OFF_FONT_PATH);
    assert.match(SPEC.SIGN_OFF_FONT_PATH, /^fonts\/space-grotesk\//);
  });

  test("reads the monogram from the project's public folder", () => {
    assert.equal(kit.MONOGRAM_PATH, SPEC.MONOGRAM_PATH);
    assert.match(SPEC.MONOGRAM_PATH, /^[a-z]+\.svg$/);
  });

  describe("loadSignOffFont", () => {
    let added;
    let failing;
    beforeEach(() => {
      added = [];
      failing = false;
      globalThis.FontFace = class {
        constructor(family, source, descriptors) {
          Object.assign(this, { family, source, descriptors });
        }
        async load() {
          if (failing) {
            throw new Error(KEPT.loadError);
          }

          return this;
        }
      };
      globalThis.document = { fonts: { add: (face) => added.push(face) } };
    });
    after(() => {
      delete globalThis.FontFace;
      delete globalThis.document;
    });

    test("registers Space Grotesk from the project folder at weight 700", async () => {
      await kit.loadSignOffFont();
      assert.equal(added.length, 1);
      assert.equal(added[0].family, SPEC.SIGN_OFF_FONT_FAMILY);
      assert.equal(
        added[0].source,
        `url("/static/${SPEC.SIGN_OFF_FONT_PATH}")`,
      );
      assert.deepEqual(added[0].descriptors, {
        weight: String(SPEC.SIGN_OFF_FONT_WEIGHT),
      });
    });

    test("rejects with the family and path when the font fails", async () => {
      failing = true;
      await assert.rejects(kit.loadSignOffFont(), {
        message: `Sign-off font ${SPEC.SIGN_OFF_FONT_FAMILY} failed to load from ${SPEC.SIGN_OFF_FONT_PATH}.`,
      });
      assert.equal(added.length, 0);
    });
  });
});

describe("background", () => {
  test("measures the background and passes its length in frames", async () => {
    let asked;
    globalThis.parseMediaStub = async (options) => {
      if (options.src.includes("background")) {
        asked = options;
      }

      return { durationInSeconds: KEPT.background.seconds };
    };
    serve(timeline());
    const result = await run();
    assert.equal(asked.src, `/static/${KEPT.timeline.background}`);
    assert.deepEqual(asked.fields, { durationInSeconds: true });

    // The length in frames is floored, so the loop stays inside the file.
    assert.equal(result.props.backgroundFrames, KEPT.background.frames);
  });

  test("measures nothing when the background is null", async () => {
    globalThis.parseMediaStub = async ({ src }) => {
      assert.ok(!src.includes("background"), "the background was measured");

      return { durationInSeconds: KEPT.mediaSeconds };
    };
    serve(timeline({ background: null }));
    assert.equal((await run()).props.backgroundFrames, null);
  });

  test("measures the background in a file holding only the sign-off", async () => {
    globalThis.parseMediaStub = async () => failLoad();
    serve(timeline(signOffOnly()));
    await rejectsWith(
      new RegExp(`background ${BACKGROUND} could not be loaded`),
    );
  });

  test("stops on a background that can't be loaded", async () => {
    globalThis.parseMediaStub = async () => failLoad();
    serve(timeline());
    await rejectsWith(
      new RegExp(`background ${BACKGROUND} could not be loaded`),
    );
  });

  test("stops on a background with no length", async () => {
    globalThis.parseMediaStub = async () => ({ durationInSeconds: null });
    serve(timeline());
    await rejectsWith(new RegExp(`background ${BACKGROUND} has no length`));
  });

  test("stops on a background shorter than one frame", async () => {
    globalThis.parseMediaStub = async () => ({
      durationInSeconds: KEPT.tooShortSeconds,
    });
    serve(timeline());
    await rejectsWith(
      new RegExp(`background ${BACKGROUND} is shorter than one frame`),
    );
  });

  test("passes Remotion's abort on to parseMedia", async () => {
    const abort = new AbortController();
    globalThis.parseMediaStub = async () => {
      abort.abort();

      return { durationInSeconds: KEPT.mediaSeconds };
    };
    serve(timeline());
    await kit.calculateMetadata({
      props: {
        scenePath: SCENE_PATH,
        timeline: null,
        backgroundFrames: null,
        bedFrames: null,
        signOffText: null,
      },
      abortSignal: abort.signal,
    });
    assert.equal(globalThis.parserAborts, 1);
  });

  test("stops at the sign-off's first frame", () => {
    assert.equal(kit.backgroundEndFrame(timeline().scenes), TITLE_END);
    assert.equal(kit.backgroundEndFrame(signOffOnly().scenes), 0);
  });

  test("throws rather than guess when a list has no sign-off", () => {
    assert.throws(() => kit.backgroundEndFrame([scene(1, 0, HOOK_END)]), {
      message: "The scene list has no sign-off scene.",
    });
  });
});

describe("bed", () => {
  // Scene 1 starts the bed at frame 0, the sign-off starts at `TITLE_END`, and
  // the fades are 0.3 s.
  const scenes = () => timeline().scenes;
  const fps = STANDARD.fps;
  const fade = framesOf(SPEC.BED_FADE_SECONDS);
  const fadeAtSecond = framesOf(SPEC.BED_FADE_SECONDS, SECOND.fps);

  // A Third of the Way Into a Fade
  const third = fade / 3;

  test("measures the bed and rounds its length to the nearest frame", async () => {
    let asked;
    globalThis.parseMediaStub = async (options) => {
      if (options.src.includes("bed")) {
        asked = options;
      }

      return { durationInSeconds: KEPT.bed.seconds };
    };
    serve(timeline());
    const result = await run();
    assert.equal(asked.src, `/static/${KEPT.timeline.bed}`);

    // The length in frames is rounded, so no join loses music.
    assert.equal(result.props.bedFrames, KEPT.bed.frames);
  });

  test("measures nothing and plays no bed when the bed is null", async () => {
    globalThis.parseMediaStub = async ({ src }) => {
      assert.ok(!src.includes("bed"), "the bed was measured");

      return { durationInSeconds: KEPT.mediaSeconds };
    };
    serve(timeline({ bed: null }));
    assert.equal((await run()).props.bedFrames, null);
  });

  test("stops on a bed that can't be loaded", async () => {
    globalThis.parseMediaStub = async ({ src }) => {
      if (src.includes("bed")) {
        failLoad();
      }

      return { durationInSeconds: KEPT.mediaSeconds };
    };
    serve(timeline());
    await rejectsWith(new RegExp(`bed ${BED} could not be loaded`));
  });

  test("stops on a bed shorter than one frame", async () => {
    globalThis.parseMediaStub = async ({ src }) => ({
      durationInSeconds: src.includes("bed")
        ? KEPT.tooShortSeconds
        : KEPT.mediaSeconds,
    });
    serve(timeline());
    await rejectsWith(new RegExp(`bed ${BED} is shorter than one frame`));
  });

  test("starts at the first scene with bed_active", () => {
    assert.equal(kit.bedStartFrame(scenes()), 0);
    const quietHook = scenes();
    quietHook[0] = { ...quietHook[0], bed_active: false };
    assert.equal(kit.bedStartFrame(quietHook), HOOK_END);
    assert.equal(kit.bedStartFrame(signOffOnly().scenes), undefined);
  });

  test("fades in linearly over 0.3 s from its start", () => {
    assert.equal(kit.bedVolume(HOOK_END - 1, HOOK_END, TITLE_END, fps), 0);
    assert.equal(kit.bedVolume(HOOK_END, HOOK_END, TITLE_END, fps), 0);
    assert.equal(
      kit.bedVolume(HOOK_END + third, HOOK_END, TITLE_END, fps),
      third / fade,
    );
    assert.equal(kit.bedVolume(HOOK_END + fade, HOOK_END, TITLE_END, fps), 1);
  });

  test("fades out linearly over 0.3 s from the sign-off's first frame", () => {
    assert.equal(kit.bedVolume(TITLE_END - 1, 0, TITLE_END, fps), 1);
    assert.equal(kit.bedVolume(TITLE_END, 0, TITLE_END, fps), 1);

    // Floating point: 1 - 2/3 differs from 1/3 in the last bit.
    assert.ok(
      Math.abs(
        kit.bedVolume(TITLE_END + fade - third, 0, TITLE_END, fps) -
          third / fade,
      ) < 1e-9,
    );
    assert.equal(kit.bedVolume(TITLE_END + fade, 0, TITLE_END, fps), 0);
    assert.equal(kit.bedVolume(TITLE_END + 2 * fade, 0, TITLE_END, fps), 0);
    assert.equal(kit.bedEndFrame(scenes(), fps), TITLE_END + fade);
  });

  test("scales the fades with the frame rate", () => {
    assert.equal(kit.bedVolume(fadeAtSecond / 2, 0, TOTAL, SECOND.fps), 0.5);
    assert.equal(
      kit.bedEndFrame(scenes(), SECOND.fps),
      TITLE_END + fadeAtSecond,
    );
  });

  test("mounts the wav back to back until the bed falls silent", () => {
    const end = TITLE_END + fade;
    const loop = KEPT.bed.frames;

    // A short wav repeats; a long one mounts once, or twice when the bed is two
    // wavs long.
    assert.deepEqual(kit.bedLoopStarts(0, end, HOOK_END), [
      0,
      HOOK_END,
      2 * HOOK_END,
    ]);
    assert.deepEqual(kit.bedLoopStarts(HOOK_END, end, loop), [HOOK_END]);
    assert.deepEqual(kit.bedLoopStarts(0, 2 * loop, loop), [0, loop]);
  });
});

describe("scene slide", () => {
  // Three Body Scenes, Then the Sign-Off
  const [firstEnd, secondEnd, bodyEnd] = KEPT.slideSceneEnds;
  const signOff = signOffScene(
    4,
    bodyEnd,
    bodyEnd + framesOf(SPEC.SIGN_OFF_SECONDS),
  );
  const scenes = [
    scene(1, 0, firstEnd),
    scene(2, firstEnd, secondEnd),
    scene(3, secondEnd, bodyEnd),
    signOff,
  ];
  const fps = STANDARD.fps;
  const slide = framesOf(SPEC.SLIDE_SECONDS);
  const slideAtSecond = framesOf(SPEC.SLIDE_SECONDS, SECOND.fps);

  test("eases from 0 to 1 with smoothstep and clamps outside", () => {
    assert.equal(kit.smoothstep(0), 0);
    assert.equal(kit.smoothstep(0.5), 0.5);
    assert.equal(kit.smoothstep(1), 1);
    assert.equal(kit.smoothstep(-1), 0);
    assert.equal(kit.smoothstep(2), 1);
  });

  test("puts each later body scene on screen 0.3 s early", () => {
    assert.deepEqual(
      scenes.map((_, i) => kit.sceneFirstFrame(scenes, i, fps)),
      [0, firstEnd - slide, secondEnd - slide, bodyEnd],
    );
  });

  test("scales the slide with the frame rate", () => {
    assert.equal(
      kit.sceneFirstFrame(scenes, 1, SECOND.fps),
      firstEnd - slideAtSecond,
    );
  });

  test("slides in from the right and lands at the scene's start", () => {
    assert.equal(
      kit.sceneOffsetX(scenes, 1, firstEnd - slide, fps),
      SPEC.FRAME_WIDTH,
    );
    assert.equal(kit.sceneOffsetX(scenes, 1, firstEnd, fps), 0);
    assert.ok(
      kit.sceneOffsetX(scenes, 1, firstEnd - Math.floor(slide / 2), fps) > 0,
    );
  });

  test("pushes the outgoing scene left edge to edge with the incoming one", () => {
    for (let frame = firstEnd - slide; frame < firstEnd; frame++) {
      const outgoing = kit.sceneOffsetX(scenes, 0, frame, fps);
      const incoming = kit.sceneOffsetX(scenes, 1, frame, fps);

      // Within 1e-9 px, Because the Two Offsets Round Differently
      assert.ok(
        Math.abs(outgoing + SPEC.FRAME_WIDTH - incoming) < 1e-9,
        `frame ${frame}`,
      );
      assert.ok(outgoing <= 0, `frame ${frame}`);
    }
  });

  test("never slides into the sign-off", () => {
    assert.equal(kit.slidesOut(scenes, 2), false);
    assert.equal(kit.slidesIn(scenes, 3), false);

    // The frame would sit inside the slide window before the sign-off, if there
    // were one.
    assert.equal(
      kit.sceneOffsetX(scenes, 2, bodyEnd - Math.floor(slide / 2), fps),
      0,
    );
  });

  test("never slides the first scene in or the last scene out", () => {
    assert.equal(kit.slidesIn(scenes, 0), false);
    const body = scenes.slice(0, 3);
    assert.equal(kit.slidesOut(body, 2), false);
  });
});

describe("calculateMetadata on tiles", () => {
  test(
    "accepts a clip shorter than its scene, which freezes",
    TIME_LIMIT,
    async () => {
      serve(withFirstTile({ clip_frames: KEPT.shortClipFrames }));
      assert.equal((await run()).durationInFrames, TOTAL);
    },
  );

  test("accepts a sign-off scene with no tiles", TIME_LIMIT, async () => {
    assert.deepEqual(timeline().scenes[2].tiles, []);
    serve(timeline());
    assert.equal((await run()).durationInFrames, TOTAL);
  });

  test("refuses a scene with no tiles list", TIME_LIMIT, async () => {
    const scenes = timeline().scenes;
    delete scenes[1].tiles;
    serve(timeline({ scenes }));
    await rejectsWith(/scene 2 has no tiles list/);
  });

  test("refuses a tile with no clip_frames", TIME_LIMIT, async () => {
    serve(withFirstTile({ clip_frames: undefined }));
    await rejectsWith(
      /scene 1 tile 1 has clip_frames undefined, not a whole number of 1 or more/,
    );
  });

  test("refuses a clip_frames of 0", TIME_LIMIT, async () => {
    serve(withFirstTile({ clip_frames: 0 }));
    await rejectsWith(/scene 1 tile 1 has clip_frames 0, not a whole number/);
  });

  test(
    "refuses a clip_frames that is not a whole number",
    TIME_LIMIT,
    async () => {
      serve(withFirstTile({ clip_frames: KEPT.fractionalClipFrames }));
      await rejectsWith(
        new RegExp(
          `scene 1 tile 1 has clip_frames ${escape(String(KEPT.fractionalClipFrames))}, not a whole`,
        ),
      );
    },
  );

  test("refuses a clip longer than its scene", TIME_LIMIT, async () => {
    serve(withFirstTile({ clip_frames: HOOK_END + 1 }));
    await rejectsWith(
      new RegExp(
        `scene 1 tile 1 has clip_frames ${HOOK_END + 1}, longer than the scene's ${HOOK_END}`,
      ),
    );
  });

  // Return the first scene with its layout changed and its single tile copied
  // to the given count, each copy numbered in order.
  const withFirstScene = (layout, tileCount) => {
    const scenes = timeline().scenes;
    const [first] = scenes[0].tiles;
    scenes[0].layout = layout;
    scenes[0].tiles = Array.from({ length: tileCount }, (_, i) => ({
      ...first,
      tile_index: i + 1,
    }));

    return timeline({ scenes });
  };

  test(
    "accepts a scene with as many tiles as its layout holds",
    TIME_LIMIT,
    async () => {
      serve(withFirstScene("2h", 2));
      assert.equal((await run()).durationInFrames, TOTAL);
    },
  );

  test(
    "refuses a scene with fewer tiles than its layout holds",
    TIME_LIMIT,
    async () => {
      serve(withFirstScene("2h", 1));
      await rejectsWith(/scene 1 has 1 tile, but layout 2h holds 2/);
    },
  );

  test(
    "refuses a scene with more tiles than its layout holds",
    TIME_LIMIT,
    async () => {
      serve(withFirstScene("1", 2));
      await rejectsWith(/scene 1 has 2 tiles, but layout 1 holds 1/);
    },
  );

  test("refuses a sign-off with a tile", TIME_LIMIT, async () => {
    const scenes = timeline().scenes;
    scenes[2].tiles = [{ ...scenes[0].tiles[0], clip_frames: 1 }];
    serve(timeline({ scenes }));
    await rejectsWith(/scene 3 has 1 tile, but layout sign-off holds 0/);
  });
});

describe("calculateMetadata on the title scene", () => {
  test(
    "accepts a file with no title scene, such as a test preview",
    TIME_LIMIT,
    async () => {
      const scenes = timeline().scenes;
      scenes[1].title_overlay = false;
      serve(timeline({ scenes }));
      assert.equal((await run()).durationInFrames, TOTAL);
    },
  );

  test(
    "accepts the longest title line that keeps the minimum size",
    TIME_LIMIT,
    async () => {
      const word_b = "M".repeat(KEPT.longTitle);
      serve(timeline({ title: { ...DERIVED.title, word_b } }));
      assert.equal((await run()).durationInFrames, TOTAL);
    },
  );

  test(
    "refuses a title line that would fall below the minimum size",
    TIME_LIMIT,
    async () => {
      const word_b = "M".repeat(KEPT.tooLongTitle);
      serve(timeline({ title: { ...DERIVED.title, word_b } }));
      const minimum = SPEC.TITLE_MIN_FONT_SIZE;
      await rejectsWith(new RegExp(`below the ${minimum} px minimum`));
    },
  );

  test("refuses a file with two title scenes", TIME_LIMIT, async () => {
    const scenes = timeline().scenes;
    scenes[0].title_overlay = true;
    serve(timeline({ scenes }));
    await rejectsWith(/has 2 title scenes \(1, 2\), not 1 at most/);
  });
});

describe("calculateMetadata on always-present keys", () => {
  // Each key path comes with the problem the Kit names when the key is missing.
  const missing = [
    ["title", /has no title key/],
    ["bed", /has no bed key/],
    ["background", /has no background key/],
    ["warnings", /has no warnings key/],
    ["title.word_a", /title has no word_a key/],
    ["title.word_b", /title has no word_b key/],
    ["warnings.near_three_min_cap", /warnings has no near_three_min_cap key/],
    ["warnings.over_three_min_cap", /warnings has no over_three_min_cap key/],
    ["warnings.unplaced_clips", /warnings has no unplaced_clips key/],
    ["scenes.0.bed_active", /scene 1 has no bed_active key/],
    ["scenes.0.title_overlay", /scene 1 has no title_overlay key/],
    ["scenes.0.tiles.0.placeholder", /scene 1 tile 1 has no placeholder key/],
    [
      "scenes.0.tiles.0.layout_override_reason",
      /scene 1 tile 1 has no layout_override_reason key/,
    ],
  ];

  missing.forEach(([keyPath, pattern]) => {
    test(`refuses a file with no ${keyPath}`, TIME_LIMIT, async () => {
      serve(without(keyPath));
      await rejectsWith(pattern);
    });
  });

  test("refuses a title that is not an object", TIME_LIMIT, async () => {
    serve(timeline({ title: null }));
    await rejectsWith(/title is not an object/);
  });

  test("refuses warnings that are not an object", TIME_LIMIT, async () => {
    serve(timeline({ warnings: [] }));
    await rejectsWith(/warnings is not an object/);
  });

  test(
    "accepts null for a bed, background, and override reason not chosen yet",
    TIME_LIMIT,
    async () => {
      const body = timeline({ bed: null, background: null });
      body.scenes[0].tiles[0].layout_override_reason = null;
      serve(body);
      assert.equal((await run()).durationInFrames, TOTAL);
    },
  );

  test(
    "checks the keys of a file holding only the sign-off",
    TIME_LIMIT,
    async () => {
      const body = timeline(signOffOnly());
      delete body.bed;
      serve(body);
      await rejectsWith(/has no bed key/);
    },
  );
});

describe("secondsToFrames", () => {
  // 0.3 s and 0.5 s are the fade and the font change, the two short spec
  // durations.
  test(`converts at ${STANDARD.fps} fps`, TIME_LIMIT, () => {
    assert.equal(
      kit.secondsToFrames(SPEC.TITLE_FADE_SECONDS, STANDARD.fps),
      SPEC.TITLE_FADE_SECONDS * STANDARD.fps,
    );
    assert.equal(
      kit.secondsToFrames(SPEC.REROLL_INTERVAL_SECONDS, STANDARD.fps),
      SPEC.REROLL_INTERVAL_SECONDS * STANDARD.fps,
    );
  });

  test(`converts at ${SECOND.fps} fps`, TIME_LIMIT, () => {
    assert.equal(
      kit.secondsToFrames(SPEC.TITLE_FADE_SECONDS, SECOND.fps),
      Math.round(SPEC.TITLE_FADE_SECONDS * SECOND.fps),
    );
  });

  test("rounds to the nearest whole frame", TIME_LIMIT, () => {
    // 0.3 s at 31 fps is 9.3 frames.
    assert.equal(
      kit.secondsToFrames(SPEC.TITLE_FADE_SECONDS, KEPT.oddFps),
      Math.round(SPEC.TITLE_FADE_SECONDS * KEPT.oddFps),
    );
  });
});

describe("calculateMetadata on the sign-off", () => {
  test(
    "renders a file holding only the sign-off as the outro alone",
    TIME_LIMIT,
    async () => {
      const length = framesOf(SPEC.SIGN_OFF_SECONDS);
      serve(timeline(signOffOnly()));
      assert.equal((await run()).durationInFrames, length);
      serve(
        timeline({
          scenes: [signOffScene(1, 0, 2 * length)],
          total_frames: 2 * length,
        }),
      );
      serveProject({ ...PROJECT_SETTINGS, fps: SECOND.fps });
      assert.equal((await run()).durationInFrames, 2 * length);
    },
  );

  test("refuses an empty scene list", TIME_LIMIT, async () => {
    serve(timeline({ scenes: [], total_frames: 0 }));
    await rejectsWith(/has 0 sign-off scenes, not 1/);
  });

  test("refuses a file with no sign-off", TIME_LIMIT, async () => {
    serve(
      timeline({
        scenes: [scene(1, 0, HOOK_END), scene(2, HOOK_END, TITLE_END)],
        total_frames: TITLE_END,
      }),
    );
    await rejectsWith(/has 0 sign-off scenes, not 1/);
  });

  test("refuses a file with two sign-offs", TIME_LIMIT, async () => {
    const scenes = [
      scene(1, 0, HOOK_END),
      signOffScene(2, HOOK_END, TITLE_END),
      signOffScene(3, TITLE_END, TOTAL),
    ];
    serve(timeline({ scenes }));
    await rejectsWith(/has 2 sign-off scenes, not 1/);
  });

  test("refuses a sign-off longer than its card", TIME_LIMIT, async () => {
    const length = framesOf(SPEC.SIGN_OFF_SECONDS);
    const scenes = [
      scene(1, 0, HOOK_END),
      scene(2, HOOK_END, TITLE_END),
      signOffScene(3, TITLE_END, TITLE_END + length + 1),
    ];
    serve(timeline({ scenes, total_frames: TITLE_END + length + 1 }));
    await rejectsWith(
      new RegExp(
        `sign-off has ${length + 1} frames, not ${length} \\(${SPEC.SIGN_OFF_SECONDS} s at ${STANDARD.fps} fps\\)`,
      ),
    );
  });

  test("refuses a sign-off shorter than its card", TIME_LIMIT, async () => {
    const length = framesOf(SPEC.SIGN_OFF_SECONDS);
    const scenes = [
      scene(1, 0, HOOK_END),
      scene(2, HOOK_END, TITLE_END),
      signOffScene(3, TITLE_END, TITLE_END + length - 1),
    ];
    serve(timeline({ scenes, total_frames: TITLE_END + length - 1 }));
    await rejectsWith(
      new RegExp(`sign-off has ${length - 1} frames, not ${length}`),
    );
  });

  test("refuses a sign-off that isn't the last scene", TIME_LIMIT, async () => {
    const scenes = [
      scene(1, 0, HOOK_END),
      signOffScene(2, HOOK_END, TITLE_END),
      scene(3, TITLE_END, TOTAL),
    ];
    serve(timeline({ scenes }));
    await rejectsWith(/sign-off is scene 2, not the last scene/);
  });
});

describe("calculateMetadata on project.json", () => {
  const cases = [
    [
      "a project file that could not be loaded",
      () => serveProject({}, 404),
      /could not be loaded \(HTTP 404\)/,
    ],
    [
      "a project file that is not valid JSON",
      () => serveProject(KEPT.notJson),
      /is not valid JSON/,
    ],
    [
      "a project file with no fps",
      () => serveProject({ ...PROJECT_SETTINGS, fps: undefined }),
      /fps is undefined, not a whole number of 30 or more/,
    ],
    [
      "an fps that is not a whole number",
      () => serveProject({ fps: KEPT.fractionalFps }),
      new RegExp(
        `fps is ${String(KEPT.fractionalFps).replace(".", "\\.")}, not a whole number of 30 or more`,
      ),
    ],
    [
      "an fps below 30",
      () => serveProject({ fps: KEPT.lowFps }),
      new RegExp(`fps is ${KEPT.lowFps}, not a whole number of 30 or more`),
    ],
    [
      "a project file with no sign-off text",
      () => serveProject({ ...PROJECT_SETTINGS, sign_off_text: undefined }),
      /sign_off_text is undefined, not text/,
    ],
    [
      "an empty sign-off text",
      () => serveProject({ ...PROJECT_SETTINGS, sign_off_text: " " }),
      /sign_off_text is " ", not text/,
    ],
  ];
  for (const [name, setUp, pattern] of cases) {
    test(`refuses ${name}, naming the project file`, TIME_LIMIT, async () => {
      serve(timeline());
      setUp();
      await rejectsProjectWith(pattern);
    });
  }

  test("accepts exactly 30", TIME_LIMIT, async () => {
    serve(timeline());
    serveProject({ ...PROJECT_SETTINGS, fps: STANDARD.fps });
    assert.equal((await run()).fps, STANDARD.fps);
  });
});

describe("calculateMetadata on a broken file", () => {
  test("refuses a file that could not be loaded", TIME_LIMIT, async () => {
    serve({}, 404);
    await rejectsWith(/could not be loaded \(HTTP 404\)/);
  });

  test("refuses a file that is not valid JSON", TIME_LIMIT, async () => {
    serve(KEPT.notJson);
    await rejectsWith(/is not valid JSON/);
  });

  test(
    "refuses a frame other than the spec's, such as one on its side",
    TIME_LIMIT,
    async () => {
      const { FRAME_WIDTH: width, FRAME_HEIGHT: height } = SPEC;
      serve(timeline({ composition_width: height, composition_height: width }));
      await rejectsWith(
        new RegExp(`frame is ${height}x${width}, not ${width}x${height}`),
      );
    },
  );

  test("refuses a file with no scenes list", TIME_LIMIT, async () => {
    const body = timeline();
    delete body.scenes;
    serve(body);
    await rejectsWith(/has no scenes list/);
  });

  test(
    "refuses a scene file that carries its own fps",
    TIME_LIMIT,
    async () => {
      serve(timeline({ fps: STANDARD.fps }));
      await rejectsWith(
        /has an fps key; the frame rate belongs in project\.json only/,
      );
    },
  );

  test("refuses scenes out of scene_index order", TIME_LIMIT, async () => {
    serve(
      timeline({
        scenes: [scene(2, 0, HOOK_END), scene(1, HOOK_END, TITLE_END)],
      }),
    );
    await rejectsWith(/scene at position 1 has scene_index 2/);
  });

  test(
    "refuses a first scene that does not start at frame 0",
    TIME_LIMIT,
    async () => {
      const shift = KEPT.frameShift;
      serve(
        timeline({
          scenes: [scene(1, shift, HOOK_END), scene(2, HOOK_END, TITLE_END)],
        }),
      );
      await rejectsWith(new RegExp(`scene 1 starts at frame ${shift}, not 0`));
    },
  );

  test("refuses a gap between two scenes", TIME_LIMIT, async () => {
    const gapStart = HOOK_END + KEPT.frameShift;
    serve(
      timeline({
        scenes: [scene(1, 0, HOOK_END), scene(2, gapStart, TITLE_END)],
      }),
    );
    await rejectsWith(
      new RegExp(`scene 2 starts at frame ${gapStart}, not ${HOOK_END}`),
    );
  });

  test("refuses an overlap between two scenes", TIME_LIMIT, async () => {
    const overlapStart = HOOK_END - KEPT.frameShift;
    serve(
      timeline({
        scenes: [scene(1, 0, HOOK_END), scene(2, overlapStart, TITLE_END)],
      }),
    );
    await rejectsWith(
      new RegExp(`scene 2 starts at frame ${overlapStart}, not ${HOOK_END}`),
    );
  });

  test("refuses a scene with no frames", TIME_LIMIT, async () => {
    serve(timeline({ scenes: [scene(1, 0, 0)], total_frames: 0 }));
    await rejectsWith(/scene 1 has no frames/);
  });

  test(
    "refuses a total_frames that differs from the last scene's end",
    TIME_LIMIT,
    async () => {
      serve(timeline({ total_frames: TOTAL - 1 }));
      await rejectsWith(
        new RegExp(
          `total_frames is ${TOTAL - 1}, but the scenes end at frame ${TOTAL}`,
        ),
      );
    },
  );
});

describe("deliverable", () => {
  // Scene 1 ends at `HOOK_END`, scene 2 slides in 0.3 s before `HOOK_END`, and
  // the sign-off starts at `TITLE_END`.
  const scenes = () => timeline().scenes;
  const fps = STANDARD.fps;
  const slide = framesOf(SPEC.SLIDE_SECONDS);
  const slideStart = HOOK_END - slide;
  const props = (overrides = {}) => ({
    scenePath: SCENE_PATH,
    timeline: timeline(),
    backgroundFrames: KEPT.background.frames,
    bedFrames: KEPT.bed.frames,
    signOffText: STANDARD.signOffText,
    ...overrides,
  });

  test("passes on the timeline calculateMetadata filled", () => {
    const filled = props();
    assert.equal(kit.requireTimeline(filled), filled.timeline);
  });

  test("throws, naming the scene file, when calculateMetadata never ran", () => {
    assert.throws(() => kit.requireTimeline(props({ timeline: null })), {
      message: `${SCENE_PATH} was not loaded; give the composition the Kit's calculateMetadata.`,
    });
  });

  test("shows the first scene from frame 0 until its end", () => {
    assert.equal(kit.isSceneOnScreen(scenes(), 0, 0, fps), true);
    assert.equal(kit.isSceneOnScreen(scenes(), 0, HOOK_END - 1, fps), true);
    assert.equal(kit.isSceneOnScreen(scenes(), 0, HOOK_END, fps), false);
  });

  test("shows a sliding scene from the start of its slide-in", () => {
    assert.equal(kit.isSceneOnScreen(scenes(), 1, slideStart - 1, fps), false);
    assert.equal(kit.isSceneOnScreen(scenes(), 1, slideStart, fps), true);
    assert.equal(kit.isSceneOnScreen(scenes(), 1, TITLE_END - 1, fps), true);
    assert.equal(kit.isSceneOnScreen(scenes(), 1, TITLE_END, fps), false);
  });

  test("never mounts the sign-off as a scene", () => {
    // Sign-Off's First, Middle, and Last Frame
    for (const frame of [
      TITLE_END,
      Math.floor((TITLE_END + TOTAL) / 2),
      TOTAL - 1,
    ]) {
      assert.equal(kit.isSceneOnScreen(scenes(), 2, frame, fps), false);
    }
  });

  test("starts each tile with its scene's slide-in and keeps it to the scene's end", () => {
    assert.deepEqual(kit.sceneTiming(scenes(), 0, fps), {
      firstFrame: 0,
      onScreenFrames: HOOK_END,
    });
    assert.deepEqual(kit.sceneTiming(scenes(), 1, fps), {
      firstFrame: slideStart,
      onScreenFrames: TITLE_END - slideStart,
    });
  });

  test("times the border from the scene's start, negative during the slide-in", () => {
    const second = scenes()[1];
    assert.equal(kit.sceneSeconds(second, HOOK_END, fps), 0);
    assert.equal(kit.sceneSeconds(second, HOOK_END + fps, fps), 1);
    assert.equal(
      kit.sceneSeconds(second, slideStart, fps),
      -SPEC.SLIDE_SECONDS,
    );
  });
});

describe("files ace-weaver render found missing", () => {
  const fontFace = (added) => {
    globalThis.FontFace = class {
      constructor(family, source, descriptors) {
        Object.assign(this, { family, source, descriptors });
      }
      async load() {
        return this;
      }
    };
    globalThis.document = { fonts: { add: (face) => added.push(face.family) } };
  };

  test(
    "a listed background is neither measured nor drawn, so the frame shows black",
    TIME_LIMIT,
    async () => {
      globalThis.parseMediaStub = async ({ src }) => {
        assert.ok(
          !src.includes(KEPT.timeline.background),
          "the background was measured",
        );

        return { durationInSeconds: KEPT.mediaSeconds };
      };
      serve(timeline());
      const result = await run({ missing: [KEPT.timeline.background] });
      assert.equal(result.props.backgroundFrames, null);
      assert.equal(result.props.timeline.background, null);
      assert.equal(result.props.timeline.bed, KEPT.timeline.bed);
    },
  );

  test("a listed bed is neither measured nor played", TIME_LIMIT, async () => {
    serve(timeline());
    const result = await run({ missing: [KEPT.timeline.bed] });
    assert.equal(result.props.bedFrames, null);
    assert.equal(result.props.timeline.bed, null);
    assert.equal(result.props.timeline.background, KEPT.timeline.background);
  });

  test(
    "a background that fails to load and isn't listed still stops the render",
    TIME_LIMIT,
    async () => {
      globalThis.parseMediaStub = async ({ src }) =>
        src.includes(KEPT.timeline.background)
          ? failLoad()
          : { durationInSeconds: KEPT.mediaSeconds };
      serve(timeline());
      await assert.rejects(
        run({ missing: [KEPT.timeline.bed] }),
        /could not be loaded/,
      );
    },
  );

  test(
    "a listed title font leaves the pool, and the picker uses only the rest",
    TIME_LIMIT,
    () => {
      const [gone, ...rest] = kit.TITLE_FONTS;
      const pool = kit.titleFontPool([gone.path]);
      assert.deepEqual(pool, rest);
      for (let tick = 0; tick < STANDARD.fps; tick += 1) {
        assert.notEqual(kit.pickTitleFont(tick, 0, pool), gone.family);
      }
    },
  );

  test(
    "with every title font listed, the title uses the browser's sans-serif",
    TIME_LIMIT,
    () => {
      const pool = kit.titleFontPool(kit.TITLE_FONTS.map(({ path: p }) => p));
      assert.deepEqual(pool, []);
      assert.equal(kit.pickTitleFont(0, 0, pool), "sans-serif");
    },
  );

  test("loadTitleFonts loads only the pool", TIME_LIMIT, async () => {
    const added = [];
    fontFace(added);
    const [gone] = kit.TITLE_FONTS;
    await kit.loadTitleFonts(kit.titleFontPool([gone.path]));
    assert.equal(added.length, kit.TITLE_FONTS.length - 1);
    assert.ok(!added.includes(gone.family));
  });

  test(
    "a listed sign-off font loads nothing, so the browser's default font draws the wordmark",
    TIME_LIMIT,
    async () => {
      const added = [];
      fontFace(added);
      await kit.loadSignOffFont([kit.SIGN_OFF_FONT_PATH]);
      assert.deepEqual(added, []);
      await kit.loadSignOffFont();
      assert.deepEqual(added, [kit.SIGN_OFF_FONT_FAMILY]);
    },
  );
});

describe("preview label", () => {
  const scenes = () => timeline().scenes;
  test(
    "finds the scene on screen, and none past the last one",
    TIME_LIMIT,
    () => {
      assert.equal(kit.sceneAtFrame(scenes(), 0).scene_index, 1);
      assert.equal(kit.sceneAtFrame(scenes(), HOOK_END).scene_index, 2);
      assert.equal(kit.sceneAtFrame(scenes(), TOTAL), undefined);
    },
  );
  test(
    "names the scene, its layout, and its clips, then the frame in the composition and in the scene",
    TIME_LIMIT,
    () => {
      const frame = HOOK_END + 1;
      const [first, second] = kit.previewLabelLines(
        scenes(),
        frame,
        TOTAL,
        STANDARD.fps,
      );
      assert.equal(
        first,
        `Scene 2 — 1 — 2-1-mc-fill-${KEPT.timeline.shotType}.mp4`,
      );
      assert.equal(
        second,
        `frame ${frame} / ${TOTAL} (scene-local 1 / ${TITLE_END - HOOK_END}, ${(frame / STANDARD.fps).toFixed(2)}s)`,
      );
    },
  );
  test(
    "leaves out placeholder tiles, and gives null past the last scene",
    TIME_LIMIT,
    () => {
      const withPlaceholder = scenes();
      withPlaceholder[0].tiles.push({
        ...withPlaceholder[0].tiles[0],
        clip_path: KEPT.timeline.placeholderClip,
        placeholder: true,
      });
      const fps = STANDARD.fps;
      const [label] = kit.previewLabelLines(withPlaceholder, 0, TOTAL, fps);
      const placeholder = path.parse(KEPT.timeline.placeholderClip).name;
      assert.ok(!label.includes(placeholder));
      assert.equal(
        kit.previewLabelLines(scenes(), TOTAL, TOTAL, STANDARD.fps),
        null,
      );
    },
  );
});
