// This file holds every text a person reads that has no level: questions,
// results, and short guides. Messages with a level are in `log_strings.mjs`.
//
// A full sentence takes sentence case and a period. A phrase that isn't a
// sentence takes Title Case and no period. Commands, paths, and names keep
// their own case.

import { agreeing, capitalize, counted, quoted, sentence, titleCase, uncapitalize } from "./helpers/text.mjs";

const DRY_RUN = "This was a dry run, so nothing was changed.";
const listOrNone = (values) => (values.length > 0 ? values.join(", ") : "None Yet");

// Line That Shows Where Text to Copy Starts or Stops
const marker = (label) => `========== ${label} `.padEnd(78, "=");

const renamed = (dryRun) => (dryRun ? "Would rename" : "Renamed");

// One Line of a List of Actions: A Label in a Fixed Column, Then the Value
const row = (label, value) => `${label.padEnd(13)} ${value}`;

const wrote = (dryRun) => (dryRun ? "Would write" : "Wrote");

// Each name is the subject of "`<path>` doesn't exist".
export const FOLDER = Object.freeze({
  clips: "The clips folder",
  font: "The fonts folder of `ace-weaver`",
  project: "The project folder",
  root: "The root folder",
  source: "The Remotion source folder",
  template: "The template folder",
});

export const GUIDE = Object.freeze({
  arrangeScenes: (prompt) => [
    "",
    "Next, arrange the scenes. They are in clip order, so the file works, but it",
    "isn't a good video yet. Edit it by hand, or let Claude or ChatGPT do it:",
    "",
    "  1. Copy everything between the START line and the END line below. It begins",
    `     with "${prompt.split("\n")[0].split(" ").slice(0, 4).join(" ")}" and ends with the last "${prompt.trimEnd().at(-1)}".`,
    "  2. Paste it into the chat, and answer its questions.",
    "  3. Save each file it returns in `public/scenes/`, under the name it gives.",
    "  4. Set `background` and `bed` in each file, such as `audio/bed.wav`.",
    "  5. Run `ace-weaver retime`, `ace-weaver fix`, `ace-weaver compositions`, and `ace-weaver check`.",
    "  6. Run `ace-weaver preview` to see the result.",
    "",
    marker("START: COPY FROM THE NEXT LINE"),
    prompt.trimEnd(),
    marker("END: STOP AT THE LINE ABOVE"),
    "",
  ].join("\n"),
  labels: ({ known, sport, tokens }) => [
    "Label each clip by renaming it to:",
    "  <n>-<layout>-<anchor>-<fit>-<shot-types>.<ext>",
    `  Layout      ${tokens.join(", ")}`,
    "  Anchor      One of the 25 codes, such as mc, uc, or lc. mc is the middle.",
    "  Fit         fill crops the clip to fill its tile; whole keeps the clip's shape.",
    "  Shot Types  One or more, joined by hyphens. The first is the primary one.",
    `              A new word is offered to the list. Known Shot Types${sport ? ` for ${sport}` : ""}:`,
    `              ${known.join(", ")}`,
    "Example: 1-3ah-mc-fill-serve.mp4",
  ].join("\n"),
  slug: ({ example, sports, venues, sessionTypes }) => [
    `A slug is <sport>-<venue>-<session-type>${example ? `, such as ${example}` : ""}.`,
    `  Sports:        ${listOrNone(sports)}`,
    `  Venues:        ${listOrNone(venues)}`,
    `  Session Types: ${listOrNone(sessionTypes)}`,
    "For a sport, venue, or session type no list holds, add --sport=<sport>, --venue=<venue>, or --session-type=<type>.",
  ].join("\n"),
});

// Cells of the table `ace-weaver fix` prints when it brings an older project up
// to date.
export const MIGRATION = Object.freeze({
  newTiles: 'Full Clip Names, Each Tile With a "fit"',
  noFits: "No `tile_fits` List",
  oldTiles: "Short Clip Names, or a Tile Without a Fit",
});

export const QUESTION = Object.freeze({
  configMenu: "a) Add a WIP Root\nd) Delete a WIP Root\ns) Set the Default WIP Root\no) Order a List\nq) Quit\na/d/s/o/q> ",
  folderToAdd: "Folder to Add> ",
  listAction: "move <n|name> <to>, sort, or order <name>...> ",
  numberToDelete: "Number to Delete> ",
  numberToMakeDefault: "Number to Make the Default> ",
  stopTheRender: "Stop the render? [Y/n] ",
  whichList: "Which List (wip-roots, sports, venues, session-types)> ",
  addToList: (value, what, hint, file) => `\`${value}\` isn't ${what}.${hint} Add \`${value}\` to \`${file}\`? [Y/n] `,
  aKnown: (kind) => `a known ${kind}`,
  aShotType: (sport, clip) => `a known ${sport} shot type${clip ? ` (clip \`${clip}\`)` : ""}`,
  chooseValue: (plural, lines, kind) => `Known ${titleCase(plural)}:\n${lines}\nWhich ${kind}? [0] `,
  chooseWipRoot: (lines, fallback) => `WIP Roots:\n${lines}\nWhich WIP root holds the project? [${fallback}] `,
  deleteOldDeliverables: (names) => `Delete ${counted(names.length, "old deliverable file")}: ${quoted(names)}? [y/N] `,
  deletePackages: (what) => `Delete ${what}? \`npm ci --no-bin-links\` in \`remotion/\` brings it back. [y/N] `,
  didYouMean: (near) => ` Did you mean \`${near}\`?`,
  fixAll: (count) => `Fix all ${count}? [y/N] `,
  newValue: (kind) => `New ${titleCase(kind)}> `,
  typeANewValue: (number, kind) => `  ${number}) Type a New ${titleCase(kind)}`,
});

export const RESULT = Object.freeze({
  dryRun: DRY_RUN,
  dryRunRename: `${DRY_RUN} Run without \`--dry-run\` to rename.\n`,
  dryRunNew: (folder) => `${DRY_RUN} Run without \`--dry-run\` to create \`${folder}\`.\n`,
  dryRunScenes: (count, seconds) => `${DRY_RUN} The scene file would hold ${counted(count, "body scene")}, ${seconds} s.\n`,

  // `ace-weaver background` and `ace-weaver bed`
  backgroundDone: (output) => `Wrote \`${output}\`.`,
  backgroundPlan: (sketch, seconds, fps, output) => `Rendering \`${sketch}\` for ${seconds} s at ${fps} fps into \`${output}\`.`,
  bedCopied: (output) => `Wrote \`${output}\`, copied as rendered, with no fold and no checks.`,
  bedDone: (output, listen) => `Wrote \`${output}\`. Play \`${listen}\` once: three loops, 90 s, so every join is heard.`,
  bedJoin: (join, percent, limit) => `Join: a step of ${join}, inside the bed's ${percent}th-percentile step of ${limit}.`,
  bedLength: (samples, seconds, rate) => `Length: ${counted(samples, "sample")}, ${seconds} s at ${rate} Hz.`,
  bedPlan: (recipe, work, output) => `Rendering \`${recipe}\` in \`${work}\`, folded into \`${output}\`.`,
  frameCount: (count) => `The sketch wrote ${counted(count, "frame")}.`,

  // `ace-weaver check`
  noProblems: "No problems were found.",
  findingCount: (errors, conventions, warnings) => `Found ${counted(errors, "error")}, ${counted(conventions, "broken convention")}, and ${counted(warnings, "warning")}.`,
  findingFix: (fix) => `    → ${fix}`,
  findingGroup: (count, noun, predicate) => `  ${counted(count, noun)} ${predicate}:`,
  findingHeading: (level) => ({ error: "Errors:", convention: "Broken conventions:", warning: "Warnings:" })[level],
  findingLine: (place, problem) => `  \`${place}\` ${sentence(problem)}`,
  findingPlace: (place) => `    \`${place}\``,

  // `ace-weaver clean`
  packagesKept: "Kept the packages.",
  packages: (folder, size) => `\`${folder}/\` (${size} MB)`,
  packagesDeleted: (what) => `Deleted ${what}. Run \`npm ci --no-bin-links\` in \`remotion/\` to render again.`,
  packagesGone: (folder) => `\`${folder}/\` is already gone.`,
  wouldDelete: (what) => `Would delete ${what}.`,

  // `ace-weaver config`
  emptyList: "  The list is empty.",
  isDefault: "Default",
  noKeyboardForWizard: "No keyboard is attached. Use `ace-weaver config wip-roots add <folder>`, `delete <n>`, or `default <n>` instead.\n",
  notPluggedIn: "Not Plugged In",
  noWipRootSet: "  No WIP root is set.",
  sorted: "Sorted the list A to Z.",
  addedWipRoot: (index, root) => `Added WIP root ${index}: \`${root}\`.`,
  chooseALetter: (answer) => `Choose a, d, s, o, or q, not \`${answer}\`.\n\n`,
  chooseAList: (answer) => `Choose \`wip-roots\`, \`sports\`, \`venues\`, or \`session-types\`, not \`${answer}\`.\n\n`,
  deletedWipRoot: (index, root) => `Deleted WIP root ${index}: \`${root}\`.`,
  listed: (index, value, notes) => `  ${index}) ${value}${notes.length > 0 ? `  (${notes.join(", ")})` : ""}`,
  madeDefault: (index, root) => `Made WIP root ${index} the default: \`${root}\`.`,
  moved: (name, to) => `Moved \`${name}\` to number ${to}.`,
  putFirst: (names) => `Put ${quoted(names)} first.`,
  savedMonogram: (file) => `Saved the logo as \`${file}\`.`,
  copiedPackages: (folder) => `Copied the packages into \`${folder}\`.`,
  wouldCopyPackages: (folder) => `Would copy the packages into \`${folder}\`, downloading them once if the shared folder lacks them.`,
  downloadingPackages: (folder) => `Downloading the packages once into \`${folder}\`. This takes about a minute.`,
  monogramUsed: "Every new project's sign-off uses it.",
  wipRoots: (lines) => `WIP Roots:\n${lines}\n\n`,
  wouldHave: (done) => `Would have ${uncapitalize(done)}`,

  // `ace-weaver enumerate`
  noVideo: "No video is in `public/clips/`.\n",
  noClipToNumber: "No video or image is in `public/clips/`. Put the clips there first.\n",
  enumerateKept: (name) => row("Kept", name),
  enumerateRenamed: (dryRun, from, to) => row(dryRun ? "Would Rename" : "Renamed", `${from} -> ${to}`),
  enumerateSkipped: (name) => row("Skipped", `${name} (Not a Listed Video or Image Type)`),

  // `ace-weaver fix` and `ace-weaver rename`
  nothingChanged: "Nothing was changed.",
  fixed: (count) => `Fixed ${counted(count, "discrepancy")}.`,
  foundDiscrepancies: (count, file) => `Found ${counted(count, "discrepancy")} between \`${file}\` and the project:`,
  nextFolder: (folder) => `Next: Run \`cd ../${folder}\`.`,
  sharedTarget: (names, target) => `${quoted(names)} -> \`${target}\``,
  noDiscrepancies: (file) => `The project has no discrepancies with \`${file}\`.`,

  // `ace-weaver new`
  chooseANumber: (last, answer) => `Choose a number from 0 to ${last}, not \`${answer}\`.`,
  nextExport: "Next: Export the clips into `public/clips/`.\n",
  nextRenderDemo: (frames, project) => `Next: Render the whole demo, ${counted(frames, "frame")}, with \`ace-weaver render\` inside \`${project}\`. \`ace-weaver preview\` shows its 2h, 2v, 3a, 3b, and 4 scenes first.\n`,
  notKebab: (kind, value) => `The ${kind} must be lowercase kebab-case, not \`${value}\`.`,
  projectReady: (reused, folder, next) => `${reused ? "Reused" : "Created"} \`${folder}\`.\n${next}`,
  stepCreated: (dryRun, target) => row(dryRun ? "Would Create" : "Created", target),
  stepFilled: (dryRun, target) => row(dryRun ? "Would Fill" : "Filled", `${target} (Only the Missing Template Files)`),
  stepMonogram: (dryRun, target) => row(dryRun ? "Would Copy" : "Copied", `monogram -> ${target}`),
  stepFonts: (dryRun, target) => row(dryRun ? "Would Copy" : "Copied", `fonts -> ${target} (Existing Files Kept)`),
  stepKept: (dryRun, target) => row(dryRun ? "Would Keep" : "Kept", target),
  stepSkills: (dryRun, target) => row(dryRun ? "Would Copy" : "Copied", `Skills -> ${target} (Existing Files Kept)`),
  stepTemplate: (dryRun, target) => row(dryRun ? "Would Copy" : "Copied", `template -> ${target} (Without node_modules/)`),
  stepWritten: (dryRun, target) => row(dryRun ? "Would Write" : "Wrote", target),
  wouldUseWipRoot: (index, root) => `Would use WIP root ${index}: \`${root}\`.`,

  // `ace-weaver render` and `ace-weaver preview`
  measured: "Measured every clip again. The scene files were up to date.",
  noSystemd: "This system has no systemd, so `ace-weaver render` runs in its terminal.",
  notStarted: "The render wasn't started.",
  selfTestPassed: "The finish self-test passed, so stitch, normalize, and declick work.",
  stoppedByFlag: "The render was stopped by the stop flag.",
  watchIt: "Watch it with `ace-weaver render status`.",
  wouldRenderHere: "Would render in this terminal, without memory caps.",
  batchName: (video, file) => `Video ${video} \`${file}\``,
  fullOutput: (file) => `Full Output: \`${file}\``,
  measuredAndUpdated: (files) => `Measured every clip again and updated ${quoted(files)}.`,
  previewSummary: (scenes, deliverables, frames) => `The preview holds ${counted(scenes, "scene")} of ${counted(deliverables, "deliverable")}, ${counted(frames, "frame")}, without the title and the sign-off.`,
  problemsFrom: (file) => `Problems From \`${file}\`:`,
  rendered: (count) => `The render finished with ${counted(count, "warning")}.`,
  renderSummary: (deliverables, batches, frames, tries, videos = null) => `The render makes ${videos === null ? counted(deliverables, "deliverable") : `only ${videos.length === 1 ? "Video" : "Videos"} ${videos.join(", ")}`} from ${counted(batches, "batch")} of up to ${counted(frames, "frame")}, with ${counted(tries, "try")} each.`,
  startedUnit: (unit) => `Started the unit \`${unit}\`.`,
  stoppedAfterBatch: (unit) => `Stopped \`${unit}\` after its current batch.`,
  stoppedAtOnce: (unit) => `Stopped \`${unit}\` at once. Its unfinished batch renders again next time.`,
  stoppedByForce: (unit, seconds) => `Stopped \`${unit}\` by force after ${seconds} s.`,
  tryProgress: (number, done, total) => `try ${number} has ${done} of ${counted(total, "batch")}`,
  terminalRunning: (pid) => `The render runs in a terminal, as process ${pid}.`,
  terminalStops: (pid) => `The render in the terminal, process ${pid}, stops after its current batch. To stop it at once, press Ctrl+C there.`,
  unitNotRunning: (unit) => `\`${unit}\` isn't running.`,
  unitRunning: (unit) => `\`${unit}\` is running.`,
  videoProgress: (video, tries, finished, passes) => `Video ${video}: ${capitalize(tries.join(", "))}; ${finished} of ${counted(passes, "file")} ${agreeing(finished, "is")} finished.`,
  wouldPrepare: (preview) => (preview
    ? "Would measure every clip again, write the compositions, and extract every `-last.png`."
    : "Would measure every clip again, write the compositions, extract every `-last.png`, and test the finish step."),
  wouldStartUnit: (unit) => `Would start the unit \`${unit}\`.`,

  // `ace-weaver starters`
  startersNone: "No scene file names a bed or a background, so no recipe was copied.",
  starterCopied: (dryRun, from, to) => `${dryRun ? "Would copy" : "Copied"} \`${from}\` to \`${to}\`.`,
  starterSame: (to) => `Skipped \`${to}\`, which already holds the same recipe.`,
  startersCommit: (root) => `The Skills changed. Commit the new starters in \`${root}\`.`,
  startersSkipped: (root) => `Copied no recipe, because \`${root}\` isn't a Git checkout \`ace-weaver\` can write to, such as an npm install.`,

  // Files Written, Renamed, and Deleted
  createdSettings: (dryRun, file, example) => (dryRun ? `\`${file}\` is missing, so \`${example}\` is read instead.\n` : `Created \`${file}\` as a copy of \`${example}\`. Put your own folders, venues, and session types in it.\n`),
  framesAlreadyRight: "Every scene file's frame numbers were already right.\n",
  deletedThinFile: (name) => `Deleted \`remotion/src/${name}\`.\n`,
  fpsSet: (dryRun, before, after, file) => `${dryRun ? "Would change" : "Changed"} \`fps\` from ${before} to ${after} in \`${file}\`.\n`,
  fpsUnchanged: (fps, file) => `\`fps\` is already ${fps} in \`${file}\`.\n`,
  keptThinFile: (name) => `Kept \`remotion/src/${name}\`, an older deliverable file that nothing reads now.\n`,
  lastFrame: (dryRun, png, clip) => `${wrote(dryRun)} \`clips/${png}\` from \`${clip}\`.\n`,
  listedDeliverable: (dryRun, name, scenePath) => `${dryRun ? "Would list" : "Listed"} \`${name}\` for \`${scenePath}\` in \`remotion/src/deliverables.json\`.\n`,
  renamedClip: (dryRun, from, to) => `${renamed(dryRun)} \`${from}\` to \`${to}\`.\n`,
  rootFile: (dryRun) => `${dryRun ? "Would copy" : "Copied"} \`remotion/src/Root.tsx\` from the template.\n`,
  updatedSceneFile: (dryRun, file) => `${dryRun ? "Would update" : "Updated"} \`${file}\`.\n`,
  wroteScenes: (file, count, seconds) => `Wrote \`${file}\` with ${counted(count, "body scene")}, ${seconds} s.\n`,

  // Known Lists
  addedToList: (value, file) => `Added \`${value}\` to \`${file}\`.`,
  alreadyInList: (value, file) => `\`${value}\` was already in \`${file}\`.`,
  keptForUnlistedSport: (value, file, sport) => `Kept \`${value}\` for this project only, in \`${file}\`, because \`settings.json\` doesn't list \`${sport}\`.`,
  keptInProject: (value, file) => `Kept \`${value}\` for this project only, in \`${file}\`.`,
  keptOutOfList: (value, file) => `Kept \`${value}\` out of \`${file}\`. The project still uses it.`,
  wouldKeepInProject: (value, file) => `Would keep \`${value}\` for this project only, in \`${file}\`.`,
  wouldOffer: (value, file) => `Would offer \`${value}\` to \`${file}\`.`,
});
