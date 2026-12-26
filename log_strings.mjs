// This file holds every message `ace-weaver` writes that has a level: an error,
// a warning, an info line of the render log, or a finding of
// `ace-weaver render check`.
//
// Reuse one of these patterns when it fits, so one idea has one wording:
//
//   `<command>` takes <actions>, not `<value>`.
//   `<command>` takes no argument. Run `<command>` inside the project folder.
//   `<file>` is missing. Run `<command>` first.
//   `<folder>` isn't an `ace-weaver` project, because it has no `<file>`.
//   `<name>` must be <rule>, not `<value>`.
//   <problem>, so nothing was changed:      then one item per line
//   <program> failed on `<target>`: <reason>.
//
// Say the problem first, then the fix. The case rule is in strings.mjs.

import { agreeing, counted, quoted, sentence } from "./helpers/text.mjs";
import { RESULT } from "./strings.mjs";

const ORDER_ACTIONS = "`move`, `sort`, or `order`";
const gigabytes = (bytes) => `${(bytes / 1e9).toFixed(1)} GB`;
const list = (items) => `\n  ${items.join("\n  ")}`;
const missing = (file) => `\`${file}\` is missing.`;
const mustBe = (name, rule, value) => `\`${name}\` must be ${rule}, not \`${value}\`.`;
const notAProject = (folder, file) => `\`${folder}\` isn't an \`ace-weaver\` project, because it has no \`${file}\`.`;
const takes = (command, actions, value) => `\`${command}\` takes ${actions}, not ${value}.`;

export const ERROR = Object.freeze({
  // Backgrounds and Beds
  bedNoChunks: "The render has no `fmt` or no `data` chunk.",
  bedNotWav: "The render isn't a WAV file.",
  noFrames: "The sketch wrote no frames. It must read `RENDER_FRAMES` and `RENDER_OUTPUT`.",
  bedBits: (bits) => `The render has ${bits}-bit samples, and only 16, 24, or 32 are read.`,
  bedClick: (join, percent, limit) => `The join is a click: a step of ${join} from the last sample to the first, over the bed's ${percent}th-percentile step of ${limit}.`,
  bedClips: (sample) => `The fold clips at sample ${sample}, because the start and the ringing tail add up past full scale. Lower the recipe's master level.`,
  bedLength: (have, expected) => `The bed has ${counted(have, "sample")}, not ${expected}.`,
  bedLoud: (file) => `\`${file}\` has a \`\\crackle\` without amp 0.0. Set its amp to 0.0, or pass \`--allow-crackle\` for a bed that is never normalized.`,
  bedNoRender: (file, expected) => `The render wrote no file at \`${file}\`. Make the recipe's \`recordNRT\` path \`${expected}\`.`,
  bedNotPcm: (tag) => `The render isn't integer PCM, because its format tag is ${tag}.`,
  bedRate: (rate, expected) => `The render is ${rate} Hz, and a bed is ${expected} Hz.`,
  bedTooShort: (have, need) => `The render has ${counted(have, "sample")}, and the fold needs ${need}: the loop plus its ringing tail.`,
  noRecipe: (file) => missing(file),
  noSketch: (folder, name) => `\`${folder}\` has no \`${name}\`. Processing needs a \`.pde\` named after its folder.`,

  // Starters
  startersClash: (items) => `A starter of another project has the same name, so nothing was changed:${list(items)}`,
  startersMissing: (items) => `The recipes of these renders are missing, so nothing was changed:${list(items)}`,
  startersPersonal: (items) => `These recipes hold a personal detail, so nothing was changed. Remove each one, because the Skills are public:${list(items)}`,

  // Clips and Scene Files
  noLabeledClip: "No labeled clip is in `public/clips/`.",
  noSceneFile: "`public/scenes/` has no scene file. Run `ace-weaver scenes` first.",
  noVideoForAuto: "No video is in `public/clips/`, so `auto` has no rate to read.",
  badClipNames: (items) => `The clip names are wrong, so nothing was changed:${list(items)}`,
  badDemoClip: (name, problem) => `The demo clip \`${name}\` ${sentence(problem)}`,
  badSceneFiles: (items) => `The scene files are wrong, so nothing was changed:${list(items)}`,
  badTileGroups: (items) => `The 3-tile groups are wrong, so nothing was changed:${list(items)}`,
  noTotalFrames: (scenePath) => `\`${scenePath}\` has no whole-number \`total_frames\`.`,
  noVideoLength: (clip) => `\`${clip}\` has no video length.`,
  noVideoStream: (clip) => `\`${clip}\` has no video stream.`,
  sceneFileExists: (file) => `\`${file}\` exists and may hold your own edits. Pass \`--force\` to overwrite it.`,

  // Command Line
  forceBelongsToStop: "`--force` belongs to `ace-weaver render stop`.",
  noCommand: "No command was given. Run `ace-weaver help` for the commands.",
  noWizardAction: `Choose ${ORDER_ACTIONS}.`,
  unknownRenderAction: "`render` takes `check`, `stop`, `status`, or nothing. Run `ace-weaver render` inside the project folder.",
  backgroundTakesOne: (count) => takes("background", "one sketch folder", counted(count, "argument")),
  badDate: (value) => mustBe("--date", "a real day as YYYY-MM-DD", value),
  badFrameRate: (lowest, value) => mustBe("fps", `a whole number of ${lowest} or more, or \`auto\``, value),
  badIndex: (value) => mustBe("--index", "a whole number from 1", value),
  badRenderNumber: (name, lowest, value) => mustBe(`--${name}`, `a whole number of ${lowest} or more`, value),
  badSceneNumbers: (value) => mustBe("--scenes", "scene numbers such as 4,7,11", value),
  badSeconds: (value) => mustBe("--seconds", "a number of seconds above 0", value),
  badVideoNumbers: (value) => mustBe("--videos", "deliverable numbers such as 1,3,5", value),
  badWipRootNumber: (count, value) => (count === 0
    ? "No WIP root is set, so there is no number to choose. Run `ace-weaver config wip-roots add <folder>` first."
    : `The WIP root must be a number from 0 to ${count - 1}, not \`${value}\`.`),
  bedTakesOne: (count) => takes("bed", "one recipe file", counted(count, "argument")),
  fpsTakesOne: (count) => takes("fps", "one value, a whole number or `auto`", count),
  needsProjectFolder: (command) => `\`${command}\` needs a project folder.`,
  newTakesOneSlug: (count) => takes("new", "one slug", counted(count, "argument")),
  notKebab: (name, value) => mustBe(name, "lowercase kebab-case", value),
  takesNoArgument: (command) => `\`${command}\` takes no argument. Run \`ace-weaver ${command}\` inside the project folder.`,
  takesNoOption: (command, given) => takes(command, "no option", given),
  takesOnly: (command, options, given) => takes(command, `only ${options}`, given),
  unknownCommand: (command) => `\`${command}\` isn't a command. Run \`ace-weaver help\` for the commands.`,
  unknownListAction: (name, action) => takes(`config ${name}`, ORDER_ACTIONS, `\`${action}\``),
  settingsNotWritable: (file, reason) => `Can't create \`${file}\`: ${reason}. Name a file in a folder you can write to with \`ACE_WEAVER_SETTINGS\`.`,
  packagesDownloadFailed: (reason, folder) => `Downloading the packages failed: ${reason}. Check the network, then run the command again, or run \`npm ci --no-bin-links\` in \`${folder}\`.`,
  notOwnFolder: (folder) => `\`${folder}\` belongs to another user or is a link, so a render can't keep its files private there. Delete it, or ask its owner to.`,
  monogramMissing: (file) => `\`${file}\` doesn't exist. Name the SVG file of your logo.`,
  monogramTakesOne: (count) => takes("config monogram", "one SVG file", counted(count, "argument")),
  notSvg: (file) => `\`${file}\` isn't an SVG file. Save the logo as SVG, then run \`ace-weaver config monogram\` again.`,
  unknownSetting: (setting) => takes("config", "`monogram`, `wip-roots`, `sports`, `venues`, or `session-types`", `\`${setting}\``),
  unknownWipRootAction: (action) => takes("config wip-roots", "`add`, `delete`, `default`, `move`, `sort`, or `order`", `\`${action}\``),
  unknownWizardAction: (action) => `Choose ${ORDER_ACTIONS}, not \`${action}\`.`,
  videoOutOfRange: (count, values) => mustBe("--videos", `numbers from 1 to ${count}`, values.join(",")),
  wipRootArguments: (action, allowed) => `\`config wip-roots${action ? ` ${action}` : ""}\` takes ${counted(allowed, "argument")}, not more.`,

  // `ace-weaver render`, `ace-weaver preview`, and `ace-weaver clean`
  lastFrameStillMissing: "A `-last.png` is still missing after extraction. Run `ace-weaver extract-last-frame` to see why.",
  renderRunning: "A render of this project is running. Stop it with `ace-weaver render stop` first.",
  selfTestNoBatch: "The finish self-test made no test batch. Check the project's FFmpeg in `remotion/node_modules/ffmpeg-static/`.",
  cantStart: (items) => `The render can't start:${list(items)}`,
  noBodyScene: (scenePath, scenes) => `\`${scenePath}\` has no body scene ${scenes.join(", ")}.`,
  noPreviewScene: (layouts) => `No scene has the layout ${layouts.join(", ")}. Name the scenes to preview with \`--scenes=<n>,<n>\`.`,
  notDelivered: (files) => `These deliverables have no \`_declicked\` file yet, so nothing was changed:${list(files)}`,
  renderLocked: (pid) => `Another render of this project is running, process ${pid}. Stop it with \`ace-weaver render stop\` first.`,
  selfTestFailed: (pass, reason) => `The finish self-test failed at \`${pass}\`: ${sentence(reason)} Nothing was rendered. Fix the finish step first.`,
  unitNotStarted: (unit) => `systemd-run failed on \`${unit}\`. If a failed unit is left over, run \`systemctl --user reset-failed ${unit}\`.`,
  unitNotStopped: (unit) => `systemctl failed on \`${unit}\`, so the render may still run.`,
  unitRunning: (unit) => `\`${unit}\` is already running. Watch it with \`ace-weaver render status\`, or stop it with \`ace-weaver render stop\`.`,
  videoNeeded: (count, videos, scenes) => `\`--scenes\` can only be used with one video, ${videos === null ? `and this project has ${count}` : `but \`--videos=${videos.join(",")}\` names ${videos.length}`}. Try \`ace-weaver preview --videos=${videos === null ? 1 : videos[0]} --scenes=${scenes.join(",")}\`.`,

  // Files and Folders
  noHeader: "`ace_weaver.mjs` has no header block.",
  appearedDuringRename: (target, temporary, original) => `\`${target}\` appeared during the rename. \`${temporary}\` holds \`${original}\`.`,
  badChromePath: (file) => `\`${file}\` has a \`chrome_path\` that isn't text. Fix it by hand.`,
  badImage: (file, format) => `\`${file}\` isn't a readable ${format}. Export it again, or give it the extension of its real format.`,
  badSignOffText: (file) => `\`${file}\` has a \`sign_off_text\` that isn't text or is empty. Fix it by hand.`,
  badWipRoots: (file) => `\`${file}\` has no \`wip_roots\` list of folders. Fix it by hand.`,
  extensionInBoth: (file, extension) => `\`${file}\` lists \`${extension}\` as both a video and an image. Keep it in one list.`,
  folderMissing: (folderName, folder) => `${folderName} \`${folder}\` doesn't exist.`,
  kitWithoutImages: (folder) => `The Kit of \`${folder}\` is older than image clips and can't draw one. Use video clips in this project, or make a new project with \`ace-weaver new\`.`,
  fitsMissing: (file) => `\`${file}\` has no \`tile_fits\` list, so an older \`ace-weaver\` made the project. Run \`ace-weaver fix\` to bring it up to date.`,
  listMissing: (file, name) => `\`${file}\` has no \`${name}\` list.`,
  notAFolder: (folderName, folder) => `${folderName} \`${folder}\` isn't a folder.`,
  sportsMissing: (file) => `\`${file}\` has no \`sports\`.`,
  templateChanged: (file) => `\`${file}\` no longer has the part \`ace-weaver\` copies. Update \`core/composition.mjs\` to match.`,
  unreadable: (file, reason) => `\`${file}\` can't be read: ${sentence(reason)}`,

  // Mistake in the Code of `ace-weaver`
  schemaKeyword: (keyword) => `\`schemaProblems()\` doesn't know the keyword \`${keyword}\`.`,
  schemaReference: (reference) => `\`schemaProblems()\` doesn't know the reference \`${reference}\`.`,
  unknownFindingLevel: (level) => `\`finding()\` doesn't know the level \`${level}\`.`,
  unknownPlanStep: (kind) => `\`${kind}\` isn't a plan step.`,

  // Ordered Lists of `ace-weaver config`
  moveTakesTwo: "`move` takes two arguments: The number or name to move, and the number to move it to.",
  noWipRoot: "No WIP root is set. Run `ace-weaver config` to add one, or pass `--root=<folder>`.",
  orderNeedsName: "`order` needs at least one name, such as `order tennis squash`.",
  positionMissing: "A number or a name is missing.",
  sortTakesNothing: "`sort` takes no argument. It sorts A to Z.",
  wipRootNeedsFolder: "`config wip-roots add` needs a folder.",
  alreadyWipRoot: (folder, index) => `\`${folder}\` is already WIP root ${index}.`,
  givenTwice: (name) => `\`${name}\` is given twice.`,
  moveNeedsNumber: (value) => `\`move\` moves to a number, not \`${value}\`.`,
  namesNotInList: (names, known) => `${quoted(names)} ${agreeing(names.length, "is")}n't in the list. Known: ${known.join(", ") || "None"}.`,
  noSuchNumber: (value, last) => `The number must be from 0 to ${last}, not \`${value}\`.`,
  noWipRootPluggedIn: (roots) => `No WIP root is plugged in:\n${roots}\nPlug in a drive, or pass \`--root=<folder>\`.`,
  wipRootNotAFolder: (folder) => `\`${folder}\` isn't a folder. Plug in its drive, or create it, first.`,

  // Outside Programs
  badProbeRate: (rate) => `ffprobe gave the frame rate \`${rate}\`, which isn't a fraction.`,
  dockerFailed: (target, reason) => `Docker failed on \`${target}\`: ${sentence(reason)}`,
  ffmpegFailed: (target, reason) => `FFmpeg failed on \`${target}\`: ${sentence(reason)}`,
  noProbeJson: (clip) => `ffprobe gave no JSON for \`${clip}\`.`,
  packagesMissing: (file, folder) => `${missing(file)} Run \`npm ci --no-bin-links\` in \`${folder}\` first.`,
  probeFailed: (clip, reason) => `ffprobe failed on \`${clip}\`: ${sentence(reason)}`,
  processingFailed: (target, reason) => `Processing failed on \`${target}\`: ${sentence(reason)}`,
  supercolliderFailed: (target, reason) => `SuperCollider failed on \`${target}\`: ${sentence(reason)}`,

  // Project
  renameNeedsAPart: "`rename` needs at least one of `--index`, `--date`, `--sport`, `--venue`, and `--session-type`.",
  badNameParts: (items) => `The new name parts are wrong, so nothing was changed:${list(items)}`,
  demoWouldOverwrite: (items) => `The demo would overwrite files the project already holds, so nothing was changed:${list(items)}`,
  keysMissing: (file, keys, order) => `\`${file}\` has no ${quoted(keys)}. Add them by hand, in the order ${order.join(", ")}.`,
  noKeyboardForShotType: (items) => `No keyboard is attached to ask about a new shot type, so nothing was changed:${list(items)}\nRename each clip, or run the command at a keyboard to add the shot type.`,
  noKeyboardToFix: (command, count) => `No keyboard is attached to ask, so nothing was changed. Run \`${command}\` to fix all ${count}.`,
  notAProject: (folder, file) => `${notAProject(folder, file)} Run the command inside a project folder.`,
  notAProjectToRename: (folder, file) => `${notAProject(folder, file)} Run \`ace-weaver new <slug> --index=<n> --date=<YYYY-MM-DD>\` in its parent folder first. \`ace-weaver new\` reuses the folder only when its name is already <index>-<YYYY-MM-DD>-<slug>, so rename a folder with another name by hand first.`,
  oldNamesLeft: (items) => `The old names still appear after the fix, so check each place by hand:${list(items)}`,
  projectFileBroken: (file, items) => `\`${file}\` is broken, so nothing was changed:${list(items)}`,
  targetsShared: (items) => `Two files would get the same new name, so nothing was changed. Rename or delete one of each pair:${list(items)}`,
  targetsTaken: (items) => `These targets already exist, so nothing was changed:${list(items)}`,

  // Slug
  needsSlug: "`new` needs a slug, such as tennis-north-court-group-session.",
  badSlug: (slug) => `The slug must be <sport>-<venue>-<session-type> in lowercase kebab-case, not \`${slug}\`.`,
  needsSlugOrKeyboard: (help) => `\`new\` needs a slug, such as tennis-north-court-group-session, or a keyboard to choose one.\n${help}`,
  noKeyboardToType: (kind) => `No keyboard is attached to type a new ${kind}.`,
  noKnownSport: (slug, help) => `The slug \`${slug}\` starts with no known sport.\n${help}`,
  noKnownVenue: (slug, sport, help) => `The slug \`${slug}\` has no known venue after the sport \`${sport}\`.\n${help}`,
  sessionTypeNotLast: (sessionType, slug) => `The slug \`${slug}\` doesn't end with \`--session-type=${sessionType}\`.`,
  slugStartsWithDigit: (slug) => `The slug \`${slug}\` starts with a digit. Pass the index with \`--index\` and the date with \`--date\`.`,
  sportNotFirst: (sport, slug) => `The slug \`${slug}\` doesn't start with \`--sport=${sport}\`.`,
  venueLeavesOtherType: (venue, rest, sessionType) => `\`--venue=${venue}\` leaves \`${rest}\` as the session type, not \`--session-type=${sessionType}\`.`,
  venueNotAfterSport: (venue, slug) => `The slug \`${slug}\` doesn't have \`--venue=${venue}\` after the sport.`,
});

/** Return the line an error ends a run with. */
export const ERROR_LINE = (text) => `ace-weaver: error: ${text}\n`;

export const FAILURE = Object.freeze({
  batchFailed: (name, attempt, tries, reason) => `FAIL ${name} failed, try ${attempt} of ${tries}: ${sentence(reason)}`,
  passFailed: (video, pass, attempt, tries, reason) => `FAIL Video ${video} failed \`${pass}\`, try ${attempt} of ${tries}: ${sentence(reason)}`,
  stitchFailed: (video, reason) => `FAIL Video ${video} failed \`stitch\`: ${sentence(reason)}`,
});

// `ace-weaver render check` prints the fix under its finding.
export const FIX = Object.freeze({
  addOrMoveOut: "Add it to a scene, or move it out of `public/clips/`.",
  arrangeScenes: "Choose a layout with as many tiles as the scene has clips.",
  copyFromTemplate: "Copy it from the template of `ace-weaver`.",
  copyTests: "Copy `tests/` from the template of `ace-weaver` into `remotion/`.",
  editSceneFile: "Edit the scene file, or run `ace-weaver scenes --force`.",
  exportImageAgain: "Export it again, or give it the extension of its real format.",
  exportOrRename: "Export it again, or rename it with its seconds after the fit.",
  extractLastFrame: "`ace-weaver render` makes it, and `ace-weaver extract-last-frame` makes it now.",
  fixJson: "Fix the JSON by hand.",
  fixNamedFile: "Fix the file named above first.",
  fixSceneJson: "Fix the JSON by hand, or run `ace-weaver scenes --force`.",
  fixTypeScript: "Fix the TypeScript the line names.",
  installForTypeCheck: "Run `npm ci --no-bin-links` in `remotion/` to run them now.",
  installPackages: "Run `npm ci --no-bin-links` in `remotion/`.",
  moveOut: "Move it out of `public/clips/`.",
  renameOrRunScenes: "Rename the clip, or run `ace-weaver scenes`, which offers the shot type to the list.",
  renameToPattern: "Rename the clip to <n>-<layout>-<anchor>-<fit>-<shot-types>.<ext>. `ace-weaver enumerate` prints the pattern.",
  renumber: "Renumber one of them by hand.",
  replaceSymlink: "Replace it with a copy of the file it points at.",
  runFix: "Run `ace-weaver fix`.",
  runFixToOffer: "Run `ace-weaver fix`, which offers it to its list.",
  runFps: "Run `ace-weaver fps <n>` or `ace-weaver fps auto`.",
  runNewForFolders: "Run `ace-weaver new <slug> --index=<n> --date=<YYYY-MM-DD>` in the parent folder, which adds what is missing.",
  runNewForFonts: "Run `ace-weaver new <slug> --index=<n> --date=<YYYY-MM-DD>` in the parent folder, which copies the fonts.",
  runNewForMonogram: "Run `ace-weaver new <slug> --index=<n> --date=<YYYY-MM-DD>` in the parent folder, which copies the monogram.",
  runScenes: "Run `ace-weaver scenes`.",
  runScenesOrFixPath: "Run `ace-weaver scenes --force`, or fix the path.",
  shortenOrSplit: "Shorten it, or split it into two deliverables.",
  split: "Split it into two deliverables.",
  widenScene: "Make the scene as long as the longest clip in it.",
  addKeys: (order) => `Add them by hand, in the order ${order.join(", ")}.`,
  deleteFpsKey: (file) => `Delete the key. \`ace-weaver fps\` sets the rate in \`${file}\`.`,
  edit: (file) => `Edit \`${file}\`.`,
  renderMedia: (kind, folder) => `Render the ${kind} into \`${folder}/\`, or fix the path.`,
  runTests: (command) => `Run \`${command}\` in \`remotion/\` to see them.`,
  setMedia: (key) => `Set \`${key}\` in the scene file to a file in \`public/\`.`,
  updateAceWeaver: (version) => `Update \`ace-weaver\` to ${version} or later.`,
});

// These are lines of the render log. The status word comes first and stays as
// it is, because `ace-weaver render status` looks for it.
export const INFO = Object.freeze({
  endStopped: `END ${RESULT.stoppedByFlag}`,
  noMemoryCaps: "START This system has no systemd, so the render has no memory caps.",
  stopFlag: "STOP The stop flag is set, so the render ends here.",
  batchDone: (name) => `OK   ${name} is rendered.`,
  batchSkipped: (name) => `SKIP ${name} is already rendered.`,
  batchesOutdated: (video, count) => `START Video ${video} changed since its last render, so ${counted(count, "old batch")} ${agreeing(count, "is")} rendered again.`,
  chromeMissing: (file) => `START ${missing(file)} Remotion uses its own headless Chrome.`,
  ended: (count) => `END ${RESULT.rendered(count)}`,
  passDone: (video, pass, file) => `OK   Video ${video} passed \`${pass}\`: \`${file}\`.`,
  previewDone: (video, file) => `PREVIEW Video ${video} is ready: \`${file}\`.`,
  shipped: (files) => `SHIP ${counted(files.length, "deliverable")} ${agreeing(files.length, "is")} ready: ${quoted(files)}.`,
});

// A problem says what is wrong with a place, such as `has no shot type`. The
// text that names the place comes first and adds the period, so a problem has
// neither a capital nor a period. Names ending in `Line` are full sentences of
// a list.
export const PROBLEM = Object.freeze({
  atPlaceLine: (place, problem) => `\`${place}\` ${sentence(problem)}`,

  // Clip Names
  noClipNumber: "doesn't start with a clip number, so run `ace-weaver enumerate` first",
  noLayoutToken: "has no layout token",
  noShotType: "has no shot type",
  notAClip: "isn't a video or an image",
  unusedClip: "is used by no scene file",
  badShotType: (word) => `has the shot type \`${word}\`, which no list holds and isn't lowercase letters only`,
  durationNotWhole: (format, written, example) => `is a still ${format} with \`${written}\` seconds, but a duration is a whole number from 1 up. Use \`${example}\`, for example`,
  durationOnPlaying: (what, written, example) => `is ${what}, so it plays its own length. Remove the \`${written}\`: \`${example}\``,
  noDuration: (format, example) => `is a still ${format}, but its name gives no duration. Add a whole number of seconds after the fit, such as \`${example}\``,
  noLastFrame: (file) => `has no \`${file}\``,
  unreadableImage: (format) => `isn't a readable ${format}`,
  repeatedNumber: (number, other) => `has the number ${number}, like \`${other}\``,
  sameCleanName: (clean, other) => `becomes \`${clean}\`, the same as \`${other}\``,
  unknownAnchor: (token) => `has \`${token ?? ""}\` where the anchor goes, which isn't one of the 25 anchor codes`,
  unknownFit: (token, fits) => `has \`${token ?? ""}\` where the fit goes, which isn't ${fits.map((fit) => `\`${fit}\``).join(" or ")}`,
  unknownLayout: (token) => `has the layout token \`${token}\`, which isn't a layout`,
  unknownShotTypeLine: (clip, value, what, hint) => `\`${clip}\` has \`${value}\`, which isn't ${what}.${hint}`,
  unlistedShotTypes: (shotTypes, sport) => `has the shot type ${quoted(shotTypes)}, which \`${sport}\` doesn't list`,

  // Project Folder and Its Files
  missing: "is missing",
  noAllowedValues: "is missing, so no clip name can be read",
  noProjectTests: "holds no `test_*.mjs` file, so the project's code is untested",
  noSceneFile: "has no scene file",
  packagesComeBack: "is missing, so the type check and the tests can't run, but `ace-weaver render` copies it in first",
  cantCompare: (file, reason) => `can't be compared with \`${file}\`: ${reason}`,
  compilerExited: (status) => `tsc ended with exit status ${status}`,
  nameDiffers: (before, file, after) => `is \`${before}\`, but \`${file}\` asks for \`${after}\``,
  projectTestsDidntRun: (status) => `has project tests that didn't run: exit status ${status}`,
  projectTestsFailed: (failed, total) => `has ${failed} failed of ${counted(total, "project test")}`,
  typeError: (line) => `fails the type check: ${line}`,
  unreadable: (reason) => `can't be read: ${reason}`,

  // `project.json`
  noStamp: "has no `ace_weaver` version stamp, so an older `ace-weaver` made the project",
  keysMissing: (keys) => `has no ${quoted(keys)}`,
  newerStamp: (updated, running) => `was last brought up to date by \`ace-weaver\` ${updated}, newer than the running ${running}`,
  unlistedPart: (kind, value) => `has the ${kind} \`${value}\`, which no list holds`,

  // Each rule of `project.json` is a full sentence, and the same rule appears
  // inside a finding.
  badDateLine: (value) => mustBe("date", "a real day as YYYY-MM-DD", value),
  badExtraShotTypesLine: (value) => mustBe("extra_shot_types", "a list", value),
  badFpsLine: (lowest, value) => mustBe("fps", `a whole number of ${lowest} or more`, value),
  badIndexLine: (value) => mustBe("index", "a whole number from 1", value),
  badSignOffTextLine: (value) => mustBe("sign_off_text", "text that isn't empty", value),
  notKebabLine: (key, value) => mustBe(key, "lowercase kebab-case", value),
  wrong: (line) => `is wrong: ${line}`,

  // A scene file is checked against its schema, and each problem follows the
  // path to the bad value.
  above: (value, limit) => `is ${value}, above ${limit}`,
  below: (value, limit) => `is ${value}, below ${limit}`,
  noKey: (key) => `has no \`${key}\` key`,
  noMatch: (value, pattern) => `is ${value}, which doesn't match \`${pattern}\``,
  notOneOf: (value, allowed) => `is ${value}, not one of ${allowed.join(", ")}`,
  tooFewItems: (count, limit) => `has ${counted(count, "item")}, fewer than ${limit}`,
  tooManyItems: (count, limit) => `has ${counted(count, "item")}, more than ${limit}`,
  unknownKey: (key) => `has the unknown key \`${key}\``,
  wrongType: (actual, types) => `is ${actual}, not ${types.join(" or ")}`,
  wrongValue: (at, problem) => `has a wrong value: \`${at}\` ${problem}`,

  // Scene Files
  compIdCase: (name) => `has the \`comp_id\` \`${name}\`, which isn't PascalCase`,
  compIdRepeated: (name) => `has the \`comp_id\` \`${name}\`, like another scene file`,
  fpsInSceneFile: (file) => `has an \`fps\` key, but \`${file}\` holds the frame rate`,
  groupLine: (clips, problem) => `The group ${quoted(clips)} ${sentence(problem)}`,
  nearCeiling: (seconds, left, ceiling) => `lasts ${seconds} s, within ${left} s of the ${ceiling} s ceiling`,
  noMedia: (kind) => `has no ${kind}. A final render needs one, and \`ace-weaver preview\` renders without`,
  overCeiling: (seconds, ceiling) => `lasts ${seconds} s, over the ${ceiling} s ceiling`,
  sceneTooShort: (scene, frames, clip, clipFrames) => `has ${counted(frames, "frame")} in scene ${scene}, shorter than \`${clip}\` at ${clipFrames}`,
  tooManyFullTiles: (count) => `has ${counted(count, "clip")} that ask for the one full-width tile`,
  tooManyOtherTiles: (count) => `has ${counted(count, "clip")} that ask for the two other tiles`,

  // Why a Batch or a Pass Failed
  noLoudnessReport: "loudnorm gave no measurement",
  noOutput: "it wrote no file",
  batchesMissing: (count, example) => `${counted(count, "batch")} ${agreeing(count, "is")} missing, such as \`${example}\``,
  exitStatus: (status) => `exit status ${status}`,
  failedAfterRetries: (retries) => `it failed after ${counted(retries, "retry")}`,
  filesMissing: (files) => `${quoted(files)} ${agreeing(files.length, "is")} missing`,
  overTime: (seconds) => `it took over ${seconds} s`,

  // These messages say why a render can't start, and what it does without a
  // file.
  clipMissing: "is missing, and a scene names it",
  hasPlaceholder: (scene) => `has a tile in scene ${scene} that only repeats a clip to fill the layout, so a final render refuses it`,
  monogramLeftOut: "leaves the monogram out of the sign-off",
  defaultSignOffFont: "draws the sign-off in the browser's default font",
  fontLeftOut: "leaves it out of the title's reroll pool",
  playsSilence: "plays silence",
  showsBlack: "shows black under the tiles",
  symlink: "is a symlink, but Remotion needs a real file",
  cantMeasure: (reason) => `can't be measured: ${reason}`,
  missingWithFallback: (fallback) => `is missing, so the render ${fallback}`,
});

export const WARNING = Object.freeze({
  // A warning goes to two places: the terminal and the render log.
  logged: (text) => `WARN ${text}`,
  shown: (text) => `Warning: ${text}`,

  checkMoved: "`ace-weaver render check` is now `ace-weaver render check`, and the old name goes in a later version.",
  addedByDefault: (value, what, hint) => `\`${value}\` isn't ${what}, and no keyboard is attached to ask, so it was added by default.${hint} Remove it from \`settings.json\` if it is wrong.`,
  batchGaveUp: (name, first, last, retries) => `${name}, frames ${first} to ${last}, failed after ${counted(retries, "retry")}.`,
  fallback: (file, fallback = "uses its fallback") => `\`${file}\` is missing, so the render ${fallback}.`,
  fromFinding: (place, problem) => `\`${place}\` ${sentence(problem)}`,
  lowDisk: (free, needed, folder) => `The disk that holds \`${folder}\` has ${gigabytes(free)} free, and one batch can need ${gigabytes(needed)} there. A batch fails when the disk is full.`,
  notFinished: (video, pass, reason) => `Video ${video} isn't finished, because \`${pass}\` failed: ${sentence(reason)}`,
  smallBatch: (name, bytes) => `${name} is under ${counted(bytes, "byte")} per frame, so check it for black tiles.`,
  wipRootByDefault: (index, root) => `No keyboard is attached, so the project goes in WIP root ${index}: \`${root}\`.`,
  settingsMissing: (file, keys, example) => `\`${file}\` lacks ${quoted(keys)}, so the values of \`${example}\` are used.`,
});
