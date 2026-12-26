---
name: draft-background-sound
description: Author a SuperCollider bed recipe (`.scd`) for an ace-weaver project, in `public/audio/recipe/<motif>.scd`, plus a Markdown brief. The recipe is a seamless 30 s loop rendered as 35 s, so its ringing folds onto the start, and it carries no crackle. Starts from a local starter or from the skeleton in this file. Writes source only and renders nothing. Triggered by phrases like "draft an audio bed for padel-30", "write a chill lo-fi recipe", or "draft the bed for this project". Don't use it to render a recipe (that is `/render-background-sound`), to author the visual background, or to plan scenes.
user_invocable: true
---

# /draft-background-sound

Authoring step for the bed of an `ace-weaver` project. It is the drafting half of the bed track in `/build-video`.

- **Produces** — One SuperCollider recipe in the project's `public/audio/recipe/`, a seamless 30 s loop, plus a Markdown brief of its choices.
- **After the Run** — The operator reviews the recipe, and `/render-background-sound` renders it with `ace-weaver bed`.
- **Self-Contained** — Every fact needed to write the recipe is in this file, and the starters are working examples.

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

### Starters

- **Where** — Every `.scd` in `starter/sound/` of the `ace-weaver` checkout, one or more per finished project. `/wrap-video` copies each one there unchanged, so each one already loops, carries no crackle, and writes its render where `ace-weaver bed` looks for it.
- **Finding the Folder** — `"$(dirname "$(readlink -f "$(command -v ace-weaver)")")/starter/sound"`. The path resolves through the `ace-weaver` command, so it works from a session in a project folder too.
- **Picking One** — The starter closest to the mood, judged by its header comment: genre, tempo, and key. When two fit equally, take the newest file. Keep its structure: the SynthDefs, the score, the master chain, and the `recordNRT` call. Change the tempo, the key, the progression, and the voices to fit the mood.
- **Git Ignores `starter/`** — The starters stay on this machine, so a fresh install has none.

### No Starter Yet

A fresh install has nothing in `starter/sound/`. Start from the skeleton below. It already loops in exactly 30 s, has no crackle, and writes its render where `ace-weaver bed` looks for it. Change `motif`, the tempo, the chords, and the voices to fit the mood. The skeleton was checked with a real `ace-weaver bed` render, and the step at its join was far inside the limit.

#### Lo-Fi Skeleton

Kick, snare, swung hats, a sine bass, and Rhodes-ish keys over five chords, into a master with a tape wobble and a soft clip.

```supercollider
// ============================================================
// Lo-Fi Bed Skeleton
// ============================================================
// 30 s seamless loop, 80 BPM, 4/4, F major. 10 bars of 3 s, one chord
// each: Fmaj7 Em7 Am7 Dm7 Bbmaj7, twice. Renders 35 s, and no note
// starts at or after 30 s. The master's two wobbles run at 0.3 Hz
// (9 cycles in 30 s) and 0.2 Hz (6 cycles). No crackle, no hiss.
// ============================================================

(
var motif = "skeleton";
var bpm = 80;
var beatDur = 60 / bpm;
var barDur = beatDur * 4;
var numBars = 10;
var renderDur = 35.0;
var score = Score.new;
var fxBus = 10;

// Per chord: [bass root, four chord tones]
var chords = [
    [ 43.65, 220.00, 261.63, 329.63, 349.23 ],   // Fmaj7
    [ 41.20, 196.00, 246.94, 293.66, 329.63 ],   // Em7
    [ 55.00, 220.00, 261.63, 329.63, 392.00 ],   // Am7
    [ 36.71, 220.00, 261.63, 293.66, 349.23 ],   // Dm7
    [ 58.27, 233.08, 293.66, 349.23, 440.00 ],   // Bbmaj7
];

// ===================== SynthDefs =====================

SynthDef(\kick, { |out=0, amp=0.3|
    var env = EnvGen.kr(Env.perc(0.002, 0.3), doneAction: 2);
    var sig = SinOsc.ar(EnvGen.kr(Env.new([120, 50], [0.08], \exp)));
    Out.ar(out, Pan2.ar(sig * env * amp, 0));
}).writeDefFile;

SynthDef(\snare, { |out=0, amp=0.08|
    var env = EnvGen.kr(Env.perc(0.001, 0.18), doneAction: 2);
    var sig = HPF.ar(WhiteNoise.ar, 1500) + (SinOsc.ar(200) * 0.4);
    Out.ar(out, Pan2.ar(sig * env * amp, 0));
}).writeDefFile;

SynthDef(\hat, { |out=0, amp=0.02, pan=0.2|
    var env = EnvGen.kr(Env.perc(0.002, 0.04), doneAction: 2);
    Out.ar(out, Pan2.ar(HPF.ar(WhiteNoise.ar, 8000) * env * amp, pan));
}).writeDefFile;

SynthDef(\bass, { |out=0, freq=44, amp=0.25, dur=2.8|
    var env = EnvGen.kr(Env.linen(0.01, dur * 0.8, dur * 0.2), doneAction: 2);
    var sig = LPF.ar(SinOsc.ar(freq) + (Saw.ar(freq) * 0.1), 260);
    Out.ar(out, Pan2.ar(sig * env * amp, 0));
}).writeDefFile;

SynthDef(\keys, { |out=0, freq=440, amp=0.04, dur=2.8, pan=0|
    var env = EnvGen.kr(Env.new([0, 1, 0.5, 0], [0.01, 0.4, dur]), doneAction: 2);
    var sig = SinOsc.ar(freq) + (SinOsc.ar(freq * 2) * 0.2);
    sig = FreeVerb.ar(LPF.ar(sig, 3000) * env * amp, 0.35, 0.8, 0.4);
    Out.ar(out, Pan2.ar(sig, pan));
}).writeDefFile;

// Master: slow tape wobble, gentle filters, soft clip. No fade, because
// the fold in `ace-weaver bed` joins the seam.
SynthDef(\master, { |in=10, out=0|
    var sig = In.ar(in, 2);
    sig = DelayC.ar(sig, 0.05, SinOsc.kr(0.3, 0, 0.0005, 0.0025) + SinOsc.kr(0.2, 0, 0.0002));
    sig = HPF.ar(LPF.ar(sig, 8500), 35);
    Out.ar(out, (sig * 1.4).tanh * 0.9);
}).writeDefFile;

// ===================== Setup =====================
score.add([0.0, [\g_new, 1, 0, 0]]);
score.add([0.0, [\g_new, 2, 3, 1]]);
score.add([0.0, [\s_new, \master, 9000, 0, 2, \in, fxBus, \out, 0]]);

// ===================== Events =====================
numBars.do { |bar|
    var barStart = bar * barDur;
    var chord = chords.wrapAt(bar);
    var hit = { |beat, def, args|
        score.add([barStart + (beat * beatDur), [\s_new, def, -1, 0, 1, \out, fxBus] ++ args]);
    };

    // Kick on 1 and 3, snare on 2 and 4, swung 8th-note hats
    [0, 2].do { |b| hit.(b, \kick, []) };
    [1, 3].do { |b| hit.(b, \snare, []) };
    4.do { |b| [0, 0.58].do { |off| hit.(b + off, \hat, []) } };

    // Bass and chord on the downbeat
    hit.(0, \bass, [\freq, chord[0]]);
    chord[1..4].do { |f, i| hit.(0, \keys, [\freq, f, \pan, (i - 1.5) * 0.25]) };
};

score.add([renderDur, [\n_free, 9000]]);

score.sort;
score.recordNRT(
    "/tmp/sc-osc-cmd",
    "/project/rendered/" ++ motif ++ ".wav",
    sampleRate: 44100, headerFormat: "WAV", sampleFormat: "int24",
    options: ServerOptions.new.numOutputBusChannels_(2).numAudioBusChannels_(128).memSize_(262144),
    duration: renderDur,
    action: { ("Done! rendered/" ++ motif ++ ".wav").postln; 0.exit }
);
)
```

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

Take the closest starter, per "Starters". With none, take the skeleton in "No Starter Yet". Take another source only when the operator names one.

### Step 3 — Write the Files

- **The Recipe** — `<project>/public/audio/recipe/<motif>.scd`, from the starting point, per "SuperCollider Rules". Create `recipe/` when it is absent.
- **The Brief** — `<project>/public/audio/recipe/<motif>-brief.md`: a `# <motif>` heading with the `.wav` name, then the tempo, key, progression, bar count, instruments, the loop check, the master chain, the departures, and the starting point.

### Step 4 — Check the Loop

Walk the recipe against "Seamless Loop" and "Known Pitfalls": the bar count, the 35 s render, no note at or after 30 s, and every whole-loop modulator at `n / 30` Hz.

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
