/* UI tap sounds, synthesised with Web Audio (no files to load).
   Sfx.button() = bright "pop" for every button.  Sfx.tap() = softer, lower "thock" for tapping/advancing dialogue. */
window.Sfx = (() => {
  "use strict";
  let ctx = null, master = null, on = true, vol = 0.7;
  function get() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      ctx = new C(); master = ctx.createGain(); master.gain.value = vol * 0.5; master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  function env(g, t, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function tone(type, f0, f1, t, dur, peak) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    env(g, t, peak, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function button() { // bright two-note pop
    if (!on || !get()) return; const t = ctx.currentTime;
    tone("sine", 620, 980, t, 0.11, 0.9);
    tone("sine", 1480, 1760, t + 0.035, 0.09, 0.28);
  }
  function tap() { // soft low thock + tiny click
    if (!on || !get()) return; const t = ctx.currentTime;
    tone("triangle", 330, 150, t, 0.1, 0.9);
    const len = Math.floor(ctx.sampleRate * 0.02), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; hp.type = "highpass"; hp.frequency.value = 2200; g.gain.value = 0.22; s.connect(hp); hp.connect(g); g.connect(master); s.start(t);
  }
  function config(o) { if ("on" in o) on = !!o.on; if ("vol" in o) { vol = o.vol; if (master) master.gain.value = vol * 0.5; } }
  return { button, tap, config };
})();
