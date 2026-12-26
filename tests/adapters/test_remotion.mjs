// Tests for `adapters/remotion.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/adapters/test_remotion.mjs`

import {
  ALLOWED_VALUES,
  batchJobs,
  FIXTURE_TIMELINE,
  LIMIT,
  LONG_LIMIT,
  LONGEST_LIMIT,
  NEEDS_PACKAGES,
  PROJECT_TEST,
  renderProject,
  tempDir,
} from "../test-helpers/tools.mjs";
import {
  batchFileName,
  batchFrameCount,
  deliverableAudio,
  renderJobs,
} from "../../core/batch.mjs";
import {
  DERIVED,
  KEPT,
  PATHS,
  RENDER,
  SCRATCH,
  SPEC,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import {
  remotionAudioArgs,
  remotionBatchArgs,
  renderBatchProcess,
  runProjectTests,
  runTypeCheck,
} from "../../adapters/remotion.mjs";
import { TEMPLATE_DIR } from "../../adapters/ace_weaver_paths.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runProjectTests", () => {
  // Two small test files are written as a project's `remotion/tests/` would
  // hold them.
  const testFolder = (body) => {
    const remotion = tempDir();
    fs.mkdirSync(path.join(remotion, "tests"));
    fs.writeFileSync(
      path.join(remotion, "tests", PROJECT_TEST),
      `import { test } from "node:test";\nimport assert from "node:assert/strict";\n${body}\n`,
    );

    return remotion;
  };
  test("passes when every test passes", LONG_LIMIT, () => {
    const result = runProjectTests(testFolder(KEPT.projectTestBodies.passing), [
      PROJECT_TEST,
    ]);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /^# pass 1$/m);
  });
  test("fails and prints the counts when a test fails", LONG_LIMIT, () => {
    const result = runProjectTests(testFolder(KEPT.projectTestBodies.mixed), [
      PROJECT_TEST,
    ]);
    assert.notEqual(result.status, 0);
    assert.match(result.output, /^# tests 2$/m);
    assert.match(result.output, /^# fail 1$/m);
  });
});

describe("runTypeCheck", () => {
  // The copy of the template's code has the fixture `allowed_values.json` and a
  // link to the template's packages, so the test reads no data file.
  const templateCopy = () => {
    const dir = tempDir();
    fs.mkdirSync(path.join(dir, "src"));
    for (const name of fs
      .readdirSync(path.join(TEMPLATE_DIR, "src"))
      .filter((n) => /\.tsx?$/.test(n))) {
      fs.copyFileSync(
        path.join(TEMPLATE_DIR, "src", name),
        path.join(dir, "src", name),
      );
    }
    fs.copyFileSync(
      ALLOWED_VALUES,
      path.join(dir, "src", "allowed_values.json"),
    );
    for (const name of [
      "clip_extensions.json",
      "deliverables.json",
      "kit_values.json",
    ]) {
      fs.copyFileSync(
        path.join(TEMPLATE_DIR, "src", name),
        path.join(dir, "src", name),
      );
    }
    fs.copyFileSync(
      path.join(TEMPLATE_DIR, "tsconfig.json"),
      path.join(dir, "tsconfig.json"),
    );
    fs.symlinkSync(
      path.join(TEMPLATE_DIR, "node_modules"),
      path.join(dir, "node_modules"),
    );

    return dir;
  };
  test(
    "passes on the template's code with its packages",
    { ...LONGEST_LIMIT, ...NEEDS_PACKAGES },
    () => {
      const result = runTypeCheck(templateCopy());
      assert.equal(result.status, 0, result.output);
    },
  );
  test(
    "fails on a type error in the template's code",
    { ...LONGEST_LIMIT, ...NEEDS_PACKAGES },
    () => {
      const dir = templateCopy();
      fs.appendFileSync(
        path.join(dir, "src", "Root.tsx"),
        KEPT.typeErrorSource,
      );
      const result = runTypeCheck(dir);
      assert.notEqual(result.status, 0);
      assert.match(result.output, /error TS2322/);
    },
  );
  test(
    "fails with the install command when the compiler is missing",
    LIMIT,
    () => {
      const result = runTypeCheck(tempDir());
      assert.equal(result.status, 1);
      assert.match(result.output, says(ERROR.packagesMissing));
    },
  );
});

describe("remotionBatchArgs", () => {
  const deliverables = [{ compId: DERIVED.compId, totalFrames: RENDER.frames }];
  const jobs = renderJobs({ deliverables, fps: SPEC.DEFAULT_FPS, tries: 1 });
  const job = batchJobs(jobs)[1];

  test(
    "renders the batch's frames and leaves the public folder to remotion.config.ts",
    LIMIT,
    () => {
      const args = remotionBatchArgs({
        job,
        concurrency: 1,
        frameTimeoutSeconds: SPEC.FRAME_TIMEOUT_SECONDS,
        chrome: null,
      });
      const size = batchFrameCount(SPEC.DEFAULT_FPS);
      assert.deepEqual(args.slice(0, 4), [
        "render",
        "src/index.ts",
        DERIVED.compId,
        path.join("..", job.file),
      ]);
      assert.ok(args.includes(`--frames=${size}-${2 * size - 1}`));
      assert.ok(
        args.includes(`--timeout=${SPEC.FRAME_TIMEOUT_SECONDS * 1000}`),
      );
      assert.ok(
        args.includes(
          `--offthreadvideo-cache-size-in-bytes=${SPEC.OFFTHREAD_CACHE_BYTES}`,
        ),
      );
      assert.ok(
        !args.some(
          (a) =>
            a.startsWith("--public-dir") ||
            a.startsWith("--browser-executable"),
        ),
      );
    },
  );
  test("pins the browser when one is given", LIMIT, () => {
    const args = remotionBatchArgs({
      job,
      concurrency: 1,
      frameTimeoutSeconds: SPEC.FRAME_TIMEOUT_SECONDS,
      chrome: PATHS.chrome,
    });
    assert.ok(args.includes(`--browser-executable=${PATHS.chrome}`));
  });
  test(
    "passes the missing files to the Kit as --props, and nothing when none is missing",
    LIMIT,
    () => {
      const job = {
        compId: DERIVED.compId,
        file: path.join("render", "batches", batchFileName(0, 1)),
        start: 0,
        count: 1,
      };
      const missing = [FIXTURE_TIMELINE.bed];
      const args = remotionBatchArgs({
        job,
        concurrency: 1,
        frameTimeoutSeconds: SPEC.FRAME_TIMEOUT_SECONDS,
        chrome: null,
        missing,
      });
      assert.ok(args.includes(`--props=${JSON.stringify({ missing })}`));
      assert.ok(
        !remotionBatchArgs({
          job,
          concurrency: 1,
          frameTimeoutSeconds: SPEC.FRAME_TIMEOUT_SECONDS,
          chrome: null,
        }).some((a) => a.startsWith("--props")),
      );
    },
  );
});

describe("renderBatchProcess", () => {
  test(
    "starts Remotion in the project, and returns its exit status",
    LIMIT,
    () => {
      const project = renderProject();
      const logFile = path.join(project, "render", "_ace_weaver_render.log");
      fs.mkdirSync(path.dirname(logFile), { recursive: true });
      const status = renderBatchProcess({
        projectPath: project,
        args: [],
        logFile,
        tempDir: path.join(tempDir(), SCRATCH.folder),
        timeoutSeconds: 5,
      });
      assert.notEqual(status, 0);
      assert.ok(fs.existsSync(logFile));
    },
  );
});

describe("remotionAudioArgs", () => {
  test(
    "renders the whole video's sound to a WAV file, with the fallbacks",
    LIMIT,
    () => {
      const file = deliverableAudio(1, 1);
      const args = remotionAudioArgs({
        chrome: PATHS.chrome,
        compId: DERIVED.compId,
        file,
        missing: [FIXTURE_TIMELINE.bed],
      });
      assert.deepEqual(args.slice(0, 5), [
        "render",
        "src/index.ts",
        DERIVED.compId,
        path.join("..", file),
        "--codec=wav",
      ]);
      assert.ok(args.includes(`--browser-executable=${PATHS.chrome}`));
      assert.ok(
        args.includes(
          `--props=${JSON.stringify({ missing: [FIXTURE_TIMELINE.bed] })}`,
        ),
      );
      assert.ok(
        !remotionAudioArgs({ chrome: null, compId: DERIVED.compId, file }).some(
          (a) => a.startsWith("--props") || a.startsWith("--browser"),
        ),
      );
    },
  );
});
