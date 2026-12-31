---
name: draft-background-sound
description: Author a SuperCollider bed recipe (`.scd`) for an ace-weaver project, in `public/audio/recipe/<motif>.scd`, plus a Markdown brief. The recipe is a seamless 30 s loop rendered as 35 s, so its ringing folds onto the start, and it carries no crackle. Follows the structure of `skeleton/skeleton.scd` in the `ace-weaver` folder, and takes the closest local starter as its model. Writes source only and renders nothing. Triggered by phrases like "draft an audio bed for padel-30", "write a chill lo-fi recipe", or "draft the bed for this project". Don't use it to render a recipe (that is `/render-background-sound`), to author the visual background, or to plan scenes.
user_invocable: true
---

# /draft-background-sound

Authoring step for the bed of an `ace-weaver` project. It is the drafting half of the bed track in `/build-video`.

- **Produces** — One SuperCollider recipe in the project's `public/audio/recipe/`, a seamless 30 s loop, plus a Markdown brief of its choices.
- **After the Run** — The operator reviews the recipe, and `/render-background-sound` renders it with `ace-weaver bed`.
- **Two Sources** — `skeleton/skeleton.scd` sets the structure, and the starters are working examples of it. Every other fact needed to write the recipe is in this file.

## Family

| Skill                       | Owns                                                        |
| --------------------------- | ----------------------------------------------------------- |
| `/draft-background-sound`   | Authoring the `.scd` bed recipe plus its brief (this Skill) |
| `/render-background-sound`  | Rendering a recipe to the 30 s bed with `ace-weaver bed`    |
| `/draft-background-visual`  | Authoring the Processing background sketches                |
| `/render-background-visual` | Rendering a sketch with `ace-weaver background`             |
| `/draft-composition`        | Planning the scenes                                         |

This is a living-document table — add rows as new contexts are identified.

## Arguments

Argument shape: `/draft-background-sound [<project-folder>] [<free-form message>]`. Both positionals are optional and are told apart by content.

- **First Positional That Is an `ace-weaver` Project Folder** — Read as `<project-folder>`, the folder holding `public/project.json`, as a full path or the folder name, such as `30-2000-01-01-padel-north-court-group-session`. Ask when it is missing.
- **Everything Else, Joined With Spaces** — Read as `<free-form message>`: the mood, and optionally a chord progression from the table in "SuperCollider Rules" or one the operator writes out.
- **No Target Duration** — Every bed is one 30 s loop, and the Kit repeats it for as long as the deliverable runs. A requested length is noted in the brief and changes nothing.

Valid invocations:

- `/draft-background-sound 30-2000-01-01-padel-north-court-group-session` — The default mood, chill, from the closest starter or the skeleton
- `/draft-background-sound 30-2000-01-01-padel-north-court-group-session "dusk, moody"` — The dusk row of the mood table
- `/draft-background-sound 30-2000-01-01-padel-north-court-group-session "jazzy, Am7 Dm7 G7 Cmaj7"` — A mood with the operator's own progression

## Output Artifacts

Files, in `<project>/public/audio/recipe/`:

- **`<motif>.scd`** — The SuperCollider score. `/render-background-sound` renders it with `ace-weaver bed`.
- **`<motif>-brief.md`** — The brief: tempo, key, chord progression, bar count, instruments, each whole-loop modulator's rate and cycle count, and departures from the starting point.

Naming:

- **The Recipe Takes the Motif Only** — The project folder already names the project, so the recipe keeps only the motif: `dusk.scd` and `dusk-brief.md`.
- **The Render Takes the Recipe's Name** — `dusk.scd` renders to `dusk.wav`, so a reader finds the source of any bed by its name. `ace-weaver bed` names it so by default.

## Guard Rails

- **Write Scope** — Write only inside the project's `public/audio/recipe/`.
- **Never Render** — This Skill writes source. `/render-background-sound` renders, when the operator has reviewed the draft.
- **Never Commit to Git** — The operator commits when satisfied.
- **No Overwrites** — An existing recipe is never overwritten. A taken motif gets `_2`, then `_3`.
- **No Crackle or Hiss** — A new recipe has no `\crackle` SynthDef and no `\hiss`, neither `Dust2` clicks nor a noise floor. Loudness normalization lifts their noise floor into audible clicks, and every deliverable is normalized.

## Starting Points

Both folders are in the `ace-weaver` folder: `"$(dirname "$(readlink -f "$(command -v ace-weaver)")")"`. The path resolves through the `ace-weaver` command, so it works from a session in a project folder too.

### The Skeleton

**Read `skeleton/skeleton.scd` before writing any recipe, also when a starter is the model.** It is a complete lo-fi bed, and every recipe has its structure. Git tracks the file, so every install has it.

- **The Sections, in This Order** — `Settings`, `Notes`, `Voices`, `Master`, `Setup`, `Events`, and `Render`.
- **Copied Unchanged** — `Setup`, `Render`, and the `hit` function at the start of `Events`. The `Render` section writes the render where `ace-weaver bed` looks for it.
- **Filled In** — The names and numbers in `Settings`, everything in `Notes` and `Voices`, the filter and level numbers in `Master`, and the notes in `Events`.
- **The Header** — The title, the channel the video is for, the tempo and key line, then `VOICES`, `FIT TO THE VIDEO`, and `LOOP`. Leave the `Written for` line out when the channel is unknown.
- **The Voices Are Sorted by Name** — One comment above each SynthDef says what it is.

### Starters

- **Where** — Every `.scd` in `starter/sound/`, one or more per finished project. Each one already loops and carries no crackle.
- **Picking One** — The starter closest to the mood, judged by its header comment: genre, tempo, and key. When two fit equally, take the newest file. Change the tempo, the key, the progression, and the voices to fit the mood.
- **The Skeleton Wins on Structure** — `/wrap-video` copies a finished project's recipe unchanged, so a starter can have another layout. Take its voices and its patterns, and put them into the sections of the skeleton.
- **Git Ignores `starter/`** — The starters stay on this machine, so a fresh install has none.

### No Starter Yet

Start from the skeleton alone. It already loops in exactly 30 s and has no crackle: a kick, a snare, swung hats, a round bass, and soft keys over five chords, into a master with a tape wobble and a soft clip. Change `motif`, the tempo, the chords, and the voices to fit the mood.

### Another Source

A recipe the operator names, such as one in an earlier project's `public/audio/recipe/`.

## SuperCollider Rules

### Moods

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

- **No Matching Row** — Pick the closest row and note the departure in the brief.
- **Render Path** — The `recordNRT` path is `"/project/rendered/<motif>.wav"`, and the `Done!` line names `rendered/<motif>.wav`. `ace-weaver bed` mounts the recipe's working folder as `/project` and looks for the render there.
- **One Evaluation Block** — Wrap the whole composition in a single `(...)` block, use `Score.new` plus `score.add([time, [\s_new, ...]])`, and end with `score.sort; score.recordNRT(..., action: { 0.exit })`.
- **The Master Chain Stays** — The master's wobble, filters, and soft clip glue the voices together.

## Seamless Loop

**Every bed is one loop of exactly 30 s**: 900 frames at 30 fps and 1,323,000 samples at 44.1 kHz. The Kit repeats it for the deliverable's length, so a seam would show as a click.

- **A Whole Number of Bars per Loop** — A 4/4 bar lasts `240 / BPM` seconds, so 30 s holds a whole number of bars only when the BPM is a multiple of 8: 72 gives 9 bars, 80 gives 10, 88 gives 11, 96 gives 12, 120 gives 15, 128 gives 16, and 160 gives 20.
- **The Chord Pattern Divides the Bar Count** — Such as a 5-bar or 10-bar pattern at 80 BPM. Only 64, 96, and 128 BPM fit the usual 4-bar pattern.
- **No Closing Tail** — The last bar leads back into the first, because the loop has no end. Don't sustain a final chord.
- **Render 35 Seconds** — Set `duration` in `recordNRT` to 35: the 30 s loop plus 5 s for reverb and echo to ring out. Schedule no new note at or after 30 s. `ace-weaver bed` adds the last 5 s onto the first 5 s and cuts to exactly 30 s.
- **Whole Cycles per Loop** — A modulator that runs for the whole loop, such as the master's tape wobble, needs a rate of `n / 30` Hz, so its value at the end matches its value at the start. `SinOsc.kr(0.28)` completes 8.4 cycles and stops mid-swing, and 0.3 Hz completes 9.
- **Per-Note Modulation Is Exempt** — A melody's 5.5 Hz vibrato starts and stops with each note.
- **The Check** — `ace-weaver bed` prints the step at the join, and writes `<motif>_x3.wav`, three loops in a row to listen to.

## Known Pitfalls

Found while authoring earlier recipes. The skeleton already avoids them, so don't undo the fixes when changing it.

- **Nested Evaluation Block** — A `(...)` block inside the outer one makes `sclang` hang silently. `scsynth` never starts, and the render writes nothing. Inline the variable declarations of a later section into the main flow instead.
- **Random Flutter** — `LFNoise2.kr(1)` never repeats, so the loop can't join. Use a second slow `SinOsc.kr` at another `n / 30` Hz rate.
- **Random Timing Past the Loop** — An `rrand` jitter on a hit near the end can push it past 30 s. Keep every hit before 30 s.
- **Crackle From an Older Recipe** — A starter written before the rule may carry a `\crackle` SynthDef. Delete the SynthDef and its `\s_new` line.

## Execution

### Step 1 — Resolve Inputs

Resolve the project and the message: the mood, and the progression when one is given. Ask the operator whenever an input is unclear.

### Step 2 — Pick a Starting Point

Read the skeleton, per "The Skeleton". Then take the closest starter as the model, per "Starters". With none, start from the skeleton alone. Take another source only when the operator names one.

### Step 3 — Write the Files

- **The Recipe** — `<project>/public/audio/recipe/<motif>.scd`, in the sections of the skeleton, per "SuperCollider Rules". Create `recipe/` when it is absent.
- **The Brief** — `<project>/public/audio/recipe/<motif>-brief.md`: a `# <motif>` heading with the `.wav` name, then the tempo, key, progression, bar count, instruments, the loop check, the master chain, the departures, and the starting point.

### Step 4 — Check the Structure and the Loop

Compare the sections, `Setup`, `hit`, and `Render` with the skeleton. Then walk the recipe against "Seamless Loop" and "Known Pitfalls": the bar count, the 35 s render, no note at or after 30 s, and every whole-loop modulator at `n / 30` Hz.

### Step 5 — Report

Report per "Report Findings".

## Report Findings

Print the recipe path, the brief path, the starting point, and the bed it renders to, so the operator can review the draft or run `/render-background-sound` at once.

## Worked Example

Operator: `/draft-background-sound 30-2000-01-01-padel-north-court-group-session "dusk"`

1. The project resolves, and `dusk` reads as 80 BPM in D minor.
2. `starter/sound/` holds one fast drum-and-bass starter, so the skeleton is the closer start.
3. At 80 BPM a bar lasts 3 s, so 30 s holds 10 bars. A 5-bar pattern, Dm9 Bbmaj7 Gm7 A7 Dm9, plays twice, with no closing tail.
4. The wobbles stay at 0.3 Hz and 0.2 Hz, and `motif` becomes `dusk`.
5. `public/audio/recipe/dusk.scd` and `dusk-brief.md` are written, and the bed will be `dusk.wav`.

## Out of Scope

- **Rendering the Recipe** — `/render-background-sound` owns the render half.
- **Authoring the Visual Background or Planning Scenes** — The sibling Skills in the Family table above.
- **Changing an Existing Recipe in Place** — The Skill writes a new recipe at a free name.
