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
  DT.data = { LOGS, TRACKS, DRIFT, LOOPS, quiz };
})(window.DT);
