// Tests for `ace_weaver.mjs`
// Run in the `ace-weaver` folder: `node --test tests/test_ace_weaver.mjs`

import { ACE_WEAVER_FILE } from "../adapters/ace_weaver_paths.mjs";
import { COMMAND_OPTIONS, OPTION_TYPES } from "../core/command_line.mjs";
import {
  DERIVED,
  KEPT,
  PATHS,
  STANDARD,
} from "./test-helpers/fixture_values.mjs";
import { describe, test } from "node:test";
import { ERROR, ERROR_LINE, RESULT, says } from "./test-helpers/wording.mjs";
import { helpText } from "../ace_weaver.mjs";
import { LIMIT, run, tempDir } from "./test-helpers/tools.mjs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// The check below compares the Usage block of `ace-weaver`'s help with the
// options its parser takes. Only these tests use it, because a person reads the
// help and the parser never does.

// Options a program types, never a person, so the Usage block leaves them out:
// `ace-weaver render`'s systemd unit runs `ace-weaver render --in-unit`.
const INTERNAL_OPTIONS = Object.freeze(["in-unit"]);

/** What Can Disagree, Each With the Command or the Flag It Names */
const MISMATCH = Object.freeze({
  noUsageBlock: "The header has no Usage block.",
  notInUsage: (name) =>
    `\`${name}\` is in the parser, but not in the Usage block.`,
  notInParser: (name) =>
    `\`${name}\` is in the Usage block, but not in the parser.`,
  unused: (flag) => `\`--${flag}\` is parsed, but no command takes it.`,
  notParsed: (flag) => `\`--${flag}\` belongs to a command, but isn't parsed.`,
});

/**
 * Return one line per disagreement, naming the command and the flag, or `[]`
 * when the help and the parser agree. A subcommand line such as
 * `ace-weaver render stop` counts toward its command. `commands` and `types`
 * are the parser's tables; a test passes a changed one to prove the check can
 * fail.
 */
function usageProblems(
  text,
  { commands = COMMAND_OPTIONS, types = OPTION_TYPES } = {},
) {
  const start = text.indexOf("Usage:\n");
  const end = text.indexOf("\n\n", start);
  if (start === -1 || end === -1) {
    return [MISMATCH.noUsageBlock];
  }
  const usage = new Map();
  let command;
  for (const line of text.slice(start, end).split("\n").slice(1)) {
    const named = /^  ace-weaver ([a-z-]+)/.exec(line);
    if (named) {
      command = named[1];
    }
    if (command === undefined) {
      continue;
    }
    if (!usage.has(command)) {
      usage.set(command, new Set());
    }
    for (const [, flag] of line.matchAll(/--([a-z-]+)/g)) {
      usage.get(command).add(flag);
    }
  }
  const problems = Object.keys(commands)
    .filter((name) => !usage.has(name))
    .map(MISMATCH.notInUsage);
  for (const [name, flags] of usage) {
    const own = commands[name];
    if (own === undefined) {
      problems.push(MISMATCH.notInParser(name));

      continue;
    }
    for (const flag of own) {
      if (!flags.has(flag) && !INTERNAL_OPTIONS.includes(flag)) {
        problems.push(MISMATCH.notInUsage(`${name} --${flag}`));
      }
    }
    for (const flag of flags) {
      if (!own.includes(flag)) {
        problems.push(MISMATCH.notInParser(`${name} --${flag}`));
      }
    }
  }
  const used = new Set(["help", "version", ...Object.values(commands).flat()]);
  problems.push(
    ...Object.keys(types)
      .filter((flag) => !used.has(flag))
      .map(MISMATCH.unused),
  );
  problems.push(
    ...[...used].filter((flag) => !(flag in types)).map(MISMATCH.notParsed),
  );

  return problems;
}

describe("main", () => {
  test(
    "each command rejects an option it doesn't take, naming the ones it does",
    LIMIT,
    () => {
      const cases = [
        [
          ["new", DERIVED.slug, "--force"],
          ERROR.takesOnly(
            "new",
            "`--demo`, `--sport`, `--venue`, `--session-type`, `--root`, `--index`, `--date`, `--dry-run`",
            "`--force`",
          ),
        ],
        [
          ["enumerate", `--sport=${STANDARD.sport}`],
          ERROR.takesOnly("enumerate", "`--dry-run`", "`--sport`"),
        ],
        [
          ["compositions", "--force", "--demo"],
          ERROR.takesOnly("compositions", "`--dry-run`", "`--force`, `--demo`"),
        ],
        [["help", "--dry-run"], ERROR.takesNoOption("help", "`--dry-run`")],
      ];
      for (const [argv, message] of cases) {
        const result = run(argv);
        assert.equal(result.status, 2, argv.join(" "));
        assert.equal(result.stderr, ERROR_LINE(message));
      }
    },
  );
  test("a first run creates settings.json from the example", LIMIT, () => {
    const settingsFile = path.join(tempDir(), "settings.json");
    const result = run(["config", "venues"], { settingsFile });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /^Created .*settings\.json\.example/);
    assert.ok(fs.existsSync(settingsFile));
    assert.equal(run(["config", "venues"], { settingsFile }).stderr, "");
  });
  test("`version` and `--version` print the version and exit 0", LIMIT, () => {
    const { version } = JSON.parse(
      fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    );
    for (const argv of [["version"], ["--version"]]) {
      const result = run(argv);
      assert.equal(result.status, 0);
      assert.equal(result.stdout, `${version}\n`);
    }
  });
  test(
    "`help` prints the file header to standard output and exits 0",
    LIMIT,
    () => {
      const result = run(["help"]);
      assert.equal(result.status, 0);
      assert.equal(result.stderr, "");
      assert.equal(result.stdout, helpText());
      assert.match(result.stdout, /^ace-weaver: scaffold/);
      assert.match(result.stdout, /Exit status:/);
    },
  );
  test(
    "a link named `ace-weaver` runs `ace_weaver.mjs` directly and prints the help",
    LIMIT,
    () => {
      // The README sets `ace-weaver` up as a link in `~/.local/bin/`, so the
      // file must be executable and must run through a link.
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ace-weaver-link-"));
      try {
        const link = path.join(dir, "ace-weaver");
        fs.symlinkSync(ACE_WEAVER_FILE, link);
        const result = spawnSync(link, ["help"], { encoding: "utf8" });
        assert.equal(result.error, undefined);
        assert.equal(result.status, 0);
        assert.equal(result.stdout, helpText());
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    },
  );
  test(
    "the Usage block lists every command and option the parser takes, and no other",
    LIMIT,
    () => {
      assert.deepEqual(usageProblems(helpText()), []);
    },
  );
  test(
    "a flag missing from the Usage block is named with its command",
    LIMIT,
    () => {
      const text = helpText().replace(
        " [--force] [--dry-run]\n",
        " [--dry-run]\n",
      );
      assert.deepEqual(usageProblems(text), [
        MISMATCH.notInUsage("scenes --force"),
      ]);
    },
  );
  test(
    "a flag only the Usage block has is named with its command",
    LIMIT,
    () => {
      const text = helpText().replace(
        "  ace-weaver retime [--dry-run]\n",
        "  ace-weaver retime [--dry-run] [--yes]\n",
      );
      assert.deepEqual(usageProblems(text), [
        MISMATCH.notInParser("retime --yes"),
      ]);
    },
  );
  test("a command missing from the Usage block is named", LIMIT, () => {
    const text = helpText().replace("  ace-weaver retime [--dry-run]\n", "");
    assert.deepEqual(usageProblems(text), [MISMATCH.notInUsage("retime")]);
  });
  test("a command the parser doesn't know is named", LIMIT, () => {
    const { retime: _retime, ...commands } = COMMAND_OPTIONS;
    assert.deepEqual(usageProblems(helpText(), { commands }), [
      MISMATCH.notInParser("retime"),
    ]);
  });
  test(
    "an option no command takes, and one the parser never learned, are named",
    LIMIT,
    () => {
      const { scenes, ...types } = OPTION_TYPES;
      assert.deepEqual(
        usageProblems(helpText(), {
          types: { ...types, scenes, [KEPT.unknownOption]: scenes },
        }),
        [MISMATCH.unused(KEPT.unknownOption)],
      );
      assert.deepEqual(usageProblems(helpText(), { types }), [
        MISMATCH.notParsed("scenes"),
      ]);
    },
  );
  test("a header with no Usage block is reported, not passed", LIMIT, () => {
    assert.deepEqual(usageProblems("ace-weaver\n"), [MISMATCH.noUsageBlock]);
  });
  test("`--help` prints the same text as `help`", LIMIT, () => {
    assert.equal(run(["new", "--help"]).stdout, run(["help"]).stdout);
  });
  const usageErrors = [
    [[], says(ERROR.noCommand)],
    [["list"], says(ERROR.unknownCommand("list"))],
    [["new"], /needs a slug/],
    [["new", DERIVED.slug, KEPT.nonRacketSlug], /takes one slug/],
    [
      ["new", DERIVED.slug, `--${KEPT.unknownOption}=${STANDARD.index}`],
      /Unknown option/,
    ],
    [["new", DERIVED.slug, "--index=0"], /--index/],
    [["new", DERIVED.slug, `--date=${KEPT.impossibleDates[0]}`], /--date/],
    [["new", DERIVED.folderName], /starts with a digit/],
  ];
  for (const [argv, message] of usageErrors) {
    test(
      `\`ace-weaver ${argv.join(" ")}\` is a usage error: exit 2, message on standard error`,
      LIMIT,
      () => {
        const result = run(argv);
        assert.equal(result.status, 2);
        assert.equal(result.stdout, "");
        assert.match(result.stderr, /^ace-weaver: error: /);
        assert.match(result.stderr, message);
      },
    );
  }
  test(
    "a missing root is a failure: exit 1, message on standard error",
    LIMIT,
    () => {
      const result = run([
        "new",
        DERIVED.slug,
        `--root=${path.join(tempDir(), PATHS.absent)}`,
      ]);
      assert.equal(result.status, 1);
      assert.match(
        result.stderr,
        /^ace-weaver: error: The root folder `.*` doesn't exist\.\n$/,
      );
    },
  );
  test(
    "a real run prints each action, then the folder and the next step",
    LIMIT,
    () => {
      const root = tempDir();
      const result = run([
        "new",
        DERIVED.slug,
        `--root=${root}`,
        `--index=${STANDARD.index}`,
        `--date=${STANDARD.date}`,
      ]);
      assert.equal(result.status, 0);
      const project = path.join(root, DERIVED.folderName);
      assert.match(
        result.stdout,
        says(RESULT.projectReady(false, project, RESULT.nextExport)),
      );
      assert.ok(fs.existsSync(path.join(project, "public", "project.json")));
    },
  );
});

describe("helpText", () => {
  test("is the header of ace_weaver.mjs", LIMIT, () => {
    const text = helpText();
    assert.match(text, /^ace-weaver: /);
    assert.match(text, /\nUsage:\n/);
    assert.ok(!text.includes("*/"));
  });
  test("refuses a file without a header", LIMIT, () => {
    assert.throws(() => helpText("no header"), says(ERROR.noHeader));
  });
});
