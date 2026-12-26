---
name: draft-composition
description: Plan the deliverables of an ace-weaver project from the scene file `ace-weaver scenes` wrote. Follows the rules in the prompt `ace-weaver scenes` prints, decides how many deliverables the footage makes, which clips go in each, the scene order, and the hook, then writes `public/scenes/scenes.json`, or one `scenes_video_<n>.json` per deliverable, and runs `ace-weaver retime`, `ace-weaver fix --yes`, `ace-weaver compositions`, and `ace-weaver render check`. Called by `/build-video`; triggered directly by phrases like "design the layout for padel-30", "/draft-composition <project-folder>", or "how should I arrange these clips into scenes?". Don't use it before `ace-weaver scenes` has written the scene file, to make the background or the bed, or to render.
user_invocable: true
---

# /draft-composition

The layout judgement of an `ace-weaver` project. `ace-weaver scenes` has already read every clip name, measured every clip, and grouped consecutive clips with one layout into scenes. This Skill decides what only a person or a model can decide, and leaves every number to `ace-weaver`.

- **Entry Condition** — `public/scenes/scenes.json` exists, written by `ace-weaver scenes`.
- **Called By** — `/build-video`. It is machinery rather than a stage, so it is rarely invoked directly.
- **The Rules Live in One Place** — Part A of `data/scene-prompt.txt`, the prompt `ace-weaver scenes` prints for a chat. This Skill reads that prompt at run time and keeps no copy of the rules.

## Arguments

Invocation Form: `/draft-composition <project-folder>`.

- **`<project-folder>`** — An `ace-weaver` project folder, the one holding `public/project.json`. Ask when invoked bare.
- **One Project per Run** — No multi-project mode.

## What `ace-weaver` Already Did, and What Is Left

| Job                                                             | Done By                   |
| --------------------------------------------------------------- | ------------------------- |
| Read each clip's layout, anchor, fit, and shot types            | `ace-weaver scenes`       |
| Measure each clip, and group consecutive same-layout clips      | `ace-weaver scenes`       |
| Work out every frame number, `total_frames`, and the warnings   | `ace-weaver retime`       |
| Name each scene file's `comp_id` and title                      | `ace-weaver fix`          |
| Check each scene file against the schema and the length rules   | `ace-weaver render check` |
| Decide the deliverable count, the grouping, the order, the hook | **This Skill**            |
| Suggest a better layout or anchor than the label's              | **This Skill**            |

This is a fixed table — don't add rows.

## Execution

1. **Read the Rules** — Run `ace-weaver scenes --dry-run --force` inside the project. It writes nothing and prints the filled prompt between a `START` line and an `END` line. Part A of that prompt holds every rule for the plan. Its Part B is meant for a chat, so step 5 below replaces it.
2. **Read the Project** — `public/project.json` for the sport and the frame rate, and every file in `public/scenes/`. Run `ace-weaver render check` and keep its findings for the report.
3. **Plan** — Apply Part A to the scene files on disk, and work out the plan it describes under THE PLAN. "Me" in the prompt is the operator.
4. **Ask Where Part A Says to Ask** — More than one video, no layout-1 clip for the hook, or a clip that fits nowhere.
5. **Write** — One video: rewrite `public/scenes/scenes.json` in its new order. Several: one `public/scenes/scenes_video_<n>.json` each, built from the scenes and tiles of `scenes.json`, and leave `scenes.json` as `ace-weaver scenes` wrote it. `ace-weaver` renders the `scenes_video_<n>.json` files once any exists.
6. **Let `ace-weaver` Do the Numbers** — Run these 4 commands in order, and fix any error `ace-weaver render check` reports before going on:
   - `ace-weaver retime` — Rewrites every frame number and `total_frames`.
   - `ace-weaver fix --yes` — Names each file's `comp_id` and title from `public/project.json`.
   - `ace-weaver compositions` — Writes `deliverables.json` and copies `Root.tsx`. Without it, the type check fails.
   - `ace-weaver render check` — Checks every scene file.
7. **Report** — Print the report below and stop.

## Report Findings

- **The Plan** — As Part A describes it under THE PLAN, with each start time read from the retimed files.
- **`ace-weaver render check` Findings** — From step 2 and step 6.
- **Next Step** — `ace-weaver preview` renders the uncommon-layout scenes. An anchor correction comes back as `00:38 → bottom lc`, read by the scene whose window holds that second.

## Rules Baked In

- **Writes Scene Files Only** — Never `deliverables.json`, `Root.tsx`, or a media file. `ace-weaver compositions` writes the first two.
- **No Frame Numbers and No Frame Rate** — `ace-weaver retime` owns both.
- **No Git Operations** — No commits and no staging.
- **Idempotent** — Re-running on an unchanged project gives the same plan.

## Out of Scope

- **Reading Clip Names or Measuring Clips** — `ace-weaver scenes`.
- **Rendering** — `ace-weaver preview` and `ace-weaver render`.
- **The Background and the Bed** — `/draft-background-visual` and `/draft-background-sound`, with their render halves.
