// Tests for `core/command_line.mjs`
// Run in the `ace-weaver` folder:
// `node --test tests/core/test_command_line.mjs`

import { describe, test } from "node:test";
import { ERROR, says } from "../test-helpers/wording.mjs";
import {
  KEPT,
  MEDIA,
  SPEC,
  STANDARD,
} from "../test-helpers/fixture_values.mjs";
import { LIMIT, SETTINGS_DEFAULT } from "../test-helpers/tools.mjs";
import {
  parseCommandLine,
  parseDate,
  parseFps,
  parseIndex,
  parseRootNumber,
  parseScenesOption,
  parseSeconds,
  parseVideosOption,
  refuseArguments,
  renderPassOn,
  renderSettings,
} from "../../core/command_line.mjs";
import { UsageError } from "../../errors.mjs";
import assert from "node:assert/strict";

describe("parseRootNumber", () => {
  test("takes only a listed number", LIMIT, () => {
    const roots = KEPT.tilePaths.slice(0, 2);
    assert.equal(parseRootNumber("1", roots), 1);
    for (const text of ["2", "-1", "x", "", undefined]) {
      assert.throws(
        () => parseRootNumber(text, roots),
        UsageError,
        String(text),
      );
    }
  });
});

describe("parseIndex", () => {
  test("accepts a whole number from 1", LIMIT, () => {
    for (const text of KEPT.goodIndexTexts) {
      assert.equal(parseIndex(text), Number(text));
    }
  });
  test(
    "refuses zero, a padded number, a negative, a fraction, and text",
    LIMIT,
    () => {
      for (const text of KEPT.badIndexTexts) {
        assert.throws(() => parseIndex(text), UsageError, text);
      }
    },
  );
});

describe("parseDate", () => {
  test("returns the folder form and the compact form", LIMIT, () => {
    assert.deepEqual(parseDate(STANDARD.date), {
      iso: STANDARD.date,
      compact: STANDARD.compactDate,
    });
    assert.deepEqual(parseDate(KEPT.leapDay.iso), KEPT.leapDay);
  });
  test("refuses an impossible day that Date would roll over", LIMIT, () => {
    for (const text of KEPT.impossibleDates) {
      assert.throws(() => parseDate(text), UsageError, text);
    }
  });
  test("refuses any other shape", LIMIT, () => {
    for (const text of KEPT.badDateFormats) {
      assert.throws(() => parseDate(text), UsageError, text);
    }
  });
});

describe("parseFps", () => {
  test("accepts a whole number of 30 or more", LIMIT, () => {
    for (const text of KEPT.goodFpsTexts) {
      assert.equal(parseFps(text), Number(text));
    }
  });
  test("refuses anything else", LIMIT, () => {
    for (const text of KEPT.badFpsTexts) {
      assert.throws(() => parseFps(text), UsageError, text);
    }
  });
});

describe("parseScenesOption", () => {
  test(
    "--scenes takes positive whole numbers, sorted, once each",
    LIMIT,
    () => {
      assert.deepEqual(parseScenesOption("7,4,7"), [4, 7]);
      assert.equal(parseScenesOption(undefined), null);
      for (const bad of ["", "0", "4,,7", "a"]) {
        assert.throws(() => parseScenesOption(bad), UsageError);
      }
      assert.deepEqual(parseVideosOption("2"), [2]);
      assert.deepEqual(parseVideosOption("5,1,3,1"), [1, 3, 5]);
      assert.equal(parseVideosOption(undefined), null);
      for (const bad of ["", "0", "1,,2", "1-3", "a"]) {
        assert.throws(() => parseVideosOption(bad), UsageError);
      }
    },
  );
});

describe("parseVideosOption", () => {
  test(
    "gives sorted numbers without repeats, and null without text",
    LIMIT,
    () => {
      assert.deepEqual(parseVideosOption("3,1,3"), [1, 3]);
      assert.equal(parseVideosOption(undefined), null);
    },
  );
  test("refuses text and zero, naming the option", LIMIT, () => {
    for (const text of ["x", "0", "1,"]) {
      assert.throws(
        () => parseVideosOption(text),
        says(ERROR.badVideoNumbers(text)),
      );
    }
  });
});

describe("parseCommandLine", () => {
  test("splits a command, its arguments, and its options", LIMIT, () => {
    const { command, options, positionals } = parseCommandLine([
      "fps",
      "60",
      "--dry-run",
    ]);
    assert.equal(command, "fps");
    assert.deepEqual(positionals, ["60"]);
    assert.equal(options["dry-run"], true);
    assert.equal(options.force, false);
  });
  test("--version turns any command line into version", LIMIT, () =>
    assert.equal(parseCommandLine(["--version"]).command, "version"),
  );
  test("--help turns any command into help", LIMIT, () => {
    assert.equal(parseCommandLine(["render", "--help"]).command, "help");
  });
  test(
    "refuses no command, an unknown option, and another command's option",
    LIMIT,
    () => {
      for (const argv of [
        [],
        ["retime", "--bogus"],
        ["retime", "--force"],
        ["fps", "--force"],
      ]) {
        assert.throws(() => parseCommandLine(argv), UsageError);
      }
    },
  );
});

describe("refuseArguments", () => {
  test("accepts none, and refuses any", LIMIT, () => {
    refuseArguments("retime", []);
    assert.throws(
      () => refuseArguments("retime", ["x"]),
      says(ERROR.takesNoArgument("retime")),
    );
  });
});

describe("renderSettings", () => {
  test("without options every setting takes its default", LIMIT, () => {
    assert.deepEqual(SETTINGS_DEFAULT(), {
      concurrency: SPEC.RENDER_CONCURRENCY,
      retries: SPEC.RENDER_RETRIES,
      tries: SPEC.RENDER_TRIES,
      finishRetries: SPEC.FINISH_RETRIES,
      frameTimeout: SPEC.FRAME_TIMEOUT_SECONDS,
    });
  });
  test(
    "a value that isn't a whole number at or above its floor is a usage error naming the option",
    LIMIT,
    () => {
      for (const [name, text] of [
        ["tries", "0"],
        ["concurrency", "0"],
        ["frame-timeout", "0"],
        ["retries", "x"],
        ["finish-retries", "1.5"],
      ]) {
        assert.throws(
          () => renderSettings({ [name]: text }),
          (e) =>
            e instanceof UsageError &&
            e.message.startsWith(`\`--${name}\` must be `),
        );
      }
      assert.equal(renderSettings({ retries: "0" }).retries, 0);
    },
  );
});

describe("renderPassOn", () => {
  test("only the options given are passed on to the unit", LIMIT, () => {
    assert.deepEqual(renderPassOn({ tries: "1", "dry-run": false }), [
      "--tries=1",
    ]);
  });
});

describe("parseSeconds", () => {
  test("is null when --seconds isn't given", LIMIT, () =>
    assert.equal(parseSeconds(undefined), null),
  );
  test("accepts a number above 0, whole or not", LIMIT, () => {
    for (const text of MEDIA.goodSecondsTexts) {
      assert.equal(parseSeconds(text), Number(text));
    }
  });
  test("refuses zero, a negative, text, and an exponent", LIMIT, () => {
    for (const text of MEDIA.badSecondsTexts) {
      assert.throws(() => parseSeconds(text), says(ERROR.badSeconds), text);
    }
  });
});
