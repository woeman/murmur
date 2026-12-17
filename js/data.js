/* Murmur: patterns, logs, Leak tracks, Quiet hours drift and Eavesdrop questions.
   A pattern is one cycle: `steps` pulses long, with left-thumb hits in L (drip),
   right-thumb hits in R (hum), and `sd` seconds per pulse at 100% pace. */
window.DT = window.DT || {};
(function (DT) {
  'use strict';
  const range = n => [...Array(n).keys()];
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  const even = (k, n) => range(k).map(i => (i * n) / k);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const starts = gs => { let s = 0; return gs.map(x => (s += x) - x); };
  const euclid = (k, n) => range(n).filter(i => (i * k) % n < k);
  const gaps = (hits, n) => hits.map((h, k) => (k + 1 < hits.length ? hits[k + 1] : n) - h);
  // Ways to cut n pulses into groups of 2 and 3, order mattering: w(n) = w(n-2) + w(n-3).
  const ways = n => { if (n < 0) return 0; const c = [1, 0, 1, 1]; for (let i = 4; i <= n; i++) c[i] = c[i - 2] + c[i - 3]; return c[n]; };

  function prep(p) {
    if (p._ok) return p;
    p.Ls = new Set(p.L); p.Rs = new Set(p.R); p.n = p.L.length + p.R.length;
    p.gap = [p.L, p.R].map(a => {
      if (!a.length) return p.steps;
      let m = p.steps;
      for (let k = 0; k < a.length; k++) { const nx = k + 1 < a.length ? a[k + 1] : a[0] + p.steps; m = Math.min(m, nx - a[k]); }
      return m;
    });
    p._ok = true; return p;
  }
  const against = (a, b, cd) => { const n = lcm(a, b); return { steps: n, L: even(a, n), R: even(b, n), sd: cd / n, q: a + ' : ' + b }; };
  // ev: 1 = left on every pulse and right on group starts; 0 = left on group starts and right on beat one.
  const accentAt = (p, step) => (p.L.length === p.steps && p.R.length ? p.Rs : p.Ls).has(step);
  const meter = (g, sd, ev) => { const n = sum(g), s = starts(g); return { steps: n, L: ev ? range(n) : s, R: ev ? s : [0], sd, q: n + '/8' }; };
  const eu = (k, n, R, sd, q) => ({ steps: n, L: euclid(k, n), R, sd, q: q || 'E(' + k + ',' + n + ')' });
  const RITE = [3, 3, 2, 3, 3, 2, 3, 3, 2, 3, 2, 2];
  const cascade = sd => ({ steps: 48, L: range(16).map(i => i * 3), R: [0, 16, 32], sd, q: '3 over 16' });
  const rite = sd => ({ steps: 31, L: starts(RITE), R: [0, 8, 16, 24], sd, q: '31/8' });

  const LOGS = [
    { t: 'The tap', p: { steps: 4, L: range(4), R: [], sd: 0.5, q: '4' },
      lines: 'Source: kitchen tap. Four drips a cycle, even as a clock. Copy it with your left thumb.',
      math: 'One pulse, four to a cycle.',
      out: 'A faint glow under the skirting board. Something heard you.' },
    { t: 'The hum', p: { steps: 4, L: range(4), R: [0], sd: 0.5, q: '4 : 1' },
      lines: 'Source: the fridge, under the drip. It hums once a cycle, on the first drip.',
      math: 'The hum marks where each cycle begins.',
      out: 'The glow holds. They are counting with you.' },
    { t: 'Two against three', p: against(3, 2, 1.56),
      lines: 'The fridge has slowed. Three drips and two hums share the same span of time.',
      math: 'LCM(3, 2) = 6: they meet every 6 pulses. Say it: "not dif-fi-cult".',
      out: 'Triangle and line, logged. The oldest shape they have.' },
    { t: 'Five', p: { steps: 5, L: range(5), R: [0, 3], sd: 0.36, q: '5/4' },
      lines: 'Source: floorboard by the door. Left: every creak. Right: where each group starts.',
      math: '5 = 3 + 2. Only two ways to cut it: 3+2 or 2+3.',
      out: 'The floorboard is quiet now. It was never just a floorboard.' },
    { t: 'Seven', p: { steps: 7, L: range(7), R: [0, 2, 4], sd: 0.22, q: '7/8' },
      lines: 'Source: radiator, cooling. Seven ticks, grouped two, two, three.',
      math: '7 = 2+2+3. Three ways to cut it: 2+2+3, 2+3+2, 3+2+2.',
      out: 'Seven, logged. They like the long group last.' },
    { t: 'Three against four', p: against(3, 4, 2.4),
      lines: 'Tap and fridge, both awake. Three drips against four hums.',
      math: 'LCM(3, 4) = 12: a triangle in a square. Say it: "pass the god-damn butter".',
      out: 'Triangle in square. The vessel log calls this a greeting.' },
    { t: "Euclid's rain", p: eu(3, 8, [0, 2, 4, 6], 0.17),
      lines: 'Source: gutter, after rain. Three drops spread over eight as evenly as eight allows.',
      math: "Euclid's algorithm gives 3+3+2. Humans call it the tresillo.",
      out: 'The rain pattern, logged. Humans dance to it and never ask why.' },
    { t: 'Five against four', p: against(5, 4, 2.4),
      lines: 'Tap fast, fridge steady. Five against four. They agree once a cycle.',
      math: 'LCM(5, 4) = 20. Twenty pulses before they meet.',
      out: 'Pentagon over square. The glow is steady now.' },
    { t: 'Cascade', p: cascade(0.13),
      lines: 'Drip every three, hall clock every sixteen. The drips spill over the bar line and wander home.',
      math: 'LCM(3, 16) = 48: three bars before they line up again.',
      out: 'Three bars, one cascade. They watched the whole way.' },
    { t: 'The Evening Rite', p: rite(0.16),
      lines: 'All of them, at dusk. Left: twelve groups. Right: four phrases, the last one short.',
      math: '31 = (3+3+2) three times, then 3+2+2. One of ' + ways(31).toLocaleString('en') + ' ways to cut 31.',
      out: 'The Rite, transcribed. A light comes on behind the wall, and stays on.' }
  ];

  // Leak: falling-note tracks. Each section repeats its pattern for `cycles`; `band` lists who plays along.
  // Drum patterns: sixteen sixteenths to a bar. Right thumb is the kick (R), left thumb the snare (L).
  const kit = (R, L, sd, q) => ({ steps: 16, R, L, sd, q: q || '4/4', kit: true });
  const TRACKS = [
    { name: 'Boiler room', level: 'Gentle', desc: 'Classic drum and bass. Kick on the right, snare on the left, then the two-step.', sections: [
      { p: kit([0, 8], [], 0.1), cycles: 4, band: [], say: 'The boiler thumps. Right thumb, on one and three.' },
      { p: kit([0, 8], [4, 12], 0.1), cycles: 6, band: ['chimes'], say: 'A cupboard snaps on two and four. Left thumb.' },
      { p: kit([0, 10], [4, 12], 0.1), cycles: 8, band: ['chimes', 'pipes'], say: 'The two-step: the second kick slips late.' },
      { p: kit([0, 10], [4, 12], 0.1), cycles: 8, band: ['chimes', 'pipes', 'kettle'], say: 'Hold it. Everything joins.' }
    ] },
    { name: 'Two-step', level: 'Steady', desc: 'Faster. Double kicks and ghost snares on the two-step.', sections: [
      { p: kit([0, 10], [4, 12], 0.094), cycles: 4, band: ['pipes'], say: 'The two-step, a little faster.' },
      { p: kit([0, 2, 10], [4, 12], 0.094), cycles: 8, band: ['pipes', 'chimes'], say: 'A double kick up front.' },
      { p: kit([0, 10], [4, 7, 12], 0.094), cycles: 8, band: ['pipes', 'chimes', 'kettle'], say: 'A ghost snare before the half.' },
      { p: kit([0, 2, 10], [4, 9, 12], 0.094), cycles: 8, band: ['pipes', 'chimes', 'kettle', 'guitar'], say: 'Both at once. Stay on it.' }
    ] },
    { name: 'Amen chops', level: 'Hard', desc: 'Full speed. Chopped breaks, rolling kicks, snares everywhere.', sections: [
      { p: kit([0, 2, 10], [4, 7, 9, 12, 15], 0.088), cycles: 8, band: ['pipes', 'chimes'], say: 'The old break, near enough.' },
      { p: kit([0, 6, 10], [4, 12], 0.088), cycles: 8, band: ['pipes', 'chimes', 'kettle'], say: 'Rolling: a kick on the and.' },
      { p: kit([0, 3, 10], [4, 8, 12, 14], 0.088), cycles: 8, band: ['pipes', 'chimes', 'kettle', 'guitar'], say: 'Chopped. The snare doubles up.' },
      { p: kit([0, 2, 10], [4, 7, 9, 12, 15], 0.088), cycles: 8, band: ['pipes', 'chimes', 'kettle', 'guitar'], say: 'Back to the break. Bring it home.' }
    ] },
    { name: 'Drip, drip', level: 'Gentle', desc: 'Steady pulses, then 3 against 2. The pipes and chimes come in as you go.', sections: [
      { p: { steps: 4, L: range(4), R: [], sd: 0.42, q: '4' }, cycles: 6, band: [], say: 'The tap starts. Left thumb only.' },
      { p: { steps: 4, L: range(4), R: [0], sd: 0.42, q: '4 : 1' }, cycles: 6, band: ['pipes'], say: 'The fridge hums on one. The pipes come in.' },
      { p: { steps: 4, L: range(4), R: [0, 2], sd: 0.42, q: '4 : 2' }, cycles: 6, band: ['pipes'], say: 'Hum on one and three.' },
      { p: against(3, 2, 1.6), cycles: 8, band: ['pipes', 'chimes'], say: 'Three against two. Wind chimes join.' },
      { p: against(2, 3, 1.6), cycles: 6, band: ['pipes', 'chimes', 'kettle'], say: 'Swap: the hum takes three. The kettle sings.' },
      { p: against(3, 2, 1.6), cycles: 6, band: ['pipes', 'chimes', 'kettle'], say: 'Back to three against two. Bring it home.' }
    ] },
    { name: 'Seven floors', level: 'Steady', desc: 'Fives, sevens and an uneven eight, cut different ways.', sections: [
      { p: meter([3, 2], 0.26, 0), cycles: 8, band: [], say: 'Five, cut 3+2. Left on each group, right on one.' },
      { p: meter([2, 3], 0.26, 0), cycles: 8, band: ['pipes'], say: 'Now 2+3. The pipes come in.' },
      { p: meter([2, 2, 3], 0.24, 0), cycles: 8, band: ['pipes'], say: 'Seven: 2+2+3.' },
      { p: meter([3, 2, 2], 0.24, 0), cycles: 6, band: ['pipes', 'chimes', 'guitar'], say: 'Muted guitar joins. Seven again, long group first.' },
      { p: meter([2, 2, 3], 0.24, 1), cycles: 6, band: ['pipes', 'chimes', 'kettle', 'guitar'], say: 'Left on every pulse now. Right on each group.' },
      { p: meter([3, 3, 2], 0.24, 1), cycles: 6, band: ['pipes', 'chimes', 'kettle', 'guitar'], say: 'Eight, cut 3+3+2.' }
    ] },
    { name: 'Gutter rain', level: 'Steady', desc: 'Euclidean rhythms: the tresillo, the cinquillo and heavier rain.', sections: [
      { p: eu(3, 8, [0, 4], 0.18), cycles: 8, band: [], say: 'Three drops in eight: the tresillo.' },
      { p: eu(5, 8, [0, 4], 0.18), cycles: 8, band: ['pipes'], say: 'Five in eight: the cinquillo.' },
      { p: eu(3, 8, [0, 2, 4, 6], 0.18), cycles: 6, band: ['pipes', 'chimes'], say: 'Tresillo over a steady four.' },
      { p: eu(5, 12, [0, 3, 6, 9], 0.15), cycles: 6, band: ['pipes', 'chimes'], say: 'Five spread over twelve.' },
      { p: eu(7, 16, [0, 4, 8, 12], 0.12), cycles: 6, band: ['pipes', 'chimes', 'kettle'], say: 'Seven over sixteen. Heavy rain.' }
    ] },
    { name: 'The Evening Rite', level: 'Hard', desc: 'Three against four, five against four, a cascade, then 31/8.', sections: [
      { p: against(3, 4, 2.2), cycles: 6, band: ['pipes'], say: 'Three against four.' },
      { p: against(5, 4, 2.4), cycles: 6, band: ['pipes', 'chimes'], say: 'Five against four.' },
      { p: cascade(0.12), cycles: 2, band: ['pipes', 'chimes'], say: 'Cascade: threes spill over the bar line.' },
      { p: rite(0.15), cycles: 4, band: ['pipes', 'chimes', 'kettle'], say: 'The Evening Rite. Thirty-one.' }
    ] }
  ];

  // Quiet hours: the low-key playlist the house drifts through.
  const DRIFT = [
    { name: 'Steady drip', p: { steps: 4, L: range(4), R: [0], sd: 0.5, q: '4' }, math: 'Four drips, one hum.' },
    { name: 'Two against three', p: against(3, 2, 2.2), math: 'They meet every 6 pulses.' },
    { name: 'Five', p: meter([3, 2], 0.3, 0), math: '5 = 3 + 2.' },
    { name: 'Rain', p: eu(3, 8, [0, 4], 0.22), math: 'Three drops over eight: 3+3+2.' },
    { name: 'Seven', p: meter([2, 2, 3], 0.26, 0), math: '7 = 2 + 2 + 3.' },
    { name: 'Three against four', p: against(3, 4, 2.8), math: 'They meet every 12 pulses.' },
    { name: 'Cinquillo', p: eu(5, 8, [0, 4], 0.22), math: 'Five drops over eight: 2+1+2+1+2.' },
    { name: 'Five against four', p: against(5, 4, 3.2), math: 'They meet every 20 pulses.' },
    { name: 'Eight, cut unevenly', p: meter([3, 3, 2], 0.26, 0), math: '8 = 3 + 3 + 2.' }
  ];

  // Eavesdrop: eight questions per round, getting harder.
  const rnd = n => Math.floor(Math.random() * n);
  function qCut(opts, prompt) {
    const ans = rnd(opts.length), g = opts[ans];
    return { prompt, hint: 'Drips mark every pulse. Hums mark where each group starts.', options: opts.map(o => o.join('+')), ans,
      p: meter(g, 0.21, 1), explain: 'The hums land on pulses ' + starts(g).map(x => x + 1).join(', ') + '.' };
  }
  function qRatio(labels) {
    const ans = rnd(labels.length), [a, b] = labels[ans].split(' : ').map(Number);
    return { prompt: 'Drip and hum share one span. What is the ratio?', hint: 'Count the drips in a cycle, then the hums.', options: labels, ans,
      p: against(a, b, 2.1), explain: a + ' drips against ' + b + ' hums. They meet every ' + lcm(a, b) + ' pulses.' };
  }
  function qCount() {
    const opts = [[3, 2], [2, 2, 3], [2, 2, 2, 3]], ans = rnd(3), g = opts[ans], n = sum(g);
    return { prompt: 'How many drips from one hum to the next?', hint: 'The hum marks beat one. Count the drips from there.', options: opts.map(o => sum(o) + '/8'), ans,
      p: { steps: n, L: range(n), R: [0], sd: 0.22, q: n + '/8' }, explain: n + ' pulses in each cycle.' };
  }
  function qEuclid() {
    const ks = [3, 4, 5], ans = rnd(3), k = ks[ans];
    return { prompt: 'Rain on the gutter. How many drops in each cycle of eight?', hint: 'The hum keeps a steady four underneath.', options: ks.map(String), ans,
      p: eu(k, 8, [0, 2, 4, 6], 0.2), explain: 'E(' + k + ', 8) spreads them ' + gaps(euclid(k, 8), 8).join('+') + '.' };
  }

  // Loops: lock in one part at a time; then the house shifts and some parts slip and must be locked again.
  // Each scene is in sixteenths (eighths for the five). beats = where the hats lean. keep = parts that carry over
  // from the scene before. For keys and lead, nR and nL pick notes from the chord (0 is the lowest), so the tune follows the chords.
  const LOOPS = [
    { name: 'The two-step', q: '4/4', steps: 16, sd: 0.1, beats: [0, 4, 8, 12], keep: [],
      lines: 'Lock in the drums, then the bass, the keys and a lead. Four clean cycles locks a part.',
      parts: { drums: { R: [0, 10], L: [4, 12] }, bass: { R: [0, 6, 10], L: [14] }, keys: { R: [3, 11], L: [14] }, lead: { R: [0, 6, 12], L: [9], nR: [2, 1, 0], nL: [4] } } },
    { name: 'Double kick', q: '4/4', steps: 16, sd: 0.1, beats: [0, 4, 8, 12], keep: ['keys', 'lead'],
      lines: 'The boiler stutters. The drums and bass have slipped; lock them in again.',
      parts: { drums: { R: [0, 2, 10], L: [4, 12] }, bass: { R: [0, 2, 10], L: [7, 14] }, keys: { R: [3, 11], L: [14] }, lead: { R: [0, 6, 12], L: [9], nR: [2, 1, 0], nL: [4] } } },
    { name: 'Seven', q: '7/8', steps: 14, sd: 0.1, beats: [0, 4, 8], keep: [],
      lines: 'The house tips into seven, cut 2+2+3. Everything slips. Start again from the drums.',
      parts: { drums: { R: [0, 8], L: [4, 11] }, bass: { R: [0, 8], L: [6, 12] }, keys: { R: [3, 10], L: [13] }, lead: { R: [0, 4, 8], L: [11], nR: [0, 2, 1], nL: [4] } } },
    { name: 'Seven, turned', q: '7/8', steps: 14, sd: 0.1, beats: [0, 4, 8], keep: ['drums', 'bass'],
      lines: 'The tune turns over. The keys and lead have slipped.',
      parts: { drums: { R: [0, 8], L: [4, 11] }, bass: { R: [0, 8], L: [6, 12] }, keys: { R: [2, 6, 10], L: [13] }, lead: { R: [0, 7], L: [3, 11], nR: [3, 1], nL: [4, 2] } } },
    { name: 'Five', q: '5/4', steps: 10, sd: 0.16, beats: [0, 6], keep: [],
      lines: 'Five beats, cut 3+2, swung and cool. Everything slips one last time.',
      parts: { drums: { R: [0, 6], L: [3, 8] }, bass: { R: [0, 6], L: [4, 9] }, keys: { R: [2, 5], L: [8] }, lead: { R: [0, 3, 6], L: [8], nR: [2, 3, 1], nL: [4] } } }
  ];
  const quiz = () => [
    qCut([[3, 2], [2, 3]], 'The floorboard creaks in fives. How is it cut?'),
    qRatio(['2 : 1', '3 : 2', '4 : 3']),
    qCut([[2, 2, 3], [2, 3, 2], [3, 2, 2]], 'The radiator ticks in sevens. How is it cut?'),
    qCount(),
    qRatio(['3 : 2', '4 : 3', '5 : 4']),
    qCut([[3, 3, 2], [3, 2, 3], [2, 3, 3]], 'Eight pulses, cut unevenly. Which cut?'),
    qEuclid(),
    qRatio(['4 : 3', '5 : 4', '5 : 3'])
  ];

  DT.u = { range, gcd, lcm, even, sum, starts, euclid, gaps, ways, prep, against, meter, accentAt };

  // Night notes, mode intros and end-of-night lines, from text/grok-bank/night-logs.md.
  // Quiet hours shows a note each time the house drifts. An intro with `only` fits one drift pattern.
  const NOTES = [
    {"t": "The Tap", "s": "drip", "m": "calm", "x": "The kitchen tap drips four times, then waits. I count along with it while the kettle cools on the hob. Between the drops the silence feels almost friendly."},
    {"t": "Fridge Hum", "s": "hum", "m": "calm", "x": "The fridge has settled into a low, steady hum. It started when I closed the door after a glass of milk. Sometimes it pauses, as if listening for the tap to finish its phrase."},
    {"t": "Pipes Knock", "s": "knock", "m": "odd", "x": "The pipes under the sink gave three short knocks, then one longer. I thought it was the heating coming on. It answered once more after I tapped the cupboard, which felt unnecessary."},
    {"t": "Floorboard", "s": "creak", "m": "calm", "x": "The floorboard by the hallway door creaks in fives if I step on it just so. Five nail heads catch the light. One gap between them holds a thin line of warm light that was not there earlier."},
    {"t": "Hall Clock", "s": "tick", "m": "calm", "x": "The hallway clock ticks evenly, pendulum swinging. Its sound reaches the kitchen just as the tap finishes a cycle. They almost line up, then drift apart again."},
    {"t": "Window Gap", "s": "wind", "m": "odd", "x": "Wind finds a gap in the back window and makes a soft, repeating whistle. Three short notes, then a longer one. It stops the moment I stand up to check the latch."},
    {"t": "Upstairs", "s": "footstep", "m": "uneasy", "x": "A soft footstep upstairs, then another. The house is empty. The sound stops when I hold my breath, and a small glow appears under the skirting at the top of the stairs."},
    {"t": "Light Buzz", "s": "buzz", "m": "odd", "x": "The bathroom light buzzes when it is switched on. The buzz rises and falls in a slow pattern of three against two. I leave it off after that."},
    {"t": "Late Tap", "s": "drip", "m": "odd", "x": "The tap speeds up if I ignore it for too long. Four drips become five for a while, then settle. A faint mark appears in the dust on the sink ledge, like a small triangle."},
    {"t": "Fridge Judgement", "s": "hum", "m": "odd", "x": "The fridge hums a little louder when I open it for cheese at two in the morning. It drops back the moment the door closes. I apologise under my breath. The hum softens."},
    {"t": "Radiator Tick", "s": "tick", "m": "calm", "x": "The radiator in the spare room ticks as it cools. Seven ticks, then a longer pause. The last three sit a little further apart. Warm light leaks from underneath it."},
    {"t": "Gutter", "s": "drip", "m": "calm", "x": "After the rain the gutter drips in threes, spaced as evenly as the length allows. One drop, gap, drop, gap, drop. The last gap is shorter. It feels deliberate."},
    {"t": "Cupboard", "s": "knock", "m": "odd", "x": "Something knocks once inside the kitchen cupboard, then twice more. The door is shut. When I open it the shelves are still. A tiny point of light winks in the back corner and is gone."},
    {"t": "Stair Creak", "s": "creak", "m": "uneasy", "x": "The third stair creaks when no one is on it. It does it again while I am in the kitchen. I stay downstairs. A thin glow runs along the skirting under the stairs."},
    {"t": "Clock and Tap", "s": "tick", "m": "odd", "x": "The clock and the tap fall into three against two for a few minutes. I stop what I am doing and listen. They drift out of phase again, and a small glow appears under the kitchen skirting."},
    {"t": "Wind Chime", "s": "wind", "m": "calm", "x": "The wind moves the old wind chime on the porch. It rings in fives, then rests. The sound is thin and clear. Nothing else moves."},
    {"t": "Soft Step", "s": "footstep", "m": "odd", "x": "A soft step in the hallway, then silence. I look out. The floor is empty. In the dust by the skirting there is a small mark, like a circle with a line through it."},
    {"t": "Socket Buzz", "s": "buzz", "m": "uneasy", "x": "The power point in the lounge buzzes faintly. The buzz stops when I stand in front of it. A warm light shows through the earth slot for a second."},
    {"t": "Sink Rings", "s": "drip", "m": "calm", "x": "Each drip hits the steel sink and makes a ring. Four rings, then the water settles. The fourth ring is fainter. I watch it until it disappears."},
    {"t": "Boiler", "s": "hum", "m": "calm", "x": "The boiler hums once, long and low, then settles. It does this every few minutes. The sound fills the cupboard and makes the cups on the shelf tremble slightly."},
    {"t": "Pipe Answer", "s": "knock", "m": "uneasy", "x": "I tap the pipe under the sink twice. It knocks back three times. I do not tap again. The light under the skirting board brightens for a moment."},
    {"t": "Door Creak", "s": "creak", "m": "odd", "x": "The pantry door creaks open a finger's width, then stops. No draught. I close it. When I turn back it has opened the same amount again."},
    {"t": "Pendulum", "s": "tick", "m": "calm", "x": "The pendulum swings and the clock ticks. For a while the ticks group in twos and threes. I almost count them out loud. A tiny lantern-like glow shows behind the gap in the skirting."},
    {"t": "Gap Whistle", "s": "wind", "m": "odd", "x": "Wind through the letterbox makes a low whistle. It rises and falls with the gusts outside. Sometimes it holds a note that matches the fridge hum exactly."},
    {"t": "Empty Stairs", "s": "footstep", "m": "uneasy", "x": "Footsteps climb the stairs, slow and careful. I am sitting at the bottom. The sound stops halfway. A row of tiny lights appears along the skirting and then fades."},
    {"t": "Fridge Cycle", "s": "hum", "m": "odd", "x": "The fridge starts its cycle with a short hum, then a longer one. It does this three times before settling. I have not opened it. The sound feels like it is waiting."},
    {"t": "Tap Pause", "s": "drip", "m": "odd", "x": "The tap drips, then holds for longer than usual. I wait. It starts again on the same beat as the clock. Something has marked a small triangle in the dust on the counter."},
    {"t": "Cupboard Soft", "s": "knock", "m": "calm", "x": "A soft knock from inside the cupboard, almost polite. I leave it. When I check later the knock has stopped and a faint glow sits behind the back panel."},
    {"t": "Clock Drift", "s": "tick", "m": "odd", "x": "The clock ticks steadily, then skips a beat, then continues. It does this twice in a row. I wind it. The skip does not return, but the glow under the skirting is brighter."},
    {"t": "Night Wind", "s": "wind", "m": "calm", "x": "The wind moves through the eaves and makes a soft rushing sound. It rises and falls without pattern for a while, then settles into threes. The house feels less empty."},
    {"t": "Hall Step", "s": "footstep", "m": "odd", "x": "One soft step in the hall, then nothing. I look. Empty. In the dust there is a new mark, a small square with a triangle inside it."},
    {"t": "Light Dim", "s": "buzz", "m": "uneasy", "x": "The kitchen light buzzes and dims for a second. The buzz continues after the light is steady again. It stops when I turn the light off. A glow remains under the skirting."},
    {"t": "Double Drip", "s": "drip", "m": "odd", "x": "The tap drips twice close together, then a longer gap, then twice more. It keeps the pattern for several minutes. I do not touch the tap. The pattern holds."},
    {"t": "Hum and Drip", "s": "hum", "m": "calm", "x": "The fridge hum and the tap drip fall into the same rhythm for a while. The hum lands on the first drip. They stay together longer than I expect. A thin light shows under the board."},
    {"t": "Pipe Three", "s": "knock", "m": "odd", "x": "The pipes knock in threes, evenly spaced. I count them. On the third set a small light appears in the gap where the pipe enters the wall."},
    {"t": "Spare Room", "s": "creak", "m": "uneasy", "x": "The spare room floor creaks once, then twice more. I am in the hallway. The door is open. Nothing is inside. The glow under the skirting is steady."},
    {"t": "Seven Ticks", "s": "tick", "m": "calm", "x": "The clock ticks seven times, then pauses longer. It does this three times. I almost miss the fourth set. A tiny light winks in the gap behind the clock."},
    {"t": "Letterbox", "s": "wind", "m": "odd", "x": "The letterbox flap lifts and settles with the wind. It does it in a slow four, then a five. No post. The flap stays down after the five."},
    {"t": "Quiet Step", "s": "footstep", "m": "calm", "x": "A very soft step, almost a brush, along the skirting in the kitchen. I do not turn my head. The sound continues to the corner and stops. A glow remains."},
    {"t": "Socket Warm", "s": "buzz", "m": "odd", "x": "The socket buzzes warmly, not harshly. The sound is low and even. When I hold my hand near the plate there is no warmth at all. The buzz continues for a minute after I step away."},
    {"t": "Fridge Pause", "s": "hum", "m": "odd", "x": "The fridge hums, then pauses mid-cycle, then continues. It does this twice. I check the door. It is closed. The hum settles and a glow appears underneath."},
    {"t": "Answer Knock", "s": "knock", "m": "uneasy", "x": "I knock once on the skirting board. Something knocks back, very soft, from further along. I do not knock again. The light in the gap brightens and holds."},
    {"t": "Board Gap", "s": "creak", "m": "odd", "x": "The floorboard lifts a fraction and settles with a soft creak. No weight on it. For a moment the gap shows a thin line of warm light, then it closes."},
    {"t": "Eaves Wind", "s": "wind", "m": "calm", "x": "Wind in the eaves makes a low, continuous sound that rises and falls. It never quite stops. The house feels warmer for it. Tiny lights show in the gaps along the wall."},
    {"t": "Last Step", "s": "footstep", "m": "odd", "x": "One last soft step in the hallway as I turn the lights off. I pause. The step does not continue. In the dark a row of tiny lights lines the skirting and then fades."},
    {"t": "Evening Buzz", "s": "buzz", "m": "calm", "x": "The light in the hall buzzes once, low and brief, as I pass. It does not buzz again. Under the skirting a long thin line of warm light stays on after the house is quiet."}
  ];
  const INTROS = [
    {"x": "The house is quiet. Listen before you play."},
    {"x": "Something is counting under the floor. Keep the rhythm soft."},
    {"x": "The tap has started. Match it without rushing."},
    {"x": "A glow waits behind the skirting. Play clean."},
    {"x": "The fridge hums on the first beat. Join it gently."},
    {"x": "Wind in the gap keeps time. Follow without forcing."},
    {"x": "The floorboard creaks in fives. Step lightly.", "only": "Five"},
    {"x": "Pipes knock once. Answer only if you mean to."},
    {"x": "The clock ticks evenly. Drift with it."},
    {"x": "A small light shows in the gap. Do not startle it."},
    {"x": "The gutter drips after rain. Spread the notes evenly.", "only": "Rain"},
    {"x": "Something listens behind the wall. Keep the thumbs soft."},
    {"x": "The radiator cools in sevens. Count the long group last.", "only": "Seven"},
    {"x": "The house drifts through its patterns. Play along."},
    {"x": "A mark appears in the dust. Copy the shape in sound."},
    {"x": "The evening light gathers under the boards. Begin."},
    {"x": "Soft steps stop when you listen. Continue carefully."},
    {"x": "The buzz rises and falls. Match the slow pattern."},
    {"x": "Three against two for a moment. Hold it.", "only": "Two against three"},
    {"x": "The night is long. Start with the simplest drip.", "only": "Steady drip"}
  ];
  const ENDS = [
    "Dawn finds the skirting board empty. The drips have slowed.",
    "The glow under the floor holds for a moment, then fades.",
    "The house settles. Something has logged the pattern.",
    "The tap stops mid-cycle. A thin light remains in the gap.",
    "The fridge hum drops to almost nothing. The night is done.",
    "Footsteps do not return. Tiny lights line the board and go out.",
    "The clock ticks once more, then rests. The glow stays.",
    "Wind leaves the gap. The house is quieter than before.",
    "A small mark in the dust remains. The rest is still.",
    "The pipes are silent. Warm light pools under the radiator and fades.",
    "The last drip falls. The rings on the sink disappear.",
    "The buzz stops. A long line of light under the skirting holds, then dims.",
    "The floorboard settles. Five nail heads catch the early light.",
    "Something has counted the whole way. The house is quiet.",
    "The pendulum slows. A tiny lantern glow winks out behind the wall.",
    "The night logs are full. Whoever lives behind the boards rests.",
    "Soft steps end at the corner. The dust mark stays.",
    "The gutter is dry. Three even gaps remain in memory.",
    "The kitchen light does not buzz again. Dawn is in the window."
  ];

  // The house that remembers you. Clean playing earns the Quen's trust; as it grows, new rooms open, each with its
  // own household noises (gv: the house's left and right voices, also what your thumbs play there; amb: the room's
  // background) and its own meter or polyrhythm. `at` is the trust a room needs.
  const ROOMS = [
    { id: 'kitchen', name: 'The kitchen', at: 0, gv: ['drip', 'fridge'], amb: 'fridge', p: Object.assign(against(4, 3, 2.4), { q: '4 : 3' }),
      lines: 'Where it started. The tap drips four while the fridge hums three.',
      math: 'LCM(4, 3) = 12. A square around a triangle.',
      settled: 'The kitchen is quiet in the friendly way now.' },
    { id: 'hallway', name: 'The hallway', at: 30, gv: ['block', 'drum'], amb: 'clock', p: Object.assign(meter([3, 2], 0.3, 1), { q: '5/4' }),
      lines: 'A floorboard by the door and the hall clock. The board creaks every pulse; the clock leans on each group.',
      math: '5 = 3 + 2. The long group first.',
      settled: 'The floorboard has stopped flinching when you walk past.' },
    { id: 'laundry', name: 'The laundry', at: 80, gv: ['chop', 'kick'], amb: 'machine', p: Object.assign(meter([2, 2, 3], 0.2, 0), { L: [0, 2, 4, 5], q: '7/8' }),
      lines: 'The machine thumps through its spin. A peg snaps in time, 2+2+3, with an extra snap in the long group.',
      math: '7 = 2 + 2 + 3. The thump marks beat one.',
      settled: 'Something has left the lint trap very neatly folded.' },
    { id: 'bathroom', name: 'The bathroom', at: 150, gv: ['glass', 'pipe'], amb: 'drip', p: Object.assign(against(5, 3, 2.6), { q: '5 : 3' }),
      lines: 'The pipes knock three times behind the tiles while a glass on the sill rings five.',
      math: 'LCM(5, 3) = 15. They agree once a cycle.',
      settled: 'The pipes answer you now, not the other way round.' },
    { id: 'study', name: 'The study', at: 240, gv: ['block', 'fridge'], amb: 'clock', p: Object.assign(meter([3, 3, 3, 2], 0.17, 0), { q: '11/8' }),
      lines: 'A desk clock and a cooling radiator. Eleven, cut 3+3+3+2.',
      math: '11 = 3 + 3 + 3 + 2. One of ' + ways(11) + ' ways to cut eleven.',
      settled: 'The pencils on the desk have been lined up by height.' },
    { id: 'backstep', name: 'The back step', at: 350, gv: ['kalimba', 'drum'], amb: 'rain', p: eu(5, 12, [0, 3, 6, 9], 0.16, 'E(5,12)'),
      lines: 'Rain on the back step. Five drops spread over twelve, with the downpipe keeping four.',
      math: "Euclid gives 3+2+3+2+2. Some West African bell patterns sit close to it.",
      settled: 'The rain has started to wait for you.' },
    { id: 'attic', name: 'The attic', at: 480, gv: ['glass', 'guitar'], amb: 'wind', p: Object.assign(against(7, 4, 3.2), { q: '7 : 4' }),
      lines: 'Wind in the eaves. A loose slate ticks seven against the rafters creaking four.',
      math: 'LCM(7, 4) = 28. Seven against four only meets once a cycle.',
      settled: 'A row of tiny lights runs along the rafters, then goes out politely.' },
    { id: 'underfloor', name: 'Under the floor', at: 620, gv: ['drip', 'kick'], amb: 'wind', p: Object.assign(meter([3, 3, 2, 3, 2], 0.15, 0), { q: '13/8' }),
      lines: 'Below the boards, where they keep their own time. Thirteen, cut 3+3+2+3+2.',
      math: '13 = 3 + 3 + 2 + 3 + 2. One of ' + ways(13) + ' ways to cut thirteen.',
      settled: 'You are not sure, but you think you were let in.' }
  ];

  // Keepsakes the Quen leave behind the skirting board, one at a time as trust grows (at most one a day).
  // kind: seed, scrap (a scrap of their notation, drawn from `g`: x is a mark, . a gap) or lore (a short line).
  // More lore can be added without touching code: see text/keepsakes.json and the README.
  const KEEPSAKES = [
    { kind: 'seed', name: 'A pressed seed', x: 'Flat, papery, the size of a full stop. Pressed between two crumbs as if for safekeeping.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x..x..x.', x: 'Three marks over eight, scratched into a flake of paint. It looks like the gutter after rain.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'Tiny marks in the dust, in a careful row. You read it as: the large one listens now.' },
    { kind: 'seed', name: 'A grass seed', x: 'One grass seed with its husk peeled back, laid on the ledge with the point facing you.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x..x..x..x..|x...x...x...', x: 'Two rows on a sliver of receipt. The top keeps four, the bottom keeps three. Your kitchen, written down.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'Written small along the board: the house keeps every sound it has heard. Some of them are ours.' },
    { kind: 'seed', name: 'A poppy seed', x: 'A single poppy seed, polished until it shines. You did not know a seed could be polished.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x..x.', x: 'Five marks, the first group long. The floorboard by the door, in their hand.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'Nobody among them hums alone. Even the smallest keeps time with someone.' },
    { kind: 'seed', name: 'A sesame seed', x: 'A sesame seed, tied with a thread finer than hair. It is light enough to blow away. You do not breathe near it.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x.x.x..', x: 'Seven, cut two, two, three. Underlined twice. They like the long group last.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'They count in groups of two and three, and nothing else. Every longer thing is built from those.' },
    { kind: 'seed', name: 'A lentil', x: 'A red lentil, split clean in half. Only one half was left. Perhaps the other half is a promise.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x..x..x..x..x..|x....x....x....', x: 'A long row scratched into a matchstick. Five against three, they hum when the pipes are cold.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'Big footsteps are thunder to them. Your careful ones, lately, are more like weather.' },
    { kind: 'seed', name: 'An apple pip', x: 'An apple pip, warm, as if someone had been holding it a long time before they set it down.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x..x..x..x.', x: 'Eleven marks in threes, with a short two at the end. Folded very small, like a note passed in class.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'When the house goes quiet at night, they say it is listening back.' },
    { kind: 'seed', name: 'A cardamom pod', x: 'A green cardamom pod, opened, every seed still inside. The kitchen smells faintly of it for an hour.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x..x.x..x.x.', x: 'Rain over twelve, three and two and three and two and two. The ink is still wet.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'Their oldest song has thirty-one beats. They say nobody has ever played it twice the same.' },
    { kind: 'seed', name: 'A mustard seed', x: 'A mustard seed set in a ring of dust, like something on display.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x...x...x...x...x...x...x...|x......x......x......x......', x: 'Seven against four on a curl of wood shaving. The rafters, from the attic.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'They do not have a word for you yet. They have stopped using the word for danger.' },
    { kind: 'seed', name: 'A sunflower seed', x: 'A sunflower seed, still in its striped shell. To them it must be the size of a boat.' },
    { kind: 'scrap', name: 'A scrap of notation', g: 'x..x..x.x..x.', x: 'Thirteen, cut 3+3+2+3+2, signed at the end with a small glowing smudge.' },
    { kind: 'lore', name: 'A line on the skirting', x: 'Somewhere under the floor, a light has been left on for you.' }
  ];

  DT.data = { LOGS, TRACKS, DRIFT, LOOPS, quiz, NOTES, INTROS, ENDS, ROOMS, KEEPSAKES };
})(window.DT);
