---
name: build-video
description: Take a labeled ace-weaver project through to a reviewable test render. Parks rejected clips, writes the scene file with `ace-weaver scenes`, plans the deliverables and their layouts through `/draft-composition`, authors one background and one bed per deliverable, and renders `ace-weaver preview`. Stops for review unless `--then-render` is passed, which starts `ace-weaver render` straight away. Triggered by phrases like "I have finished labeling the clips", "build padel-30", or "/build-video <project-folder>". Don't use it before the clips carry labels (run `ace-weaver enumerate`, then label them), or to launch the overnight render (that is `ace-weaver render`).
user_invocable: true
---

# /build-video

The judgement stage of an `ace-weaver` project: everything between a labeled clip folder and a preview the operator can judge. Every mechanical step is an `ace-weaver` command this Skill runs. The Skill itself decides only what needs a judgement.

- **Entry Condition** — Every clip the operator intends to use carries a `<n>-<layout>-<anchor>-<fit>-<shot types>.<ext>` name in `public/clips/`. A still image adds its seconds, a whole number, after the fit, such as `3-1-mc-fill-5-b-roll.png`.
- **Job** — Decide the shape of the deliverables, build their assets, and produce something watchable.
- **Gate** — Stops once, with the layout proposal and the rendered preview presented together. `--then-render` waives it.
- **Self-Contained** — Every rule needed to run is in this file or in the prompt `ace-weaver scenes` prints.

## Family

| Stage                                    | Purpose                                           |
| ---------------------------------------- | ------------------------------------------------- |
| `ace-weaver new`, `ace-weaver enumerate` | Scaffold and renumber, stop at labeling           |
| **`/build-video`**                       | **Scenes, layouts, assets, `ace-weaver preview`** |
| `ace-weaver render`                      | Overnight render under memory caps, finish        |
| `/wrap-video`                            | Cleanup and archive                               |

This is a fixed table — don't add rows.

## Arguments

Invocation Form: `/build-video <project-folder> [--park <list>] [--then-render]`.

- **`<project-folder>`** — Absolute path or bare project folder name. Ask when invoked bare. Every `ace-weaver` command runs inside this folder.
- **`--park <list>`** — Comma-separated clip numbers to move into `public/clips/unused/` and exclude from every deliverable, such as `--park 25,37`. `ace-weaver` reads only the files directly in `public/clips/`, so a parked clip drops out of everything. The operator names these in conversation as often as by flag, and both mean the same.
- **`--then-render`** — Waive the review gate and run `ace-weaver render` after `ace-weaver preview`. See "The Tired Path" below.

The title comes from the sport and the venue in `public/project.json`, so it takes no argument. `ace-weaver rename` changes it.

## Preconditions

- **An `ace-weaver` Project** — The folder holds `public/project.json`. Otherwise stop and name `ace-weaver new`.
- **Clips Carry Labels** — `ace-weaver scenes` refuses any name it can't read and lists every one, so run it and report its list when it refuses.
- **The Packages Are Installed** — `remotion/node_modules/` exists. Otherwise stop and name `npm ci --no-bin-links` in `remotion/`.

## Asset Rules

- **One Background and One Bed per Deliverable** — Three cuts means three of each.
- **Radically Different, Not Merely Varied** — Each asset departs from its siblings in this project: a different sketch family for each background, and a different genre, tempo, key, and lead voice for each bed. When the operator names earlier projects, depart from their assets too.
- **One Palette Across the Project** — Sampled from this project's own graded action clips, and shared by every background in it.
- **Beds Are Seamless 30 S Loops With No Crackle** — `/draft-background-sound` and `/render-background-sound` enforce both. The Kit loops the bed and the background for the whole deliverable.

## Execution

1. **Park** — Move any `--park` clips into `public/clips/unused/`.
2. **Write the Scene File** — Run `ace-weaver scenes`. It checks every name, measures every clip, groups clips by layout into scenes, and writes `public/scenes/scenes.json`. Report its refusal list when it refuses, and stop.
3. **Plan the Deliverables and Layouts** — Run `/draft-composition` on the project. It settles the deliverable count, splits the clips by subject, chooses the layouts and the anchors, and writes one `scenes_video_<n>.json` per deliverable when there is more than one. Don't stop here, because the plan is judged against the preview, not on paper.
4. **Build the Assets** — In parallel, one background per deliverable through `/draft-background-visual` then `/render-background-visual`, and one bed per deliverable through `/draft-background-sound` then `/render-background-sound`. Write each path into its deliverable's scene file as `background` and `bed`.
5. **Render the Preview** — Run `ace-weaver preview`. It measures, writes the compositions, extracts every last frame, and renders every `2h`, `2v`, `3a`, `3b`, and `4` scene with the scene label and without the title. Add `--scenes=<n>,<n>` for any other scene worth checking, and `--videos=<n>` when there are several deliverables.
6. **Stop Once, With Both** — Without `--then-render`, print the review report below, which pairs the written plan with the rendered preview, and exit. With it, follow "The Tired Path".

## The Tired Path

`--then-render` exists because a preview is worth nothing at two in the morning. It waives the review gate and runs `ace-weaver render` after the preview.

- **Run `ace-weaver render`, Never Reimplement It** — It owns the unit, the caps, the ordering, and the finish.
- **Print the Anchor Table First** — So the morning review starts from the suspicious crops rather than a blind scrub. A default anchor on a 3A scene is where a bad crop hides.
- **Say What Wasn't Reviewed** — The report states plainly that the anchors went unchecked.

## One Gate, Not Two

The plan and the preview are presented together, because a layout is judged by watching it rather than by reading it.

- **Never Ask for Approval on Paper** — A scene list approved before rendering gets revised after rendering anyway, so the first stop is wasted.
- **Both Kinds of Feedback Arrive at Once** — Anchor corrections and layout rearrangements come back in the same message, so they belong to the same gate.
- **The Cost Is a Bounded Rebuild** — Changing the deliverable count on review means making that many assets again. Assets take minutes and a render takes hours, so rendering the preview first is the cheaper order.

## Report Findings

At the review gate, print the plan and the preview together:

- **Deliverables** — Count, each cut's title and duration, and the arithmetic that produced the count.
- **Scenes** — Per cut: index, layout, duration, and source clip per tile.
- **Anchors** — A table of every anchor other than `mc`, with its timecode, tile, value, and reason, so a correction can be sent back as `00:38 → bottom lc`.
- **Assets** — Each background and bed with its duration, and the shared palette.
- **Preview** — The path to `render/test_preview/test_preview.mp4`, or one `test_preview_video_<n>.mp4` per deliverable.
- **Your Next Step** — Send anchor corrections and any layout rearrangement in one message, or run `ace-weaver render` in the project folder to accept the plan as rendered.

## Rules Baked In

- **Never Propose a Speed Change or a Trim** — Both are the operator's call and stay unmentioned unless the operator raises them first. When a clip is longer than its scene, widen the scene.
- **A Scene Lasts As Long As Its Longest Clip** — A still image's clip length is the seconds in its name, and an animated image's is the length of its own frames. Shorter tiles freeze on their last frame for the rest of the scene. `ace-weaver render` measures the clips again before every render, so the frame numbers never go stale.
- **Parked Clips Are Invisible** — A clip in `public/clips/unused/` appears in no proposal, no scene file, and no palette sample.
- **Idempotent** — Re-running on a built project reports again without re-authoring what already exists.

## Worked Example

Invocation: `/build-video padel-30 --park 25,37`

1. Clips 25 and 37 move to `public/clips/unused/`.
2. `ace-weaver scenes` reads the 39 labeled clips and writes `public/scenes/scenes.json`.
3. `/draft-composition` totals 291 s of body footage, so two deliverables at roughly 146 s each, and writes `scenes_video_1.json` and `scenes_video_2.json`.
4. Two backgrounds and two beds build in parallel on one sampled palette, and each path goes into its scene file.
5. `ace-weaver preview` renders the uncommon-layout scenes of both deliverables, and the Skill stops with the report.

## Out of Scope

- **Launching the Overnight Render** — `ace-weaver render`.
- **Unlabeled Clips** — `ace-weaver enumerate`, then the operator labels them.
- **Cleanup and Archiving** — `/wrap-video`.

## Supplementary Reading

Optional pointers for a human reader. The body above is self-contained, and the agent never needs to follow them to complete a run.

- `README.md` in the `ace-weaver` folder — Every `ace-weaver` command this Skill runs.
