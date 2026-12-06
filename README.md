# CTRL + REGRET — NU Las Piñas Visual Novel

A self-contained, browser-playable visual novel adapted from the supplied game concept. It follows Noah through the seven scenes and three endings; Classmate 1 and Classmate 2 are named **Marco** and **Bong**.

## Play it

Open `index.html` in a current desktop or mobile browser. Or start a local server from this folder in PowerShell:

```powershell
py -m http.server 8000
```

Then visit `http://localhost:8000`. To play on a phone on the same Wi-Fi, use your computer's local network address, such as `http://192.168.x.x:8000`.

## Included

- Responsive title, dialogue, scene transitions, and supplied NU campus backgrounds.
- Provided character-design sheets separated into transparent character sprites; sprites fade into each scene.
- Four branching choices, route-specific dialogue, responsibility score, and Good / Neutral / Bad endings.
- Autosave in browser local storage, Continue, pause menu, story log, typewriter options, autoplay, and reduced motion.
- Keyboard controls: Space/Enter advances, Esc opens or closes the menu, L opens the story log, and A toggles autoplay.

The game is static HTML/CSS/JavaScript and can be hosted on a static site provider. Progress is stored locally in the current browser and is not shared between devices.

## Step 2 update — layout and staging

- Dialogue box is now large (about 36% of the screen), frosted transparent pink, with a coloured name tag per character.
- Sprites stand *behind* the box: heads and torsos stay visible, legs are hidden under the glass, like DDLC.
- Two-person staging: the speaker pops forward, the listener dims. Noah enters on the left, others on the right. A lone character is centred.
- Background blurs automatically whenever characters are on stage and stays sharp for narration-only moments.
- Scene changes fade through black. Tense scenes dim the screen, and key moments get a vignette plus a shake.
- Title screen now has a DDLC-style panel with the cast lined up on the right.

## Step 3 update — choices, phone cutscenes, thinking pose

- Choice panel is now full-screen and scrollable, so every choice is always visible.
- When Jermaine messages Noah, the phone image slides into the scene (characters fade out) and slides away on the next line.
- During Noah's inner thoughts, his sprite switches to the thinking pose.

## Step 5 update — sad Jermaine, landscape phones, title lineup

- New `assets/characters/jermaine/sad.png` (background removed). Jermaine switches to it from the Tuesday meme moment onward (`sadFrom: true` marker in `js/story.js`).
- Title lineup is now Marco · Ezekiel · **Noah (centre)** · **Jermaine** · Bong.
- Landscape phones (height ≤ 520px, e.g. iPhone 11): compact title screen, smaller dialogue box, 2-column pause menu, safe-area padding for the notch, scrollable choice/ending/log panels (`touch-action: pan-y`). The fixed 460px minimum height that was cutting off buttons is gone.

## Step 6 update — inner thoughts, text speed, new art, music

- Narration is now Noah's inner thoughts (sprite switches to the thinking pose). Only the first 3 opening lines stay as NARRATOR.
- Text speed slider fixed: right = faster, left = slower (range 1–10). Old saved speed values are ignored.
- New art: `noah/thinking.png`, `jermaine/sad.png` and `cutscenes/phone-question.png` replaced with your cutouts (transparent, white edges cleaned).
- Music: `js/music.js` plays `assets/music/<name>.mp3` per scene (see `assets/music/README.txt`). Missing files fall back to a built-in soft synth tune. Settings has Music on/off + volume.

## Step 7 update — real music
- Home screen uses the Pixabay anime opening. Scenes use andriig / apalonbeats / andriih by mood (mapping in `js/music.js`); sad scenes play the mellow track slightly slowed.

## Step 8 update — loading screen + instant music
- A loading screen now preloads and decodes all music and art before the title appears, so music starts with no delay.
- Browsers block sound until the first tap/click/key; that first input anywhere (including PLAY) starts the music instantly. If the browser already allows autoplay, it starts by itself when loading finishes.
- Tracks are played through Web Audio (also fixes the iPhone unlock problem).

## Step 9 — autoplay
- Music now tries to start by itself the moment loading finishes (and keeps retrying), so wherever the browser permits autoplay no click is needed. Browsers that block autoplay still start it on the first tap/key.

## Step 10
- The opening narration (black/hallway intro) now has its own soft music (`melancholic`), crossfading from the title music, then switching to `upbeat` in the classroom.

## Step 11 — enter gate (only when the browser blocks sound)
- After loading, if the browser allows sound the game goes straight to the title with music. If the browser blocks sound (first visit on Chrome/Edge/Safari), the loading screen turns into "click, tap or press any key to enter"; that first input starts the music instantly and the title opens.

## Step 12
- The NU loading screen now always ends with a CLICK TO ENTER button (click it, tap anywhere, or press any key). Music starts instantly on entry.

## Step 13 — character voices (engine ready)
- Clips live in `assets/voices/<character>/1.mp3, 2.mp3, 3.mp3` (trimmed + level-matched). Noah=James, Ezekiel=Pinoy Broadcaster, Marco=Juan, Bong=Emman, Jermaine=Colin.
- To voice a line, add `voice: 1|2|3` to it in `js/story.js`, e.g. `{ speaker: "Marco", voice: 2, text: "..." }`. Inner thoughts / narrator never play voice.
- Settings → Character voices (on/off) + Voice volume.
- Step 13b: 62 story lines now carry `voice: N` (mapped by audio analysis + line mood). Open `voices.html` to hear each clip next to the lines it's used on; change a line's clip by editing its `voice:` number in `js/story.js`.
- Step 15: Bong's 'Ang killjoy naman' (clip 3) only plays after Noah tells the GC to stop (both routes); Marco's 'Ang baduy naman' (clip 2) answers Noah speaking up; more Marco lines voiced.
- Step 16: title-screen cast slide-up now starts only after the player clicks ENTER (body.loading gate).
- Step 17: tap sounds (js/sfx.js): button pop + softer dialogue thock; Settings > Tap sounds.
- Step 18: home-screen music 10% quieter (TRIM in js/music.js).
- Step 19: Feedback button on the home screen and in Settings (rating + message form). Put your Google Form link / email in the `FEEDBACK` line in js/app.js so it goes straight to you. With a saved game the title shows a highlighted CONTINUE and PLAY becomes NEW GAME (asks before replacing progress).
