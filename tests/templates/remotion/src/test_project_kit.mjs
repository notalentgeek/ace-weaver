// Tests for the template's `src/Root.tsx`, which reads `src/deliverables.json`.
// `ace-weaver compositions` copies the one and rewrites the other in every
// project, so these tests check the template only and stay in the repository. The Kit's own tests
// live in `templates/remotion/tests/`, which `ace-weaver new` copies into each
// project.
//
// Run, from `templates/remotion/`, after `npm ci --no-bin-links`:
//   `node --test ../../tests/templates/remotion/src/test_project_kit.mjs`

import { after, before, describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  loadKit,
  loadTypeScript as loadCompiler,
  stubUrl,
} from "../../../../templates/remotion/tests/test-helpers/load_kit.mjs";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";

const REPO = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);

const TEMPLATE = path.join(REPO, "templates/remotion");

// Fixture Copy of `allowed_values.json`, Checked by `check_lists.mjs`
const ALLOWED_VALUES = path.join(
  REPO,
  "tests/test-helpers/ace-weaver-fixtures/allowed_values.json",
);

const JSX_STUB_FILE = "tests/test-helpers/stubs/jsx_object_stub.mjs";
const JSX_OBJECT_STUB = pathToFileURL(path.join(REPO, JSX_STUB_FILE)).href;

let workDir;
let kit;

const loadTypeScript = () => loadCompiler(TEMPLATE);

before(async () => {
  ({ kit, workDir } = await loadKit({
    templateDir: TEMPLATE,
    allowedValuesFile: ALLOWED_VALUES,
  }));
});

after(() => {
  if (workDir) {
    rmSync(workDir, { recursive: true, force: true });
  }
});

describe("Root.tsx template", () => {
  let entries;
  let entry;

  // Transpiles a template file into the work folder, with its local imports
  // pointed at the transpiled copies and its JSX kept as plain objects.
  const transpile = (source, replacements) => {
    const ts = loadTypeScript();
    const compilerOptions = {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    };
    const text = readFileSync(path.join(TEMPLATE, "src", source), "utf8");
    let output = ts.transpileModule(text, { compilerOptions }).outputText;
    for (const [from, to] of replacements) {
      const replaced = output.replace(from, to);
      assert.notEqual(replaced, output, `${source} no longer matches ${from}`);
      output = replaced;
    }

    return output;
  };

  before(async () => {
    writeFileSync(
      path.join(workDir, "deliverables.json"),
      readFileSync(path.join(TEMPLATE, "src", "deliverables.json")),
    );
    writeFileSync(
      path.join(workDir, "root.mjs"),
      transpile("Root.tsx", [
        [/from "remotion"/, `from "${stubUrl("remotion_stub.mjs")}"`],
        [/from "\.\/ProjectKit"/, 'from "./kit.mjs"'],

        // Node needs an import attribute to load JSON; the bundler doesn't.
        [
          /from "\.\/deliverables\.json";/,
          'from "./deliverables.json" with { type: "json" };',
        ],
        [/from "react\/jsx-runtime"/, `from "${JSX_OBJECT_STUB}"`],
      ]),
    );
    const root = await import(
      pathToFileURL(path.join(workDir, "root.mjs")).href
    );
    const tree = root.RemotionRoot();
    entries = tree.props.children;
    [entry] = entries;
  });

  test("makes one composition per entry of deliverables.json", () => {
    assert.equal(entries.length, 1);
    assert.equal(entry.props.id, "ProjectDeliverable");
    assert.equal(entry.key, "ProjectDeliverable");
    assert.equal(entry.props.component, kit.Deliverable);
  });

  test("hands the Kit's calculateMetadata the starter scene file", () => {
    assert.equal(entry.props.calculateMetadata, kit.calculateMetadata);
    assert.deepEqual(entry.props.defaultProps, {
      scenePath: "scenes/scenes.json",
      timeline: null,
      backgroundFrames: null,
      bedFrames: null,
      signOffText: null,
      missing: [],
    });
  });

  test("starts at the full frame and the outro's length at 30 fps", () => {
    assert.equal(entry.props.width, 1080);
    assert.equal(entry.props.height, 1920);
    assert.equal(entry.props.fps, 30);
    assert.equal(entry.props.durationInFrames, 90);
  });
});
