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
- **How to play**: the full guide, inside the app.

**Tune** has the instrument choices for each thumb (drip, kalimba, glass, woodblock; fridge hum, pipe bass, frame drum, floor thump), the timing window, the ticks, the buzz and an ear-delay calibration.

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
js/data.js          patterns, logs, Leak tracks, Quiet hours playlist, Eavesdrop questions
js/fx.js            optional life: WebGL glass over the dial, dust, matchbox tilt
js/app.js           the engine, the five modes, drawing and settings
art/                optional pictures (see ART_BRIEF.md)
icons/              app icons
PROJECT_PROMPT.md   instructions for a Claude project that works on Murmur
```

### How it fits together

A **pattern** is one cycle: `{ steps, L, R, sd, q }`. `steps` is the number of pulses, `L` and `R` are the pulse numbers the left and right thumbs hit, `sd` is seconds per pulse at 100% pace and `q` is the label in the centre of the dial.

The **engine** in `app.js` schedules audio a little ahead with the Web Audio clock, keeps a list of targets for each thumb, judges taps against the nearest target, and calls hooks on the current **mode**: `pattern(c)` for each cycle, `guide()` for how loud the house plays, `onStep()` for the band, and `onHit`, `onMiss`, `onStray` and `judge(cycle)` for scoring. Each mode is one object with those hooks, so adding a new one means writing one object and adding it to `MODES`.

To add a log, track, drift pattern or question type, edit `js/data.js`.

Progress and settings are saved in the browser's local storage on that device only.
