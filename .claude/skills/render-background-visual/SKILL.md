---
name: render-background-visual
description: Render a portrait Processing sketch (`.pde`) to mp4 in an ace-weaver project's `public/backgrounds/` folder with `ace-weaver background`. Pairs with `/draft-background-visual`, the authoring half. Triggered by phrases like "render the chevron sketch for padel-30", "render the background mp4", or "/render-background-visual <sketch> <project>". Don't use it for a sketch that isn't portrait, for the audio bed (that is `/render-background-sound`), or to author a sketch.
user_invocable: true
---

# /render-background-visual

Render a portrait Processing sketch to mp4 in `public/backgrounds/`. It is the rendering half of the background track in `/build-video`.

- **A Thin Wrapper** — Resolves the operator's words into one `ace-weaver background` command, then runs it.
- **Reproducible Without a Model** — Running the same command again gives the same result.

## Family

| Skill                       | Role                                                   |
| --------------------------- | ------------------------------------------------------ |
| `/render-background-visual` | This Skill: renders a portrait sketch into the project |
| `/draft-background-visual`  | The authoring half: writes the sketch                  |
| `/render-background-sound`  | The audio sibling: renders the bed                     |

This is a living-document table — add rows as new contexts are identified.

## Arguments

- **`<sketch>`** — A sketch folder holding `<folder name>.pde`, normally in the project's `public/backgrounds/recipe/`. Accept a full path or the folder name, and ask when a name matches more than one folder.
- **`<project>`** — The `ace-weaver` project folder, the one holding `public/project.json`.
- **`<seconds>`** — Optional. Left out, `ace-weaver background` renders the longest deliverable rounded up to a whole 10 s, which is the right length for nearly every background.
- **`<name>`** — Leave it out, so the mp4 takes the sketch folder's name, and a reader finds the source of any background by its name. Pass `--name` only when the operator asks for another name.

## Constraints

- **Portrait Only** — The sketch must call `size(1080, 1920)`. Stop on any other size.
- **No Render-Time Edits** — Never change the sketch here. Edit the `.pde` first, then render again.

## Execution

1. **Resolve Every Input** — A concrete sketch path, and the project. Ask before running when any input is unclear.
2. **Run the Command** — In the project folder:

   ```bash
   cd <project> && ace-weaver background <sketch-folder> [--seconds=<s>]
   ```

   It checks the `.pde`, draws the frames with Processing under `render/`, stitches them with the project's FFmpeg, and deletes the frames.
3. **Report the Output Path** — `ace-weaver background` never overwrites a file and takes `_v2`, `_v3`, and so on instead, so report the path it printed.

## Report Findings

- **Output Path** — The path the command printed.
- **Length** — The seconds rendered, and whether they came from the deliverables or from `--seconds`.

## Worked Example

Operator: "Render the chevron sketch for padel-30."

1. `chevron sketch` → `public/backgrounds/recipe/floodlight_chevron_drift_portrait/`, the only match.
2. `ace-weaver background public/backgrounds/recipe/floodlight_chevron_drift_portrait` renders the longest deliverable, 146.3 s, rounded up to 150 s.
3. The Skill prints `public/backgrounds/floodlight_chevron_drift_portrait.mp4`.

## Out of Scope

- **Authoring a Sketch** — `/draft-background-visual`.
- **Rendering the Bed** — `/render-background-sound`.
