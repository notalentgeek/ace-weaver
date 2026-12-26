---
name: draft-background-sound
description: Author a SuperCollider bed recipe (`.scd`) for an ace-weaver project. Takes a mood and a chord-progression preference, and writes `public/audio/recipe/<motif>.scd`, a seamless 30 s loop rendered as 35 s so its ringing folds onto the start, plus a Markdown brief documenting the choices. New recipes carry no crackle. Pairs with `/render-background-sound`, the rendering half. Triggered by phrases like "draft an audio bed for padel-30", "write a chill lo-fi recipe", or "draft the bed for this project". Don't use it to render a recipe (that is `/render-background-sound`), to author the visual background, or to design scene layouts.
user_invocable: true
---

# /draft-background-sound

Authoring step for the bed of an `ace-weaver` project. Produces a recipe for a seamless 30 s loop, plus a Markdown brief documenting the tempo, the chord progression, and the instruments. It is the drafting half of the bed track in `/build-video`.

- **Self-Contained** — Every fact needed to write the recipe is in this file, and the starter recipes are working examples.
- **Starter Recipes** — Every `.scd` in `starter/sound/` of the `ace-weaver` folder, one or more per finished project. `/wrap-video` copies each one there, unchanged, so each one already loops seamlessly, carries no crackle, and writes its render where `ace-weaver bed` looks for it. Git ignores `starter/`, so the starters stay on this machine, and a fresh install has none.
  - **Finding the Folder** — `"$(dirname "$(readlink -f "$(command -v ace-weaver)")")/starter/sound"`. The path resolves through the `ace-weaver` command, so it works from a session in a project folder too.

## Family

| Skill                                  | Owns                                                     |
| -------------------------------------- | -------------------------------------------------------- |
| `/draft-background-sound` (this Skill) | Authoring the `.scd` bed recipe plus its Markdown brief  |
| `/render-background-sound`             | Rendering a recipe to the 30 s bed with `ace-weaver bed` |
| `/draft-background-visual`             | Authoring the visual background                          |
| `/draft-composition`                   | Planning the scenes                                      |

This is a living-document table — add rows as new contexts are identified.

## Arguments

Resolve each argument from the operator's words:

- **No Target Duration** — Every bed is one 30 s loop, and the Kit repeats it for as long as the deliverable runs. A requested length is noted in the brief and changes nothing.
- **`<mood>`** — A short phrase for the project's emotional register. Map it to a starting tempo and key per the table below.
- **`<chord progression preference>`** — Optional. A named progression from the table below, or a free-form progression the operator supplies.
- **`<project>`** — The `ace-weaver` project folder, the one holding `public/project.json`.

### Mood → Starting Parameters

| Mood Phrase            | Starting BPM | Starting Key | Starting Progression                    |
| ---------------------- | ------------ | ------------ | --------------------------------------- |
| chill/nujabes          | 80           | F major      | Fmaj7 → Em7 → Am7 → Dm7                 |
| athletic/energetic     | 88           | E Dorian     | Em7 → A7, a Dorian walk                 |
| dusk/moody/melancholic | 80           | D minor      | Dm9 → Bbmaj7 → Gm7 → A7                 |
| jazzy                  | 80           | A minor      | Am7 → Dm7 → G7 → Cmaj7                  |
| chiptune               | 88           | E minor      | Em → C → G → D, square-wave arpeggios   |
| dub/half-time          | 72           | G minor      | Gm7 held, offbeat stabs through an echo |
| fast/liquid            | 160          | G minor      | Gm9 → Ebmaj9, liquid drum and bass      |

This is a living-document table — add rows as new contexts are identified.

When the mood phrase matches no row, pick the closest one and note the departure in the brief. Every starting BPM gives a whole number of bars in 30 s, per Step 3.

## Output Artifacts

Two files inside `<project>/public/audio/recipe/`, the recipe's home:

- **`<motif>.scd`** — The SuperCollider score. `/render-background-sound` renders it with `ace-weaver bed`.
- **`<motif>-brief.md`** — The brief: tempo, key, chord progression, bar count, the 30 s loop, instruments, each whole-loop modulator's rate and cycle count, and departures from the starter.

Naming:

- **Recipe Files Take the Motif Only** — The folder already names the project, so the recipe keeps only the motif: `dusk.scd` and `dusk-brief.md`.
- **The Rendered `.wav` Takes the Recipe's Name** — `dusk.scd` renders to `dusk.wav`, so a reader finds the source of any bed by its name. `ace-weaver bed` names it so by default.

## Guard Rails

- **Write Scope** — Write only inside the project's `public/audio/recipe/`.
- **No Crackle or Hiss** — A new recipe has no `\crackle` SynthDef and no `\hiss`, neither `Dust2` clicks nor a noise floor. When a starting recipe has them, delete the SynthDef and its `\s_new` line.
  - **Why** — Loudness normalization lifts their noise floor into audible clicks, and every deliverable is normalized.

## Execution

### Step 1 — Resolve Inputs

Resolve the mood, the chord progression, and the project. Ask the operator whenever an input is unclear.

### Step 2 — Pick a Starting Recipe

- **Default Source** — The starter in `starter/sound/` closest to the mood, judged by its header comment: genre, tempo, and key. When two fit equally, take the newest file. Copy its structure: the SynthDefs, the score, the master chain, and the `recordNRT` call, then change the tempo, the key, the progression, and the voices to fit the mood.
- **No Starter** — Write the recipe from the rules in this file: one outer evaluation block, the 30 s loop sized in step 3, a master chain, and the `recordNRT` call in step 5.
- **Another Source** — A recipe the operator names, such as one in an earlier project's `public/audio/recipe/`.

### Step 3 — Size the Loop to 30 s

Every bed is one loop of exactly 30 s: 900 frames at 30 fps and 1,323,000 samples at 44.1 kHz. The Kit repeats it for the deliverable's length.

- **A Whole Number of Bars in 30 s** — A 4/4 bar lasts `240 / BPM` seconds, so 30 s holds a whole number of bars only when the BPM is a multiple of 8: 72 gives 9 bars, 80 gives 10, 88 gives 11, 96 gives 12, 120 gives 15, 128 gives 16, and 160 gives 20.
- **The Chord Pattern Divides the Bar Count** — Such as a 5-bar or 10-bar pattern at 80 BPM. Only 64, 96, and 128 BPM fit the usual 4-bar pattern.
- **No Closing Tail** — The last bar leads back into the first, because the loop has no end. Don't sustain a final chord.
- **Render 35 s** — Set `duration` in `recordNRT` to 35: the 30 s loop plus 5 s for reverb and echo to ring out. Schedule no new note after 30 s. `ace-weaver bed` adds the last 5 s onto the first 5 s and cuts to exactly 30 s, so the start holds the ringing the previous loop leaves.
- **Every Whole-Loop Modulator Finishes Whole Cycles in 30 s** — A layer that runs for the whole loop, such as the master's tape wobble, needs a rate of `n / 30` Hz, so its value at the end matches its value at the start.
  - **Example** — `SinOsc.kr(0.28, ...)` completes 8.4 cycles and stops mid-swing. 0.3 Hz completes 9.
  - **No Random Flutter** — `LFNoise2.kr(1)` never repeats. Replace it with a second slow `SinOsc.kr` at another `n / 30` Hz rate.
  - **Per-Note Modulation Is Exempt** — A melody's 5.5 Hz vibrato starts and stops with each note.
- **Random Timing Shifts Stay Inside the Loop** — Any `rrand` jitter on a hit keeps the hit before 30 s.

### Step 4 — Leave Out Crackle and Hiss

Write no `\crackle` or `\hiss` SynthDef and no `\s_new` line for one, per the guard rail above.

### Step 5 — Write the `.scd`

- **Path** — `<project>/public/audio/recipe/<motif>.scd`. Create `recipe/` when it is absent.
- **Render Path** — The `recordNRT` path is `"/project/rendered/<motif>.wav"`, and the `Done!` line names `rendered/<motif>.wav`. `ace-weaver bed` mounts the recipe's working folder as `/project` and looks for the render there.
- **Structure** — Wrap the whole composition in a single `(...)` evaluation block, use `Score.new` plus `score.add([time, [\s_new, ...]])`, and end with `score.sort; score.recordNRT(..., action: { 0.exit })`.
- **No Nested Evaluation Block** — Don't nest a separate `(...)` block inside the outer one. `sclang` hangs silently on that, `scsynth` never starts, and the render writes nothing. Inline the variable declarations of a later section into the main flow instead.

### Step 6 — Write the Brief

Place it at `<project>/public/audio/recipe/<motif>-brief.md`, with:

- **H1 Heading** — `# <motif>`, followed by the `.wav` name, `<motif>.wav`.
- **Core Parameters** — BPM, key, chord progression, and the bar count in the 30 s loop.
- **Instruments** — The SynthDefs the recipe uses.
- **Loop Check** — Each whole-loop modulator with its rate and its cycle count in 30 s.
- **Master Chain** — The master's wobble, filters, and soft clip. Don't leave the master chain out, because it glues the voices together.
- **Departures** — Differences from the starting recipe, such as "80 BPM instead of 160 for a chill feel".
- **Provenance** — Which recipe this draft started from.

## Report Findings

Print the `.scd` path and the brief path, so the operator can review the draft or run `/render-background-sound` at once.

## Worked Example

Operator: "Draft a dusk bed for padel-30."

1. Resolve `padel-30` → the project folder. `dusk` → 80 BPM, D minor.
2. Start from the closest starter, a fast drum-and-bass bed, and slow it to 80 BPM with a pad, an upright bass, and a soft kit.
3. At 80 BPM a bar lasts 3 s, so 30 s holds 10 bars. Use a 5-bar chord pattern twice, with no closing tail.
4. Set the tape wobble to 0.3 Hz (9 cycles in 30 s), and the flutter to a 0.2 Hz `SinOsc` (6 cycles).
5. Set `recordNRT`'s path to `/project/rendered/dusk.wav` and its `duration` to 35, with no note after 30 s.
6. Write `public/audio/recipe/dusk.scd` and `dusk-brief.md`, then print both paths. The bed will be `dusk.wav`.

## Out of Scope

- **Rendering the Recipe** — `/render-background-sound` owns the render half.
- **Authoring the Visual Background or Planning Scenes** — The sibling Skills in the Family table above.
