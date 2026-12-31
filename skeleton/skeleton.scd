// ============================================================
// <Genre> Bed: <Motif>
// Written for `<channel>`, Not Part of `ace-weaver`
// ============================================================
// 30 s seamless loop, 80 BPM, 4/4, F major. 10 bars of 3 s, one chord each:
// Fmaj7 Em7 Am7 Dm7 Bbmaj7, twice.
//
// VOICES: Soft keys, a round bass, a kick, a light snare, and swung 8th-note
// hats.
//
// FIT TO THE VIDEO: The groove never stops, so the bed fits a video of any
// length.
//
// LOOP: Renders 35 s, and no note starts at or after 30 s. The master's two
// wobbles run at 0.3 Hz (9 cycles in 30 s) and 0.2 Hz (6 cycles). No crackle
// and no hiss.
// ============================================================

(
// ============================================================
// Settings
// ============================================================

var motif = "skeleton";
var bpm = 80;
var beatsPerBar = 4;
var numBars = 10;
var beatDur = 60 / bpm;
var barDur = beatDur * beatsPerBar;
var renderDur = 35.0;
var score = Score.new;
var fxBus = 10;

// ============================================================
// Notes
// ============================================================

// Chord per Bar, as [Bass Note, Chord Notes], Repeated
var chords = [
    [29, [57, 60, 64, 65]],   // Fmaj7
    [28, [55, 59, 62, 64]],   // Em7
    [33, [57, 60, 64, 67]],   // Am7
    [26, [57, 60, 62, 65]],   // Dm7
    [34, [58, 62, 65, 69]],   // Bbmaj7
];

// ============================================================
// Voices
// ============================================================

// Round Bass, a Sine With a Little Saw
SynthDef(\bass, { |out=0, freq=44, amp=0.25, dur=2.8|
    var shape = Env.linen(0.01, dur * 0.8, dur * 0.2);
    var env = EnvGen.kr(shape, doneAction: 2);
    var sig = LPF.ar(SinOsc.ar(freq) + (Saw.ar(freq) * 0.1), 260);
    Out.ar(out, Pan2.ar(sig * env * amp, 0));
}).writeDefFile;

// Closed Hat, High-Passed Noise
SynthDef(\hat, { |out=0, amp=0.02, pan=0.2|
    var env = EnvGen.kr(Env.perc(0.002, 0.04), doneAction: 2);
    var sig = HPF.ar(WhiteNoise.ar, 8000);
    Out.ar(out, Pan2.ar(sig * env * amp, pan));
}).writeDefFile;

// Soft Keys, a Sine and Its Octave
SynthDef(\keys, { |out=0, freq=440, amp=0.04, dur=2.8, pan=0|
    var shape = Env.new([0, 1, 0.5, 0], [0.01, 0.4, dur]);
    var env = EnvGen.kr(shape, doneAction: 2);
    var sig = LPF.ar(SinOsc.ar(freq) + (SinOsc.ar(freq * 2) * 0.2), 3000);
    sig = FreeVerb.ar(sig * env * amp, 0.35, 0.8, 0.4);
    Out.ar(out, Pan2.ar(sig, pan));
}).writeDefFile;

// Kick, a Sine With a Pitch Drop
SynthDef(\kick, { |out=0, amp=0.3|
    var env = EnvGen.kr(Env.perc(0.002, 0.3), doneAction: 2);
    var sig = SinOsc.ar(EnvGen.kr(Env.new([120, 50], [0.08], \exp)));
    Out.ar(out, Pan2.ar(sig * env * amp, 0));
}).writeDefFile;

// Snare, Noise and a 200 Hz Body
SynthDef(\snare, { |out=0, amp=0.08|
    var env = EnvGen.kr(Env.perc(0.001, 0.18), doneAction: 2);
    var sig = HPF.ar(WhiteNoise.ar, 1500) + (SinOsc.ar(200) * 0.4);
    Out.ar(out, Pan2.ar(sig * env * amp, 0));
}).writeDefFile;

// ============================================================
// Master
// ============================================================

// Slow Tape Wobble, Gentle Filters, and Soft Clip
// It has no fade, because the fold in `ace-weaver bed` joins the seam.
SynthDef(\master, { |in=10, out=0|
    var sig = In.ar(in, 2);
    var wobble = SinOsc.kr(0.3, 0, 0.0005, 0.0025) + SinOsc.kr(0.2, 0, 0.0002);
    sig = DelayC.ar(sig, 0.05, wobble);
    sig = HPF.ar(LPF.ar(sig, 8500), 35);
    Out.ar(out, (sig * 1.4).tanh * 0.9);
}).writeDefFile;

// ============================================================
// Setup
// ============================================================

score.add([0.0, [\g_new, 1, 0, 0]]);
score.add([0.0, [\g_new, 2, 3, 1]]);
score.add([0.0, [\s_new, \master, 9000, 0, 2, \in, fxBus, \out, 0]]);

// ============================================================
// Events
// ============================================================

numBars.do { |bar|
    var barStart = bar * barDur;
    var hit = { |beat, def, args|
        score.add([
            barStart + (beat * beatDur),
            [\s_new, def, -1, 0, 1, \out, fxBus] ++ args
        ]);
    };
    var chord = chords.wrapAt(bar);

    // Bass and Chord on the Downbeat
    hit.(0, \bass, [\freq, chord[0].midicps]);
    chord[1].do { |note, i|
        hit.(0, \keys, [\freq, note.midicps, \pan, (i - 1.5) * 0.25]);
    };

    // Drums, With Swung Hats
    [0, 2].do { |b| hit.(b, \kick, []) };
    [1, 3].do { |b| hit.(b, \snare, []) };
    4.do { |b| [0, 0.58].do { |late| hit.(b + late, \hat, []) } };
};

// ============================================================
// Render
// ============================================================

score.add([renderDur, [\n_free, 9000]]);
score.sort;
score.recordNRT(
    "/tmp/sc-osc-cmd",
    "/project/rendered/" ++ motif ++ ".wav",
    sampleRate: 44100,
    headerFormat: "WAV",
    sampleFormat: "int24",
    options: ServerOptions.new
        .numOutputBusChannels_(2)
        .numAudioBusChannels_(128)
        .memSize_(262144),
    duration: renderDur,
    action: { ("Done! rendered/" ++ motif ++ ".wav").postln; 0.exit }
);
)
