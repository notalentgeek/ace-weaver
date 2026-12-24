---
name: render-background-sound
description: Render a SuperCollider bed recipe (`.scd`) with `ace-weaver bed`, which folds its 35 s into a seamless 30 s loop, checks the length and the join, and places the bed in an ace-weaver project's `public/audio/` folder. Pairs with `/draft-background-sound`, the authoring half. Refuses a recipe whose `\crackle` SynthDef doesn't set amp 0.0. Triggered by phrases like "render the dusk bed for padel-30", "render the audio bed", or "/render-background-sound <scd> <project>". Don't use it for the visual background (that is `/render-background-visual`) or to author a recipe.
user_invocable: true
---

# /render-background-sound

Render a SuperCollider bed recipe and place the 30 s bed in `public/audio/`. It is the rendering half of the bed track in `/build-video`. The authoring half is `/draft-background-sound`.

- **A Thin Wrapper** — Resolves the operator's words into one `ace-weaver bed` command, then runs it.
- **Reproducible Without a Model** — Running the same command again gives the same fold. A recipe with unseeded noise sounds slightly different on every render.

## Arguments

- **`<scd>`** — A recipe, normally `public/audio/recipe/<motif>.scd` in the project. Accept a full path or the motif name, and ask when a name matches more than one recipe.
- **`<project>`** — The `ace-weaver` project folder, the one holding `public/project.json`.
- **`<name>`** — The bed's name without `.wav`. Pass the full dated name `/draft-background-sound` printed, because the recipe itself has a short name.
- **`<no-fold>`** — Optional. Copy the render as it is, without the fold or the checks. Only for a recipe that renders a full-length bed with a closing tail.
- **`<allow-crackle>`** — Optional. Skip the crackle check. Only for a bed that never goes through loudness normalization, and every `ace-weaver` deliverable does.

## Execution

1. **Resolve Every Argument** — Concrete paths. Ask before running when any argument is unclear.
2. **Run the Command** — Inside the project folder:

   ```bash
   ace-weaver bed <recipe.scd> --name=<full dated name> [--allow-crackle] [--no-fold]
   ```

   It does 5 things in order:
   - **Crackle Check** — It stops on a `\crackle` without amp 0.0. Loudness normalization lifts the -67 dB `Dust2` ticks into audible clicks. Never retry with `--allow-crackle` on your own. Tell the operator, and fix the recipe instead.
   - **Render** — It renders the recipe in Docker, in `render/bed-check/<recipe>/`, outside `public/`, because Remotion copies all of `public/` on every render. The recipe's `recordNRT` path must be `rendered/<recipe name>.wav`. The first run builds the `ace-weaver-supercollider` image.
   - **Fold** — It adds the last 5 s onto the first 5 s, and cuts the file to exactly 1,323,000 samples, 30 s at 44.1 kHz.
   - **Length and Join Checks** — Any other sample count stops it, because one sample off shifts every later join. The step from the last sample back to the first must fall inside the bed's own 99.9th-percentile step, or the join is a click.
   - **Listening File** — Three loops back to back, 90 s, in `render/bed-check/<recipe>/`.
3. **A Failed Check Writes No Bed** — Report the error. A click usually comes from a modulator that doesn't finish whole cycles in 30 s, or a note scheduled past 30 s. Fix the recipe with step 3 of `/draft-background-sound`, then render again.
4. **Report** — `ace-weaver bed` never overwrites a bed and takes `_v2`, `_v3`, and so on instead, so report the path it printed. Ask the operator to play the listening file once.

## Constraints

- **No Render-Time Edits** — Never change the recipe here. Edit the `.scd` first, or author a variant with `/draft-background-sound`, then render again.
- **The Hiss Isn't Checked** — The check matches only the `\crackle` token. A recipe that names its noise `\hiss` passes, so a `\hiss` must be removed by hand.

## Report Findings

- **Output Path** — A 30 s, 24-bit, 44.1 kHz stereo wav in `public/audio/`.
- **The Two Check Lines** — As the command printed them.
- **Listening File** — Its path in `render/bed-check/`.

## Worked Example

Operator: "Render the dusk bed for padel-30."

1. `dusk` → `public/audio/recipe/dusk.scd` in project 30, the only match.
2. `ace-weaver bed public/audio/recipe/dusk.scd --name=2000_01_01_lo_fi_bed_padel_30_dusk` passes the crackle check, renders, folds, and passes both checks.
3. The bed lands at `public/audio/2000_01_01_lo_fi_bed_padel_30_dusk.wav`, and the Skill names the listening file.

## Out of Scope

- **Authoring a Recipe** — `/draft-background-sound`.
- **Rendering the Visual Background** — `/render-background-visual`.
