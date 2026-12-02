// Sound, made in the browser: the alien's voice, a low hum that follows its attitude,
// and a few cues. No audio files.

let ctx = null, master = null, hum = null;
let enabled = true;
let voice = { pitch: 1, wave: "triangle", gap: 85 };   // the current alien's voice

// The hum: two low notes. Close together and beating when hostile, a clean fifth when friendly.
const HUMS = {
  idle: { a: 55, b: 82.4, level: 0.05 },
  friendly: { a: 65.4, b: 98, level: 0.07 },
  uncertain: { a: 55, b: 77.8, level: 0.07 },
  hostile: { a: 49, b: 51.9, level: 0.12 },
};
// The notes its voice picks from.
const VOICES = {
  idle: [392, 440, 523, 587, 659],
  friendly: [523, 587, 659, 784, 880],
  uncertain: [311, 370, 415, 466, 554],
  hostile: [147, 156, 185, 208, 220],
};

function tone(freq, at, dur, { type = "sine", vol = 0.16, slide = 0 } = {}) {
  if (!ctx || !enabled) return;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, at + dur);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain).connect(master);
  osc.start(at); osc.stop(at + dur + 0.05);
}

export const sound = {
  // Must be called from a click, or the browser will not allow sound.
  start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.9 : 0;
    master.connect(ctx.destination);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    const level = ctx.createGain();
    level.gain.value = 0;
    filter.connect(level).connect(master);
    const a = ctx.createOscillator(), b = ctx.createOscillator();
    a.type = "sawtooth"; b.type = "triangle";
    a.connect(filter); b.connect(filter);
    a.start(); b.start();
    hum = { a, b, level };
    this.setMood("idle");
  },

  setEnabled(on) {
    enabled = on;
    if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05);
  },
  get enabled() { return enabled; },

  setMood(mood) {
    if (!hum) return;
    const h = HUMS[mood] || HUMS.idle, t = ctx.currentTime;
    hum.a.frequency.setTargetAtTime(h.a, t, 0.6);
    hum.b.frequency.setTargetAtTime(h.b, t, 0.6);
    hum.level.gain.setTargetAtTime(h.level, t, 0.8);
  },
  quiet() { if (hum) hum.level.gain.setTargetAtTime(0, ctx.currentTime, 0.4); },

  setVoice(next) { voice = next; },

  // One chirp per mark of its writing, in the current alien's voice. Returns how long it takes, in ms.
  speak(count, mood) {
    if (ctx && enabled) {
      const notes = VOICES[mood] || VOICES.idle, t = ctx.currentTime;
      for (let i = 0; i < count; i++) {
        const f = notes[(i * 3 + count) % notes.length] * voice.pitch;
        tone(f, t + (i * voice.gap) / 1000, voice.gap / 900, { type: mood === "hostile" ? "sawtooth" : voice.wave, vol: voice.wave === "square" ? 0.07 : 0.12, slide: i % 3 ? 1 : 1.3 });
      }
    }
    return count * voice.gap;
  },

  // It has registered a behaviour.
  seen() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(660, t, 0.1, { vol: 0.14 });
    tone(990, t + 0.09, 0.16, { vol: 0.14 });
  },
  click() { if (ctx) tone(520, ctx.currentTime, 0.05, { type: "triangle", vol: 0.08 }); },
  // One note per card on the result: up for understood, down for misread.
  mark(ok) {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (ok) { tone(660, t, 0.1, { vol: 0.14 }); tone(988, t + 0.08, 0.22, { vol: 0.14 }); }
    else tone(196, t, 0.26, { type: "triangle", vol: 0.16, slide: 0.7 });
  },

  verdict(kind) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const sets = {
      peace: [[392, 0], [523, 0.16], [659, 0.32], [784, 0.5]],
      false: [[392, 0], [523, 0.16], [659, 0.32], [740, 0.5]],
      failure: [[330, 0], [311, 0.25], [294, 0.5]],
      hostile: [[110, 0], [104, 0.02], [98, 0.3], [92.5, 0.32]],
    };
    for (const [f, at] of sets[kind] || []) {
      tone(f, t + at, 0.9, { type: kind === "hostile" ? "sawtooth" : "sine", vol: 0.14 });
    }
  },
};
