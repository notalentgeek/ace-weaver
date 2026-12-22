// Guards the structure: `ace_weaver.mjs` calls `commands/`, `commands/` calls
// `controllers/`, and `controllers/` calls `core/` and `adapters/`. Nothing
// calls backwards. Every layer may call `helpers/`, which knows nothing of
// `ace-weaver`. Run in the `ace-weaver` folder:
// `node --test tests/test_import_rule.mjs`

import { fileURLToPath } from "node:url";
import { LIMIT } from "./test-helpers/tools.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LAYERS = ["commands", "controllers", "core", "adapters", "helpers"];

// Which layers each layer may import. `root` is the files beside
// `ace_weaver.mjs`. A command asks core to check its options. A controller may
// use another controller for a shared step, but never in a circle.
const ALLOWED = {
  commands: ["controllers", "core", "helpers", "root"],
  controllers: ["controllers", "core", "adapters", "helpers", "root"],
  core: ["core", "helpers", "root"],
  adapters: ["adapters", "helpers", "root"],
  helpers: ["helpers"],
  root: ["helpers", "root"],
};

// These hold names, text, or numbers, and no logic.
const NO_LOGIC = ["errors.mjs", "log_strings.mjs", "strings.mjs", "values.mjs"];

// Only these may touch the world outside the process directly.
const OUTSIDE = ["node:fs", "node:child_process", "node:os"];

const files = fs
  .readdirSync(ROOT, { recursive: true })
  .filter(
    (file) =>
      file.endsWith(".mjs") &&
      (LAYERS.includes(layerOf(file)) ||
        (layerOf(file) === "root" &&
          !["ace_weaver.mjs", "check_lists.mjs"].includes(file))),
  );

/** Return every import that breaks `ALLOWED`, as `<file> -> <file>`. */
function broken(names, read) {
  return names.flatMap((file) =>
    read(file)
      .filter((target) => !ALLOWED[layerOf(file)].includes(layerOf(target)))
      .map((target) => `${file} -> ${target}`),
  );
}

/** Return the names of the functions a file exports. */
function exportedFunctions(file) {
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");

  return [
    ...text.matchAll(/^export (?:async )?function (\w+)/gm),
    ...text.matchAll(/^export const (\w+) = (?:async )?\(?[\w, {}=]*\)? =>/gm),
  ].map(([, name]) => name);
}

function importsOf(file) {
  return [
    ...fs
      .readFileSync(path.join(ROOT, file), "utf8")
      .matchAll(/^(?:import|export)\b[^;]*?from "([^"]+)";/gm),
  ].map(([, name]) => name);
}

function layerOf(file) {
  return file.includes("/") ? file.split("/")[0] : "root";
}

function localImports(file) {
  return (
    importsOf(file)
      // `core/composition.mjs` writes TypeScript text that holds imports too.
      .filter((name) => name.startsWith(".") && name.endsWith(".mjs"))
      .map((name) => path.posix.join(path.posix.dirname(file), name))
  );
}

test("finds every layer", LIMIT, () => {
  for (const layer of LAYERS) {
    assert.ok(
      files.some((file) => layerOf(file) === layer),
      layer,
    );
  }
});

test(
  "nothing calls backwards, and core and adapter never call each other",
  LIMIT,
  () => {
    assert.deepEqual(broken(files, localImports), []);
  },
);

test("the check itself catches a forbidden import", LIMIT, () => {
  const fake = {
    "core/a.mjs": ["adapters/b.mjs"],
    "adapters/b.mjs": ["core/a.mjs"],
    "commands/c.mjs": ["adapters/b.mjs"],
    "helpers/d.mjs": ["strings.mjs"],
  };
  assert.equal(broken(Object.keys(fake), (file) => fake[file]).length, 4);
});

test(
  "only adapters/program.mjs starts a program, so every one has a time limit",
  LIMIT,
  () => {
    assert.deepEqual(
      files.filter((file) => importsOf(file).includes("node:child_process")),
      ["adapters/program.mjs"],
    );
  },
);

test("only an adapter touches files, programs, or the system", LIMIT, () => {
  const touching = files.filter(
    (file) =>
      layerOf(file) !== "adapters" &&
      importsOf(file).some((name) => OUTSIDE.includes(name)),
  );
  assert.deepEqual(touching, []);
});

test("no files import each other in a circle", LIMIT, () => {
  const done = new Set();
  const visit = (file, chain) => {
    assert.ok(
      !chain.includes(file),
      `circle: ${[...chain, file].join(" -> ")}`,
    );
    if (done.has(file)) {
      return;
    }
    for (const target of localImports(file)) {
      visit(target, [...chain, file]);
    }
    done.add(file);
  };
  for (const file of files) {
    visit(file, []);
  }
});

test("every code file has a test file at the same path", LIMIT, () => {
  const missing = files
    .filter((file) => !NO_LOGIC.includes(file))
    .filter(
      (file) =>
        !fs.existsSync(
          path.join(
            ROOT,
            "tests",
            path.dirname(file),
            `test_${path.basename(file)}`,
          ),
        ),
    );
  assert.deepEqual(missing, []);
});

test(
  "every exported function has a describe group named after it",
  LIMIT,
  () => {
    const missing = files
      .filter((file) => !NO_LOGIC.includes(file))
      .flatMap((file) => {
        const suite = path.join(
          ROOT,
          "tests",
          path.dirname(file),
          `test_${path.basename(file)}`,
        );
        if (!fs.existsSync(suite)) {
          return [];
        }
        const text = fs.readFileSync(suite, "utf8");
        const found = text.matchAll(/^\s*describe\(\s*"([^"]+)"/gm);
        const groups = new Set([...found].map(([, name]) => name));

        return exportedFunctions(file)
          .filter((name) => !groups.has(name))
          .map((name) => `${file} ${name}`);
      });
    assert.deepEqual(missing, []);
  },
);
