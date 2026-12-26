// This file decides what a command line means: which options each command
// takes, and whether each value is valid.

import { DATE_PATTERN } from "./project_name.mjs";
import { ERROR } from "../log_strings.mjs";
import {
  FINISH_RETRIES,
  FRAME_TIMEOUT_SECONDS,
  MIN_FPS,
  RENDER_CONCURRENCY,
  RENDER_RETRIES,
  RENDER_TRIES,
} from "../values.mjs";
import { parseArgs } from "node:util";
import { quoted } from "../helpers/text.mjs";
import { UsageError } from "../errors.mjs";

// Each command takes these options, and every command also takes `--help`. The
// Usage block in the header of `ace_weaver.mjs` lists the same options, and a
// test compares the two. An error message prints the options in this order.
export const COMMAND_OPTIONS = Object.freeze({
  background: ["seconds", "name", "dry-run"],
  bed: ["name", "allow-crackle", "no-fold", "dry-run"],
  check: [],
  clean: ["yes", "dry-run"],
  compositions: ["dry-run"],
  config: ["dry-run"],
  enumerate: ["dry-run"],
  "extract-last-frame": ["dry-run"],
  fix: ["yes", "dry-run"],
  fps: ["dry-run"],
  help: [],
  new: [
    "demo",
    "sport",
    "venue",
    "session-type",
    "root",
    "index",
    "date",
    "dry-run",
  ],
  preview: [
    "scenes",
    "videos",
    "concurrency",
    "retries",
    "frame-timeout",
    "in-unit",
    "dry-run",
  ],
  rename: ["index", "date", "sport", "venue", "session-type", "yes", "dry-run"],
  render: [
    "videos",
    "concurrency",
    "retries",
    "tries",
    "finish-retries",
    "frame-timeout",
    "in-unit",
    "force",
    "dry-run",
  ],
  retime: ["dry-run"],
  scenes: ["force", "dry-run"],
  starters: ["dry-run"],
  version: [],
});

const INDEX_PATTERN = /^[1-9]\d*$/;

// Every option of the command line is listed with its type for `parseArgs()`.
export const OPTION_TYPES = Object.freeze({
  "allow-crackle": { type: "boolean" },
  concurrency: { type: "string" },
  date: { type: "string" },
  demo: { type: "boolean" },
  "dry-run": { type: "boolean" },
  "finish-retries": { type: "string" },
  force: { type: "boolean" },
  "frame-timeout": { type: "string" },
  help: { type: "boolean" },
  "in-unit": { type: "boolean" },
  index: { type: "string" },
  name: { type: "string" },
  "no-fold": { type: "boolean" },
  retries: { type: "string" },
  root: { type: "string" },
  scenes: { type: "string" },
  seconds: { type: "string" },
  "session-type": { type: "string" },
  sport: { type: "string" },
  tries: { type: "string" },
  venue: { type: "string" },
  version: { type: "boolean" },
  videos: { type: "string" },
  yes: { type: "boolean", short: "y" },
});

// Default of Each Render Option
export const RENDER_DEFAULTS = Object.freeze({
  concurrency: RENDER_CONCURRENCY,
  retries: RENDER_RETRIES,
  tries: RENDER_TRIES,
  "finish-retries": FINISH_RETRIES,
  "frame-timeout": FRAME_TIMEOUT_SECONDS,
});

// ------------------------------------------------------------
// Splitting the Command Line
// ------------------------------------------------------------

/**
 * Split the command line into a command, its arguments, and its options.
 *
 * Unknown options and a missing command raise `UsageError`, so nothing runs on
 * a mistyped flag.
 */
export function parseCommandLine(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: OPTION_TYPES,
    });
  } catch (error) {
    throw new UsageError(error.message);
  }
  const [command, ...positionals] = parsed.positionals;
  const options = {
    "allow-crackle": false,
    "dry-run": false,
    demo: false,
    force: false,
    help: false,
    "no-fold": false,
    version: false,
    yes: false,
    ...parsed.values,
  };
  if (options.help) {
    return { command: "help", positionals: [], options };
  }
  if (options.version) {
    return { command: "version", positionals: [], options };
  }
  if (command === undefined) {
    throw new UsageError(ERROR.noCommand);
  }

  // A command refuses any option it doesn't take, even one that another command
  // takes. `main()` reports an unknown command instead.
  const own = COMMAND_OPTIONS[command];
  const foreign =
    own === undefined
      ? []
      : Object.keys(parsed.values).filter((name) => !own.includes(name));
  if (foreign.length > 0) {
    const flags = (names) => quoted(names.map((name) => `--${name}`));

    throw new UsageError(
      own.length === 0
        ? ERROR.takesNoOption(command, flags(foreign))
        : ERROR.takesOnly(command, flags(own), flags(foreign)),
    );
  }

  return { command, positionals, options };
}

/** Raise `UsageError` when a command that takes no argument got one. */
export function refuseArguments(command, positionals) {
  if (positionals.length > 0) {
    throw new UsageError(ERROR.takesNoArgument(command));
  }
}

// ------------------------------------------------------------
// Reading One Value
// ------------------------------------------------------------

/**
 * Turn `--date` text into the folder form and the compact form.
 *
 * A well-shaped but impossible day, such as 2000-02-30, is refused. The `Date`
 * constructor moves such a day into another month without an error. This is
 * true for day 00, day 31 in April, and month 13, so comparing the month alone
 * catches them all.
 */
export function parseDate(text) {
  const match = DATE_PATTERN.exec(text);
  const day = match && new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  if (!match || day.getUTCMonth() !== +match[2] - 1) {
    throw new UsageError(ERROR.badDate(text));
  }

  return { iso: text, compact: text.replaceAll("-", "") };
}

/** Turn the `<n>` argument into a whole number of 30 or more. */
export function parseFps(text) {
  if (!/^[1-9]\d*$/.test(text) || Number(text) < MIN_FPS) {
    throw new UsageError(ERROR.badFrameRate(MIN_FPS, text));
  }

  return Number(text);
}

/** Turn `--index` text into a whole number from 1, or raise `UsageError`. */
export function parseIndex(text) {
  if (!INDEX_PATTERN.test(text)) {
    throw new UsageError(ERROR.badIndex(text));
  }

  return Number(text);
}

/**
 * Turn a 0-based root number typed by a person into an index, or raise
 * `UsageError`.
 */
export function parseRootNumber(text, roots) {
  if (!/^\d+$/.test(text ?? "") || Number(text) >= roots.length) {
    throw new UsageError(ERROR.badWipRootNumber(roots.length, text));
  }

  return Number(text);
}

/**
 * Parse `--scenes`, such as `4,7,11`, into scene numbers, or raise
 * `UsageError`.
 */
export function parseScenesOption(text) {
  return numberList(text, ERROR.badSceneNumbers);
}

/**
 * Turn `--seconds` text into a number above 0, or return `null` when it isn't
 * given. Raises `UsageError` on any other text.
 */
export function parseSeconds(text) {
  if (text === undefined) {
    return null;
  }
  if (!/^\d+(\.\d+)?$/.test(text) || Number(text) === 0) {
    throw new UsageError(ERROR.badSeconds(text));
  }

  return Number(text);
}

/**
 * Parse `--videos`, such as `1,3,5`, into deliverable numbers, or raise
 * `UsageError`.
 */
export function parseVideosOption(text) {
  return numberList(text, ERROR.badVideoNumbers);
}

/**
 * Parse numbers such as `4,7,11` into a sorted list without repeats. Return
 * `null` when no text is given, or raise `UsageError` with the message that
 * `refusal(text)` returns.
 */
function numberList(text, refusal) {
  if (text === undefined) {
    return null;
  }
  const parts = text.split(",");
  if (parts.some((p) => !/^[1-9]\d*$/.test(p))) {
    throw new UsageError(refusal(text));
  }

  return [...new Set(parts.map(Number))].sort((a, b) => a - b);
}

// ------------------------------------------------------------
// Render Options
// ------------------------------------------------------------

/** Read every render option, with the defaults for those not given. */
export function renderSettings(options) {
  return {
    concurrency: renderNumber("concurrency", options.concurrency, 1),
    retries: renderNumber("retries", options.retries, 0),
    tries: renderNumber("tries", options.tries, 1),
    finishRetries: renderNumber("finish-retries", options["finish-retries"], 0),
    frameTimeout: renderNumber("frame-timeout", options["frame-timeout"], 1),
  };
}

/** Parse a whole-number render option, or raise `UsageError` naming it. */
function renderNumber(name, text, min) {
  if (text === undefined) {
    return RENDER_DEFAULTS[name];
  }
  if (!/^\d+$/.test(text) || Number(text) < min) {
    throw new UsageError(ERROR.badRenderNumber(name, min, text));
  }

  return Number(text);
}

/** Return the options to pass on to `ace-weaver render --in-unit`, as given. */
export function renderPassOn(options) {
  return [...Object.keys(RENDER_DEFAULTS), "scenes", "videos"]
    .filter((name) => options[name] !== undefined)
    .map((name) => `--${name}=${options[name]}`);
}
