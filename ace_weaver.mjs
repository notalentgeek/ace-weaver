#!/usr/bin/env node
/*!
ace-weaver: scaffold a short-form racket-sport video project.

Usage:
  ace-weaver new [<slug>] [--demo] [--sport=<sport>] [--venue=<venue>]
                 [--session-type=<type>] [--root=<folder>] [--index=<n>]
                 [--date=<YYYY-MM-DD>] [--dry-run]
  ace-weaver enumerate [--dry-run]
  ace-weaver scenes [--force] [--dry-run]
  ace-weaver background <sketch-folder> [--seconds=<s>] [--name=<stem>]
                        [--dry-run]
  ace-weaver bed <recipe.scd> [--name=<stem>] [--allow-crackle] [--no-fold]
                 [--dry-run]
  ace-weaver fps [<n> | auto] [--dry-run]
  ace-weaver extract-last-frame [--dry-run]
  ace-weaver compositions [--dry-run]
  ace-weaver fix [--yes] [--dry-run]
  ace-weaver rename [--index=<n>] [--date=<YYYY-MM-DD>] [--sport=<sport>]
                    [--venue=<venue>] [--session-type=<type>] [--yes]
                    [--dry-run]
  ace-weaver render [--videos=<n>,<n>] [--concurrency=<n>] [--retries=<n>]
                    [--tries=<n>]
              [--finish-retries=<n>] [--frame-timeout=<s>] [--dry-run]
  ace-weaver render check
  ace-weaver render stop [--force]
  ace-weaver render status
  ace-weaver preview [--scenes=<n>,<n>] [--videos=<n>,<n>] [--concurrency=<n>]
               [--retries=<n>] [--frame-timeout=<s>] [--dry-run]
  ace-weaver clean [--yes] [--dry-run]
  ace-weaver check
  ace-weaver starters [--dry-run]
  ace-weaver retime [--dry-run]
  ace-weaver config [--dry-run]
  ace-weaver config monogram <file> [--dry-run]
  ace-weaver config wip-roots [add <folder> | delete <n> | default <n>]
                    [--dry-run]
  ace-weaver config <list> [move <n|name> <to> | sort | order <name>...]
                    [--dry-run]
  ace-weaver help
  ace-weaver version

Every command but new, config, and help runs on the current folder, which must
be a project folder ace-weaver new made: one holding public/project.json. The
files a render reads live in public/: audio/, backgrounds/, clips/, fonts/,
scenes/, and project.json. Below, clips/, scenes/, fonts/, and project.json mean
those inside public/; raw/, remotion/, render/, and resolve/ sit beside it.

Commands:
  new        Create <root>/<index>-<date>-<slug>/ with the project folders, a
             copy of the Remotion template, ace-weaver's Skills in
             .claude/skills/, ace-weaver's fonts in public/fonts/, and
             public/project.json, which holds the index, the date, the
             sport, the venue, the session type, and the frame rate. Every later
             command reads these from project.json, never from the folder name.
             With --demo, also write 15 numbered placeholder clips (one group of
             each layout), a timecoded background, a 30 s bed, a ready
             scenes/scenes.json, and the deliverable file, using ace-weaver's
             own FFmpeg. Without a slug, ask for the sport, the venue, and the
             session type in turn, each from its list, with a last choice to
             type a new value; a --sport, --venue, or
             --session-type given skips its question.
  enumerate  Rename every video and image in clips/ to <n>-.<ext>, in
             name order with numbers read as numbers, then print the label
             pattern. Labels already in the names are dropped, so run it
             before labeling. Running it twice changes nothing more.
  scenes     Check every labeled clip name, lowercase the names on disk,
             measure each clip, group consecutive clips with one layout into
             scenes, add the sign-off, and write scenes/scenes.json. Any bad
             name stops it before any change, listing every bad name. Then
             print a prompt to copy into a chat, such as Claude or ChatGPT,
             which arranges the scenes. --dry-run writes nothing and still
             prints the prompt.
  background Render the Processing sketch in <sketch-folder> to
             backgrounds/<stem>.mp4 at 30 fps, never overwriting an earlier
             file: a taken name gets _v2, then _v3. The length is the
             longest deliverable rounded up to a whole 10 s, or --seconds.
             The stem is the sketch folder's name, or --name. The sketch
             must hold <folder name>.pde and read RENDER_FRAMES,
             RENDER_OUTPUT, and RENDER_FPS. Needs processing and xvfb-run
             on the machine; the frames are stitched with the project's
             FFmpeg.
  bed        Render the SuperCollider recipe <recipe.scd> in Docker, in
             render/bed-check/<recipe>/, then fold its 35 s into a seamless
             30 s bed in audio/<stem>.wav: the last 5 s are added onto the
             first 5 s, and the length and the join are checked. A failed
             check writes no bed. The recipe's recordNRT path must be
             rendered/<recipe>.wav. A recipe whose \crackle doesn't set amp
             0.0 is refused, unless --allow-crackle. --no-fold copies the
             render as it is. The stem is the recipe's name, or --name, and
             a taken name gets _v2, then _v3. Writes render/bed-check/
             <recipe>/<recipe>_x3.wav, three loops to listen to once. The
             first run builds the ace-weaver-supercollider image.
  fps        Alone, print the target frame rate of
             every deliverable. With <n>, set it to a whole number of 30 or
             more. With auto, set it to the lowest clip rate, rounded to the
             nearest whole number, never below 30. The rate lives only in
             project.json, and ace-weaver render measures every clip again at
             it, so it can change at any time.
  extract-last-frame
             Write <stem>-last.png beside every video in clips/: the clip's
             final frame, which a tile holds after its clip ends. An old PNG
             is overwritten. ace-weaver render runs the same step before each
             render, so running it by hand is only for checking.
  compositions
             Write remotion/src/deliverables.json, listing each scene file
             with its comp_id, and copy the template's Root.tsx, which reads
             the list. The scene files are every scenes/scenes_video_<n>.json
             when any exists, otherwise scenes/scenes.json. Deliverable files
             an older ace-weaver wrote are listed, and deleted only on a yes
             answer. ace-weaver render runs the same step before each
             render.
  fix        Compare every name ace-weaver derives from project.json with
             the name on disk: the folder name, comp_id and the title in each
             scene file, deliverables.json and Root.tsx in remotion/src/,
             and the finished renders in render/. Print every difference as
             one table, then ask once whether to fix them all. The folder is
             renamed last. A sport, venue, or session type no list holds is
             offered to its list first. Without a keyboard, pass --yes.
  rename     Set the name parts given by --index, --date, --sport, --venue,
             and --session-type in project.json, then run the fix sync on
             them: one table, with the project.json rows first, and one
             question. A part not given keeps its value. A clip with a shot
             type the new sport doesn't list is named in a warning. A
             folder with no project.json is refused; run ace-weaver new first.
  render     Render every deliverable in 10 s batches. On Linux it starts
             the systemd user unit ace-weaver-render-<project folder>, capped
             at 3400M (MemoryHigh) and 5G (MemoryMax), and returns at
             once; elsewhere it renders in the terminal without caps.
             Try 1 of every batch comes first, then the finish step,
             then the other tries, which keep spare copies of each
             batch. The finish step stitches every deliverable's try-1
             batches, then normalizes every one to -14 LUFS in two
             loudnorm passes, measure then apply, then
             declicks every one, writing <slug>_<date>[_video_<n>].mp4,
             _normalized.mp4, and _declicked.mp4 in render/; a
             deliverable whose pass keeps failing stops alone. A
             batch already rendered is skipped while nothing it shows
             has changed, so running it again resumes, and renders
             what an edit touched. With several deliverables,
             --videos renders, checks, and finishes only those it
             names, such as --videos=1,3,5, and leaves the files of the
             others alone. A failed batch is
             rendered again at once, up to --retries times (default 3),
             then named in a warning. --tries sets the copies per
             batch (default 3), --concurrency the frames rendered at
             once (default 1), --frame-timeout the limit per frame in
             seconds (default 120), and --finish-retries the retries of
             each finish pass (default 3). --in-unit is what the unit
             runs; it isn't typed by hand. A second render of the
             same project is refused while one runs. When the disk
             that holds ~/.cache/ace-weaver-render/ has less room than one
             batch can need, 8.1 GB at 30 fps, a warning names both
             sizes and the terminal asks whether to stop; with no
             keyboard the render runs on.
             `render stop` sets a stop flag, so the render ends after
             its current batch, and forces the stop after 60 s; with
             --force it stops at once, and the unfinished batch
             renders again next time. `render status` prints whether
             the render runs, the batches on disk per try, and the
             finished files, and the log lines only when a batch or
             a finish pass failed. A render in a terminal, without
             systemd, ends after its batch too, and Ctrl+C there
             stops it at once.
             `render check` says whether the render can run, and
             changes nothing. Errors are what stops a render: what
             render refuses before it starts, a file it would replace
             with a fallback, a bad project.json or scene file, and an
             image a scene uses that can't be measured. Everything
             else is a warning, such as a name ace-weaver fix would
             change, a clip no scene uses, a type error, or a failing
             project test. It exits 1 on an error.
  preview    Render only chosen scenes, to check the anchors before a
             long render: every scene with layout 2h, 2v, 3a, 3b, or
             4, or the scenes --scenes names, such as --scenes=4,7,11. With
             several deliverables, --videos=1,3 previews only those, and
             --scenes needs --videos with one number. The
             preview is the final picture without the title and the
             sign-off, with the scene and the frame in the top-left
             corner, in render/test_preview/test_preview.mp4. A null
             bed or background is allowed. It runs in the same unit as
             ace-weaver render, so ace-weaver render stop and status cover it.
             --concurrency, --retries, and --frame-timeout work as in
             render.
  retime     Measure every clip again and rewrite the frame numbers of
             every scene file ace-weaver render would render: each tile's
             clip_frames, each scene's start and end, and
             total_frames, keeping every other field. ace-weaver render does
             the same before each render; run it by hand after
             reordering or splitting scenes.
  clean      Delete remotion/node_modules/, about 600 MB, once every
             deliverable has its _declicked file; npm ci --no-bin-links
             in remotion/ brings it back. Refused while a render runs.
             Asks first, with no as the default; --yes skips the
             question.
  starters   Copy the recipes the project's videos used into ace-weaver's
             drafting Skills, beside the recipes of earlier projects: each
             bed's audio/recipe/<stem>.scd and each background's
             backgrounds/recipe/<stem>/ folder. /wrap-video runs it when a
             project is done. Refused, before any copy, when a recipe is
             missing, holds a venue, a date, or a project number, or has a
             name an earlier project's recipe already holds. A recipe
             already copied is skipped. On an npm install, or any ace-weaver
             folder that isn't a Git checkout open for writing, nothing is
             copied, and the reason is printed.
  check      The old name of render check, kept for one more version. It
             runs the same check after a warning on standard error.
  config     Alone, run a wizard in the manner of `rclone config`: print the WIP
             roots, then offer a) add, d) delete, s) set the default, o) order a
             list, and q) quit, saving each change at once. `config wip-roots`
             prints the numbered roots, and `config wip-roots add <folder>`,
             `delete <n>`, and `default <n>` do one change each. Making a root
             the default moves it to number 0 and keeps the rest in order. The
             roots live in settings.json, because they are this machine's
             folders. `config monogram <file>` checks that the file is an SVG
             and saves it as monogram.svg in the folder of settings.json
             described below; every new project's sign-off uses it. <list> is
             wip-roots, sports, venues, or session-types, each in the order set
             here, with number 0 the default ace-weaver new offers. `move
             <n|name> <to>` moves one value, `sort` sorts A to Z, and `order
             <name>...` puts the names first in that order, the rest after them
             in their old order. A new value joins the end of its list.
  help       Print this text.
  version    Print the version of ace-weaver, such as 0.2.0. --version does
             the same.

Arguments:
  <slug>  <sport>-<venue>-<session-type> in lowercase kebab-case, such as
          tennis-north-court-group-session. It never holds the index or the
          date; pass those with --index and --date. The sport is the longest
          sport in settings.json the slug starts with. The venue is the longest
          venue in settings.json that follows it, and the rest is the session
          type. --sport, --venue, or --session-type sets the split for a
          value no list holds.

Options:
  --root=<folder>      Folder that holds the project. It must already exist.
                       Without it, new lists the WIP roots in settings.json
                       and asks which one holds the project; Enter takes the
                       first root that is plugged in, and a root whose drive
                       isn't plugged in is refused. With no keyboard, or with
                       --dry-run, it takes that root without asking.
  --index=<n>          Project index, a whole number from 1. new: default
                       the highest index among the project folders in the
                       root, plus 1, or 1 when there is none. rename: default
                       the current index.
  --date=<YYYY-MM-DD>  Date in the folder name, which is also the
                       composition date in every composition id. new: default
                       today, in local time. rename: default the current date.
  --demo               new only: fill the project with placeholder media, so
                       it renders without real footage.
  --sport=<sport>      new and rename: the sport in kebab-case, such as
                       beach-tennis. In new it must start the slug.
  --venue=<venue>      new and rename: the venue in kebab-case, such as
                       north-court. In new it must follow the sport in the
                       slug.
  --session-type=<type>
                       new and rename: the session type in kebab-case, such
                       as group-session. In new it must end the slug.
  --force              scenes: overwrite an existing scenes/scenes.json,
                       which may hold your own edits. render
                       stop: stop at once, without waiting for the batch.
  -y, --yes            fix and rename: answer yes to the one question in
                       advance.
  --dry-run            Print every action and change nothing. Every command
                       that writes takes it; scenes also prints the file it
                       would write.
  --help               Print this text.

  Behavior: A project folder that already exists is reused: ace-weaver new adds
  what is missing and never overwrites, moves, or renames a file or folder. A
  clip is a video or an image: a file whose extension, in any capitals, is in
  a list of the project's remotion/src/clip_extensions.json. A -last.png is
  never a clip. enumerate lists every other file as skipped and leaves it
  alone. A still image, such as a PNG, a JPEG, or a GIF of one frame, shows
  for the whole seconds its name gives after the fit, as 5 in
  3-1-mc-fill-5-b-roll.png. An animated GIF, PNG, or WebP plays its own
  length, like a video, and needs no seconds. Everything after a clip's fit,
  or after a still's seconds, is shot types joined by hyphens; the first is
  the primary shot type.
  At each position the known shot type with the most hyphen parts wins, and any
  other word is a new shot type. A sport, venue, session type, or shot type that
  no list in settings.json holds is used in the project first. ace-weaver then
  asks whether to add it to the list, and yes is the default; a shot type one
  letter from a known one is named as a likely typo. With no keyboard attached,
  as in an unattended run, a sport, venue, or session type is added by default
  with a warning, and a new shot type stops the run before any change. A shot
  type kept out of settings.json goes into extra_shot_types in project.json, so
  the project accepts it on every later run. settings.json holds the lists, the
  WIP roots, the Chrome path, and the sign-off text. It lives in
  ~/.config/ace-weaver/, or in $XDG_CONFIG_HOME/ace-weaver/ when that variable
  is set, and in %APPDATA%\ace-weaver\ on Windows. ACE_WEAVER_SETTINGS names
  another settings file for one run; monogram.svg stays in the settings folder.
  When the file is missing, ace-weaver creates it as a copy of
  settings.json.example. Each command accepts only its own options; any other is
  a usage error. The template is copied without node_modules/ and without any
  symlink. new, render, and preview then copy the project's packages into
  <project>/remotion/node_modules/ from ~/.cache/ace-weaver/ (on Windows,
  %LOCALAPPDATA%\ace-weaver\cache\). The first project of a package version
  downloads them there with `npm ci --no-bin-links`, which needs the network.

Exit status:
  0  Success. render check: the render can run, warnings allowed.
  1  Failure, such as a missing root or a failed copy. render check: at
     least one error, so the render can't run.
  2  Usage error: an unknown command or option, or a bad argument.

Callers:
  A person, by hand.

Requirements:
  Node.js 22 or later, built-in modules only. Linux.
*/

import {
  ACE_WEAVER_FILE,
  aceWeaverVersion,
} from "./adapters/ace_weaver_paths.mjs";
import { AceWeaverError, UsageError } from "./errors.mjs";
import { backgroundCommand } from "./commands/background.mjs";
import { bedCommand } from "./commands/bed.mjs";
import { checkCommand } from "./commands/check.mjs";
import { cleanCommand } from "./commands/clean.mjs";
import { compositionsCommand } from "./commands/compositions.mjs";
import { configCommand } from "./commands/config.mjs";
import { enumerateCommand } from "./commands/enumerate.mjs";
import { ERROR, ERROR_LINE } from "./log_strings.mjs";
import { extractLastFrameCommand } from "./commands/extract_last_frame.mjs";
import { fixCommand } from "./commands/fix.mjs";
import { fpsCommand } from "./commands/fps.mjs";
import { newCommand } from "./commands/new.mjs";
import { parseCommandLine } from "./core/command_line.mjs";
import { prepareSettings } from "./controllers/settings.mjs";
import { previewCommand } from "./commands/preview.mjs";
import { projectFolder } from "./adapters/project/project.mjs";
import { renameCommand } from "./commands/rename.mjs";
import { renderCommand } from "./commands/render.mjs";
import { retimeCommand } from "./commands/retime.mjs";
import { scenesCommand } from "./commands/scenes.mjs";
import { startersCommand } from "./commands/starters.mjs";
import { terminalAsk, terminalLine } from "./adapters/terminal.mjs";
import fs from "node:fs";

// ------------------------------------------------------------
// Which Function Runs Each Command
// ------------------------------------------------------------

// A route checks its options, calls a controller, prints the result, and
// returns the exit status.
const ROUTES = Object.freeze({
  background: backgroundCommand,
  bed: bedCommand,
  check: checkCommand,
  clean: cleanCommand,
  compositions: compositionsCommand,
  config: configCommand,
  enumerate: enumerateCommand,
  "extract-last-frame": extractLastFrameCommand,
  fix: fixCommand,
  fps: fpsCommand,
  new: newCommand,
  preview: previewCommand,
  rename: renameCommand,
  render: renderCommand,
  retime: retimeCommand,
  scenes: scenesCommand,
  starters: startersCommand,
});

// ------------------------------------------------------------
// Running One Command
// ------------------------------------------------------------

/**
 * Run one command line and return the exit status. The outside is wired in
 * here: the terminal questions, the output streams, and the current folder.
 * `overrides` replaces what a controller takes as an argument. Only tests pass
 * any.
 */
export function main(
  argv,
  {
    cwd = process.cwd(),
    stderr = process.stderr,
    stdout = process.stdout,
    ...overrides
  } = {},
) {
  try {
    const { command, options, positionals } = parseCommandLine(argv);
    if (command === "help") {
      stdout.write(helpText());

      return 0;
    }
    if (command === "version") {
      stdout.write(`${aceWeaverVersion()}\n`);

      return 0;
    }
    if (!Object.hasOwn(ROUTES, command)) {
      throw new UsageError(ERROR.unknownCommand(command));
    }

    stderr.write(
      prepareSettings({
        dryRun: options["dry-run"],
        settingsFile: overrides.settingsFile,
      }),
    );
    const choose = (question) => terminalLine(question, stdout);

    return ROUTES[command]({
      cwd,
      options,
      overrides,
      positionals,
      stderr,
      stdout,
      ask: (question, fallback) => terminalAsk(question, stdout, fallback),
      askToStop: (question, shown) =>
        askToStop(question, shown, { choose, stdout }),
      choose,

      // The folder is checked only when a route asks for it, after its options.
      findProject: () => projectFolder(cwd),
    });
  } catch (error) {
    stderr.write(ERROR_LINE(error.message));

    // An error that `ace-weaver` didn't raise itself has no exit status.
    return error.exitStatus ?? 1;
  }
}

/**
 * Print the `shown` lines, then ask `question`, and return `true` to stop.
 * Enter means yes, because stopping is the default. With no keyboard the
 * question has no answer, and the render runs on.
 */
function askToStop(question, shown, { choose, stdout }) {
  for (const line of shown) {
    stdout.write(`${line}\n`);
  }
  const { answer, keyboard } = choose(question);

  return keyboard && (answer === "" || /^y(es)?$/i.test(answer));
}

/** Return the header block of this file, which is the help text. */
export function helpText(source = fs.readFileSync(ACE_WEAVER_FILE, "utf8")) {
  const start = source.indexOf("/*!\n");
  const end = source.indexOf("\n*/", start);
  if (start === -1 || end === -1) {
    throw new AceWeaverError(ERROR.noHeader);
  }

  return `${source.slice(start + 4, end)}\n`;
}

// ------------------------------------------------------------
// Running the File
// ------------------------------------------------------------

const isRunDirectly =
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(ACE_WEAVER_FILE);
if (isRunDirectly) {
  process.exitCode = main(process.argv.slice(2));
}
