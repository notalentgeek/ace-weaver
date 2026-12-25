// Loads the Kit for the tests. Node can't import a `.tsx` file, so the Kit is
// transpiled with the TypeScript compiler from the folder's own locked
// `node_modules`, its `remotion` and `react` imports are swapped for the stubs
// in `stubs/`, and the result is imported from a temporary folder. Each swap is
// checked, so a changed import fails here instead of loading the real package.
//
// The template's tests and the repository's template tests both use it.

import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";

const STUBS_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "stubs",
);

/**
 * Transpile `<templateDir>/src/ProjectKit.tsx` into a new temporary folder,
 * with `allowedValuesFile` as its `allowed_values.json` and the template's own
 * `src/clip_extensions.json` and `src/kit_values.json`, and import it. The Kit
 * reads its real values, because they are part of the code under test; the
 * tests compare the results with their own copy in `fixture_values.mjs`.
 *
 * Returns the module and the folder, which the caller deletes.
 */
export async function loadKit({ templateDir: folder, allowedValuesFile }) {
  const templateDir = path.resolve(folder);
  const ts = loadTypeScript(templateDir);
  const workDir = mkdtempSync(path.join(os.tmpdir(), "project-kit-"));
  const kitFile = path.join(templateDir, "src", "ProjectKit.tsx");
  const compilerOptions = {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
  };
  const source = readFileSync(kitFile, "utf8");
  const output = ts.transpileModule(source, { compilerOptions }).outputText;
  const stubbed = output.replace(
    /from "remotion"/,
    `from "${stubUrl("remotion_stub.mjs")}"`,
  );
  assert.notEqual(stubbed, output, "the Kit no longer imports from remotion");

  // Node needs an import attribute to load JSON; the Remotion bundler doesn't.
  const withJson = stubbed.replace(
    /from "\.\/allowed_values\.json";/,
    'from "./allowed_values.json" with { type: "json" };',
  );
  assert.notEqual(
    withJson,
    stubbed,
    "the Kit no longer imports allowed_values.json",
  );
  const withExtensions = withJson.replace(
    /from "\.\/clip_extensions\.json";/,
    'from "./clip_extensions.json" with { type: "json" };',
  );
  assert.notEqual(
    withExtensions,
    withJson,
    "the Kit no longer imports clip_extensions.json",
  );
  const withValues = withExtensions.replace(
    /from "\.\/kit_values\.json";/,
    'from "./kit_values.json" with { type: "json" };',
  );
  assert.notEqual(
    withValues,
    withExtensions,
    "the Kit no longer imports kit_values.json",
  );

  // The temporary folder has no `node_modules`, so `simplex-noise` is imported
  // from the template's own locked copy.
  const noiseFile = "node_modules/simplex-noise/dist/esm/simplex-noise.js";
  const simplexNoise = pathToFileURL(path.join(templateDir, noiseFile)).href;
  const withNoise = withValues.replace(
    /from "simplex-noise"/,
    `from "${simplexNoise}"`,
  );
  assert.notEqual(
    withNoise,
    withValues,
    "the Kit no longer imports simplex-noise",
  );
  const withJsx = withNoise.replace(
    /from "react\/jsx-runtime"/,
    `from "${stubUrl("jsx_runtime_stub.mjs")}"`,
  );
  assert.notEqual(withJsx, withNoise, "the Kit no longer uses JSX");
  const withReact = withJsx.replace(
    /from "react"/,
    `from "${stubUrl("react_stub.mjs")}"`,
  );
  assert.notEqual(withReact, withJsx, "the Kit no longer imports from react");
  const withParser = withReact.replace(
    /from "@remotion\/media-parser"/,
    `from "${stubUrl("media_parser_stub.mjs")}"`,
  );
  assert.notEqual(
    withParser,
    withReact,
    "the Kit no longer imports @remotion/media-parser",
  );
  writeFileSync(path.join(workDir, "kit.mjs"), withParser);
  writeFileSync(
    path.join(workDir, "allowed_values.json"),
    readFileSync(allowedValuesFile),
  );
  for (const name of ["clip_extensions.json", "kit_values.json"]) {
    writeFileSync(
      path.join(workDir, name),
      readFileSync(path.join(templateDir, "src", name)),
    );
  }
  const kit = await import(pathToFileURL(path.join(workDir, "kit.mjs")).href);

  return { kit, workDir };
}

export function loadTypeScript(folder) {
  const templateDir = path.resolve(folder);
  try {
    return createRequire(path.join(templateDir, "package.json"))("typescript");
  } catch {
    throw new Error(
      `typescript is not installed in ${templateDir}; run npm ci --no-bin-links there`,
    );
  }
}

/**
 * Return the file URL of a stub in `stubs/`, for an import in a transpiled
 * file.
 */
export const stubUrl = (name) => pathToFileURL(path.join(STUBS_DIR, name)).href;
