# Murmur

A rhythm game about odd time signatures, polyrhythms and the shy creatures behind your skirting board.

The Quen hide their music inside the noises of your house: a dripping tap, a humming fridge, a creaky floorboard. Your left thumb plays the drip and your right thumb plays the hum. Learn their patterns without scaring them off.

Built for phones first, and it also works on a laptop (F and J for the two thumbs, space to start and stop).

## Modes

- **Logs**: the story. Ten patterns, from a steady pulse to 3 against 2, 5/4, 7/8, Euclidean rain, a cascade and the 31/8 Evening Rite. Play clean cycles; on the last one the house goes quiet and you carry it alone. Tap wildly and they hide.
- **Leak**: falling notes, Guitar Hero style. Drops fall down two lanes onto the skirting board. Perfect and Good hits, combos, a trust meter, and instruments that come in as each track builds. Seven tracks, easy to hard.
- **Loops**: a loop station. Lock in the drums, then the bass, the keys and a lead tune, one part at a time; four clean cycles lock a part and it keeps playing while you move on.
- **Eavesdrop**: ear training. A pattern plays muffled through the wall; name the cut, the ratio or the length. Eight questions a round.
- **Quiet hours**: the low-key mode. No score, no fail, slower. The house drifts through patterns and the band joins you as you play along. Tune switches the band between Jungle (breakbeats cut to the meter, minor extended chords, salsa percussion, 808s, a cool-jazz vamp in fives), Techno (dark, driving, rolling hats) and Kitchen (wind chimes, pipe bass, kettle drone).
- **Workbench**: build any polyrhythm (a against b) or meter (groups of 2, 3 and 4), see the maths, and jam with the house band.
- **Today's rite**: one pattern a day, the same for everyone, picked from the date in Sydney time (easy early in the week, harder towards the weekend, a long odd meter on Sundays). Practise freely, then play it once: eight cycles at 100% pace. You get a share card (a picture and a short text with one square per cycle).
- **The house**: the house remembers you. Clean cycles in any mode earn trust (up to 60 a day), and finishing things earns more. Trust opens new rooms, each with its own household sounds and meter (5/4, 7/8, 5 : 3, 11/8, E(5,12), 7 : 4, 13/8), and now and then the Quen leave a keepsake behind the skirting board: a seed, a scrap of notation or a line of lore, at most one a day. Away a week or more and they go a little shy: some trust fades, never a room or a keepsake, and it comes back twice as fast.
- **Learn it**: a button beside any two-thumb pattern in Logs, the Workbench, the rooms and the daily rite. Left thumb alone, right thumb alone (the house plays the other part), then both, starting slowly and speeding up as you play clean.
- **How to play**: the full guide, inside the app.

After you play, Murmur shows how tight you were: the average distance from the beat, whether you rush or drag, and which thumb drifts more. The first time you press Begin it offers a ten-second calibration for your phone. The screen stays awake while a pattern plays.

**Tune** has the instrument choices for each thumb (drip, kalimba, glass, woodblock; fridge hum, pipe bass, frame drum, floor thump), the timing window, the ticks, the buzz and an ear-delay calibration.

**Play with the mic** (in Tune) lets you knock on a table, a book or a real drum instead of tapping the screen. It listens for sharp knocks on the device only; nothing is recorded or sent. Calibrate by knocking along with twelve clicks to set the mic delay and sensitivity. Knocks go to the nearest beat, or, with *High and low*, a knuckle plays the left layer and a palm the right. Headphones work best.

## Run it

It's a static site with no build step. Open `index.html`, or serve the folder:

```
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Put it live on GitHub Pages

1. Settings → General → Danger zone → Change visibility → Public. (Pages on a private repo needs a paid GitHub plan.)
2. Settings → Pages → Build and deployment → Source: *Deploy from a branch*, Branch: `main`, folder `/ (root)` → Save.
3. A minute later it's live at https://woeman.github.io/murmur/.

On a phone, use *Add to Home Screen* and it opens full screen like an app.

## Art

The app runs without any pictures. To add ChatGPT artwork, follow `ART_BRIEF.md`: it has a style block, a prompt for every slot and the exact file names.

## Files

```
index.html          screens and sheets
css/style.css       all styling
js/sound.js         Web Audio synth: pad voices, the house, the band
js/data.js          patterns, logs, Leak tracks, Quiet hours playlist, Eavesdrop questions, rooms, keepsakes
js/house.js         trust, rooms, keepsakes and the fade after an absence; the daily rite and its share text
js/mic.js           mic play: the knock detector (an audio worklet) and mic start and stop
js/fx.js            optional life: WebGL glass over the dial, dust, matchbox tilt
js/app.js           the engine, the modes, drawing and settings
text/keepsakes.json extra keepsake lines, added to the end of the list (see below)
art/                optional pictures (see ART_BRIEF.md)
icons/              app icons
PROJECT_PROMPT.md   instructions for a Claude project that works on Murmur
```

### How it fits together

A **pattern** is one cycle: `{ steps, L, R, sd, q }`. `steps` is the number of pulses, `L` and `R` are the pulse numbers the left and right thumbs hit, `sd` is seconds per pulse at 100% pace and `q` is the label in the centre of the dial.

The **engine** in `app.js` schedules audio a little ahead with the Web Audio clock, keeps a list of targets for each thumb, judges taps against the nearest target, and calls hooks on the current **mode**: `pattern(c)` for each cycle, `guide()` for how loud the house plays, `onStep()` for the band, and `onHit`, `onMiss`, `onStray` and `judge(cycle)` for scoring. Each mode is one object with those hooks, so adding a new one means writing one object and adding it to `MODES`.

To add a log, track, drift pattern or question type, edit `js/data.js`.

### Keepsakes and rooms

Rooms are `ROOMS` in `js/data.js`: each has a pattern, the trust it opens at (`at`), the two sounds the house plays (`gv`, any pad voice), a background noise (`amb`: fridge, clock, machine, drip, rain or wind) and its lines.

Keepsakes are `KEEPSAKES` in `js/data.js`, delivered in order. To add more lines without touching the code, put them in `text/keepsakes.json` (it starts as an empty list). They are added after the built-in ones:

```json
[
  { "kind": "lore", "name": "A line on the skirting", "x": "One or two short sentences, under 280 characters." },
  { "kind": "scrap", "name": "A scrap of notation", "g": "x..x..x.|x...x...", "x": "What the scrap looks like." },
  { "kind": "seed", "name": "A poppy seed", "x": "Where it was left." }
]
```

`g` is optional: `x` is a hit, `.` a rest, `|` starts a second row. Keep the Quen as they are elsewhere: tiny, glowing, scared of people, never seen directly, never explained.

The daily rite is built from the date alone (seeded random), so every phone gets the same one. Rite No. 1 was 17 Dec 2026.

Progress and settings are saved in the browser's local storage on that device only.
