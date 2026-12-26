// Tests for `controllers/render_launch.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_render_launch.mjs`

import {
  CLIPS,
  FILES,
  KEPT,
  NOW,
  PATHS,
  RENDER,
  SCRATCH,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import {
  editTimeline,
  fakeSystemctl,
  FIXTURE_TIMELINE,
  LIMIT,
  previewRun,
  renderProject,
  renderRun,
  run,
  sceneList,
  stemOf,
  tempDir,
} from "../test-helpers/tools.mjs";
import {
  ERROR,
  INFO,
  RESULT,
  says,
  WARNING,
} from "../test-helpers/wording.mjs";
import { fallbackLines, refusalLines } from "../../core/launch.mjs";
import { lastFramePath } from "../../core/clip_name.mjs";
import { PACKAGES_FOLDER, RENDER_STATUS_FILE } from "../../project_paths.mjs";
import {
  preLaunchCheck,
  STOP_QUESTION,
} from "../../controllers/render_launch.mjs";
import { readDeliverables } from "../../adapters/project/scene.mjs";
import { renderTempDir, takeRenderLock } from "../../adapters/file_system.mjs";
import { renderUnitName } from "../../adapters/systemd.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/**
 * Remove a project's packages and give it a lock file, as after
 * `ace-weaver clean`, so a launch has to copy the packages again.
 */
function withoutPackages(project) {
  fs.rmSync(path.join(project, PACKAGES_FOLDER), { recursive: true });
  fs.writeFileSync(
    path.join(project, "remotion", "package-lock.json"),
    SCRATCH.lockText,
  );

  return project;
}

describe("launchRender", () => {
  // `home` is a temporary folder, so a test never touches the real
  // `~/.cache/ace-weaver-render/`, which a running render may be using.
  const base = {
    options: {},
    hasSystemd: () => true,
    platform: "linux",
    env: { PATH: RENDER.envPath, HOME: RENDER.envHome },
    now: () => NOW,
    home: tempDir(),
    systemctl: () => ({ status: 3, stdout: "inactive" }),
  };
  test(
    "copies the packages first when remotion/node_modules is missing",
    LIMIT,
    () => {
      const project = withoutPackages(renderProject());
      const copied = [];
      renderRun({
        ...base,
        projectPath: project,
        dryRun: false,
        packages: ({ projectPath }) => {
          copied.push(projectPath);
          fs.mkdirSync(path.join(projectPath, PACKAGES_FOLDER));
        },
        launch: () => 0,
      });
      assert.deepEqual(copied, [project]);
    },
  );
  test(
    "a dry run without packages says it would copy them, and copies nothing",
    LIMIT,
    () => {
      const project = withoutPackages(renderProject());
      const lines = renderRun({
        ...base,
        projectPath: project,
        dryRun: true,
        packages: () => assert.fail("copied"),
        launch: () => assert.fail("launched"),
      });
      assert.ok(lines.includes(RESULT.wouldCopyPackages(PACKAGES_FOLDER)));
      assert.ok(!fs.existsSync(path.join(project, PACKAGES_FOLDER)));
    },
  );
  test("a dry run on Linux names the unit and renders nothing", LIMIT, () => {
    const project = renderProject([RENDER.frames, RENDER.second]);
    const lines = renderRun({
      ...base,
      projectPath: project,
      dryRun: true,
      launch: () => assert.fail("launched"),
    });
    assert.deepEqual(lines, [
      RESULT.renderSummary(2, 4, 300, 3),
      RESULT.wouldPrepare(false),
      RESULT.wouldStartUnit(renderUnitName(path.basename(project))),
    ]);
    assert.ok(!fs.existsSync(path.join(project, RENDER_STATUS_FILE)));
  });
  test(
    "on Linux it starts the unit with the options given, and renders nothing itself",
    LIMIT,
    () => {
      const project = renderProject();
      let seen;
      const lines = renderRun({
        ...base,
        options: { tries: "1" },
        projectPath: project,
        dryRun: false,
        launch: (args) => {
          seen = args;

          return 0;
        },
        render: () => assert.fail("rendered"),
      });
      assert.equal(seen.at(-1), "--tries=1");
      assert.ok(seen.includes(`--working-directory=${project}`));
      assert.equal(
        lines.at(-2),
        RESULT.startedUnit(renderUnitName(path.basename(project))),
      );
    },
  );
  test(
    "clears the unit's failed state before launching, so a unit stopped earlier doesn't block the name",
    LIMIT,
    () => {
      const project = renderProject();
      const { fn, calls } = fakeSystemctl(() => false);
      let launched = false;
      renderRun({
        ...base,
        systemctl: fn,
        projectPath: project,
        dryRun: false,
        launch: () => {
          const unit = renderUnitName(path.basename(project));
          assert.ok(calls.includes(`reset-failed ${unit}`));
          launched = true;

          return 0;
        },
      });
      assert.ok(launched);
    },
  );
  test(
    "a unit that fails to start is an error that names reset-failed",
    LIMIT,
    () => {
      assert.throws(
        () =>
          renderRun({
            ...base,
            projectPath: renderProject(),
            dryRun: false,
            launch: () => 1,
          }),
        /systemctl --user reset-failed ace-weaver-render-/,
      );
    },
  );
  test(
    "without systemd it renders in the terminal and says it has no caps",
    LIMIT,
    () => {
      const project = renderProject();
      const lines = renderRun({
        ...base,
        platform: "darwin",
        options: { tries: "1", retries: "0" },
        projectPath: project,
        dryRun: false,
        launch: () => assert.fail("launched"),
        render: () => 1,
        frames: () => null,
        ffmpeg: () => assert.fail("finished without batches"),
      });
      assert.ok(lines.includes(RESULT.rendered(3)));
      const status = fs.readFileSync(
        path.join(project, RENDER_STATUS_FILE),
        "utf8",
      );
      assert.match(status, says(INFO.noMemoryCaps));
      assert.match(status, says(INFO.ended(3)));
    },
  );
  test(
    "removes its temporary folder at the end, and only its own",
    LIMIT,
    () => {
      const project = renderProject();
      const home = tempDir();
      const own = renderTempDir(project, STANDARD.index, home);

      // Project 1 of another WIP root has the same index.
      const other = renderTempDir(tempDir(), STANDARD.index, home);
      fs.mkdirSync(other, { recursive: true });
      fs.mkdirSync(own, { recursive: true });
      renderRun({
        ...base,
        home,
        inUnit: true,
        options: { tries: "1", retries: "0" },
        projectPath: project,
        dryRun: false,
        render: () => 1,
        frames: () => null,
        ffmpeg: () => assert.fail("finished without batches"),
      });
      assert.ok(!fs.existsSync(own));
      assert.ok(fs.existsSync(other));
    },
  );
  test("inside the unit it renders instead of launching again", LIMIT, () => {
    const project = renderProject();
    let rendered = 0;
    renderRun({
      ...base,
      inUnit: true,
      options: { tries: "1", retries: "0" },
      projectPath: project,
      dryRun: false,
      launch: () => assert.fail("launched"),
      render: () => {
        rendered += 1;

        return 1;
      },
      frames: () => null,
      ffmpeg: () => assert.fail("finished without batches"),
    });
    assert.equal(rendered, 3);
  });
  test(
    "a project with no scene file is refused before anything starts",
    LIMIT,
    () => {
      const project = renderProject();
      fs.rmSync(path.join(project, "public", "scenes", "scenes.json"));
      assert.throws(
        () => renderRun({ ...base, projectPath: project, dryRun: true }),
        says(ERROR.noSceneFile),
      );
    },
  );
});

describe("launchRender on a disk that is nearly full", () => {
  const base = () => ({
    options: { tries: "1", retries: "0" },
    platform: "linux",
    home: tempDir(),
    now: () => NOW,
    systemctl: fakeSystemctl(() => false).fn,
    freeSpace: () => 0,
  });
  const lowDisk =
    /^Warning: The disk that holds `.*` has 0\.0 GB free, and one batch can need 8\.1 GB there\./;
  test(
    "asks about the disk of the temporary folder, not the project's",
    LIMIT,
    () => {
      const home = tempDir();
      const project = renderProject();
      const asked = [];
      renderRun({
        ...base(),
        home,
        projectPath: project,
        dryRun: true,
        freeSpace: (folder) => {
          asked.push(folder);

          return 0;
        },
      });
      assert.deepEqual(asked, [renderTempDir(project, STANDARD.index, home)]);
    },
  );
  test("a dry run shows the warning, for a render and a preview", LIMIT, () => {
    const project = renderProject();
    assert.match(
      renderRun({
        ...base(),
        hasSystemd: () => true,
        projectPath: project,
        dryRun: true,
      })[1],
      lowDisk,
    );
    assert.match(
      previewRun({
        ...base(),
        hasSystemd: () => true,
        projectPath: project,
        dryRun: true,
        scenes: [1],
      })[1],
      lowDisk,
    );
  });
  test(
    "the unit starts, then the question is asked with the warning shown",
    LIMIT,
    () => {
      let launched = false;
      const asked = [];
      renderRun({
        ...base(),
        hasSystemd: () => true,
        projectPath: renderProject(),
        dryRun: false,
        launch: () => {
          launched = true;

          return 0;
        },
        ask: (question, shown) => {
          asked.push(question, ...shown);

          return false;
        },
      });
      assert.ok(launched);
      assert.equal(asked[0], STOP_QUESTION);
      assert.ok(asked.some((line) => lowDisk.test(line)));
    },
  );
  test("without systemd, yes starts nothing", LIMIT, () => {
    const lines = renderRun({
      ...base(),
      hasSystemd: () => false,
      projectPath: renderProject(),
      dryRun: false,
      ask: () => true,
      render: () => assert.fail("rendered"),
    });
    assert.deepEqual(lines, [RESULT.notStarted]);
  });
  test(
    "inside the unit the warning goes to the status file, nothing is asked, and the render runs on",
    LIMIT,
    () => {
      const project = renderProject();
      let rendered = 0;
      renderRun({
        ...base(),
        hasSystemd: () => true,
        inUnit: true,
        projectPath: project,
        dryRun: false,
        ask: () => assert.fail("asked"),
        render: () => {
          rendered += 1;

          return 1;
        },
        frames: () => null,
      });
      assert.ok(rendered > 0);
      assert.match(
        fs.readFileSync(path.join(project, RENDER_STATUS_FILE), "utf8"),
        says(WARNING.logged("The disk that holds")),
      );
    },
  );
});

describe("preLaunchCheck", () => {
  // The project has one deliverable whose scene names one clip, a background,
  // and a bed. Every file is present unless the test removes it.
  const checkedProject = () => {
    const project = renderProject();
    const file = path.join(project, "public", "scenes", "scenes.json");
    const clip = `clips/${CLIPS.standard}`;
    const signOffFrames = SPEC.SIGN_OFF_SECONDS * SPEC.DEFAULT_FPS;
    const clipFrames = RENDER.frames - signOffFrames;
    fs.writeFileSync(
      file,
      JSON.stringify({
        ...JSON.parse(fs.readFileSync(file, "utf8")),
        background: FIXTURE_TIMELINE.background,
        bed: FIXTURE_TIMELINE.bed,
        scenes: sceneList(RENDER.frames, [
          { clip_path: clip, clip_frames: clipFrames },
        ]),
      }),
    );
    for (const f of [
      clip,
      lastFramePath(clip),
      FIXTURE_TIMELINE.background,
      FIXTURE_TIMELINE.bed,
    ]) {
      fs.mkdirSync(path.dirname(path.join(project, "public", f)), {
        recursive: true,
      });
      fs.writeFileSync(path.join(project, "public", f), "");
    }

    return { project, clip };
  };
  const check = (project) => preLaunchCheck(project, readDeliverables(project));
  test(
    "a complete project passes with nothing to refuse, fall back on, or extract",
    LIMIT,
    () => {
      assert.deepEqual(check(checkedProject().project), {
        refusals: [],
        missing: [],
        extract: false,
      });
    },
  );
  test(
    "a missing clip, missing packages, and a symlink each stop the launch",
    LIMIT,
    () => {
      const { project, clip } = checkedProject();
      fs.rmSync(path.join(project, "public", clip));
      fs.rmSync(path.join(project, "remotion", "node_modules"), {
        recursive: true,
      });
      fs.symlinkSync(
        PATHS.target,
        path.join(project, "public", "audio", FILES.notVideo),
      );
      const { refusals } = check(project);
      assert.equal(refusals.length, 3);
      const lines = refusalLines(refusals).join("\n");
      assert.match(lines, says(`\`${PACKAGES_FOLDER}/\` is missing`));
      assert.match(lines, says(`\`public/${clip}\` is missing`));
      assert.match(lines, /is a symlink/);
    },
  );
  test("a null bed or background stops a final render", LIMIT, () => {
    const { project } = checkedProject();
    editTimeline(project, (t) =>
      Object.assign(t, { bed: null, background: null }),
    );
    assert.equal(
      check(project).refusals.filter((r) =>
        /has no (bed|background)/.test(r.problem),
      ).length,
      2,
    );
  });
  test(
    "a missing background, bed, monogram, sign-off font, or title font starts with its fallback",
    LIMIT,
    () => {
      const { project } = checkedProject();
      const kit = JSON.parse(
        fs.readFileSync(
          path.join(project, "remotion", "src", "kit_values.json"),
          "utf8",
        ),
      );
      const title = kit.TITLE_FONTS[0].path;
      for (const f of [
        FIXTURE_TIMELINE.background,
        FIXTURE_TIMELINE.bed,
        kit.MONOGRAM_PATH,
        kit.SIGN_OFF_FONT_PATH,
        title,
      ]) {
        fs.rmSync(path.join(project, "public", f));
      }
      const { refusals, missing } = check(project);
      assert.deepEqual(refusals, []);
      assert.deepEqual(
        missing.map((m) => m.path),
        [
          FIXTURE_TIMELINE.background,
          FIXTURE_TIMELINE.bed,
          kit.MONOGRAM_PATH,
          kit.SIGN_OFF_FONT_PATH,
          title,
        ],
      );
      assert.deepEqual(
        fallbackLines(missing).map((l) =>
          l
            .replace(/^Warning: \S+ is missing, so the render /, "")
            .replace(/\.$/, ""),
        ),
        [
          "shows black under the tiles",
          "plays silence",
          "leaves the monogram out of the sign-off",
          "draws the sign-off in the browser's default font",
          "leaves it out of the title's reroll pool",
        ],
      );
    },
  );
  test("a missing -last.png asks for extraction, not a refusal", LIMIT, () => {
    const { project, clip } = checkedProject();
    fs.rmSync(path.join(project, "public", lastFramePath(clip)));
    assert.deepEqual(check(project), {
      refusals: [],
      missing: [],
      extract: true,
    });
  });
  test("the last frame sits beside its clip", LIMIT, () => {
    assert.equal(
      lastFramePath(`clips/${CLIPS.standard}`),
      `clips/${stemOf(CLIPS.standard)}-last.png`,
    );
  });

  describe("in launchRender", () => {
    const base = () => ({
      options: {},
      platform: "linux",
      hasSystemd: () => true,
      home: tempDir(),
      now: () => NOW,
      systemctl: fakeSystemctl(() => false).fn,
    });
    test("a refusal names every problem and starts nothing", LIMIT, () => {
      const { project, clip } = checkedProject();
      fs.rmSync(path.join(project, "public", clip));
      assert.throws(
        () =>
          renderRun({
            ...base(),
            projectPath: project,
            dryRun: false,
            launch: () => assert.fail("launched"),
          }),
        /The render can't start:\n {2}`public\/clips\//,
      );
    });
    test("every last frame is extracted before the launch", LIMIT, () => {
      const { project, clip } = checkedProject();
      const png = path.join(project, "public", lastFramePath(clip));
      fs.rmSync(png);
      const lines = renderRun({
        ...base(),
        projectPath: project,
        dryRun: false,
        launch: () => 0,
        extract: () => fs.writeFileSync(png, ""),
      });
      assert.ok(fs.existsSync(png));
      assert.ok(lines.some((l) => l.startsWith("Measured every clip again")));
    });
    test(
      "an extraction that leaves a frame missing stops the launch",
      LIMIT,
      () => {
        const { project, clip } = checkedProject();
        fs.rmSync(path.join(project, "public", lastFramePath(clip)));
        const render = () =>
          renderRun({
            ...base(),
            projectPath: project,
            dryRun: false,
            launch: () => assert.fail("launched"),
            extract: () => {},
          });
        assert.throws(render, says(ERROR.lastFrameStillMissing));
      },
    );
    test(
      "with a fallback, the unit starts, then the question is asked; yes stops it",
      LIMIT,
      () => {
        const { project } = checkedProject();
        fs.rmSync(path.join(project, "public", FIXTURE_TIMELINE.bed));
        let active = false;
        const asked = [];
        const lines = renderRun({
          ...base(),
          projectPath: project,
          dryRun: false,
          systemctl: fakeSystemctl(() => active).fn,
          launch: () => {
            active = true;

            return 0;
          },
          ask: (question, shown) => {
            asked.push(question, ...shown);
            active = false;

            return true;
          },
          wait: () => {},
        });
        assert.equal(asked[0], STOP_QUESTION);
        assert.ok(asked.some((l) => /plays silence\.$/.test(l)));
        assert.ok(
          asked.includes(
            RESULT.startedUnit(renderUnitName(path.basename(project))),
          ),
        );
        assert.match(
          lines.at(-1),
          /^`ace-weaver-render-.*` isn't running\.$|^Stopped /,
        );
      },
    );
    test("no answer lets the render run", LIMIT, () => {
      const { project } = checkedProject();
      fs.rmSync(path.join(project, "public", FIXTURE_TIMELINE.bed));
      const lines = renderRun({
        ...base(),
        projectPath: project,
        dryRun: false,
        launch: () => 0,
        ask: () => false,
      });
      assert.ok(!lines.some((l) => /^Stopped/.test(l)));
    });
    test("without a fallback there is no question", LIMIT, () => {
      const { project } = checkedProject();
      renderRun({
        ...base(),
        projectPath: project,
        dryRun: false,
        launch: () => 0,
        ask: () => assert.fail("asked"),
      });
    });
    test(
      "without systemd the question comes first, and yes starts nothing",
      LIMIT,
      () => {
        const { project } = checkedProject();
        fs.rmSync(path.join(project, "public", FIXTURE_TIMELINE.background));
        const lines = renderRun({
          ...base(),
          hasSystemd: () => false,
          projectPath: project,
          dryRun: false,
          ask: () => true,
          render: () => assert.fail("rendered"),
        });
        assert.deepEqual(lines, [RESULT.notStarted]);
      },
    );
  });
});

describe("launchRender in a project that isn't quite ready", () => {
  const base = () => ({
    options: { tries: "1" },
    platform: "linux",
    hasSystemd: () => true,
    systemctl: fakeSystemctl(() => false).fn,
    home: tempDir(),
    now: () => NOW,
    dryRun: false,
  });
  test(
    "makes a missing `render/` before the self-test writes there",
    LIMIT,
    () => {
      const project = renderProject();
      const folder = path.join(project, "render");
      fs.rmSync(folder, { recursive: true });
      let existed = false;
      renderRun({
        ...base(),
        projectPath: project,
        launch: () => 0,
        selfTest: () => {
          existed = fs.existsSync(folder);
        },
      });
      assert.ok(existed);
    },
  );
  test("starts no unit while a terminal renders the project", LIMIT, () => {
    const project = renderProject();
    takeRenderLock(project, { pid: process.pid });
    assert.throws(
      () =>
        renderRun({
          ...base(),
          projectPath: project,
          launch: () => assert.fail("launched"),
        }),
      says(ERROR.renderLocked(process.pid)),
    );
  });
  test(
    "renders one video while the scene file of another is broken",
    LIMIT,
    () => {
      const project = renderProject([RENDER.frames, RENDER.second]);
      fs.writeFileSync(
        path.join(project, "public", "scenes", "scenes_video_2.json"),
        KEPT.notJson,
      );
      let launched = false;
      renderRun({
        ...base(),
        projectPath: project,
        videos: [1],
        launch: () => {
          launched = true;

          return 0;
        },
      });
      assert.ok(launched);
    },
  );
  test("extracts only the clips a chosen scene file names", LIMIT, () => {
    let given;
    renderRun({
      ...base(),
      projectPath: renderProject(),
      launch: () => 0,
      extract: (clips) => {
        given = clips;
      },
    });
    assert.deepEqual(given, []);
  });
});
