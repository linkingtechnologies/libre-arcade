/* Reversed: replacement piano voice for Libre Arcade.
 * Upstream's synth.js was credited to a third party with no licence stated,
 * so this file was written from scratch for the collection (see
 * specs/design.md). Same interface as upstream: music.js calls synth(w, t)
 * with w = 2 * PI * frequency and t = seconds since the key was struck
 * (0 to 1), and stores the returned sample.
 * Copyright (c) 2026 Umberto Bresciani. License: MIT, see the LICENSE file at
 * the root of this game's folder (not upstream's LICENSE next to this file). */
/* Tuned so the loudness per note follows upstream's voice (see specs/design.md). */
var SYNTH_DECAY_LOW = 1.2
var SYNTH_DECAY_PER_HZ = 0.05
var SYNTH_DECAY_STEP = 0.6
var SYNTH_GAIN = 1.65
var SYNTH_PARTIALS = 6
var SYNTH_STRETCH = []
var SYNTH_LEVEL = []
for (var synthK = 1; synthK <= SYNTH_PARTIALS; ++synthK) {
    /* Piano strings are a little stiff, so upper partials run slightly sharp. */
    SYNTH_STRETCH.push(synthK * Math.sqrt(1 + 0.0004 * synthK * synthK))
    SYNTH_LEVEL.push(1 / Math.pow(synthK, 1.5))
}

function synth(w, t) {
    var f = w / (2 * Math.PI)
    /* High notes fade faster than low ones, and each partial faster than
       the one below it, as on a real piano. */
    var rate = SYNTH_DECAY_LOW + f * SYNTH_DECAY_PER_HZ
    var env = Math.exp(-rate * t)
    var step = Math.exp(-SYNTH_DECAY_STEP * rate * t)
    var y = 0.3 * env * Math.sin(w * 1.0007 * t) /* a second string, a hair sharp */
    for (var k = 0; k < SYNTH_PARTIALS; ++k) {
        if (f * SYNTH_STRETCH[k] > 9000)
            break
        y += SYNTH_LEVEL[k] * env * Math.sin(w * SYNTH_STRETCH[k] * t)
        env *= step
    }

    /* Soft hammer attack and a short release so the one-second buffer
       never ends with a click. */
    if (t < 0.004)
        y *= t / 0.004
    else if (t > 0.96)
        y *= (1 - t) / 0.04

    return SYNTH_GAIN * y
}
