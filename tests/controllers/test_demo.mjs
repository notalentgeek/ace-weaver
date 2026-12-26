// Tests for `controllers/demo.mjs`
// Run in the `ace-weaver` folder: `node --test tests/controllers/test_demo.mjs`

import {
  CONTENT,
  DERIVED,
  LISTS,
  PATHS,
  SPEC,
  STANDARD,
  UNLISTED,
} from "../test-helpers/fixture_values.mjs";
import {
  DEMO,
  demoTemplate,
  escape,
  fakeFonts,
  fakeSkills,
  LIMIT,
  syncedProject,
  tempDir,
  tempSettings,
  tree,
} from "../test-helpers/tools.mjs";
import { DEMO_LAYOUTS } from "../../core/clip_name.mjs";
import { describe, test } from "node:test";
import { planDemo, writeDemo } from "../../controllers/demo.mjs";
import { runNew } from "../../controllers/new.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/**
 * Stand in for FFmpeg: record each call and write its last argument, the output
 * file, so the demo's later steps find it.
 */
function fakeEncode() {
  const calls = [];
  const encode = (args) => {
    calls.push(args);
    fs.writeFileSync(args.at(-1), CONTENT.standard);
  };

  return { calls, encode };
}

describe("runNew with --demo", () => {
  test(
    "writes 15 clips, the background, the bed, a ready scene file, and the deliverable",
    LIMIT,
    () => {
      const root = tempDir();
      const { calls, encode } = fakeEncode();
      const { plan, demoPlan } = runNew({
        ...tempSettings(),
        version: STANDARD.version,
        ...DEMO,
        root,
        dryRun: false,
        templateDir: demoTemplate(),
        fontDir: fakeFonts(),
        skillsDir: fakeSkills(),
        encode,
      });
      const project = plan.projectPath;
      assert.equal(calls.length, 17);
      for (const file of demoPlan.files) {
        assert.ok(fs.existsSync(path.join(project, file)), file);
      }
      const timeline = JSON.parse(
        fs.readFileSync(
          path.join(project, "public", "scenes", "scenes.json"),
          "utf8",
        ),
      );
      assert.equal(timeline.bed, "audio/bed.wav");
      assert.equal(timeline.background, "backgrounds/background.mp4");
      assert.equal(timeline.comp_id, DERIVED.compId);
      assert.equal(timeline.scenes.length, 7);

      // Each layout gets one scene, one demo clip long, then comes the
      // sign-off.
      const clipFrames = SPEC.DEMO_CLIP_SECONDS * SPEC.DEFAULT_FPS;
      assert.equal(
        timeline.total_frames,
        DEMO_LAYOUTS.length * clipFrames +
          SPEC.SIGN_OFF_SECONDS * SPEC.DEFAULT_FPS,
      );
      assert.match(
        fs.readFileSync(
          path.join(project, "remotion", "src", "deliverables.json"),
          "utf8",
        ),
        new RegExp(escape(DERIVED.compId)),
      );

      // The background covers the whole deliverable.
      const background = calls.find((args) =>
        args.at(-1).endsWith("background.mp4"),
      );
      assert.equal(
        background[background.indexOf("-frames:v") + 1],
        String(timeline.total_frames),
      );
    },
  );
  test("an unlisted demo venue stays out of settings.json", LIMIT, () => {
    const settings = tempSettings();
    const before = fs.readFileSync(settings.settingsFile, "utf8");
    const { encode } = fakeEncode();
    const { lines } = runNew({
      ...settings,
      version: STANDARD.version,
      ...DEMO,
      slug: `${STANDARD.sport}-${UNLISTED.venue}-${STANDARD.sessionType}`,
      venue: UNLISTED.venue,
      root: tempDir(),
      dryRun: false,
      templateDir: demoTemplate(),
      fontDir: fakeFonts(),
      skillsDir: fakeSkills(),
      encode,
      packages: () => {},
      ask: () => ({ keyboard: false, yes: true }),
    });
    assert.equal(fs.readFileSync(settings.settingsFile, "utf8"), before);
    assert.ok(lines.some((line) => line.includes(UNLISTED.venue)));
  });
  test("a dry run changes nothing and lists every demo file", LIMIT, () => {
    const root = tempDir();
    const { calls, encode } = fakeEncode();
    const { lines } = runNew({
      ...tempSettings(),
      version: STANDARD.version,
      ...DEMO,
      root,
      dryRun: true,
      templateDir: demoTemplate(),
      fontDir: fakeFonts(),
      skillsDir: fakeSkills(),
      encode,
    });
    assert.deepEqual(fs.readdirSync(root), []);
    assert.equal(calls.length, 0);
    assert.equal(lines.length, 17 + 19);
    assert.ok(lines.every((line) => line.startsWith("Would ")));
  });
  test("a demo file already present stops before any change", LIMIT, () => {
    const root = tempDir();
    const project = path.join(root, DERIVED.folderName);
    fs.mkdirSync(path.join(project, "public", "clips"), { recursive: true });
    fs.writeFileSync(
      path.join(
        project,
        "public",
        "clips",
        `1-1-mc-fill-${LISTS.shotTypes.sports[STANDARD.sport][0]}.mp4`,
      ),
      CONTENT.second,
    );
    const before = tree(root);
    const { calls, encode } = fakeEncode();
    assert.throws(
      () =>
        runNew({
          ...tempSettings(),
          version: STANDARD.version,
          ...DEMO,
          root,
          index: String(STANDARD.index),
          dryRun: false,
          templateDir: demoTemplate(),
          fontDir: fakeFonts(),
          skillsDir: fakeSkills(),
          encode,
        }),
      /would overwrite[\s\S]*clips\/1-1-mc-fill-backhand\.mp4/,
    );
    assert.deepEqual(tree(root), before);
    assert.equal(calls.length, 0);
  });
  test("a missing FFmpeg stops before any change", LIMIT, () => {
    const root = tempDir();
    assert.throws(
      () =>
        runNew({
          ...tempSettings(),
          version: STANDARD.version,
          ...DEMO,
          root,
          dryRun: false,
          templateDir: demoTemplate(),
          fontDir: fakeFonts(),
          skillsDir: fakeSkills(),
          demoFfmpeg: path.join(root, PATHS.absent),
        }),
      /is missing/,
    );
    assert.deepEqual(fs.readdirSync(root), []);
  });
});

describe("planDemo", () => {
  test("plans with the frame rate of an existing project, or 30", LIMIT, () => {
    const plan = (projectPath) =>
      planDemo({
        projectPath,
        sport: STANDARD.sport,
        venue: STANDARD.venue,
        ...tempSettings(),
        templateDir: demoTemplate(),
        compositionDate: STANDARD.compactDate,
      });
    assert.equal(
      plan(tempDir()).timeline.total_frames,
      plan(syncedProject()).timeline.total_frames,
    );
    assert.equal(plan(tempDir()).names.length, 15);
  });
});

describe("writeDemo", () => {
  test(
    "encodes every file of the plan, and writes the scene file",
    LIMIT,
    () => {
      const root = tempDir();
      const { calls, encode } = fakeEncode();
      const { demoPlan, plan } = runNew({
        ...tempSettings(),
        version: STANDARD.version,
        ...DEMO,
        root,
        dryRun: true,
        templateDir: demoTemplate(),
        fontDir: fakeFonts(),
        skillsDir: fakeSkills(),
      });
      const project = plan.projectPath;
      runNew({
        ...tempSettings(),
        version: STANDARD.version,
        ...DEMO,
        root,
        dryRun: false,
        templateDir: demoTemplate(),
        fontDir: fakeFonts(),
        skillsDir: fakeSkills(),
        encode: () => {},
      });
      for (const file of demoPlan.files) {
        fs.rmSync(path.join(project, file), { force: true });
      }
      writeDemo({ projectPath: project, demoPlan, encode });
      assert.equal(calls.length, demoPlan.names.length + 2);
      assert.ok(
        fs.existsSync(path.join(project, "public", "scenes", "scenes.json")),
      );
    },
  );
});
