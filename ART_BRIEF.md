# Murmur art brief (for ChatGPT)

Murmur already looks finished without pictures. Every picture is optional: drop a file into `art/` with the right name and the app shows it. If it isn't there, the app falls back to its own drawn look.

## How to add a picture

1. Paste the **style block** below into ChatGPT, then one prompt from the list.
2. Save the image under the exact file name shown, e.g. `art/home.png` or `art/logs/log-03.png`.
3. Commit it. The app tries `.webp` first, then `.png`, then `.jpg`, so a PNG straight from ChatGPT works.

For a lighter download on phones, convert to `.webp` at quality 80 (squoosh.app does it in the browser). Keep each file under about 250 KB.

## Style block (paste this first, every time)

> Flat, muted, minimal illustration, like a 1980s science-fiction paperback cover crossed with a naturalist's field sketch. Very dark warm-black background (#0d0a07) that fills most of the frame. Limited palette: amber (#e8a33d), bone white (#e9dfc7) and the occasional touch of deep crimson (#cf4a3e). Seen from the height of something one inch tall, so household things become landscapes: skirting boards are cliffs, a power point is a monolith, a dripping tap is a waterfall. Quiet and sparse, with lots of empty dark space. Fine print grain. No people, no faces, no text, letters or numbers. Never show the Quen directly: only their small glows behind gaps, tiny lanterns, and marks they leave. No glossy 3D render, no neon, no lens flare.

Toned down matters more than detail. If a result is busy, ask ChatGPT for "half as much detail, twice as much empty space".

## The pictures

| File | Size from ChatGPT | Where it shows |
|---|---|---|
| `art/home.png` | 1536 × 1024 (landscape) | Top of the home screen, replacing the animated dial |
| `art/room.png` | 1024 × 1024 | Faintly behind the dial while you play (16% opacity) |
| `art/mode-logs.png` and the other mode files | 1024 × 1024 | Small 46 px tiles on the home screen, so one bold object only |
| `art/logs/log-01.png` to `log-10.png` | 1024 × 1024 | The reward card when you transcribe that log |
| `icons/icon-512.png` | 1024 × 1024, then resize to 512 | Home-screen app icon (also replace `icon-192.png` and the 180 px `apple-touch-icon.png`) |

### Home and backdrop

- **`art/home.png`**: A dark kitchen at night seen from floor level. The skirting board runs along the bottom like a long low cliff, with a thin line of warm amber light leaking from one gap. High up and small, a tap lets go of a single drop. Keep the centre and the top two thirds mostly empty dark space.
- **`art/room.png`**: Almost black. A barely-there skirting board edge along the bottom, faint floorboard lines running to the horizon, one soft amber glow far off. It sits behind the game, so it must stay very dark and calm.

### Mode tiles (one object each, centred, big)

- **`art/mode-logs.png`**: A tiny field notebook lying open, one page showing a triangle drawn inside a circle.
- **`art/mode-leak.png`**: A single amber drop just about to hit a ledge.
- **`art/mode-eavesdrop.png`**: A section of wall with three faint curved ripples coming through it and a small glow behind.
- **`art/mode-quiet.png`**: A crescent moon through a small window, with the curve of a kettle in silhouette below.
- **`art/mode-workbench.png`**: A matchbox turned into a workbench, with tiny tools and three wooden blocks of different lengths in a row (long, long, short).

### Log rewards (field sketches, one per log)

- **`log-01`** The tap: a kitchen tap seen from below, one drop falling, four faint rings on the steel sink like a clock face.
- **`log-02`** The hum: the fridge's bottom vent as a huge grille, warm light leaking out underneath.
- **`log-03`** Two against three: a triangle and a single straight line traced in dust on a floorboard, as if by tiny hands.
- **`log-04`** Five: the creaky floorboard by the door, five nail heads in a row, one gap glowing.
- **`log-05`** Seven: a cooling radiator whose seven fins read as a city skyline, the last three standing a little apart.
- **`log-06`** Three against four: an Australian power point at monolith scale (two angled slots and an earth slot), with a triangle-inside-a-square scratched on the wall beside it.
- **`log-07`** Euclid's rain: a gutter outlet at night with three drops falling, the gap before the last one shorter.
- **`log-08`** Five against four: a pentagon overlapping a square, drawn in chalk on the underside of a table.
- **`log-09`** Cascade: a hallway clock's pendulum mid-swing and drops spilling down a staircase.
- **`log-10`** The Evening Rite: the skirting board at dusk with a long thin line of warm light behind it and many tiny lights in a row.

### Matchbox-label set (added Dec 2026)

These use the matchbox-label style of `art/matchbox.webp` rather than the style block above.

| File | Size | Where it shows |
|---|---|---|
| `art/cards/logs.png`, `leak`, `workbench`, `tune` | 1080 × 1350 | Beside the intro of the Field logs, Leak tracks, Workbench and Tune sheets |
| `art/cards/eavesdrop.png`, `quiet-hours` and the four above | 1080 × 1350 | On wide screens, the left-hand print while that mode is open |
| `art/rooms/leaking-hallway.png` | 1080 × 1920 | Behind the dial in Loops |
| `art/rooms/listening-wall.png` | 1080 × 1920 | Behind the dial in Eavesdrop |
| `art/rooms/kitchen-3am.png` | 1080 × 1920 | Behind the dial in Quiet hours |
| `art/tokens/kalimba.png`, `glass`, `pipe-bass`, `frame-drum` | 512 × 512, transparent | Beside those sounds in Tune |
| `art/tokens/wind-chimes.png`, `kettle` | 512 × 512, transparent | On the Kitchen band button in Tune |
| `art/stamps/perfect.png`, `good` | 512 × 512, transparent | A quick stamp on each Leak hit (off when effects are off) |

Also wired: the Loops card (beside the game on wide screens and on the Loops finish screen), the clean Miss stamp on Leak misses, and the muted guitar token (with the chimes, pipes and kettle tokens) on each Leak track that uses it.

Still wanted: an app icon that doesn't use a triangle inside a circle, since that shape is widely read as the Alcoholics Anonymous symbol.

## Consistency tips

- Generate all ten log sketches in one ChatGPT conversation so the style stays the same, and say "same style as before" each time.
- If a picture comes back with text or numbers in it, ask for it again "with no lettering at all".
- The app darkens and crops pictures to fit, so keep the subject near the middle.
