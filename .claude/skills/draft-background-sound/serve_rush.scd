// ============================================================
// Liquid Drum-and-Bass Bed: Serve Rush
// ============================================================
// 30 s seamless loop, 160 BPM, 4/4, G minor.
// 20 bars of 1.5 s: Gm9 (even bars) -> Ebmaj9 (odd bars), 10 times.
//
// FIT TO THE DELIVERABLE: the bed is heard only under the 4.47 s serve.
// The sign-off starts at 4.467 s and the Kit fades the bed out over the
// next 0.3 s. So the first three bars (0 to 4.5 s) are one phrase: the
// groove starts on beat 1 with a crash, bar 3 ends in a snare fill and a
// final chord, kick, and crash on its beat 3 (4.125 s), then rests, and
// bar 4 starts with one beat of rest (4.5 to 4.875 s). The fade falls on
// the ringing chord, never on a new hit. For a long deliverable, set
// `endBar` and `restBar` to -1 so the groove never stops.
//
// LOOP: renders 35 s; no note starts at or after 30 s. The master's two
// wobbles run at 0.3 Hz (9 cycles in 30 s) and 0.2 Hz (6 cycles), so the
// fold in /render-background-sound joins cleanly. No crackle, no hiss.
// ============================================================

(
var bpm = 160;
var beatDur = 60 / bpm;
var barDur = beatDur * 4;
var numBars = 20;
var renderDur = 35.0;
var endBar = 2;
var restBar = 3;
var score = Score.new;
var fxBus = 10;

// Per chord: [sub root, four Rhodes tones]
var gm9 = [ 49.00, 233.08, 293.66, 349.23, 440.00 ];   // G1; Bb3 D4 F4 A4
var eb9 = [ 38.89, 196.00, 233.08, 293.66, 349.23 ];   // Eb1; G3 Bb3 D4 F4

// ===================== SynthDefs =====================

// Tight DnB kick, short pitch drop
SynthDef(\dnb_kick, { |out=0, amp=0.32|
    var sig, env, fenv;
    fenv = EnvGen.kr(Env.new([180, 58, 48], [0.018, 0.09], \exp));
    env = EnvGen.kr(Env.new([0, 1, 0.4, 0], [0.002, 0.07, 0.14], \sin), doneAction: 2);
    sig = SinOsc.ar(fenv);
    sig = (sig * env * amp * 1.4).tanh * 0.8;
    Out.ar(out, Pan2.ar(sig, 0));
}).writeDefFile;

// Bright snare: noise crack plus a 190 Hz body
SynthDef(\dnb_snare, { |out=0, amp=0.12, pan=0|
    var sig, env, body;
    env = EnvGen.kr(Env.perc(0.001, 0.16, 1, -5), doneAction: 2);
    body = SinOsc.ar(EnvGen.kr(Env.new([260, 190], [0.03], \exp))) * 0.5;
    sig = BPF.ar(WhiteNoise.ar, 2600, 0.9) + body;
    sig = FreeVerb.ar(sig * env * amp, 0.25, 0.6, 0.3);
    Out.ar(out, Pan2.ar(sig, pan));
}).writeDefFile;

// Ghost snare, quiet and short
SynthDef(\dnb_ghost, { |out=0, amp=0.035|
    var sig, env;
    env = EnvGen.kr(Env.perc(0.001, 0.05, 1, -6), doneAction: 2);
    sig = BPF.ar(WhiteNoise.ar, 3200, 1.0);
    Out.ar(out, Pan2.ar(sig * env * amp, -0.2));
}).writeDefFile;

// Shaker hat, high-passed
SynthDef(\dnb_hat, { |out=0, amp=0.03, pan=0.3|
    var sig, env;
    env = EnvGen.kr(Env.perc(0.002, 0.035, 1, -6), doneAction: 2);
    sig = HPF.ar(WhiteNoise.ar, 9000);
    Out.ar(out, Pan2.ar(sig * env * amp, pan));
}).writeDefFile;

// Crash: high-passed noise with a long decay
SynthDef(\dnb_crash, { |out=0, amp=0.05|
    var sig, env;
    env = EnvGen.kr(Env.perc(0.002, 1.4, 1, -5), doneAction: 2);
    sig = HPF.ar(WhiteNoise.ar ! 2, 5000) + (BPF.ar(WhiteNoise.ar ! 2, 9000, 0.4) * 0.5);
    Out.ar(out, sig * env * amp);
}).writeDefFile;

// Rolling sub: sine with a little second harmonic
SynthDef(\dnb_sub, { |out=0, freq=49, amp=0.30, dur=1.3|
    var sig, env;
    sig = SinOsc.ar(freq) + (SinOsc.ar(freq * 2) * 0.12);
    env = EnvGen.kr(Env.new([0, 1, 1, 0], [0.01, dur * 0.8, dur * 0.18], \sin), doneAction: 2);
    sig = (sig * 1.2).tanh;
    Out.ar(out, Pan2.ar(sig * env * amp, 0));
}).writeDefFile;

// Rhodes-ish chord tone: sine, octave, soft bell partial
SynthDef(\dnb_rhodes, { |out=0, freq=440, amp=0.05, dur=1.3, pan=0|
    var sig, env;
    env = EnvGen.kr(Env.new([0, 1, 0.55, 0], [0.004, 0.3, dur], -3), doneAction: 2);
    sig = SinOsc.ar(freq) + (SinOsc.ar(freq * 2) * 0.25) + (SinOsc.ar(freq * 7.02) * 0.04 * env);
    sig = LPF.ar(sig, 4000);
    sig = FreeVerb.ar(sig * env * amp, 0.35, 0.8, 0.4);
    Out.ar(out, Pan2.ar(sig, pan));
}).writeDefFile;

// Airy pad, detuned saws through a fixed low-pass, wide
SynthDef(\dnb_pad, { |out=0, freq=293.66, amp=0.018, dur=3.0|
    var sig, env;
    sig = Saw.ar(freq * [0.996, 1.004]) * 0.5;
    sig = RLPF.ar(sig, 1400, 0.6);
    sig = HPF.ar(sig, 220);
    env = EnvGen.kr(Env.new([0, 1, 1, 0], [0.25, dur - 0.5, 0.25], \sin), doneAction: 2);
    sig = FreeVerb.ar(sig * env * amp, 0.6, 0.92, 0.4);
    Out.ar(out, sig);
}).writeDefFile;

// Master: slow tape wobble, gentle filters, soft clip. No fade, because
// the fold handles the seam.
SynthDef(\dnb_master, { |in=10, out=0|
    var sig;
    sig = In.ar(in, 2);
    sig = DelayC.ar(sig, 0.05, SinOsc.kr(0.3, 0, 0.0005, 0.0025) + SinOsc.kr(0.2, 0, 0.0002));
    sig = LPF.ar(sig, 12000);
    sig = HPF.ar(sig, 30);
    sig = (sig * 1.3).tanh * 0.7;
    Out.ar(out, sig);
}).writeDefFile;

// ===================== Setup =====================
score.add([0.0, [\g_new, 1, 0, 0]]);
score.add([0.0, [\g_new, 2, 3, 1]]);
score.add([0.0, [\s_new, \dnb_master, 9000, 0, 2, \in, fxBus, \out, 0]]);
score.add([0.0, [\s_new, \dnb_crash, -1, 0, 1, \out, fxBus]]);

// ===================== Events =====================
numBars.do { |bar|
    var barStart = bar * barDur;
    var chord = if(bar.even, { gm9 }, { eb9 });
    var at = { |beat| barStart + (beat * beatDur) };
    var hit = { |beat, def, args| score.add([at.(beat), [\s_new, def, -1, 0, 1, \out, fxBus] ++ args]) };
    var isEnd = bar == endBar;
    var isRest = bar == restBar;

    // Beats this bar may play on: the ending bar stops after beat 3,
    // the rest bar starts on beat 2.
    var plays = { |beat|
        if(isEnd, { beat < 3.0 }, { if(isRest, { beat >= 1.0 }, { true }) })
    };

    // Two-step: kick on 1 and the and-of-3, snare on 2 and 4
    [0.0, 2.5].do { |b| if(plays.(b), { hit.(b, \dnb_kick, []) }) };
    if(isEnd, {
        hit.(1.0, \dnb_snare, []);
        hit.(1.75, \dnb_ghost, []);

        // The first half keeps the groove: sub and chord on 1, stab on 1.5
        hit.(0.0, \dnb_sub, [\freq, chord[0], \dur, beatDur * 1.8]);
        chord[1..4].do { |f, i|
            var pan = (i - 1.5) * 0.25;
            hit.(0.0, \dnb_rhodes, [\freq, f, \amp, 0.045, \dur, beatDur * 1.6, \pan, pan]);
            hit.(1.5, \dnb_rhodes, [\freq, f, \amp, 0.022, \dur, beatDur * 1.2, \pan, pan]);
        };

        // Fill: rising 16th snares on beats 2 to 2.75
        [2.0, 2.25, 2.5, 2.75].do { |b, i|
            hit.(b, \dnb_snare, [\amp, 0.06 + (i * 0.02), \pan, (i - 1.5) * 0.2]);
        };

        // Final hit on beat 3: kick, crash, chord, sub
        hit.(3.0, \dnb_kick, [\amp, 0.36]);
        hit.(3.0, \dnb_crash, [\amp, 0.06]);
        hit.(3.0, \dnb_sub, [\freq, chord[0], \dur, beatDur * 1.6]);
        chord[1..4].do { |f, i|
            hit.(3.0, \dnb_rhodes, [\freq, f, \amp, 0.05, \dur, 0.45, \pan, (i - 1.5) * 0.25]);
        };
    }, {
        [1.0, 3.0].do { |b| if(plays.(b), { hit.(b, \dnb_snare, []) }) };
        [1.75, 3.75].do { |b| if(plays.(b), { hit.(b, \dnb_ghost, []) }) };
        8.do { |i|
            var b = i * 0.5;
            if(plays.(b), {
                hit.(b, \dnb_hat, [\amp, if(i.odd, { 0.035 }, { 0.02 }), \pan, if(i.odd, { 0.3 }, { -0.3 })]);
            });
        };

        // Sub on the downbeat, a short push on the and-of-3
        if(plays.(0.0), { hit.(0.0, \dnb_sub, [\freq, chord[0], \dur, barDur * 0.6]) });
        hit.(2.5, \dnb_sub, [\freq, chord[0], \amp, 0.24, \dur, barDur * 0.35]);

        // Rhodes chord on 1 (beat 2 in the rest bar), a lighter stab on the
        // and-of-2
        chord[1..4].do { |f, i|
            var pan = (i - 1.5) * 0.25;
            var first = if(isRest, { 1.0 }, { 0.0 });
            hit.(first, \dnb_rhodes, [\freq, f, \amp, 0.045, \dur, barDur * 0.9, \pan, pan]);
            hit.(1.5, \dnb_rhodes, [\freq, f, \amp, 0.022, \dur, barDur * 0.4, \pan, pan]);
        };
    });

    // Hats keep time through the ending bar's first half
    if(isEnd, {
        [0.0, 0.5, 1.0, 1.5].do { |b, i|
            hit.(b, \dnb_hat, [\amp, if(i.odd, { 0.035 }, { 0.02 }), \pan, if(i.odd, { 0.3 }, { -0.3 })]);
        };
    });

    // Pad per two-bar pair; the pair holding the ending bar has none, so
    // the final chord rings alone into the fade.
    if(bar.even && (bar != endBar), {
        [chord[2] * 0.5, chord[4] * 0.5].do { |f|
            hit.(0.0, \dnb_pad, [\freq, f, \dur, barDur * 2]);
        };
    });
};

score.add([renderDur, [\n_free, 9000]]);

score.sort;
score.recordNRT(
    "/tmp/sc-osc-cmd",
    "/project/rendered/serve_rush.wav",
    sampleRate: 44100, headerFormat: "WAV", sampleFormat: "int24",
    options: ServerOptions.new.numOutputBusChannels_(2).numAudioBusChannels_(128).memSize_(262144),
    duration: renderDur,
    action: { "Done! rendered/serve_rush.wav".postln; 0.exit }
);
)
