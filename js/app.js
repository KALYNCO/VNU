(() => {
  "use strict";
  const story = window.GAME_STORY;
  const SAVE_KEY = "ctrl-regret-save-v1";
  const SETTINGS_KEY = "ctrl-regret-settings-v1";
  const $ = (id) => document.getElementById(id);
  const ui = {
    title: $("title-screen"), play: $("play-button"), resume: $("continue-button"), titleSettings: $("title-settings"), titleFeedback: $("title-feedback"),
    game: $("story-screen"), bg: $("scene-background"), chapter: $("chapter-label"), location: $("scene-location"),
    characters: $("characters"), caption: $("scene-caption"), speaker: $("speaker-name"), text: $("dialogue-text"),
    dialogue: $("dialogue-panel"), choices: $("choice-panel"), progress: $("progress-bar"),
    lineProgress: $("dialogue-progress-fill"), menu: $("menu-button"), log: $("log-button"), overlay: $("overlay"),
    overlayCard: $("overlay-card"), toast: $("toast"), progressLabel: $("progress-label"), fader: $("fader"), auto: $("auto-button"), phone: $("phone-layer")
  };
  let busy = false;
  const COLORS = { Noah: "#5f7dff", Ezekiel: "#f08a3c", Jermaine: "#27b894", Marco: "#d9a521", Bong: "#9a6bff" };
  const done = (v) => ui.dialogue.classList.toggle("done", v);
  const freshStage = () => ({ l: null, r: null, last: {}, t: 0 });
  const freshState = () => ({ stage: freshStage(), index: 0, score: 0, choices: {}, log: [], routeQueue: [], routeIndex: 0, current: null, ending: null });
  let state = freshState();
  let settings = { typewriter: true, textSpeed: 7, music: true, musicVol: 60, voice: true, voiceVol: 90, sfx: true, reducedMotion: false };
  let typingTimer = null;
  let toastTimer = null;
  let autoPlay = false;
  try { settings = { ...settings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch (_) { /* Use defaults if storage is unavailable. */ }

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (_) { showToast("Autosave is unavailable in this browser."); }
    updateResumeButton();
  }
  function loadSave() {
    try {
      const value = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (!value || !Number.isInteger(value.index) || !Array.isArray(value.log)) return false;
      state = { ...freshState(), ...value };
      return true;
    } catch (_) { return false; }
  }
  function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (_) { return false; } }
  function updateResumeButton() {
    const has = hasSave();
    ui.resume.hidden = !has;
    // With progress: CONTINUE is the highlighted main button and PLAY becomes NEW GAME.
    document.querySelector(".title-actions").classList.toggle("has-save", has);
    ui.resume.className = has ? "primary-button" : "quiet-button";
    ui.resume.innerHTML = has ? "CONTINUE <span>›</span>" : "CONTINUE";
    ui.play.className = has ? "secondary-button" : "primary-button";
    ui.play.innerHTML = has ? "NEW GAME <span>›</span>" : "PLAY <span>›</span>";
  }
  function showToast(message) {
    ui.toast.textContent = message;
    ui.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove("show"), 2100);
  }
  function stopTyping() { if (typingTimer) clearInterval(typingTimer); typingTimer = null; }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
  function parseSpeaker(raw) {
    const word = String(raw || "NARRATOR").split(" ")[0].toUpperCase();
    const name = Object.keys(story.cast).find((n) => n.toUpperCase() === word) || null;
    return { name, thought: /INNER/i.test(raw || ""), narr: !name };
  }
  function updateStage(name) {
    if (!name) return;
    const st = state.stage;
    st.last[name] = ++st.t;
    if (st.l === name || st.r === name) return;
    let slot = name === "Noah" ? "l" : "r";
    if (st[slot]) {
      const other = slot === "l" ? "r" : "l";
      if (!st[other]) { if (name === "Noah") { st.r = st.l; st.l = null; } else slot = other; }
      else slot = (st.last[st.l] || 0) <= (st.last[st.r] || 0) ? "l" : "r";
    }
    st[slot] = name;
  }
  // Jermaine switches to his sad pose from the moment the meme/bullying starts (Tuesday) onward.
  function poseFor(n, speaker, thought) {
    if (n === "Noah" && thought && speaker === "Noah") return "thinking";
    if (n === "Jermaine") {
      const start = story.beats.findIndex((b) => b.sadFrom);
      if (start >= 0 && state.index > start) return "sad";
    }
    return "base";
  }
  function renderStage(speaker, thought = false) {
    const st = state.stage, names = [st.l, st.r].filter(Boolean);
    [...ui.characters.children].forEach((el) => {
      if (!names.includes(el.dataset.n) && !el.classList.contains("out")) { el.classList.add("out"); setTimeout(() => el.remove(), 450); }
    });
    names.forEach((n) => {
      let el = ui.characters.querySelector(`[data-n="${n}"]:not(.out)`);
      if (!el) {
        el = new Image(); el.dataset.n = n; el.className = "character"; el.draggable = false;
        const first = poseFor(n, speaker, thought);
        el.alt = `${n}, NU Las Piñas student`; el.dataset.pose = first; el.src = `assets/characters/${story.cast[n]}/${first}.png`;
        el.addEventListener("error", () => { if (first !== "base") { el.dataset.pose = "base"; el.src = `assets/characters/${story.cast[n]}/base.png`; } else el.remove(); }, { once: true });
        ui.characters.append(el);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in")));
      }
      const pose = poseFor(n, speaker, thought);
      if (el.dataset.pose !== pose) {
        el.dataset.pose = pose;
        const next = `assets/characters/${story.cast[n]}/${pose}.png`;
        const swap = new Image();
        swap.onload = () => { el.src = next; el.classList.remove("morph"); void el.offsetWidth; el.classList.add("morph"); };
        swap.src = next;
      }
      el.style.setProperty("--x", names.length === 1 ? "var(--cx)" : n === st.l ? "var(--lx)" : "var(--rx)");
      el.classList.toggle("dim", !!speaker && speaker !== n);
      if (speaker === n && el.dataset.talk !== "1") { el.classList.remove("hop"); void el.offsetWidth; el.classList.add("hop"); }
      el.dataset.talk = speaker === n ? "1" : "0";
    });
    ui.game.classList.toggle("has-chars", names.length > 0);
  }
  function changeScene(beat) {
    busy = true; ui.fader.classList.add("on");
    setTimeout(() => {
      setScene(beat); save(); updateProgress();
      setTimeout(() => ui.fader.classList.remove("on"), 150);
      setTimeout(() => { busy = false; nextBeat(); }, 650);
    }, 520);
  }
  function setScene(beat) {
    if (beat.music) Music.play(beat.music);
    if (beat.chapter) ui.chapter.textContent = beat.chapter;
    ui.location.textContent = beat.location;
    ui.bg.style.backgroundImage = `url("assets/backgrounds/${beat.bg || "classroom"}.jpg")`;
    ui.game.classList.toggle("is-intense", beat.mood === "uneasy");
    ui.caption.textContent = "";
    ui.game.classList.remove("is-peak");
    state.stage = freshStage(); renderStage(null); showPhone(null);
  }
  function showPhone(key, dir) {
    const layer = ui.phone, cur = layer.querySelector("img:not(.out)");
    if (cur && cur.dataset.k === key) return;
    if (cur) { cur.classList.add("out"); setTimeout(() => cur.remove(), 520); }
    ui.game.classList.toggle("phone-on", !!key);
    if (!key) return;
    const img = new Image();
    img.dataset.k = key; img.draggable = false; img.alt = "Messenger conversation on Noah's phone";
    img.className = `phone from-${dir || "right"}${key === "meme" ? " photo" : ""}`;
    if (key === "meme") img.alt = "Edited picture of Jermaine shared in the group chat";
    img.src = `assets/cutscenes/phone-${key}.${key === "meme" ? "jpg" : "png"}`;
    img.addEventListener("error", () => { img.remove(); ui.game.classList.remove("phone-on"); }, { once: true });
    layer.append(img);
    requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add("in")));
  }
  function updateProgress() {
    const pct = Math.min(100, Math.round((state.index / story.beats.length) * 100));
    ui.progress.style.width = `${pct}%`;
    ui.lineProgress.style.width = "0%";
    ui.progressLabel.textContent = state.ending ? `${state.ending.toUpperCase()} · COMPLETE` : `MONDAY → WEDNESDAY · ${pct}%`;
  }
  function displayLine(line, record = true) {
    stopTyping();
    ui.choices.hidden = true;
    ui.dialogue.hidden = false;
    ui.speaker.textContent = line.speaker || "NARRATOR";
    ui.text.textContent = "";
    state.current = { speaker: ui.speaker.textContent, text: line.text, phone: line.phone, slide: line.slide, fx: line.fx };
    const sp = parseSpeaker(line.speaker);
    done(false);
    ui.dialogue.classList.toggle("thought", sp.thought); ui.dialogue.classList.toggle("narr", sp.narr);
    ui.game.style.setProperty("--accent", COLORS[sp.name] || "#e58ab0");
    updateStage(sp.name); renderStage(sp.name, sp.thought);
    if (line.voice && !sp.thought && !sp.narr) Voices.play(sp.name, line.voice); else Voices.stop();
    showPhone(line.phone, line.slide);
    ui.game.classList.remove("is-peak");
    if (line.fx === "intense") { void ui.game.offsetWidth; ui.game.classList.add("is-peak"); }
    if (record) state.log.push({ speaker: line.speaker || "NARRATOR", text: line.text });
    if (state.log.length > 500) state.log.splice(0, state.log.length - 500);
    save();
    updateProgress();
    const finish = () => { done(true); if (autoPlay) setTimeout(advance, 800); };
    if (!settings.typewriter || settings.reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ui.text.textContent = line.text;
      ui.lineProgress.style.width = "100%";
      finish();
      return;
    }
    let cursor = 0;
    const speed = Math.max(6, 62 - 6 * (Number(settings.textSpeed) || 7)); // slider right = bigger number = shorter delay = faster text
    typingTimer = setInterval(() => {
      cursor = Math.min(line.text.length, cursor + (line.text.length > 150 ? 4 : 2));
      ui.text.textContent = line.text.slice(0, cursor);
      ui.lineProgress.style.width = `${Math.round(cursor / line.text.length * 100)}%`;
      if (cursor >= line.text.length) { stopTyping(); finish(); }
    }, speed);
  }
  function displayChoice(beat) {
    Voices.stop();
    stopTyping();
    ui.dialogue.hidden = true;
    showPhone(null);
    ui.choices.replaceChildren();
    ui.choices.hidden = false;
    const prompt = document.createElement("p");
    prompt.className = "choice-intro";
    prompt.textContent = beat.prompt;
    ui.choices.append(prompt);
    beat.options.forEach((option, index) => {
      const button = document.createElement("button");
      button.className = "choice-button";
      button.innerHTML = `<span>CHOICE 0${index + 1}</span>${escapeHTML(option.label)}`;
      button.addEventListener("click", (event) => { event.stopPropagation(); selectChoice(beat, option); });
      ui.choices.append(button);
    });
    ui.caption.textContent = "Your choice will shape Noah's story.";
    ui.choices.scrollTop = 0;
    ui.choices.querySelector("button")?.focus({ preventScroll: true });
    updateProgress();
  }
  function selectChoice(beat, option) {
    state.choices[beat.id] = option.route;
    state.score += option.delta;
    state.routeQueue = [option];
    state.routeIndex = 1;
    state.index += 1;
    save();
    displayLine(option);
  }
  function findRoute(beat) {
    const selected = beat.routes[state.choices[beat.id]];
    if (selected?.length) {
      state.routeQueue = selected.slice();
      state.routeIndex = 1;
      displayLine(state.routeQueue[0]);
      return true;
    }
    return false;
  }
  function finishEnding() {
    Voices.stop();
    const key = state.score >= 2 ? "good" : state.score <= -2 ? "bad" : "neutral";
    const ending = story.endings[key];
    state.ending = key;
    Music.play(ending.music);
    state.log.push({ speaker: ending.label, text: ending.text });
    state.index = story.beats.length;
    save();
    ui.chapter.textContent = `CHAPTER II · ${ending.title}`;
    ui.location.textContent = `NU LAS PIÑAS · ${ending.tone} ENDING`;
    ui.bg.style.backgroundImage = `url("assets/backgrounds/${ending.bg}.jpg")`;
    ui.game.classList.toggle("is-intense", key === "bad");
    ui.characters.replaceChildren(); showPhone(null);
    ui.dialogue.hidden = true;
    ui.choices.hidden = true;
    const card = document.createElement("section");
    card.className = "ending-card";
    card.setAttribute("aria-label", `${ending.label}: ${ending.title}`);
    card.innerHTML = `<p class="eyebrow">${ending.label} · ${ending.tone}</p><h2>${ending.title}</h2><p>${escapeHTML(ending.text)}</p><span class="ending-score">RESPONSIBILITY SCORE · ${state.score > 0 ? "+" : ""}${state.score}</span><span class="score-chip">4 DECISIONS MADE · YOUR ROUTE IS SAVED</span><div class="ending-actions"><button class="primary-button" data-action="replay">PLAY AGAIN <span>↗</span></button><button class="quiet-button" data-action="log">VIEW STORY LOG</button><button class="quiet-button" data-action="menu">MENU</button></div>`;
    ui.game.append(card);
    card.querySelector('[data-action="replay"]').addEventListener("click", startNewGame);
    card.querySelector('[data-action="log"]').addEventListener("click", showLog);
    card.querySelector('[data-action="menu"]').addEventListener("click", returnTitle);
    updateProgress();
  }
  function nextBeat() {
    if (state.routeIndex < state.routeQueue.length) {
      displayLine(state.routeQueue[state.routeIndex++]);
      save();
      return;
    }
    state.routeQueue = [];
    state.routeIndex = 0;
    while (state.index < story.beats.length) {
      const beat = story.beats[state.index++];
      if (beat.type === "scene") { changeScene(beat); return; }
      if (beat.type === "route") { if (!findRoute(beat)) continue; save(); return; }
      if (beat.type === "choice") { state.index--; save(); displayChoice(beat); return; }
      if (beat.type === "ending") { finishEnding(); return; }
      displayLine(beat);
      return;
    }
    finishEnding();
  }
  function advance() {
    if (busy || ui.game.hidden || !ui.overlay.hidden || state.ending) return;
    if (typingTimer) {
      stopTyping();
      if (state.current) ui.text.textContent = state.current.text;
      ui.lineProgress.style.width = "100%"; done(true);
      if (autoPlay) setTimeout(advance, 800);
      return;
    }
    if (!ui.choices.hidden) return;
    nextBeat();
  }
  function startNewGame() {
    document.querySelector(".ending-card")?.remove();
    state = freshState(); busy = false; Music.play("melancholic");
    try { localStorage.removeItem(SAVE_KEY); } catch (_) { /* Continue without persistence. */ }
    ui.overlay.hidden = true;
    ui.title.hidden = true;
    ui.game.hidden = false;
    ui.game.classList.remove("is-intense");
    ui.choices.hidden = true;
    ui.dialogue.hidden = false;
    setScene({ chapter: "CHAPTER I · CTRL + SEND", location: "NU LAS PIÑAS · ESCALATORS · MONDAY, 7:45 AM", bg: "hallway", mood: "calm" });
    nextBeat();
  }
  function resumeGame() {
    if (!loadSave()) return startNewGame();
    document.querySelector(".ending-card")?.remove();
    ui.overlay.hidden = true;
    ui.title.hidden = true;
    ui.game.hidden = false;
    ui.choices.hidden = true;
    ui.dialogue.hidden = false;
    ui.game.classList.remove("is-intense");
    if (state.ending) return finishEnding();
    const previousScene = story.beats.slice(0, state.index).reverse().find((beat) => beat.type === "scene");
    const stg = state.stage; if (previousScene) setScene(previousScene); state.stage = stg || freshStage();
    if (state.routeQueue.length && state.routeIndex > 0) {
      displayLine(state.routeQueue[state.routeIndex - 1]);
      return;
    }
    const current = story.beats[state.index];
    if (current?.type === "choice") return displayChoice(current);
    if (state.current) return displayLine(state.current, false);
    nextBeat();
  }
  function returnTitle() {
    stopTyping(); autoPlay = false; ui.overlay.hidden = true; ui.game.hidden = true; ui.title.hidden = false; Music.play("title");
    document.querySelector(".ending-card")?.remove(); updateResumeButton();
  }
  function closeOverlay() { ui.overlay.hidden = true; if (!ui.game.hidden) ui.menu.focus(); }
  function showOverlay(title, body) {
    ui.overlayCard.innerHTML = `<div class="overlay-title-row"><h2 id="overlay-title">${title}</h2><button class="overlay-close" aria-label="Close dialog">×</button></div>${body}`;
    ui.overlay.hidden = false;
    ui.overlayCard.querySelector(".overlay-close").addEventListener("click", closeOverlay);
    ui.overlayCard.querySelector(".overlay-close").focus();
  }
  function showMenu() {
    autoPlay = false;
    const body = `<div class="menu-list"><button class="menu-action" data-action="resume">RESUME STORY<small>Continue from your latest autosave.</small></button><button class="menu-action" data-action="log">STORY LOG<small>Revisit the dialogue and choices so far.</small></button><button class="menu-action" data-action="settings">SETTINGS<small>Adjust reading and motion preferences.</small></button><button class="menu-action" data-action="restart">RESTART CHAPTER<small>Start again from the opening scene.</small></button><button class="menu-action" data-action="title">RETURN TO TITLE<small>Your saved route will be kept.</small></button></div><span class="score-chip">RESPONSIBILITY SCORE · ${state.score > 0 ? "+" : ""}${state.score}</span>`;
    showOverlay("PAUSED", body);
    ui.overlayCard.querySelector('[data-action="resume"]').addEventListener("click", closeOverlay);
    ui.overlayCard.querySelector('[data-action="log"]').addEventListener("click", showLog);
    ui.overlayCard.querySelector('[data-action="settings"]').addEventListener("click", showSettings);
    ui.overlayCard.querySelector('[data-action="restart"]').addEventListener("click", confirmRestart);
    ui.overlayCard.querySelector('[data-action="title"]').addEventListener("click", returnTitle);
  }
  function confirmRestart() {
    showOverlay("RESTART STORY?", `<p>Your current choices will be replaced when you begin again.</p><div class="menu-list"><button class="menu-action" data-action="confirm">START FROM THE BEGINNING</button><button class="menu-action" data-action="cancel">KEEP PLAYING</button></div>`);
    ui.overlayCard.querySelector('[data-action="confirm"]').addEventListener("click", startNewGame);
    ui.overlayCard.querySelector('[data-action="cancel"]').addEventListener("click", showMenu);
  }
  function showSettings() {
    showOverlay("SETTINGS", `<p>Adjust the story to feel comfortable on your device.</p><label class="setting-row">Typewriter effect<input id="setting-typewriter" type="checkbox" ${settings.typewriter ? "checked" : ""}></label><label class="setting-row">Text speed (slow ◂ ▸ fast)<input id="setting-speed" type="range" min="1" max="10" step="1" value="${Number(settings.textSpeed) || 7}"></label><label class="setting-row">Music<input id="setting-music" type="checkbox" ${settings.music ? "checked" : ""}></label><label class="setting-row">Music volume<input id="setting-vol" type="range" min="0" max="100" step="5" value="${Number(settings.musicVol)}"></label><label class="setting-row">Tap sounds<input id="setting-sfx" type="checkbox" ${settings.sfx ? "checked" : ""}></label><label class="setting-row">Character voices<input id="setting-voice" type="checkbox" ${settings.voice ? "checked" : ""}></label><label class="setting-row">Voice volume<input id="setting-voicevol" type="range" min="0" max="100" step="5" value="${Number(settings.voiceVol)}"></label><label class="setting-row">Reduce motion<input id="setting-motion" type="checkbox" ${settings.reducedMotion ? "checked" : ""}></label><div class="menu-list"><button class="menu-action" data-action="feedback">SEND FEEDBACK<small>Tell us about bugs, typos or ideas.</small></button></div><p>Space/Enter: advance · Esc: menu · L: log · A: autoplay</p>`);
    const persist = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) { /* Optional preference storage. */ } };
    ui.overlayCard.querySelector("#setting-typewriter").addEventListener("change", (event) => { settings.typewriter = event.target.checked; persist(); });
    ui.overlayCard.querySelector("#setting-speed").addEventListener("input", (event) => { settings.textSpeed = Number(event.target.value); persist(); });
    ui.overlayCard.querySelector("#setting-music").addEventListener("change", (event) => { settings.music = event.target.checked; Music.config({ on: settings.music }); persist(); });
    ui.overlayCard.querySelector("#setting-vol").addEventListener("input", (event) => { settings.musicVol = Number(event.target.value); Music.config({ vol: settings.musicVol / 100 }); persist(); });
    ui.overlayCard.querySelector("#setting-sfx").addEventListener("change", (event) => { settings.sfx = event.target.checked; Sfx.config({ on: settings.sfx }); persist(); if (settings.sfx) Sfx.button(); });
    ui.overlayCard.querySelector("#setting-voice").addEventListener("change", (event) => { settings.voice = event.target.checked; Voices.config({ on: settings.voice }); persist(); });
    ui.overlayCard.querySelector("#setting-voicevol").addEventListener("input", (event) => { settings.voiceVol = Number(event.target.value); Voices.config({ vol: settings.voiceVol / 100 }); persist(); });
    ui.overlayCard.querySelector("#setting-motion").addEventListener("change", (event) => { settings.reducedMotion = event.target.checked; persist(); });
    ui.overlayCard.querySelector('[data-action="feedback"]').addEventListener("click", () => showFeedback(showSettings));
  }
  // ---- Feedback ----  Put your group's Google Form link and/or email here and feedback goes straight to you.
  const FEEDBACK = { email: "", url: "" };
  function showFeedback(back) {
    let rating = 0;
    showOverlay("FEEDBACK", `<p>Tell us what you think of CTRL + REGRET: bugs, typos, ideas, anything.</p><div class="fb-stars" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="fb-star" data-n="${n}" aria-label="${n} star${n > 1 ? "s" : ""}">★</button>`).join("")}</div><textarea id="fb-text" class="fb-text" rows="5" maxlength="1500" placeholder="Type your feedback here…"></textarea><div class="menu-list"><button class="menu-action" data-action="send">SEND FEEDBACK</button><button class="menu-action" data-action="back">BACK</button></div>`);
    const card = ui.overlayCard, box = card.querySelector("#fb-text");
    card.querySelectorAll(".fb-star").forEach((s) => s.addEventListener("click", () => { rating = Number(s.dataset.n); card.querySelectorAll(".fb-star").forEach((x) => x.classList.toggle("on", Number(x.dataset.n) <= rating)); }));
    card.querySelector('[data-action="back"]').addEventListener("click", back);
    card.querySelector('[data-action="send"]').addEventListener("click", () => {
      const msg = box.value.trim();
      if (!msg && !rating) { showToast("Write something or pick a star rating first."); box.focus(); return; }
      const where = ui.game.hidden ? "Title screen" : `In game: ${document.getElementById("progress-label").textContent}`;
      const text = `CTRL + REGRET feedback\nRating: ${rating ? rating + "/5" : "not given"}\n${where}\n\n${msg}`;
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
      if (FEEDBACK.email) location.href = `mailto:${FEEDBACK.email}?subject=${encodeURIComponent("CTRL + REGRET feedback")}&body=${encodeURIComponent(text)}`;
      else if (FEEDBACK.url) window.open(FEEDBACK.url, "_blank", "noopener");
      showOverlay("THANK YOU!", `<p>Your feedback means a lot to us.${FEEDBACK.url && !FEEDBACK.email ? " It was copied, so just paste it into the form that opened." : ""}</p><div class="menu-list"><button class="menu-action" data-action="done">DONE</button></div>`);
      ui.overlayCard.querySelector('[data-action="done"]').addEventListener("click", back);
    });
    box.focus();
  }
  function showLog() {
    const entries = state.log.map((entry) => `<div class="log-entry"><strong>${escapeHTML(entry.speaker)}</strong><span>${escapeHTML(entry.text)}</span></div>`).join("");
    showOverlay("STORY LOG", `<div class="log-list">${entries || "<p>The story log is empty so far.</p>"}</div><p>RESPONSIBILITY SCORE · ${state.score > 0 ? "+" : ""}${state.score}</p>`);
    const list = ui.overlayCard.querySelector(".log-list");
    if (list) list.scrollTop = list.scrollHeight;
  }
  function toggleAutoplay() {
    autoPlay = !autoPlay;
    ui.auto.classList.toggle("on", autoPlay);
    showToast(autoPlay ? "Autoplay on · press A to pause" : "Autoplay off");
    if (autoPlay && !typingTimer && !ui.game.hidden && ui.overlay.hidden && ui.choices.hidden && !state.ending) setTimeout(advance, 450);
  }
  ui.play.addEventListener("click", () => {
    if (!hasSave()) return startNewGame();
    showOverlay("START A NEW GAME?", `<p>Your saved progress will be replaced.</p><div class="menu-list"><button class="menu-action" data-action="confirm">START NEW GAME</button><button class="menu-action" data-action="cancel">KEEP MY PROGRESS</button></div>`);
    ui.overlayCard.querySelector('[data-action="confirm"]').addEventListener("click", startNewGame);
    ui.overlayCard.querySelector('[data-action="cancel"]').addEventListener("click", closeOverlay);
  });
  ui.titleFeedback.addEventListener("click", () => showFeedback(closeOverlay));
  ui.resume.addEventListener("click", resumeGame);
  ui.titleSettings.addEventListener("click", showSettings);
  ui.dialogue.addEventListener("click", advance);
  ui.game.addEventListener("click", (e) => { if (!e.target.closest("button,.choice-panel,.ending-card,.dialogue-panel")) advance(); });
  ui.auto.addEventListener("click", (e) => { e.stopPropagation(); toggleAutoplay(); });
  ui.menu.addEventListener("click", showMenu);
  ui.log.addEventListener("click", showLog);
  ui.overlay.addEventListener("click", (event) => { if (event.target === ui.overlay) closeOverlay(); });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { if (!ui.overlay.hidden && !ui.game.hidden) closeOverlay(); else if (!ui.game.hidden) showMenu(); else if (!ui.overlay.hidden) closeOverlay(); return; }
    if ((event.code === "Space" || event.key === "Enter") && !ui.game.hidden && ui.overlay.hidden) { event.preventDefault(); advance(); return; }
    if (!ui.game.hidden && ui.overlay.hidden && event.key.toLowerCase() === "l") showLog();
    if (!ui.game.hidden && ui.overlay.hidden && event.key.toLowerCase() === "a") toggleAutoplay();
    if (!ui.game.hidden && !ui.choices.hidden && ["ArrowUp", "ArrowDown"].includes(event.key)) {
      const buttons = [...ui.choices.querySelectorAll("button")];
      const index = buttons.indexOf(document.activeElement);
      buttons[(index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
      event.preventDefault();
    }
  });
  updateResumeButton();
  Music.config({ on: settings.music, vol: Number(settings.musicVol) / 100 });
  Sfx.config({ on: settings.sfx !== false });
  // Tap sounds: buttons get the "pop"; tapping the dialogue box (or Space/Enter) gets the softer "thock".
  document.addEventListener("pointerdown", (event) => {
    const t = event.target.closest ? event.target : null; if (!t) return;
    const btn = t.closest("button:not(:disabled)");
    if (btn) Sfx.button(); else if (t.closest("#dialogue-panel")) Sfx.tap();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (event.repeat || (event.code !== "Space" && event.key !== "Enter")) return;
    if (ui.game.hidden || !ui.overlay.hidden) { if (event.target.closest && event.target.closest("button")) Sfx.button(); return; }
    if (event.target.closest && event.target.closest("button")) Sfx.button(); else Sfx.tap();
  }, true);
  Voices.config({ on: settings.voice, vol: Number(settings.voiceVol) / 100 }); Voices.preload(story);
  Music.play("title");
  // Loading screen: preload all music (decoded) + art so nothing lags or arrives late.
  const IMGS = ["marco/base","ezekiel/base","noah/base","noah/thinking","jermaine/base","jermaine/sad","bong/base"].map((n) => `assets/characters/${n}.png`)
    .concat(["cafeteria","classroom","hallway"].map((n) => `assets/backgrounds/${n}.jpg`), ["phone-morning","phone-question","phone-sorry"].map((n) => `assets/cutscenes/${n}.png`), ["assets/cutscenes/phone-meme.jpg"]);
  let pa = 0, pi = 0, finished = false;
  const fill = document.getElementById("ld-fill"), label = document.getElementById("ld-text");
  const paint = () => { const p = Math.round((pa * 0.85 + pi * 0.15) * 100); fill.style.width = p + "%"; label.textContent = `LOADING MUSIC & ART… ${p}%`; };
  const enter = () => {
    if (finished) return; finished = true;
    document.body.classList.remove("loading"); // title screen + character slide-up start NOW
    Music.play("title");
    const l = document.getElementById("loader"); l.classList.add("done"); setTimeout(() => l.remove(), 800);
  };
  // After loading: if the browser already allows sound we go straight in. If it blocks sound (Chrome/Edge/Safari on a first visit),
  // the loader waits for the first click/tap/key - the only moment a browser lets any website start audio - and music starts that instant.
  let gated = false;
  const gate = () => {
    if (gated) return; gated = true;
    fill.style.width = "100%"; label.textContent = "READY";
    const btn = document.createElement("button");
    btn.id = "enter-btn"; btn.type = "button"; btn.textContent = "CLICK TO ENTER";
    document.getElementById("loader").append(btn);
    const evs = ["pointerdown", "touchend", "keydown", "click"];
    const go = () => { evs.forEach((e) => document.removeEventListener(e, go, true)); btn.disabled = true; setTimeout(enter, 120); };
    evs.forEach((e) => document.addEventListener(e, go, true)); // click the button, tap anywhere, or press any key
  };
  let imgDone = 0; IMGS.forEach((src) => { const im = new Image(); const f = () => { pi = ++imgDone / IMGS.length; paint(); }; im.onload = f; im.onerror = f; im.src = src; });
  Music.load((p) => { pa = p; paint(); }).catch(() => {}).then(() => { pa = 1; paint(); setTimeout(gate, 350); });
  setTimeout(gate, 45000); // never get stuck on a slow connection
})();
