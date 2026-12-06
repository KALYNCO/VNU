/* Music engine: every track is downloaded + decoded during the loading screen (Web Audio), so playback starts with zero delay.
   Browsers (especially iPhone) refuse ALL sound until the visitor's first tap/click/key; that first gesture is caught anywhere on the page and starts the music instantly. */
window.Music = (() => {
  "use strict";
  const DIR = "assets/music/";
  // scene name -> [file, playbackRate]. Edit this list to swap tracks.
  const FILE = {
    title:       ["anime-opening.mp3"],
    upbeat:      ["track-andriig.mp3"],
    cheerful:    ["track-apalonbeats.mp3"],
    calm:        ["track-andriih.mp3"],
    somber:      ["track-andriih.mp3", 0.95],
    melancholic: ["track-andriih.mp3", 0.9],
    hope:        ["track-apalonbeats.mp3"],
    sad:         ["track-andriih.mp3", 0.86],
    bittersweet: ["track-andriig.mp3", 0.92]
  };
  // per-scene loudness trim (1 = full). Home screen music sits 10% lower than the rest.
  const TRIM = { title: 0.9 };
  const trim = (n) => TRIM[n] || 1;
  let ctx = null, master = null, on = true, vol = 0.6, want = null, cur = null, ready = false;
  const buffers = {};
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (_) { /* iOS: play even if the silent switch is on */ }

  function getCtx() {
    if (ctx) return ctx;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ctx = new C(); autoTry(); master = ctx.createGain(); master.gain.value = on ? vol : 0; master.connect(ctx.destination);
    ctx.onstatechange = () => { if (ctx.state === "running") kick(); };
    return ctx;
  }
  const decode = (ab) => new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });
  function mono(buf) { // halve memory: stereo -> mono
    if (buf.numberOfChannels < 2) return buf;
    const m = ctx.createBuffer(1, buf.length, buf.sampleRate), o = m.getChannelData(0), a = buf.getChannelData(0), b = buf.getChannelData(1);
    for (let i = 0; i < o.length; i++) o[i] = (a[i] + b[i]) * 0.5; return m;
  }
  async function fetchFile(f, onBytes) {
    const r = await fetch(DIR + f); if (!r.ok) throw new Error(r.status);
    const total = Number(r.headers.get("content-length")) || 0;
    if (!r.body || !r.body.getReader) { const ab = await r.arrayBuffer(); onBytes(1); return ab; }
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) onBytes(Math.min(.98, got / total)); }
    const out = new Uint8Array(got); let o = 0; parts.forEach((p) => { out.set(p, o); o += p.length; }); onBytes(1); return out.buffer;
  }
  async function load(onProgress) {
    getCtx(); const files = [...new Set(Object.values(FILE).map((f) => f[0]))], prog = {};
    const report = () => onProgress && onProgress(files.reduce((s, f) => s + (prog[f] || 0), 0) / files.length);
    const raw = {};
    await Promise.all(files.map(async (f) => { try { raw[f] = await fetchFile(f, (p) => { prog[f] = p * 0.8; report(); }); } catch (_) { prog[f] = 1; report(); } }));
    for (const f of files) { // decode one at a time (keeps memory low on phones)
      if (raw[f] && ctx) { try { buffers[f] = mono(await decode(raw[f])); } catch (_) { /* falls back to streaming */ } }
      raw[f] = null; prog[f] = 1; report();
    }
    ready = true; kick();
  }
  function fadeOut(t) {
    if (!t) return;
    if (t.g) t.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    if (t.el) { const iv = setInterval(() => { t.el.volume = Math.max(0, t.el.volume - 0.08); if (t.el.volume <= 0.01) { clearInterval(iv); t.el.pause(); } }, 60); }
    setTimeout(() => { try { if (t.s) { t.s.stop(); t.g.disconnect(); } } catch (_) { /* already stopped */ } }, 2500);
  }
  function start(name) {
    if (!ready || !ctx || ctx.state !== "running") return;
    if (cur && cur.name === name) return;
    fadeOut(cur); cur = null;
    if (!name || name === "none") return;
    const f = FILE[name]; if (!f) return; const buf = buffers[f[0]];
    if (buf) {
      const g = ctx.createGain(), s = ctx.createBufferSource(); g.gain.value = 0; g.connect(master);
      s.buffer = buf; s.loop = true; s.playbackRate.value = f[1] || 1; s.connect(g); s.start(0);
      g.gain.setTargetAtTime(trim(name), ctx.currentTime, 0.35); cur = { name, s, g };
    } else { // decode failed (e.g. opened from file://): stream it instead
      const el = new Audio(DIR + f[0]); el.loop = true; el.playbackRate = f[1] || 1; el.volume = on ? vol * trim(name) : 0; el.play().catch(() => {}); cur = { name, el };
    }
  }
  function kick() { start(want); }
  // Where the browser allows autoplay (returning visitors on Chrome, Firefox/Safari with Auto-Play allowed) this starts the music with no input at all.
  let tries = 0;
  function autoTry() { if (!ctx || ctx.state === "running") return; ctx.resume().then(kick).catch(() => {}); if (++tries < 240) setTimeout(autoTry, 500); }
  function unlock() {
    if (!ctx) return;
    if (ctx.state === "running") { stopListening(); return; }
    ctx.resume().then(kick).catch(() => {});
    try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (_) { /* iOS unlock ping */ }
  }
  const EV = ["touchstart", "touchend", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "keydown", "keyup"];
  function stopListening() { EV.forEach((e) => document.removeEventListener(e, unlock, true)); }
  EV.forEach((e) => document.addEventListener(e, unlock, { capture: true, passive: true }));
  ["pageshow", "focus"].forEach((e) => addEventListener(e, () => { if (ctx && ctx.state !== "running") ctx.resume().then(kick).catch(() => {}); }));
  document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => {}); });
  return {
    load,
    play(name) { want = name; start(name); },
    config(o) {
      if ("on" in o) on = !!o.on; if ("vol" in o) vol = o.vol;
      if (master) master.gain.setTargetAtTime(on ? vol : 0, ctx.currentTime, 0.05);
      if (cur && cur.el) cur.el.volume = on ? vol * trim(cur.name) : 0;
    },
    debug() { return { state: ctx && ctx.state, ready, cur: cur && cur.name, buffers: Object.keys(buffers) }; }
  };
})();
