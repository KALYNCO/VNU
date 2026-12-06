/* Voice engine: short character voice clips (3 per character) played when a dialogue line appears.
   A story line picks a clip with  voice: 1 | 2 | 3  (e.g. { speaker: "Marco", voice: 2, text: "..." }).
   Files: assets/voices/<character>/<1|2|3>.mp3 — only the CURRENT speaker's clip plays, and a new line cuts the old one off. */
window.Voices = (() => {
  "use strict";
  const DIR = "assets/voices/";
  let on = true, vol = 0.9, cur = null;
  const cache = {};
  const key = (who, n) => `${String(who).toLowerCase()}/${n}`;
  function get(who, n) {
    const k = key(who, n);
    if (!cache[k]) { const a = new Audio(`${DIR}${k}.mp3`); a.preload = "auto"; cache[k] = a; }
    return cache[k];
  }
  function preload(story) { // warm every clip the story actually uses
    try { story.beats.concat(...Object.values(story.beats.filter((b) => b.type === "route").flatMap((b) => Object.values(b.routes)))).forEach(() => {}); } catch (_) {}
    const seen = new Set();
    const scan = (l) => { if (l && l.voice && l.speaker) { const who = String(l.speaker).split("·")[0].trim(); const k = key(who, l.voice); if (!seen.has(k)) { seen.add(k); get(who, l.voice); } } };
    story.beats.forEach((b) => { scan(b); if (b.options) b.options.forEach(scan); if (b.routes) Object.values(b.routes).forEach((r) => r.forEach(scan)); });
  }
  function stop() { if (cur) { try { cur.pause(); cur.currentTime = 0; } catch (_) {} cur = null; } }
  function play(who, n) {
    stop(); if (!on || !who || !n) return;
    const a = get(who, n); a.volume = Math.max(0, Math.min(1, vol));
    try { a.currentTime = 0; } catch (_) {}
    cur = a; const p = a.play(); if (p && p.catch) p.catch(() => { /* blocked until first tap — ignore */ });
  }
  function config(o) { if ("on" in o) { on = !!o.on; if (!on) stop(); } if ("vol" in o) vol = o.vol; }
  return { play, stop, config, preload };
})();
