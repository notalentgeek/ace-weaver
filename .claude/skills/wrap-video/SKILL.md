---
name: wrap-video
description: Close out a reviewed ace-weaver project. Checks the deliverables, deletes the losing render tries, the logs, and the scratch files, deletes the packages with `ace-weaver clean`, copies the project's recipes into the local `starter/` folder of ace-weaver, and moves the project to the archive folder by copy, verify, delete. Pass `--no-archive` to leave the project where it is. Triggered by phrases like "wrap up padel-30", "wrap this project up", or "/wrap-video <project-folder>". Don't use it before the deliverables have been watched, because the cleanup deletes the spare batch tries that make a late fix cheap.
user_invocable: true
---

# /wrap-video

The last stage of an `ace-weaver` project: everything between a reviewed deliverable and an archived project.

- **Entry Condition** — The operator has watched the `_declicked` files and is satisfied.
- **Job** — Leave the project small, complete, and in the archive folder, and leave a copy of its recipes in `starter/` as starters for the drafting Skills.
- **Gate** — None. It runs to completion, and asks only where a judgement is the operator's.
- **Self-Contained** — Every rule needed to run is inlined below.

## Family

| Stage                                    | Purpose                                       |
| ---------------------------------------- | --------------------------------------------- |
| `ace-weaver new`, `ace-weaver enumerate` | Scaffold and renumber, stop at labeling       |
| `/build-video`                           | Scenes, layouts, assets, `ace-weaver preview` |
| `ace-weaver render`                      | Overnight render under memory caps, finish    |
| **`/wrap-video`**                        | **Cleanup, starters, and archive**            |

This is a fixed table — don't add rows.

## Arguments

Invocation Form: `/wrap-video <project-folder> [--no-archive]`.

- **`<project-folder>`** — Absolute path or bare project folder name. Ask when invoked bare.
- **`--no-archive`** — Do everything except the move to the archive folder. Use it when the project may still need a render.

## The Archive Folder

- **`$ARCHIVE_ROOT` When It Is Set** — The folder every archived project sits in.
- **Otherwise Ask** — Ask the operator for the folder, and never guess one, because a wrong guess writes a whole project to the wrong drive.

## Review Comes First, Always

**The cleanup deletes the spare batch tries and the preview batches, which are the cheap repair path for a bad anchor or a bad crop.** With them, a defect found late costs one batch swap and a new finish. Without them, it costs a full overnight render.

- **Confirm the Deliverables Were Watched** — Before deleting anything. Ask outright when the conversation shows no review.
- **Prefer `--no-archive` When in Doubt** — A project left in place can still be fixed. A project in the archive is a longer road back.

## What Survives, and What Goes

Keep:

- **`public/`** — Every clip, the backgrounds and their sketches in `public/backgrounds/recipe/`, the beds and their recipes in `public/audio/recipe/`, the scene files, the fonts, the monogram, and `project.json`.
- **`raw/` and `resolve/`** — The camera files and the DaVinci Resolve project.
- **`remotion/`, Without `node_modules/`** — The Kit, `Root.tsx`, and `deliverables.json`, so the project can render again after `npm ci --no-bin-links`.
- **The 3 Deliverable Files per Cut** — The bare file, `_normalized`, and `_declicked`, at the root of `render/`.
- **One Try of Every Batch** — `batch_*_try1.mp4` in each `render/batches[_video_<n>]/` folder, with the folder's `_fingerprints.json` and `audio.wav`, so a late defect traces to its batch.
- **The Stitched Preview** — `render/test_preview/test_preview*.mp4`.
- **`.claude/skills/`** — The Skills the project was made with.

Delete:

- **Spare Batch Tries** — Every `batch_*_try<n>.mp4` with `n` of 2 or more.
- **Render Logs** — `render/_*.log` and `render/_*_status.txt`.
- **Preview Batches** — `render/test_preview/batch_*.mp4`. The stitched preview is the record, and its batches aren't.
- **Bed Checks** — `render/bed-check/`, the raw bed renders and listening files `/render-background-sound` left.
- **Concat Lists** — `_concat*.txt` beside the batch files.
- **The Packages** — `remotion/node_modules/`, through `ace-weaver clean --yes`, about 600 MB.
- **Stray Files** — Anything in a folder that isn't what that folder holds, such as a log written into `public/audio/`.

**Name anything unclear to the operator rather than deleting it on a guess.** A render can't be recovered, and the project sits outside Git.

## Execution

0. **Check Where the Session Runs** — Run `pwd`. When the folder is `<project>` or inside it, stop before any change and tell the operator to start Claude Code in the `ace-weaver` folder. The archive step deletes `<project>`, and a session inside it would delete its own working folder. `ace-weaver new` leaves this Skill out of a project for the same reason, but a project made before 0.4.0 still holds a copy.
1. **Verify the Ship** — Confirm 3 files exist per deliverable and that the `_declicked` one is the newest. Report each duration.
2. **Confirm the Review** — Establish that the deliverables were watched. Ask when unclear.
3. **Clean** — Apply the delete list above, and report the counts and the space freed. Name anything unclear instead of removing it.
4. **Copy the Recipes to `starter/`** — Into the `ace-weaver` checkout, found through the `ace-weaver` command, so the step works from a session in the project folder too:

   ```bash
   checkout="$(dirname "$(readlink -f "$(command -v ace-weaver)")")"
   test -d "$checkout/.git" && mkdir -p "$checkout/starter/sound" "$checkout/starter/visual"
   cp --update=none --verbose <project>/public/audio/recipe/*.scd "$checkout/starter/sound/"
   cp -r --update=none --verbose <project>/public/backgrounds/recipe/*/ "$checkout/starter/visual/"
   ```

   - **The Project's Recipes Stay in Place** — Nothing is moved, and the project archives with its recipes.
   - **A Name Already There Is Kept** — `--update=none` never overwrites an earlier project's starter. Report each name `cp` skipped.
   - **Git Ignores `starter/`** — Nothing to commit, and the starters never leave this machine.
   - **No Git Checkout** — An npm install has no `.git`, so `test -d` fails. Skip both copies, say so, and continue with the archive.
5. **Archive** — Unless `--no-archive`, move the project per "Archiving" below.
6. **Report** — Print the summary below.

## Archiving

**The project moves to the archive folder by copy, verify, delete.** A plain `mv` across two drives copies and then deletes with no check.

1. **Refuse an Existing Destination** — Stop and ask when `<archive folder>/<project folder name>/` already exists.
2. **Copy** — `rsync -a --checksum <project>/ <archive folder>/<project folder name>/`.
3. **Verify** — `rsync -a --checksum --dry-run --itemize-changes <project>/ <archive folder>/<project folder name>/` must list nothing.
4. **Delete the Original** — Only after step 3 lists nothing.

## Report Findings

- **Shipped** — Deliverable count, file names, and durations.
- **Cleaned** — What was deleted, and the space freed.
- **Starters** — The recipes copied into `starter/`, and the names skipped.
- **Location** — The archive path, or where the project stays and why.
- **Left for You** — Anything named rather than resolved.

## Rules Baked In

- **Never Delete the Operator's Content Without Asking** — Renders, deliverables, and previews are the operator's.
- **The Archive Is Outside Git** — Verify before deleting an original, because nothing there can be recovered from history.
- **Idempotent** — Re-running on a wrapped project reports the same state and changes nothing.

## Worked Example

Invocation: `/wrap-video padel-30`

1. Six files are verified across two cuts, and the `_declicked` files are the newest.
2. The operator confirms they watched both.
3. The spare tries, the logs, the preview batches, and `node_modules/` are deleted, freeing 11 GB.
4. `dusk.scd` and `floodlight_hex_pulse_dusk_portrait/` are copied into `starter/`, beside the earlier projects' recipes.
5. The project is copied to `$ARCHIVE_ROOT/30-…/`, the second `rsync` lists nothing, and the original is deleted.

## Out of Scope

- **Fixing a Defect Found at Review** — Render the affected batches again first, then wrap.
- **Rendering Anything** — `ace-weaver render`.
