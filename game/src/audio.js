// Ember Clash — tiny WebAudio synth. No audio files: every sound is built here.
'use strict';

EC.audio = (function () {
  var ctx = null;
  var muted = false;

  function ensure() {
    if (!ctx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    var c = ensure();
    if (!c) return;
    var t = c.currentTime;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    var c = ensure();
    if (!c) return;
    var t = c.currentTime;
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buf;
    var filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    var gain = c.createGain();
    gain.gain.setValueAtTime(vol || 0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t);
  }

  return {
    unlock: ensure,
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    punch: function () { noise(0.09, 0.22, 900); tone(180, 0.08, 'triangle', 0.14, 70); },
    kick: function () { noise(0.14, 0.26, 600); tone(120, 0.12, 'triangle', 0.16, 50); },
    block: function () { tone(320, 0.05, 'square', 0.07, 240); },
    jump: function () { tone(280, 0.12, 'sine', 0.08, 560); },
    special: function () { tone(220, 0.3, 'sawtooth', 0.12, 880); noise(0.25, 0.14, 2400); },
    // The grab: a low rolling whoosh, then a heavy thud as the foe lands.
    grab: function () {
      noise(0.18, 0.16, 500);
      tone(140, 0.16, 'sawtooth', 0.12, 60);
      setTimeout(function () { noise(0.2, 0.3, 400); tone(70, 0.22, 'triangle', 0.2, 35); }, 180);
    },
    ko: function () {
      tone(392, 0.18, 'square', 0.14);
      setTimeout(function () { tone(311, 0.18, 'square', 0.14); }, 160);
      setTimeout(function () { tone(233, 0.45, 'square', 0.16); }, 320);
      noise(0.5, 0.2, 500);
    },
    select: function () { tone(660, 0.07, 'square', 0.09, 880); },
    round: function () { tone(523, 0.12, 'square', 0.12); setTimeout(function () { tone(784, 0.2, 'square', 0.12); }, 130); },
  };
})();
