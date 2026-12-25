// Tests for `controllers/clean.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/controllers/test_clean.mjs`

import { describe, test } from "node:test";
import { ERROR, RESULT, says } from "../test-helpers/wording.mjs";
import {
  fakeSystemctl,
  LIMIT,
  renderProject,
  run,
} from "../test-helpers/tools.mjs";
import {
  FILES,
  KEPT,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { folderBytes, takeRenderLock } from "../../adapters/file_system.mjs";
import { runClean } from "../../controllers/clean.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("runClean", () => {
  // A delivered project: `renderProject`'s finished files are in `render/`, and
  // `node_modules/` holds one file of a known size.
  const delivered = () => {
    const project = renderProject();
    fs.writeFileSync(
      path.join(project, "remotion", "node_modules", FILES.notVideo),
      Buffer.alloc(SPEC.MIN_BYTES_PER_FRAME),
    );

    return project;
  };
  const clean = (project, extra = {}) =>
    runClean({
      projectPath: project,
      yes: false,
      dryRun: false,
      systemctl: fakeSystemctl(() => false).fn,
      ...extra,
    });
  const modules = (project) => path.join(project, "remotion", "node_modules");
  test(
    "deletes node_modules/ on a yes, and says how to bring it back",
    LIMIT,
    () => {
      const project = delivered();
      const lines = clean(project, { confirm: () => true });
      assert.ok(!fs.existsSync(modules(project)));
      assert.match(
        lines[0],
        says(
          RESULT.packagesDeleted(RESULT.packages("remotion/node_modules", 0)),
        ),
      );
    },
  );
  test("keeps it on no, and asks nothing with --yes", LIMIT, () => {
    const project = delivered();
    assert.deepEqual(clean(project, { confirm: () => false }), [
      RESULT.packagesKept,
    ]);
    assert.ok(fs.existsSync(modules(project)));
    clean(project, { yes: true, confirm: () => assert.fail("asked") });
    assert.ok(!fs.existsSync(modules(project)));
  });
  test("a dry run deletes nothing and names the size", LIMIT, () => {
    const project = delivered();
    assert.deepEqual(
      clean(project, { dryRun: true, confirm: () => assert.fail("asked") }),
      [RESULT.wouldDelete(RESULT.packages("remotion/node_modules", 0))],
    );
    assert.ok(fs.existsSync(modules(project)));
  });
  test(
    "refuses while a deliverable has no _declicked file, naming it",
    LIMIT,
    () => {
      const project = delivered();
      const declicked = fs
        .readdirSync(path.join(project, "render"))
        .find((n) => n.endsWith("_declicked.mp4"));
      fs.rmSync(path.join(project, "render", declicked));
      assert.throws(
        () => clean(project, { yes: true }),
        says(ERROR.notDelivered([declicked])),
      );
      assert.ok(fs.existsSync(modules(project)));
    },
  );
  test("refuses while the unit or another process renders", LIMIT, () => {
    const project = delivered();
    assert.throws(
      () =>
        clean(project, { yes: true, systemctl: fakeSystemctl(() => true).fn }),
      /ace-weaver render stop/,
    );
    takeRenderLock(project, { pid: process.pid });
    assert.throws(
      () => clean(project, { yes: true }),
      /ace-weaver render stop/,
    );
    assert.ok(fs.existsSync(modules(project)));
  });
  test("a lock left by a render that died doesn't stop it", LIMIT, () => {
    const project = delivered();
    takeRenderLock(project, { pid: KEPT.deadProcess });
    clean(project, { yes: true });
    assert.ok(!fs.existsSync(modules(project)));
  });
  test("a project without node_modules/ has nothing to delete", LIMIT, () => {
    const project = delivered();
    fs.rmSync(modules(project), { recursive: true });
    assert.deepEqual(clean(project), [
      RESULT.packagesGone("remotion/node_modules"),
    ]);
  });
  test("folderBytes adds the file sizes", LIMIT, () => {
    assert.equal(folderBytes(modules(delivered())), SPEC.MIN_BYTES_PER_FRAME);
  });
  test("through main, clean takes only --yes and --dry-run", LIMIT, () => {
    const result = run(["clean", "--force"], { cwd: delivered() });
    assert.equal(result.status, 2);
    assert.match(
      result.stderr,
      says("`clean` takes only `--yes`, `--dry-run`"),
    );
    const dry = run(["clean", "--dry-run"], {
      cwd: delivered(),
      systemctl: fakeSystemctl(() => false).fn,
    });
    assert.equal(dry.status, 0);
    assert.match(dry.stdout, says("Would delete `remotion/node_modules/`"));
  });
});
