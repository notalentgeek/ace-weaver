# `ace-weaver`

`ace-weaver` is a Node.js command-line tool that sets up and renders short racket-sport videos. It turns a folder of clips, a background, and a music bed into finished vertical videos for TikTok, Reels, and Shorts, drawn with [Remotion](https://www.remotion.dev/).

- **What `ace-weaver` Does** — It creates the project folder, numbers and measures the clips, builds the scene file, renders in batches that can be resumed, and evens out the loudness.
- **What Stays With You** — Cutting and labeling the clips, making the background and the bed, and deciding the order of the scenes.

## Versions

**`ace-weaver` follows [Semantic Versioning](https://semver.org/).** The version is written in `package.json` only, and `ace-weaver new` copies it into each project's `project.json`.

| Change                                                         | After 1.0.0          | While 0.y.z          |
| -------------------------------------------------------------- | -------------------- | -------------------- |
| Breaking: an existing project, name, or command needs a change | Major, 1.4.2 → 2.0.0 | Minor, 0.2.0 → 0.3.0 |
| A new feature that doesn't break anything                      | Minor, 1.4.2 → 1.5.0 | Patch, 0.2.0 → 0.2.1 |
| A bug fix only                                                 | Patch, 1.4.2 → 1.4.3 | Patch, 0.2.0 → 0.2.1 |

This is a fixed table — don't add rows.

- **What Counts as Breaking** — A clip name, a scene file, a `project.json`, a command, or a flag that worked before stops working without a change by hand or by `ace-weaver fix`.
- **Why 0.y.z Still** — Semantic Versioning promises nothing before 1.0.0. 1.0.0 is for when the clip-name grammar, the scene schema, and the commands have shipped several projects without a breaking change.
- **`ace-weaver version` Prints It** — `ace-weaver --version` does the same.
- **0.2.0 Was Breaking** — Clip names gained the mandatory anchor and fit, and the scene file the required `fit` key. Up to 0.3.0, `ace-weaver fix` brought a 0.1.0 project up to date.
- **0.2.1 Added Image Clips** — A still or animated GIF, PNG, or WebP, and a still JPEG, can be a clip. A 0.2.0 project renders as before, so the change isn't breaking.
- **0.3.0 Was Breaking** — `ace-weaver check` became `ace-weaver render check`, and it exits 1 only when the render can't run. A broken convention, a type error, or a failing project test exited 1 before and is a warning now.
- **0.4.0 Was Breaking** — `ace-weaver starters` is gone. `/wrap-video` copies a finished project's recipes into the untracked `starter/` folder instead of into the Skills, so every Skill folder holds only its `SKILL.md`. `ace-weaver fix` no longer brings a 0.1.0 project up to date, `ace-weaver compositions` no longer offers to delete its old deliverable files, and the old name `ace-weaver check` is gone.

## Requirements

- **Node.js 22 or Later**
- **Linux** — `ace-weaver` is developed and tested on Ubuntu only. It isn't tested on macOS or Windows yet. The code has paths for both, such as the settings folder, but a render there runs without a memory limit, and on Windows it may not run at all.
- **About 600 MB per Project, and 600 MB Once** — For the packages of Remotion. The first project downloads them into `~/.cache/ace-weaver/`, and every project copies them from there. `ace-weaver clean` deletes a project's copy after delivery.
- **Google Chrome** — Optional. Without it, Remotion downloads its own headless Chrome.
- **Processing and `xvfb-run`** — Only for `ace-weaver background`, which runs a sketch headless with `processing cli`.
- **Docker** — Only for `ace-weaver bed`, which renders a SuperCollider recipe in the `ace-weaver-supercollider` image it builds on first use.

## Getting Started

The steps below make a demo video, which needs no footage. Clone this repository first, and run the first step in its folder.

1. Make `ace-weaver` a command, as "Running `ace-weaver` by Name" below explains:

   ```bash
   mkdir -p ~/.local/bin && ln -s "$PWD/ace_weaver.mjs" ~/.local/bin/ace-weaver
   ```

   When the terminal answers `command not found` in the next step, log out and in again, so `~/.local/bin/` joins `PATH`.

2. Create a demo project in a folder that exists, such as `~/Videos`. The first project downloads Remotion and FFmpeg once, which takes about a minute:

   ```bash
   ace-weaver new tennis-north-court-group-session --demo --root="$HOME/Videos"
   ```

3. Go into the new project folder and render one copy of every part. Without `--tries=1`, `ace-weaver` also keeps two spare copies:

   ```bash
   cd ~/Videos/*-tennis-north-court-group-session
   ```

   ```bash
   ace-weaver render --tries=1
   ```

4. Check the progress with `ace-weaver render status`. The video to publish is the file in `render/` that ends in `_declicked.mp4`.

For your own videos, open `~/.config/ace-weaver/settings.json`, which the first run creates, and set `sign_off_text`, `venues`, and `wip_roots`, the folders your projects go in. Save your logo with `ace-weaver config monogram <file>`. Then follow "The Pipeline" below. `ace-weaver help` prints every command and option.

## License

`ace-weaver` is under the [MIT license](LICENSE). The parts it works with keep their own licenses:

- **Remotion Isn't Open Source** — npm downloads it, and it isn't part of this repository. Its [license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md) is free for individuals, for companies with up to 3 employees, and for non-profits. A larger company needs a paid company license. The MIT license of `ace-weaver` doesn't change that, so read Remotion's terms before using `ace-weaver` at work.
- **FFmpeg Comes Through `ffmpeg-static`** — npm downloads that package too, and it is under GPL-3.0-or-later.
- **The Fonts** — Each has its own license. See "Fonts" below.

## What This Folder Holds

The code has four layers, and each layer calls only the next: `ace_weaver.mjs` → `commands/` → `controllers/` → `core/` and `adapters/`. Every layer may also call `helpers/`. `tests/test_import_rule.mjs` fails when a file breaks the order.

- **`.claude/skills/`** — The Claude Code Skills for making a video with `ace-weaver`. `ace-weaver new` copies them into every project. See "The Skills" below.
- **`ace_weaver.mjs`** — The entry point. It picks the route for a command. The file's header is the text `ace-weaver help` prints, and a test fails when the header's `Usage:` block and the parser disagree on a command or a flag.
- **`commands/`** — The routes, one file per command. A route checks the options, calls a controller, and prints the result.
- **`controllers/`** — The steps of each command, in order. A controller reads through an adapter, asks the core, and acts through an adapter.
  - **`render.mjs` and `preview.mjs`** — What each of the two commands makes: its batches, its summary, and its finish step.
  - **`render_launch.mjs`** — How both start safely: the checks, the lock, the systemd unit, and the stop question.
  - **`render_batches.mjs`** — How batches are rendered: the skips, the retries, and the render log.
- **`core/`** — The decisions. Plain values in, plain values out, and never a file or a program.
- **`adapters/`** — Everything outside `ace-weaver`: files, FFmpeg, Remotion, systemd, Processing, SuperCollider, Docker, the terminal, and `settings.json`.
  - **`adapters/program.mjs`** — The only file that starts a program, always with a time limit.
  - **`adapters/data/`** — One file per list in `data/`, which reads, checks, and writes it.
  - **`adapters/project/`** — One file per kind of file in a video project, which reads, checks, and writes it.
- **`helpers/`** — Stateless functions that would work unchanged in an unrelated project, such as sorting a list. A helper imports nothing of `ace-weaver`, only other helpers.
  - **`plural_words.json`** — The dictionary of English plurals the messages use: irregular nouns such as `batch` → `batches`, the verbs such as `is` → `are`, and `it` → `them`. A noun not in it takes an `s`.
  - **`date.mjs`, `file_name.mjs`, `list.mjs`, `object.mjs`, `text.mjs`, and `version.mjs`** — Small functions, one file per subject.
  - **`markdown_table.mjs`** — Draws every Markdown table.
  - **`sort_orders.mjs`** — The two sort orders.
- **`data/`** — Every file the code reads that isn't code.
  - **`fonts/`** — The ten title fonts and Space Grotesk, one folder per family, each with its license. `ace-weaver new` copies them into every project.
  - **`supercollider-image/Dockerfile`** — The recipe of the Docker image `ace-weaver bed` renders a recipe in.
  - **`project_files.json`** — What each project file is for, and what `ace-weaver render` does without it. Documentation only: no code reads the file.
  - **`scene-prompt.txt`** — The prompt `ace-weaver scenes` prints for a chat. Each `{{NAME}}` is a blank that `core/scene_prompt.mjs` fills.
  - **`scene_schema.json`** — The JSON Schema of the scene file, matching "Every Key" below, plus one tile-count rule per layout. `tests/core/test_schema.mjs` checks the example and both README examples against it, with a validator for only the keywords the schema uses.
  - **`svg/monogram.svg.example`** — A plain square, the logo `ace-weaver new` copies when you haven't saved your own. See "Your Logo" below.
- **Beside `ace_weaver.mjs`** — Files every layer may import, because importing one opens nothing.
  - **`errors.mjs`** — The two kinds of error.
  - **`log_strings.mjs`** — Every message with a level: errors, warnings, the lines of the render log, and the findings of `ace-weaver render check`. The file's header lists the patterns a message follows.
  - **`project_paths.mjs`** — The names and places inside a video project.
  - **`strings.mjs`** — Every other text a person reads: questions, results, and short guides.
  - **`values.mjs`** — The fixed numbers, such as the 30 fps floor and the 180 s ceiling. See "Values Files" below.
- **`check_lists.mjs`** — Checks the real data files, which the tests never read, and compares each test fixture with the real file it copies.
- **`package.json`** — The Node.js version, the `ace-weaver` command, and the scripts `npm run setup`, which installs the template's packages for the tests, `npm test`, and `npm run check`. `ace-weaver` itself needs no package.
- **`README.md`** — This documentation.
- **`scenes.json.example`** — A complete, render-ready scene file. See "The Example File" below.
- **`skeleton/`** — `skeleton.scd` and `skeleton.pde`, the structure every bed recipe and every background sketch has. The two drafting Skills read them.
- **`starter/`** — Each finished project's recipes, copied by `/wrap-video`. Git ignores the folder, so it exists only on the machine that made the videos. See "The Skills" below.
- **`settings.json.example`** — The public copy of the settings, with every key and a neutral value.
- **`tests/`** — One suite per code file, at the same path. Run them all with `npm test` in this folder, after `npm run setup`. The invented values and the other files only the tests use are in `tests/test-helpers/`, and the suites of `helpers/` are in `tests/helpers/`. A suite is a file whose name starts with `test_`.
- **`templates/remotion/`** — The Remotion project `ace-weaver new` copies into every video project, the Kit included. Its `src/kit_values.json` holds the Kit's spec values, see "Values Files" below. Its `src/clip_extensions.json` lists the file extensions of a video clip and of an image clip, matched without regard to capitals, see "Video Files" below. Its `src/deliverables.json` is the example list `Root.tsx` reads, which `ace-weaver compositions` rewrites in each project.
- **`templates/remotion/tests/`** — The Kit tests, with their values in `test-helpers/fixture_values.mjs`, their data files in `test-helpers/kit-fixtures/`, and the Kit loader in `test-helpers/load_kit.mjs`. `ace-weaver new` copies the folder into every project, and `ace-weaver render check` runs it there. The tests live in the template rather than under `tests/`, because a copy under `tests/` couldn't travel with a project. `node check_lists.mjs` checks that each fixture still equals its real file.

## Where New Code Goes

Answer the questions from top to bottom, and stop at the first yes.

| Step | Question About the New Code                                                                     | Yes Means                                        |
| ---- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1    | Does it do more than one of the jobs below?                                                     | Split it, then ask again for each piece          |
| 2    | Is it a test?                                                                                   | `tests/`, at the same path as the code it tests  |
| 3    | Is it a file that isn't code, such as JSON, a font, or an image?                                | `data/`, with a reader in `adapters/data/`       |
| 4    | Is it a fixed number or setting?                                                                | `values.mjs`                                     |
| 5    | Is it a text a person reads?                                                                    | `log_strings.mjs` with a level, or `strings.mjs` |
| 6    | Does it use one outside thing directly, or know how that thing works, such as FFmpeg's options? | `adapters/`                                      |
| 7    | Is it stateless, and would it work in an unrelated project without a change?                    | `helpers/`                                       |
| 8    | Could the result be worked out on paper, using only the input?                                  | `core/`                                          |
| 9    | Does it run several steps in order?                                                             | `controllers/`                                   |
| 10   | Does it check the options of one command, or print its result?                                  | `commands/`                                      |

- **Which File** — The file whose name already covers the subject. Without one, create a file named for the subject, together with its test.
- **Every Answer Is No** — Settle the place before writing the code.

## Running `ace-weaver` by Name

**`ace-weaver` runs by name from any folder through one link in `~/.local/bin/`.** `ace_weaver.mjs` starts with `#!/usr/bin/env node` and is executable, so the link runs it directly.

- **Set Up Once per Machine** — Run this in the folder of `ace-weaver`:

  ```bash
  ln -s "$PWD/ace_weaver.mjs" ~/.local/bin/ace-weaver
  ```

- **`~/.local/bin/` Must Be on `PATH`** — Ubuntu's default `~/.profile` adds the folder when it exists, at the next login. Check with `command -v ace-weaver`.
- **`ace-weaver` Still Finds Its Own Files** — Node follows the link back to the real `ace_weaver.mjs`, so `data/` and the template resolve beside it. The test "a link named `ace-weaver` runs `ace_weaver.mjs` directly" checks this.
- **Why a Link** — A shell alias works only in a shell that reads the shell's start-up file, and `npm link` installs into Node's global folder. Deleting the link undoes the setup.
- **A Clone Gets an Executable `ace_weaver.mjs`** — Git records the executable bit.

## Settings

**`settings.json` holds everything that differs per person or per machine, and lives outside the tool's folder, so an update never replaces it.** `settings.json.example` shows every key with a neutral value, and ships with the tool.

| System          | Where `settings.json` Lives                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Linux and macOS | `~/.config/ace-weaver/settings.json`, or `$XDG_CONFIG_HOME/ace-weaver/settings.json` when that variable holds an absolute path |
| Windows         | `%APPDATA%\ace-weaver\settings.json`                                                                                           |

- **Another File for One Run** — `ACE_WEAVER_SETTINGS` names a different settings file: `ACE_WEAVER_SETTINGS=~/other-settings.json ace-weaver new`. A relative path is read from the current folder.

| Key                    | Holds                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `chrome_path`          | The Chrome that renders. Without a file at this path, Remotion uses its own headless Chrome |
| `sign_off_text`        | The text beside the logo at the end of every video, such as a name                          |
| `wip_roots`            | The folders where projects in progress live. See "The WIP Roots" below                      |
| `session_types`        | The known session types, such as `group-session`                                            |
| `sports`               | The known sports, each with its shot types. See "The Sports and Their Shot Types" below     |
| `universal_shot_types` | The shot types every sport has, such as `rally`                                             |
| `venues`               | The known venues, one kebab-case name each                                                  |

- **The First Run Creates the File** — When `settings.json` is missing, `ace-weaver` copies the example and says so. A dry run reads the example and writes nothing.
- **An Older File Keeps Working** — When a later version adds a key, `ace-weaver` uses the example's value and names the missing key in a warning.
- **`ace-weaver` Writes the File Too** — `ace-weaver config` changes the WIP roots and the order of the lists. A new venue, sport, session type, or shot type is added after a question.
- **Numbers Every User Needs Stay in `values.mjs`** — Such as the 10 s batch. An ignored file would miss later fixes to them.

## Your Logo

**The sign-off draws your logo beside `sign_off_text`.** `ace-weaver config monogram <file>` saves it as `monogram.svg` in the folder of `settings.json`, such as `~/.config/ace-weaver/monogram.svg`.

```bash
ace-weaver config monogram ~/Pictures/my-logo.svg
```

- **Only SVG** — The command refuses a file that isn't named `.svg` or doesn't start with an `<svg>` element.
- **Every New Project Takes a Copy** — `ace-weaver new` copies the logo to `public/monogram.svg`, so a project made earlier keeps its old logo. Replace that file to change one project.
- **The Same Canvas as the Example** — Draw the logo on `viewBox="0 0 400 200"`, like `data/svg/monogram.svg.example`. The Kit draws it in white, whatever color the file has.
- **Without Your Own Logo** — `ace-weaver new` copies the example, a plain square.
- **`ACE_WEAVER_SETTINGS` Doesn't Move It** — The logo stays in the settings folder, whichever settings file a run names.

## The WIP Roots

**`settings.json` holds this machine's WIP roots as an array, in preference order, and number 0 is the default**. A WIP root is a folder where projects in progress live, such as one on each external drive.

- **`ace-weaver new` Asks Every Time** — Without `--root`, it lists the roots and asks which one holds the project. Enter takes the first root that is plugged in. A root whose drive isn't plugged in is marked and refused. With no keyboard, or with `--dry-run`, the first plugged-in root is taken without asking.
- **`ace-weaver config` Is a Wizard** — Modeled on `rclone config`, it prints the roots, then offers `a) Add`, `d) Delete`, `s) Set the default`, `o) Order a list`, and `q) Quit`, and saves each change at once.
- **Each Change Also Has a Direct Command** — `ace-weaver config wip-roots` prints the roots, and `ace-weaver config wip-roots add <folder>`, `delete <n>`, and `default <n>` do one change each. Setting a default moves that root to number 0, and the others keep their order.
- **Each Machine Has Its Own File** — The roots are paths on one machine's drives, so each machine keeps its own `settings.json`.

## The Order of the Lists

**The sports, the venues, the session types, and the WIP roots each keep the order set with `ace-weaver config`, and number 0 is the default**. The `ace-weaver new` wizard numbers each list in that order, and Enter takes number 0.

- **The Order Lives Where the List Lives** — `settings.json` holds each list in its order.
- **A New Value Joins the End** — So a value's number never changes when another value is added.
- **`ace-weaver config <list>`** — `<list>` is `sports`, `venues`, `session-types`, or `wip-roots`. Alone, it prints the numbered list.
- **`move <n|name> <to>`** — Moves one value. For example, `ace-weaver config sports move tennis 0` makes `tennis` the default.
- **`sort`** — Sorts the list A to Z.
- **`order <name>...`** — Puts the names first, in the order given, and the rest after them in their old order. For example, `ace-weaver config venues order north-court south-court`. An unknown name or a name given twice changes nothing.
- **Every Action Takes `--dry-run`** — And the `ace-weaver config` wizard offers all three under `o) Order a list`.

## Values Files

**Each piece of code reads its spec values from one file, and each test suite keeps an exact copy of that file beside its invented inputs**.

| File                                                       | Holds                                                                                     | Read By                             |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------- |
| `values.mjs`                                               | The spec values `ace-weaver` uses, such as the 30 fps floor and the 180 s ceiling         | Every layer of `ace-weaver`         |
| `tests/test-helpers/fixture_values.mjs`, in the repository | `SPEC`, an exact copy of `values.mjs`, plus the invented inputs of the `ace-weaver` tests | The `ace-weaver` tests              |
| `templates/remotion/src/kit_values.json`                   | The spec values the Kit uses, such as the 150 px top margin and the 0.3 s fade            | `ProjectKit.tsx`                    |
| `templates/remotion/tests/test-helpers/fixture_values.mjs` | `SPEC`, an exact copy of `kit_values.json`, plus the invented inputs of the Kit tests     | The Kit tests, in every project too |

- **The Copy Is on Purpose** — A test that read its expected values from the code under test would accept the code's typos. With a copy, a value mistyped in either file fails a test.
- **The Tests Compare Each Copy** — `tests/test_values.mjs` for `ace-weaver`, and `templates/remotion/tests/test_project_kit.mjs` for the Kit.
- **Changing a Spec Value Takes Two Edits** — The values file and its test copy.

## The Pipeline

**Every command after `ace-weaver new` runs inside the project folder**, the one holding `public/project.json`, and takes no folder argument.

**The Files a Render Reads Live in `public/`**:

- **Inside `public/`** — `audio/`, `backgrounds/`, `clips/`, `fonts/`, `scenes/`, `monogram.svg`, and `project.json`. In this README, `clips/`, `scenes/`, `fonts/`, and `project.json` mean the ones inside `public/`.
- **Each Medium Keeps the Code That Made It** — `audio/recipe/` holds the SuperCollider recipe of each bed, and `backgrounds/recipe/` holds the Processing sketch of each background, one folder per sketch. `ace-weaver new` makes both folders empty.
- **Beside `public/`** — `.claude/skills/`, `raw/`, `remotion/`, `render/`, and `resolve/`.
- **Why** — Remotion copies its whole public folder to a temporary folder on every render call, so raw footage and finished renders stay outside it.
- **Set Once, in `remotion/remotion.config.ts`** — `Config.setPublicDir("../public")`, so Remotion Studio and every render read the same folder without a `--public-dir` flag.
- **Scene Files Name Media Relative to `public/`** — Such as `clips/1-1-mc-fill-rally.mp4`. **Each command takes only its own options**, so `ace-weaver scenes --sport=tennis` is a usage error that names `--force` and `--dry-run`, the two options `ace-weaver scenes` takes.

1. **`ace-weaver new [<slug>]`** — Creates `<index>-<date>-<slug>/` in the WIP root chosen from `settings.json`, or in the folder `--root` names, with the project folders, a copy of `templates/remotion/` without `node_modules/`, a copy of the Skills in `.claude/skills/`, a copy of `fonts/` with every license in `public/fonts/`, the sign-off logo in `public/monogram.svg`, and `public/project.json`. Then it copies Remotion and `ffmpeg-static` into the project's `remotion/node_modules/` from `~/.cache/ace-weaver/`, downloading them there first with `npm ci --no-bin-links` when they're missing. The slug is `<sport>-<venue>-<session-type>`. The index defaults to the highest sibling index plus 1, and the date to today; `--index` and `--date` set them by hand. See "The Project File" below for how the slug is split.
2. **Export the Clips** — Export the cut clips from a video editor, such as DaVinci Resolve, into the flat `clips/` folder. A still image or an animated GIF, PNG, or WebP is a clip too, per "Clip Files" below.
3. **`ace-weaver enumerate [--dry-run]`** — Sorts every video and image in `clips/` by its name in lowercase kebab-case, reading numbers as numbers, renames each to `<n>-.<ext>`, and prints the label pattern with the project's shot types. Labels already in the names are dropped, and a second run changes nothing.
4. **Label Each Clip** — By filling in the name, per "Clip Names" below.
5. **`ace-weaver scenes`** — Checks every name, lowercases the names on disk, measures every clip, and writes `scenes/scenes.json`. The sport, the venue, and the date in `project.json` build the composition id and the title. An existing `scenes.json` stops it unless `--force` is given, because the file may hold your own edits.
6. **Arrange the Scenes** — Choose the opening clip and the order, split a long project into several deliverables, and replace the placeholder tiles. Edit the scene file by hand, copy the prompt `ace-weaver scenes` prints into a chat, such as Claude or ChatGPT, or run the `/draft-composition` Skill in Claude Code. See "Arranging Scenes in a Chat" and "The Skills" below.
7. **Add the Background and the Bed** — One background video in `backgrounds/` and one music file in `audio/` per deliverable. Then set `background` and `bed` in each scene file, such as `backgrounds/background.mp4` and `audio/bed.wav`. `ace-weaver scenes` leaves both `null`, and `ace-weaver render` refuses `null`. Any video and any wav work, and 2 commands make them from code:
   - **`ace-weaver background <sketch-folder> [--seconds=<s>] [--name=<stem>] [--dry-run]`** — Renders a portrait Processing sketch to `backgrounds/<stem>.mp4` at 30 fps. The length is the longest deliverable rounded up to a whole 10 s, unless `--seconds` sets it. The sketch draws its frames under `render/`, the project's FFmpeg stitches them, and the frames are deleted. The sketch must hold `<folder name>.pde` and read `RENDER_FRAMES`, `RENDER_OUTPUT`, and `RENDER_FPS`. A starter sketch in `.claude/skills/draft-background-visual/` shows how. Keep a sketch in `backgrounds/recipe/`, beside the video it makes.
   - **`ace-weaver bed <recipe.scd> [--name=<stem>] [--allow-crackle] [--no-fold] [--dry-run]`** — Renders a SuperCollider recipe in Docker, in `render/bed-check/<recipe>/`, outside `public/`. The recipe renders 35 s: the 30 s loop plus 5 s of ringing. `ace-weaver bed` adds the last 5 s onto the first 5 s and cuts the file to exactly 30 s. Then it checks the length and the join, and writes `audio/<stem>.wav` only when both pass. The recipe's `recordNRT` path must be `rendered/<recipe>.wav`, and a recipe whose `\crackle` doesn't set amp 0.0 is refused unless `--allow-crackle`, because loudness normalization turns its ticks into clicks. `render/bed-check/<recipe>/<recipe>_x3.wav` holds 3 loops to listen to once. Keep a recipe in `audio/recipe/`.
   - **Neither Overwrites** — A taken name gets `_v2`, then `_v3`, so 2 renders can be compared.
8. **`ace-weaver preview`** — Renders only the scenes with several tiles, to check the crops before the long render. `ace-weaver render check` reports every problem without rendering.
9. **`ace-weaver render`** — Renders every deliverable into three files in `render/`: the plain one, `_normalized.mp4` with even loudness, and `_declicked.mp4`, the one to publish. Before each render it measures every clip again and extracts the `<stem>-last.png` of every clip a scene uses, the frame a tile holds after its clip ends. `ace-weaver extract-last-frame` runs that extraction by hand. It also writes `remotion/src/deliverables.json` from the scene files and copies the template's `Root.tsx`, which reads that list, the step `ace-weaver compositions` runs by hand. `ace-weaver` writes only the list, never code. A deliverable file an older `ace-weaver` wrote is listed and deleted only on a person's yes.
   - **`ace-weaver render --videos=1,3,5`** — Renders, checks, and finishes only the deliverables it names, in project order. One number works too, and a number the project doesn't have stops the command before anything renders. `ace-weaver preview` takes the same option. A problem in another deliverable doesn't stop the render, and the files of the others stay as they are.
   - **Run It Again After Any Change** — A batch is one 10 s part of a video. `ace-weaver render` keeps a finished batch only while nothing it shows or plays has changed, so an edited scene costs only its own batches, and a stopped render goes on where it ended. `_fingerprints.json` beside the batches holds what each one was made from.
   - **Exit Status** — 1 when a video isn't finished, in a terminal render. A render in a systemd unit runs on its own, so look at `ace-weaver render status`.
   - **The Free Space Is Checked First** — Remotion's temporary files for one batch go to `~/.cache/ace-weaver-render/<index>-<code>/`, on the local disk even when the project sits on an external drive. With less free than 27 MB per frame of a batch, 8.1 GB at 30 fps, `ace-weaver render` and `ace-weaver preview` warn, name both sizes, and ask whether to stop. The warning is also in the status file, so `ace-weaver render status` shows it.
10. **Wrap the Project** — After the deliverables are watched, the `/wrap-video` Skill deletes the spare tries and the logs, copies the project's recipes into `starter/`, and archives the project.

## The Skills

**`.claude/skills/` holds the Claude Code Skills that make a video with `ace-weaver`, from labeled clips to an archived project.** Each Skill holds the instructions for the steps that need a judgement, such as the order of the scenes or the mood of a bed. Every mechanical step is an `ace-weaver` command the Skill runs.

| Skill                       | Does                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------- |
| `/build-video`              | Writes the scene file, plans the deliverables, builds the assets, renders the preview |
| `/draft-composition`        | Plans the deliverables and their scenes, following Part A of `data/scene-prompt.txt`  |
| `/draft-background-visual`  | Writes portrait Processing sketches, with a palette sampled from the clips            |
| `/render-background-visual` | Renders a sketch with `ace-weaver background`                                         |
| `/draft-background-sound`   | Writes a SuperCollider recipe for a seamless 30 s bed                                 |
| `/render-background-sound`  | Renders a recipe with `ace-weaver bed`                                                |
| `/wrap-video`               | Deletes spare tries and logs, copies the recipes back, archives the project           |

This is a living-document table — add rows as new contexts are identified.

- **Every Project Gets a Copy** — `ace-weaver new` copies `.claude/skills/` into the project's `.claude/skills/`, and nothing else into `.claude/`. A Skill file the project already has is kept, so a project's own edits survive. `/wrap-video` stays out of the copy: it ends by deleting the project folder, so it runs only from a session in the `ace-weaver` folder.
- **Two Places to Start Claude Code** — The `ace-weaver` folder, or a project folder. An npm install hides the `ace-weaver` folder, so its user starts in the project folder. Each Skill takes the project folder as an argument and runs every `ace-weaver` command in that folder, so it works from either place.
- **`starter/` Exists Only in a Git Checkout** — `/wrap-video` copies into `starter/` of the `ace-weaver` checkout it finds, and skips the copy with a note when there is none, such as on an npm install.
- **Only `.claude/skills/` Is Tracked** — Claude Code writes its own files in `.claude/` while it runs, such as `settings.local.json` and `worktrees/`. `.gitignore` ignores all of `.claude/` except `skills/`, so those never reach Git.
- **Each Finished Project Leaves Its Recipes in `starter/`** — `/wrap-video` copies a finished project's bed recipes into `starter/sound/` and its sketch folders into `starter/visual/`, unchanged and with the same names, and the project's own recipes stay in place. The drafting Skills take the closest one as the model, in the structure of `skeleton/`. Git ignores `starter/`, so a fresh install has none, and the Skills then start from `skeleton/` alone.

## Keeping Names in Sync

`project.json` is the source of truth for the project's name. Every other name is derived from it: the folder name, `comp_id` and the title in each scene file, `deliverables.json` in `remotion/src/`, and the finished renders in `render/`.

- **`ace-weaver fix [--yes] [--dry-run]`** — Compares every derived name with the name on disk, prints every difference as one table, and asks once whether to fix them all. The folder is renamed last, and the run ends with the `cd` into the new folder. Afterwards it searches every text file for the old composition-id prefix and the old render slug, and exits 1 naming each place still holding one.
- **`ace-weaver rename [--index=<n>] [--date=<YYYY-MM-DD>] [--sport=<s>] [--venue=<v>] [--session-type=<t>] [--yes] [--dry-run]`** — Sets the given name parts, then runs the same sync. The `project.json` rows come first in the table, and `project.json` is written only when the sync goes ahead, so a no, a dry run, or a taken target changes nothing. A part not given keeps its value, and giving none is a usage error.
- **Unlisted Values** — Both commands offer a sport, venue, or session type no list holds to its list, once you agree to the changes, under "A Value No List Holds" below.
- **A Clip the New Sport Doesn't Fit** — `ace-weaver rename` prints a warning for each clip with a shot type the new sport doesn't list, such as a tennis `slice` clip in a squash project. The rename still goes ahead, and `ace-weaver render check` reports the same warning in the same words.
- **Never During a Render** — Both commands refuse while the project renders, because the render writes into the same folder. Two finished videos that would get one new name stop the run too, before any change.
- **No Keyboard** — Without `--yes`, the table prints, nothing changes, and the run exits 1 with the command to run again with `--yes`.
- **A Project Made Before 0.2.0** — `ace-weaver` can't bring it up to date. `ace-weaver render check` warns about the missing version stamp, and the fix is to make the project again with `ace-weaver new` and copy its clips into `public/clips/`.
- **A Folder Without `project.json`** — `ace-weaver rename` refuses it and points at `ace-weaver new`. `ace-weaver new` reuses a folder only when the folder already has the `<index>-<YYYY-MM-DD>-<slug>` name, so a folder with another name is renamed by hand first, and its index and date are passed with `--index` and `--date`.

## Checking a Project

**`ace-weaver render check` says whether `ace-weaver render` can run, and changes nothing.** It runs inside the project folder and takes no option. An error is something that stops the render, and everything else is a warning:

```text
Errors:

  `public/clips/3-1-mc-fill-serve.mp4` is missing, and a scene names it.
    → Run `ace-weaver scenes --force`, or fix the path.

Warnings:

  `folder name` is `1-2000-01-01-tennis-north-court-group-session`, but `project.json` asks for `1-2000-01-01-squash-north-court-group-session`.
    → Run `ace-weaver fix`.

  2 files are used by no scene file:
    `public/clips/7-1-mc-fill-b-roll.mp4`
    `public/clips/8-1-mc-fill-3-b-roll.png`
    → Add them to a scene, or move them out of `public/clips/`.

Found 1 error and 3 warnings.
```

- **Exit Status** — 1 when any error is found, because the render can't run. 0 otherwise, warnings included. A project with no finding prints `No problems were found.`
- **One List per Kind of Finding** — Places with the same problem and the same fix print as one list, such as "2 files are used by no scene file:", and the fix prints once under it. A problem that can't be worded for several places, such as "isn't a video or an image", stays one line per place, with one fix under the run.
- **Errors From the Render's Own Check** — `render check` runs `preLaunchCheck()`, the function `ace-weaver render` runs before it starts, so the two never disagree. It refuses a clip a scene names that is missing, missing packages without a `package-lock.json`, a missing `remotion/src/kit_values.json`, an empty `bed` or `background`, a placeholder tile, and a symlink in `public/`.
- **A File With a Fallback Is an Error Too** — A missing bed, background, monogram, sign-off font, or title font. The render starts with the fallback, then asks whether to stop, and stopping is the default answer.
- **Errors Before the Render Starts** — `project.json` missing, not JSON, lacking a key, or with an `fps` below 30, which stops the check there, since every later step reads it. Also no scene file, a scene file that isn't JSON or that `scene_schema.json` rejects, a missing `remotion/src/allowed_values.json`, and an image a scene uses that can't be measured, such as a still whose name gives no seconds.
- **Warnings: Names and Settings** — Each name `ace-weaver fix` would change, a bad name part, a name part no list holds, and a missing or newer version stamp.
- **Warnings: Clips** — A name that doesn't parse, two clips with one number, a file that isn't a video or an image, an unreadable image no scene uses, a shot type the sport lacks, a video with no `-last.png`, and a clip no scene file uses. A render reads only the scene files, and makes every `-last.png` itself. Clip names are read with every sport's shot types, so `off-the-glass` is named whole in a tennis project.
- **Warnings: Scene Files** — An `fps` key, and a deliverable over 170 s or over 180 s.
- **The Lengths Are Measured** — `render check` measures every clip the scene files name at the rate in `project.json` and redoes the frame numbers in memory, the way `ace-weaver render` does before it renders. It writes nothing. So a count made before `ace-weaver fps` changed the rate never hides a length warning. Measuring takes about 1 to 2 s per clip.
- **When the Clips Can't Be Measured** — Without `remotion/node_modules/`, or with a clip FFprobe can't read, the check warns and uses the counts stored in the scene file. Then a scene shorter than its longest clip is a warning too, which a measured check never shows, because a render widens such a scene itself.
- **Warnings: The Remotion Folder** — Each type error from the project's own `tsc --noEmit`, because Remotion bundles without type-checking. Missing packages with a `package-lock.json` are a warning too, because the render copies them in first, but the type check and the tests can't run until then.
- **The Project's Own Tests** — Every `test_*.mjs` file in `remotion/tests/` runs with `node --test` inside `remotion/`, against the project's own Kit and packages. A failing test is one warning, such as `remotion/tests/` having 2 failed of 140 project tests, with the command that shows them. A project with no test file gets a warning too.
- **Shared Detectors** — The errors come from `preLaunchCheck()`, the names from `planFix()`, the shot-type warning from the function `ace-weaver rename` uses, and the schema check from the same checker `check_lists.mjs` runs on the example files.

## The Demo Project

**`ace-weaver new <slug> --demo` builds a project that renders without real footage.** It is an ordinary `ace-weaver new` project, named and placed by the same rule, with placeholder media and a ready scene file added.

- **Clips** — 15 clips in `clips/`, one group of each layout in the order `1`, `2h`, `2v`, `3a`, `3b`, `4`, labeled with the sport's shot types in turn, such as `1-1-mc-fill-backhand.mp4`. Each is portrait 1080×1920 at 30 fps, 5 s long, a dark color with its number and label on screen, and a quiet 440 Hz tone.
- **Background** — `backgrounds/background.mp4`, dark gray with a running timecode in the top margin, as long as the deliverable.
- **Bed** — `audio/bed.wav`, a soft A-minor chord of sine tones, 30 s at 44.1 kHz, 24-bit stereo. The Kit loops it.
- **Scene File and Deliverable** — `scenes/scenes.json`, built by the same code as `ace-weaver scenes` with `bed` and `background` filled, and the `deliverables.json` that `ace-weaver compositions` writes. The demo measures nothing, because it knows every clip's length.
- **FFmpeg** — The new project's own `ffmpeg-static`, copied in just before. The finished demo holds every file it needs and never reads the repository again.
- **Text Uses Space Grotesk Light** — The bundled FFmpeg has no `drawtext`, so the numbers and the timecode are drawn through an ASS subtitle file and `libass`. `libass` sees only the variable font's default instance, named Space Grotesk Light; any other name falls back to a font on the host.
- **Nothing Is Overwritten** — When the project folder already holds any file the demo writes, `--demo` stops before any change and names each one.
- **Next Step** — Render it.
- **A Demo Render Shows the Whole Demo** — Render every frame, so every layout and the sign-off with the monogram appear. `ace-weaver new --demo` names `ace-weaver render`, which renders every frame at one frame at a time with a 120 s limit per frame, because a busy machine once made a frame miss Remotion's default 30 s limit. The six groups of 5 s clips and the 3 s sign-off make 33 s, frames 0 to 989 at 30 fps. A shorter frame range, such as the first 10 s, misses the `3a` and `3b` scenes and the sign-off.

## Fonts

Each font in `data/fonts/` keeps its own license, in the file beside it. `ace-weaver new` copies both into every project.

| Font                              | License                   | Source                                             |
| --------------------------------- | ------------------------- | -------------------------------------------------- |
| Archivo Narrow                    | SIL Open Font License 1.1 | <https://github.com/Omnibus-Type/ArchivoNarrow>    |
| Besley                            | SIL Open Font License 1.1 | <https://github.com/indestructible-type/Besley>    |
| Cabin                             | SIL Open Font License 1.1 | <https://github.com/impallari/Cabin>               |
| Charm                             | SIL Open Font License 1.1 | <https://github.com/cadsondemak/charm>             |
| Courier Prime                     | SIL Open Font License 1.1 | <https://github.com/quoteunquoteapps/CourierPrime> |
| Dancing Script                    | SIL Open Font License 1.1 | <https://github.com/googlefonts/DancingScript>     |
| DejaVu Sans Mono and DejaVu Serif | Bitstream Vera license    | <https://dejavu-fonts.github.io/>                  |
| Jost                              | SIL Open Font License 1.1 | <https://github.com/indestructible-type/Jost>      |
| Space Grotesk                     | SIL Open Font License 1.1 | <https://github.com/floriankarsten/space-grotesk>  |
| STIX Two Text                     | SIL Open Font License 1.1 | <https://github.com/stipub/stixfonts>              |

- **Both Notes Agree** — Every font states its license twice, in the file beside it and inside the font itself. Add a font only when the two say the same thing and allow anyone to share it.

## Clip Files

**A clip is a video or an image.** The table lists every extension `ace-weaver` reads as a clip.

| Extension     | Kind              | Source                                   |
| ------------- | ----------------- | ---------------------------------------- |
| `gif`         | Still or Animated | Phones, image editors, screen recorders  |
| `jpeg`, `jpg` | Still             | Phones, cameras, image editors           |
| `mov`         | Video             | iPhone recordings                        |
| `mp4`         | Video             | DaVinci Resolve exports, DJI action cams |
| `png`         | Still or Animated | Image editors, screenshots               |
| `webp`        | Still or Animated | Image editors, web downloads             |

- **The Lists Live in `templates/remotion/src/clip_extensions.json`** — Its `video` and `image` lists. A new format needs a row here and an entry there. Each project reads its own copy, and a project without one reads only `mov` and `mp4`.
- **The Extension Is Kept in Lowercase** — `clip 9.MOV` becomes `1-.mov`.
- **Everything Else Is Skipped and Listed** — Such as the `.LRF` low-resolution previews DJI cameras write beside each video.
- **The Frames Decide the Kind, Never the Extension** — A GIF, PNG, or WebP with one frame is a still, and with more frames an animation. An animated PNG is also called APNG.
- **A Still Shows for the Seconds Its Name Gives** — Such as 5 in `3-1-mc-fill-5-b-roll.png`, per "The Label Pattern" below.
- **An Animation Plays Its Own Length, Like a Video** — Then it holds its last frame until its scene ends. Its name gives no seconds.
- **A Frame Delay of 10 Milliseconds or Less Plays for 100** — Browsers play such a frame that way, and `ace-weaver` counts the length the same way.
- **An Image Needs No `-last.png`** — The Kit holds the image's own last frame.
- **An Image Has No Sound** — It shows under the bed only.
- **A `whole` Tile Keeps the Image's Shape** — Measured the way the browser draws it, so a phone photo stored sideways keeps its upright shape.

## Clip Names

### The Label Pattern

```
<n>-<layout>-<anchor>-<fit>[-<seconds>]-<shot-types>.<ext>
```

- **Every Section Is Required, in a Fixed Place** — So no word is ever read as two kinds, and a name states every choice made for the clip.
- **`<n>`** — The clip number `ace-weaver enumerate` gave, in shooting order.
- **`<layout>`** — The tile layout for the clip.
- **`<anchor>`** — The part of the clip the tile keeps in view, per "Anchor Codes" below. `mc` is the middle.
- **`<fit>`** — `fill` or `whole`, per "Tile Fits" below. `fill` is the usual one.
- **`<seconds>`** — A still image only: how long it shows, as a whole number from 1 up, with no unit. A video or an animation plays its own length and gives none.
- **`<shot-types>`** — One or more shot types joined by hyphens, the first being the primary shot type: `serve`, `lob-volley`, `drop-shot-volley`. A clip name holds shot types only, never a note such as `alex`.

Examples: `1-3ah-mc-fill-serve.mp4`, `2-3av-lc-fill-serve.mp4`, `3-1-uc-fill-rally.mp4`, `4-1-mc-whole-forehand.mp4`, and the still `5-1-mc-fill-3-b-roll.png`.

### Layout Tokens

| Token | Tiles | Tile Order in the Scene File                                  |
| ----- | ----- | ------------------------------------------------------------- |
| `1`   | 1     | The full safe area                                            |
| `2h`  | 2     | Top, bottom                                                   |
| `2v`  | 2     | Left, right                                                   |
| `3a`  | 3     | Full-width top, bottom-left, bottom-right                     |
| `3b`  | 3     | Top-left, top-right, full-width bottom                        |
| `4`   | 4     | Reading order: top-left, top-right, bottom-left, bottom-right |

- **`3ah`, `3av`, `3bh`, `3bv` Choose the Slot** — `h` takes the full-width tile, and `v` takes one of the other two.
- **Plain `3a` and `3b` Take Any Slot** — The slots fill in clip order.
- **The `h` and `v` Live in Clip Names Only** — A scene file holds `3a` or `3b`, never `3ah`.
- **`sign-off` Is a Scene Layout, Never a Clip Token** — `ace-weaver scenes` adds the sign-off scene at the end by itself.

### The Parser Rule

- **The Third Section Is the Anchor, and the Fourth Is the Fit** — Each must be a known value, so a name that leaves one out stops `ace-weaver scenes`.
  - `3-1-mc-fill-rally.mp4` — Anchor `mc`, fit `fill`, shot type `rally`.
  - `3-1-uc-whole-rally.mp4` — Anchor `uc`, fit `whole`, shot type `rally`.
- **The Place in the Name Sets the Kind, Never the Spelling** — A shot type spelled like a code or a fit is still a shot type, because it sits after the fit. `check_lists.mjs` also keeps the 25 codes out of `settings.json`. No listed shot type then reads as an anchor.
- **Every Word After the Fit, or After a Still's Seconds, Is a Shot Type** — The known shot types are the sport's list in `settings.json`, the universal list, and the project's `extra_shot_types`.
- **The Shot Type With the Most Hyphen Parts Wins** — At each position, `ace-weaver` tries the known shot types with the most hyphen parts first, then fewer. `4-2h-mc-fill-drop-shot-volley.mp4` gives `drop-shot`, then `volley`.
- **A Word No List Holds Is a New Shot Type** — Such as `moonball` in `3-1-mc-fill-moonball.mp4`, which `ace-weaver scenes` offers to `settings.json`. See "A Value No List Holds" below. A new hyphenated shot type, such as `smash-out`, is added by editing `settings.json` by hand, because the offer takes one word at a time.
- **A Shot Type Typo Arrives the Same Way** — `3-1-mc-fill-raly.mp4` gives the new word `raly`. A word one letter from a known shot type is named in the offer, such as "Did you mean `rally`?", so answer `n` and rename the clip.
- **An Anchor or Fit Typo Stops the Run** — `3-1-mcc-fill-rally.mp4` and `3-1-mc-fil-rally.mp4` name the wrong section and the values it takes.
- **A Wrong Code That Is Still a Code Isn't Caught** — `ml` typed for `mc` is a valid name, and only the test render shows the wrong crop.

### Bad Names Stop `ace-weaver scenes`

`ace-weaver scenes` stops, and doesn't write a scene file, on any of these:

- **A Missing or Unknown Layout Token** — `5-rally.mp4`, `5-2x-mc-fill-rally.mp4`.
- **A Missing or Unknown Anchor or Fit** — `3-1-rally.mp4`, `3-1-mc-rally.mp4`, `3-1-mc-crop-rally.mp4`.
- **A Still Image Without Its Seconds** — `3-1-mc-fill-logo.png`. The message names the format: "is a still PNG, but its name gives no duration".
- **Seconds on a Video or an Animation** — `4-1-mc-fill-3-serve.mp4`, because a video plays its own length.
- **Seconds That Aren't a Whole Number From 1 Up** — `3-1-mc-fill-0-logo.png` and `3-1-mc-fill-2.5-logo.png`.
- **A Wrong `h` and `v` Mix in a 3-Tile Group** — Two `3ah` clips in one `3a` scene, since a `3a` scene has one full-width tile.
- **A New Shot Type That Isn't Lowercase Letters Only** — `3-1-mc-fill-d1nk.mp4`, because every listed shot type is lowercase letters and hyphens.
- **A New Shot Type Without a Keyboard** — See "A Value No List Holds" below.

`ace-weaver scenes` lists every bad name in one message before stopping, so one run shows every fix needed.

### The Sports and Their Shot Types

**`sports` and `universal_shot_types` in `settings.json` hold them.** `ace-weaver scenes` reads the sport from `project.json`, and checks each shot type against that sport's list, the universal list, and the project's `extra_shot_types`.

```json
{
  "sports": {
    "tennis": ["backhand", "drop-shot", "forehand", "lob", "overhead", "return", "serve", "slice", "volley"]
  },
  "universal_shot_types": ["b-roll", "drill", "rally"]
}
```

- **The Sports Are the Keys** — The example holds `badminton`, `padel`, `pickleball`, `squash`, `table-tennis`, and `tennis`. A new sport joins with an empty list, so its clips use only the universal shot types until its own are added.
- **The Sport Comes From the Slug Once** — `ace-weaver new` takes the longest key the slug starts with, followed by a hyphen, so `table-tennis-east-club-group-session` gives `table-tennis`, and stores the sport in `project.json`. `--sport` sets a sport no key holds.
- **`word_a` Is Computed From the Sport** — Hyphens become spaces, then capitals: `table-tennis` gives `TABLE TENNIS`. It isn't stored anywhere.
- **No Copy Outside the Folder** — `ace-weaver` writes only `settings.json`. A repository that keeps a readable copy of the lists, such as a Markdown page, writes that copy with its own script.
- **Each Sport's Shot Types Are Sorted** — In the order VS Code's "Sort Lines Ascending" produces, which is `new Intl.Collator().compare`.
- **The Sports Keep the Order Set** — See "The Order of the Lists" above.

## Anchor Codes

**A code is a row letter, then column letters.** The anchor is a CSS `object-position`, which decides the part of the clip stays visible when the clip's shape differs from the tile's shape.

```
                left   near-left   center   near-right   right
                 0%       25%        50%        75%       100%
              ┌─────────────────────────────────────────────────┐
 top      0%  │  tl        tnl        tc         tnr        tr  │
 upper   25%  │  ul        unl        uc         unr        ur  │
 middle  50%  │  ml        mnl        mc         mnr        mr  │
 lower   75%  │  ll        lnl        lc         lnr        lr  │
 bottom 100%  │  bl        bnl        bc         bnr        br  │
              └─────────────────────────────────────────────────┘
```

- **The Row Is the Vertical Position, the Column the Horizontal** — `lc` is `"50% 75%"` as an `object-position`: centered, with the lower part of the clip in view.
- **Fifteen Codes Have Two Letters, Ten Have Three** — The `nl` and `nr` columns carry two letters.
- **`ll` and `lr` Read Oddly** — `ll` is lower-left, and `lr` is lower-right.
- **`mc` Is the Usual Code** — Middle-center. Every clip name carries a code, so `mc` is written out like any other.
- **The Kit Holds the Same Grid** — `ANCHOR_ROWS`, `ANCHOR_COLUMNS`, and `DEFAULT_ANCHOR` in `ProjectKit.tsx`.

## Tile Fits

**The fit sets whether a clip is cropped to its tile, or the tile takes the clip's shape.**

```
fill: the tile keeps its slot,           whole: the tile takes the clip's
the clip is cropped by the anchor        own shape, centered in the slot

┌──────────────────────┐                 ┌──────────────────────┐
│██████████████████████│                 │   background shows   │
│██████ clip ██████████│                 ├──────────────────────┤
│██████████████████████│                 │      whole clip      │
│██████████████████████│                 ├──────────────────────┤
│██████████████████████│                 │   background shows   │
└──────────────────────┘                 └──────────────────────┘
```

- **`fill`** — The usual fit. The clip covers its tile, and the anchor picks the part that stays in view.
- **`whole`** — For a clip whose shape differs from its tile, such as a 4:5 phone clip in layout `1`. The tile becomes the largest box with the clip's shape that fits its slot, so nothing is cropped and the border follows the clip's edges.
- **The Kit Measures Each `whole` Clip** — `calculateMetadata` reads the clip's width and height from the file, after the file's rotation tag. The scene file stores no size.
- **Works in Every Layout** — A `whole` tile in a `2h` or `4` slot shrinks inside that slot, so the gutters between tiles grow.
- **The List Is in `allowed_values.json`** — `tile_fits`, beside the layouts and the anchor grid.

## The Scene File

### Which File

- **One Deliverable** — `scenes/scenes.json`. `ace-weaver scenes` writes the file, and arranging the scenes edits it in place.
- **Several Deliverables** — `scenes/scenes_video_<n>.json`, one per deliverable, made from `scenes.json`, which stays as the starter.
- **What `ace-weaver render` Renders** — When any `scenes_video_<n>.json` exists, every `scenes_video_<n>.json`, and `scenes.json` is ignored. Otherwise `scenes.json`.

### The Project File

**`project.json` is the source of truth for the project's name, frame rate, and sign-off text.**

```json
{
  "index": 7,
  "date": "2000-01-01",
  "sport": "tennis",
  "venue": "north-court",
  "session_type": "group-session",
  "fps": 30,
  "sign_off_text": "your name",
  "extra_shot_types": [],
  "ace_weaver": { "created_with": "0.2.0", "updated_with": "0.2.0" }
}
```

- **The Folder Name Is Derived** — `<index>-<date>-<sport>-<venue>-<session_type>`. When the folder name and the file differ, the file wins. No command reads a name part from the folder name after `ace-weaver new`.
- **The Date Is the Composition Date** — Every composition id is built from it, such as `TennisNorthCourt20000101`.
- **`ace-weaver new` Splits the Slug Once** — The sport is the longest sport in `settings.json` the slug starts with. The venue is the longest venue that follows the sport, and the rest is the session type. A pattern alone can't split a slug, because `tennis-harbor-group-session` has a one-word venue and a two-word session type, and `squash-east-park-league` the reverse.
- **Without a Slug, `ace-weaver new` Asks for Each Part** — It lists the known sports, numbered from 0 in the list's order, with Enter taking number 0 and a last number to type a new sport, then does the same for the venues and the session types, and builds the slug from the three answers. A new value is lowercase kebab-case, and `ace-weaver new` offers it to its list afterwards, like an unlisted part of a typed slug. A `--sport`, `--venue`, or `--session-type` given skips its question. Without a keyboard, the run stops as a usage error that lists every known value.
- **`--sport`, `--venue`, and `--session-type` Set the Split** — The three flags work alike: each sets where its part sits in the slug, and its value needn't be listed. For example, `ace-weaver new beach-tennis-harbor-group-session --sport=beach-tennis --venue=harbor`.
- **`sign_off_text` Is Drawn Beside the Logo at the End** — `ace-weaver new` copies it from `settings.json`, so a later change there affects only new projects. Edit it in `project.json` for one project.
- **`extra_shot_types` Holds This Project's Own Shot Types** — Always present, empty at first. A shot type kept out of `settings.json` goes here, so later runs accept the shot type without asking.
- **`ace_weaver` Records the Tool's Version** — `created_with` is the version of `ace-weaver new` that made the project, and never changes. `updated_with` is the version that last brought the project up to date. No command changes it since 0.4.0, so it equals `created_with` in a new project.
- **`ace-weaver render check` Reads the Stamp** — A project without it was made before 0.2.0 and gets a warning, fixed by making it again with `ace-weaver new`. A project whose `updated_with` is newer than the running `ace-weaver` is a warning, because its files may use something this version doesn't know.
- **An Older `project.json` Is Refused** — A file without every key above, apart from `ace_weaver`, stops every command, which names each missing key.

### A Value No List Holds

**A sport, venue, session type, or shot type no list holds is used in the project first, then offered to its list with yes as the default.**

```
$ ace-weaver scenes
`moonball` isn't a known tennis shot type (clip `1-1-mc-fill-moonball.mp4`). Add `moonball` to `settings.json`? [Y/n]
```

- **`settings.json` Is the Source of Truth** — `ace-weaver` finds it in the settings folder, so the offer works from a project folder on any drive.
- **Who Asks** — `ace-weaver new` offers its sport, venue, and session type after writing `project.json`. `ace-weaver scenes` offers each new shot type once, naming the first clip that carries it and any known shot type one letter away.
- **Yes** — A sport, venue, or session type joins the end of its list. A shot type is sorted into its sport's list.
- **No** — The list is unchanged. A sport, venue, or session type stays in `project.json` only. A shot type goes into `extra_shot_types`.
- **No Keyboard, for a Name Part** — In an unattended run, nobody can answer, so the default, yes, stands for a sport, venue, or session type. A warning names the value, because the run changed `settings.json`.
- **No Keyboard, for a Shot Type** — `ace-weaver scenes` stops before any change and names each clip and word, because only a person can tell a new shot type from a stray word.
- **A Sport No List Holds Has No Row to Add To** — Every shot type its clips use beyond the universal list is new, so each one goes straight into `extra_shot_types`, without asking and with or without a keyboard.
- **A Dry Run Asks Nothing** — It prints `Would offer` for each value and writes no list.

### The Frame Rate Lives in `project.json`

- **The Project File Is the Only Home of the Rate** — A scene file carries no `fps` key, because each setting has exactly one home.
- **`ace-weaver fps` Is the Only Writer** — Run in the project folder. Alone it prints the rate; `ace-weaver fps 60` sets a whole number of 30 or more, and `ace-weaver fps auto` takes the lowest clip rate, rounded to nearest, never below 30.
- **Every Frame Count in a Scene File Is at That Rate** — `clip_frames`, `comp_start_frame`, `comp_end_frame`, and `total_frames`.
- **The Rate Can Change at Any Time** — `ace-weaver render` measures every clip again at the current rate before each render and rewrites those frame fields, so a scene file is never stale when it renders.
- **The Kit Enforces It** — `calculateMetadata` reads the rate from `project.json`, and stops on a scene file that still has an `fps` key.

### Measuring

- **`ace-weaver scenes` Measures Every Clip** — So the file `ace-weaver scenes` writes is render-ready, and no frame field is ever `null`.
- **`ace-weaver render` Measures Every Clip Again** — Before each render, at the current rate, then rewrites `clip_frames`, each scene's start and end, and `total_frames`. Clips can move between scenes, a clip can be re-exported with a new length, and the rate can change, so the stored frame numbers aren't trusted.
- **Every Other Field Stays** — The layout, the tiles, the anchors, the fits, and the title keep what the file says.

### Allowed Values

- **The Kit Checks `anchor`, `fit`, and `layout`** — `calculateMetadata` stops on an anchor outside the 25 codes, a fit other than `fill` and `whole`, or a layout outside the seven tokens, with a message naming the scene, the tile, and the value, such as `scenes/scenes_video_1.json: scene 3 tile 2 has anchor "center", not one of the 25 codes`.
- **Why** — A person or a chat edits the file after `ace-weaver scenes`, and a wrong value found after the final render costs a night.
- **The Lists Live in `templates/remotion/src/allowed_values.json`** — The Kit imports the file, `ace-weaver scenes` reads it, and a test checks that `data/scene-prompt.txt` names every value.
- **Each Project Has Its Own Frozen Copy** — `ace-weaver new` copies the file with the rest of `remotion/`. A later change to the template reaches new projects only.
- **`ace-weaver scenes` Reads the Project's Copy** — `<project>/remotion/src/allowed_values.json`, never the copy in the template. The check then always matches what that project's Kit accepts.

### Every Key

Every key appears in every file. A missing key stops the render with a message naming the key, such as `scene 1 tile 1 has no placeholder key`. `null` is allowed only where the table says so, and means "not chosen yet".

Top Level:

| Key                  | Type           | `ace-weaver scenes` Writes                                            | `null`? |
| -------------------- | -------------- | --------------------------------------------------------------------- | ------- |
| `comp_id`            | String         | The composition id, such as `TennisNorthCourt20000101`                | No      |
| `composition_width`  | Whole number   | 1080                                                                  | No      |
| `composition_height` | Whole number   | 1920                                                                  | No      |
| `total_frames`       | Whole number   | The sum of every scene's length                                       | No      |
| `title`              | Object         | `word_a` and `word_b`, below                                          | No      |
| `bed`                | Path or `null` | `null`, until the bed is chosen; no bed plays meanwhile               | Yes     |
| `background`         | Path or `null` | `null`, until the background is chosen; the Kit shows black meanwhile | Yes     |
| `warnings`           | Object         | The three keys below                                                  | No      |
| `scenes`             | List           | One entry per scene, the sign-off last                                | No      |

Inside `title` and `warnings`:

| Key                  | Type          | Meaning                                                                                                                        |
| -------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `word_a`             | String        | The title's first line, the sport, such as `TENNIS`                                                                            |
| `word_b`             | String        | The title's second line, the venue, such as `@NORTH COURT`. A long line is drawn smaller, so it fits, down to the minimum size |
| `near_three_min_cap` | Boolean       | True from 170 s, the warning band below the 180 s ceiling                                                                      |
| `over_three_min_cap` | Boolean       | True past 180 s, the per-deliverable ceiling                                                                                   |
| `unplaced_clips`     | List of paths | Clips in `clips/` that no scene uses; empty in the starter                                                                     |

Per Scene:

| Key                | Type         | `ace-weaver scenes` Writes                                            |
| ------------------ | ------------ | --------------------------------------------------------------------- |
| `scene_index`      | Whole number | 1, 2, 3, and so on, in play order                                     |
| `layout`           | Token        | `1`, `2h`, `2v`, `3a`, `3b`, `4`, or `sign-off`                       |
| `comp_start_frame` | Whole number | The previous scene's `comp_end_frame`, or 0 for scene 1               |
| `comp_end_frame`   | Whole number | `comp_start_frame` plus the longest clip's length                     |
| `bed_active`       | Boolean      | `true`, except `false` on the sign-off                                |
| `title_overlay`    | Boolean      | `true` on scene 2 only, or on scene 1 when there is one body scene    |
| `tiles`            | List         | One entry per tile, in the layout's tile order; empty on the sign-off |

Per Tile:

| Key                      | Type              | `ace-weaver scenes` Writes                                                       | `null`? |
| ------------------------ | ----------------- | -------------------------------------------------------------------------------- | ------- |
| `tile_index`             | Whole number      | 1 and up, in the layout's tile order                                             | No      |
| `clip_path`              | Path              | Relative to `public/`, such as `clips/2-3a-lc-fill-serve.mp4`                    | No      |
| `anchor`                 | Anchor code       | The code in the clip name                                                        | No      |
| `fit`                    | `fill` or `whole` | The fit in the clip name                                                         | No      |
| `clip_frames`            | Whole number      | The clip's measured length in frames, at the project's frame rate                | No      |
| `placeholder`            | Boolean           | `true` on a tile that repeats a clip to fill an empty slot                       | No      |
| `layout_override_reason` | String or `null`  | `null`; holds a reason when the tile's layout differs from the clip name's token | Yes     |

- **A Placeholder Repeats the Group's Last Clip, Muted** — A placeholder fills a slot no labeled clip was given. The test render shows placeholder tiles, and a final render refuses them.
- **There Are No Speed Fields** — Every clip plays at normal speed.

### Grouping Clips Into Scenes

- **Consecutive Clips With the Same Layout Form One Scene** — `3a`, `3ah`, and `3av` count as the same layout.
- **A Clip With a Different Layout Starts a New Scene** — Even when the same layout appears again later.
- **A Run Longer Than the Layout's Tile Count Starts a New Scene** — Three `2h` clips in a row make one full `2h` scene and one `2h` scene with a placeholder.
- **Missing Slots Become Placeholders** — Each repeats the scene's last real clip.

## Scene Timing

- **A Scene Is as Long as Its Longest Clip** — A shorter clip in the same scene holds its last frame, from its `-last.png` file, for the rest of the scene. A clip is never longer than its scene: the scene widens instead, and trimming is a person's call alone.
- **The Scenes Stack End to End** — Each scene starts at the previous scene's `comp_end_frame`. `comp_start_frame` is included, and `comp_end_frame` isn't.
- **Where a Scene Ends** — A scene ends when its last pixel leaves the left edge of the screen and the next scene stops moving, centered.
- **Scene 1 Starts at Frame 0** — Scene 1 has no slide-in.
- **A Later Scene Slides In Early** — The next scene mounts 9 frames (0.3 s) before its `comp_start_frame`, and its clip starts playing with the slide-in. So the clip also ends 0.3 s before its scene, and the clip's last frame holds while the tile slides out.

A 9-frame slide, with scene 2 running from frame 450 to 750 and its clip 300 frames long:

| Frames     | Screen                           | Clip                                 |
| ---------- | -------------------------------- | ------------------------------------ |
| 441 to 449 | Scene 2 slides in from the right | Already playing, clip frames 0 to 8  |
| 450 to 740 | Scene 2 sits centered            | Plays clip frames 9 to 299           |
| 741 to 749 | Scene 2 slides out to the left   | Ended, so its last frame holds still |
| 750        | Scene 3 sits centered            | Scene 3's clip has played 9 frames   |

## Arranging Scenes in a Chat

**`ace-weaver scenes` ends with a prompt for a chat, such as Claude or ChatGPT, because arranging scenes takes judgement, not a rule.** The prompt holds the rules for a good video and the whole scene file, so the chat needs nothing else.

- **Where to Copy** — Everything between the `START` line and the `END` line, without the two lines.
- **What the Chat Does** — It proposes a plan first, then returns one finished file per video after a yes.
- **What the Chat Can't Do** — See the clips. It judges them by name and length, so `ace-weaver preview` is where a person checks the result.
- **What the Chat Sees** — The clip names, the clip lengths, the sport, the venue, and the date.
- **A Dry Run Prints It Too** — `ace-weaver scenes --dry-run --force` writes nothing and still prints the prompt, which is how `/draft-composition` reads the rules.
- **Afterwards** — Save the files in `scenes/`, then run `ace-weaver retime`, `ace-weaver fix`, `ace-weaver compositions`, `ace-weaver render check`, and `ace-weaver preview`. `ace-weaver retime` works out the frame numbers, and `ace-weaver render check` finds a wrong value.
- **Two Parts** — Part A holds the rules for a good video. Part B holds what the chat replies, then the frame rate and the scene file.
- **To Change the Rules** — Edit Part A of `data/scene-prompt.txt`.

## Examples A and B

**Both examples show the file `ace-weaver scenes` writes, before anyone arranges the scenes.** Every structure change to the scene file updates both examples in the same commit.

- **The Project** — A tennis project at North Court, an invented venue, composition id `TennisNorthCourt20000101`.
- **The Clip Lengths Are Invented** — Clips 1 to 6 measure 240, 300, 450, 270, 210, and 330 frames at 30 fps.
- **The Sign-Off Is 90 Frames** — 3 s at 30 fps, added by `ace-weaver scenes` as the last scene.
- **Exactly One Sign-Off, Always Last** — The Kit refuses an empty scene list, a list with no sign-off or two, and a sign-off placed anywhere but last. A file holding only the sign-off renders the 3 s outro alone.
- **The Sign-Off Is Exactly 3 S Long** — The Kit refuses a sign-off of any other length at the project's frame rate, such as `scenes/scenes_video_1.json: sign-off has 91 frames, not 90 (3 s at 30 fps)`. A longer one would show black after the card fades, and a shorter one would cut the fade off. `ace-weaver retime` writes the right length.
- **Every Scene Has as Many Tiles as Its Layout Holds** — The Kit refuses a `2h` scene with one tile, a `1` scene with two, and a sign-off with any tile, such as `scene 1 has 1 tile, but layout 2h holds 2`. A missing tile would leave a hole, and an extra one would never be drawn. `ace-weaver scenes` fills an empty slot with a placeholder, so only a hand edit breaks the count.
- **At Most One Title Scene** — The Kit refuses a file with two `title_overlay` scenes, because the title is drawn over the first one only. A file with none, such as a test preview, is accepted.
- **A Title That Can Be Read** — The title's letters shrink so its longer line fits the width, from 110 px down to a minimum of 60 px, `TITLE_MIN_FONT_SIZE` in `kit_values.json`. A line that would need smaller letters, more than 24 letters at the standard values, stops the render with a message to shorten it.
- **Both Pass the Kit's Check** — `calculateMetadata` accepts each file unchanged.

### Example A: Two Separate 3A Groups

The names as typed:

```
clips/1-3A-mc-fill-serve.mp4
clips/2-3A-lc-fill-serve.mp4
clips/3-1-mc-fill-rally.mp4
clips/4-3a-mc-fill-forehand.mp4
clips/5-3a-uc-fill-forehand.mp4
clips/6-2h-mc-fill-rally.mp4
```

- **`ace-weaver scenes` Lowercases the Names First** — `1-3A-mc-fill-serve.mp4` becomes `1-3a-mc-fill-serve.mp4` on disk, so `3A` and `3a` are the same token.
- **Grouping Is by Consecutive Tokens Only** — Clips 1 and 2 form one `3a` scene, and clips 4 and 5 form another, because clip 3 breaks the run.
- **Each `3a` Pair Gets One Placeholder** — The third tile repeats the pair's second clip, muted.
- **Scene Lengths** — Scene 1 runs 300 frames, from clip 2. Scene 3 runs 270 frames, from clip 4.

```json
{
  "comp_id": "TennisNorthCourt20000101",
  "composition_width": 1080,
  "composition_height": 1920,
  "total_frames": 1440,
  "title": {
    "word_a": "TENNIS",
    "word_b": "@NORTH COURT"
  },
  "bed": null,
  "background": null,
  "warnings": {
    "near_three_min_cap": false,
    "over_three_min_cap": false,
    "unplaced_clips": []
  },
  "scenes": [
    {
      "scene_index": 1,
      "layout": "3a",
      "comp_start_frame": 0,
      "comp_end_frame": 300,
      "bed_active": true,
      "title_overlay": false,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/1-3a-mc-fill-serve.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 240,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 2,
          "clip_path": "clips/2-3a-lc-fill-serve.mp4",
          "anchor": "lc",
          "fit": "fill",
          "clip_frames": 300,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 3,
          "clip_path": "clips/2-3a-lc-fill-serve.mp4",
          "anchor": "lc",
          "fit": "fill",
          "clip_frames": 300,
          "placeholder": true,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 2,
      "layout": "1",
      "comp_start_frame": 300,
      "comp_end_frame": 750,
      "bed_active": true,
      "title_overlay": true,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/3-1-mc-fill-rally.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 450,
          "placeholder": false,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 3,
      "layout": "3a",
      "comp_start_frame": 750,
      "comp_end_frame": 1020,
      "bed_active": true,
      "title_overlay": false,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/4-3a-mc-fill-forehand.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 270,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 2,
          "clip_path": "clips/5-3a-uc-fill-forehand.mp4",
          "anchor": "uc",
          "fit": "fill",
          "clip_frames": 210,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 3,
          "clip_path": "clips/5-3a-uc-fill-forehand.mp4",
          "anchor": "uc",
          "fit": "fill",
          "clip_frames": 210,
          "placeholder": true,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 4,
      "layout": "2h",
      "comp_start_frame": 1020,
      "comp_end_frame": 1350,
      "bed_active": true,
      "title_overlay": false,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/6-2h-mc-fill-rally.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 330,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 2,
          "clip_path": "clips/6-2h-mc-fill-rally.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 330,
          "placeholder": true,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 5,
      "layout": "sign-off",
      "comp_start_frame": 1350,
      "comp_end_frame": 1440,
      "bed_active": false,
      "title_overlay": false,
      "tiles": []
    }
  ]
}
```

### Example B: No Two Consecutive Tokens Match

The names as typed:

```
clips/1-3A-mc-fill-serve.mp4
clips/2-3B-lc-fill-serve.mp4
clips/3-1-mc-fill-rally.mp4
clips/4-3a-mc-fill-forehand.mp4
clips/5-3B-uc-fill-forehand.mp4
clips/6-2h-mc-fill-rally.mp4
```

- **Every Multi-Tile Scene Holds One Real Clip** — The token run is `3a`, `3b`, `1`, `3a`, `3b`, `2h`, so no clip has a neighbor with the same token.
- **Six Clips Make Six Body Scenes and Nine Placeholder Tiles** — Two each in the four 3-tile scenes, and one in the `2h` scene.
- **Mechanically Correct, Visually Poor** — Rearranging a file like this is what the prompt for a chat is for.
- **In `3b` the Full-Width Tile Is Tile 3** — At the bottom. Tiles 1 and 2 are the top pair.

```json
{
  "comp_id": "TennisNorthCourt20000101",
  "composition_width": 1080,
  "composition_height": 1920,
  "total_frames": 1890,
  "title": {
    "word_a": "TENNIS",
    "word_b": "@NORTH COURT"
  },
  "bed": null,
  "background": null,
  "warnings": {
    "near_three_min_cap": false,
    "over_three_min_cap": false,
    "unplaced_clips": []
  },
  "scenes": [
    {
      "scene_index": 1,
      "layout": "3a",
      "comp_start_frame": 0,
      "comp_end_frame": 240,
      "bed_active": true,
      "title_overlay": false,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/1-3a-mc-fill-serve.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 240,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 2,
          "clip_path": "clips/1-3a-mc-fill-serve.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 240,
          "placeholder": true,
          "layout_override_reason": null
        },
        {
          "tile_index": 3,
          "clip_path": "clips/1-3a-mc-fill-serve.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 240,
          "placeholder": true,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 2,
      "layout": "3b",
      "comp_start_frame": 240,
      "comp_end_frame": 540,
      "bed_active": true,
      "title_overlay": true,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/2-3b-lc-fill-serve.mp4",
          "anchor": "lc",
          "fit": "fill",
          "clip_frames": 300,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 2,
          "clip_path": "clips/2-3b-lc-fill-serve.mp4",
          "anchor": "lc",
          "fit": "fill",
          "clip_frames": 300,
          "placeholder": true,
          "layout_override_reason": null
        },
        {
          "tile_index": 3,
          "clip_path": "clips/2-3b-lc-fill-serve.mp4",
          "anchor": "lc",
          "fit": "fill",
          "clip_frames": 300,
          "placeholder": true,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 3,
      "layout": "1",
      "comp_start_frame": 540,
      "comp_end_frame": 990,
      "bed_active": true,
      "title_overlay": false,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/3-1-mc-fill-rally.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 450,
          "placeholder": false,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 4,
      "layout": "3a",
      "comp_start_frame": 990,
      "comp_end_frame": 1260,
      "bed_active": true,
      "title_overlay": false,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/4-3a-mc-fill-forehand.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 270,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 2,
          "clip_path": "clips/4-3a-mc-fill-forehand.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 270,
          "placeholder": true,
          "layout_override_reason": null
        },
        {
          "tile_index": 3,
          "clip_path": "clips/4-3a-mc-fill-forehand.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 270,
          "placeholder": true,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 5,
      "layout": "3b",
      "comp_start_frame": 1260,
      "comp_end_frame": 1470,
      "bed_active": true,
      "title_overlay": false,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/5-3b-uc-fill-forehand.mp4",
          "anchor": "uc",
          "fit": "fill",
          "clip_frames": 210,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 2,
          "clip_path": "clips/5-3b-uc-fill-forehand.mp4",
          "anchor": "uc",
          "fit": "fill",
          "clip_frames": 210,
          "placeholder": true,
          "layout_override_reason": null
        },
        {
          "tile_index": 3,
          "clip_path": "clips/5-3b-uc-fill-forehand.mp4",
          "anchor": "uc",
          "fit": "fill",
          "clip_frames": 210,
          "placeholder": true,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 6,
      "layout": "2h",
      "comp_start_frame": 1470,
      "comp_end_frame": 1800,
      "bed_active": true,
      "title_overlay": false,
      "tiles": [
        {
          "tile_index": 1,
          "clip_path": "clips/6-2h-mc-fill-rally.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 330,
          "placeholder": false,
          "layout_override_reason": null
        },
        {
          "tile_index": 2,
          "clip_path": "clips/6-2h-mc-fill-rally.mp4",
          "anchor": "mc",
          "fit": "fill",
          "clip_frames": 330,
          "placeholder": true,
          "layout_override_reason": null
        }
      ]
    },
    {
      "scene_index": 7,
      "layout": "sign-off",
      "comp_start_frame": 1800,
      "comp_end_frame": 1890,
      "bed_active": false,
      "title_overlay": false,
      "tiles": []
    }
  ]
}
```

## The Example File

**[`scenes.json.example`](scenes.json.example) shows the file with its scenes arranged and its media filled in, the moment before `ace-weaver render` starts.** The `.example` suffix, as in `.env.example`, keeps tools from treating it as a live scene file.

- **The Same Six Clips as Example A** — Arranged into three body scenes.
  - **Scene 1** — The rally opens as the hook, in a `1` layout, at full volume.
  - **Scene 2** — Clips 1, 2, and 4 share a `3a` under the title, muted.
  - **Scene 3** — Clips 5 and 6 close as a `2h`. Clip 5 was labeled `3a`, and its tile states why in `layout_override_reason`.
- **No Placeholders Remain** — A final render refuses a placeholder tile.
- **`bed` and `background` Are Filled** — With invented file names.
- **`total_frames` Is 1170** — 450 + 300 + 330 + 90, which is 39 s at 30 fps.
- **Kept Current by a Test and the Validator** — `tests/templates/remotion/src/test_root.mjs` loads a copy of the example, `tests/test-helpers/ace-weaver-fixtures/scenes.json`, through `calculateMetadata`, and `node check_lists.mjs` exits 1 while the copy and the example differ. Run the test in the folder of `ace-weaver` with `node --test tests/templates/remotion/src/test_root.mjs`, after `npm run setup` when `node_modules` is missing.
