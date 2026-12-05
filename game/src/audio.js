// audio.js — tiny WebAudio synth: blips, thrust, scan ping, storm crackle.
"use strict";

let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain || 0.08, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = filterFreq || 900;
  const amp = ctx.createGain(); amp.gain.value = gain || 0.12;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start();
}

function sfxBlip()  { tone(880, 0.09, "sine", 0.05, 1320); }
function sfxDeny()  { tone(196, 0.18, "square", 0.045, 147); }
function sfxThrust() {
  noiseBurst(0.85, 0.16, 620);
  tone(110, 0.8, "sawtooth", 0.05, 330);
  tone(660, 0.5, "sine", 0.04, 990, 0.45);
}
function sfxScan() {
  tone(523, 0.5, "sine", 0.07, 1046);
  tone(784, 0.45, "sine", 0.06, 1568, 0.12);
  tone(1046, 0.6, "triangle", 0.07, null, 0.26);
}
function sfxStorm() {
  noiseBurst(0.7, 0.2, 2400);
  tone(82, 0.6, "sawtooth", 0.09, 55);
}
function sfxWin() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, "triangle", 0.08, null, i * 0.14));
}
