/* Drip Theory: sound engine.
   Everything is synthesised with the Web Audio API, so there are no audio files to load.
   Pad voices are what your thumbs play; guide voices are the house (drip and fridge);
   the band is the backing instruments that join in Leak, Quiet hours and the Workbench.
   The band has two styles: 'jungle' (chopped breakbeats cut to the meter, reese bass,
   retro synths through a sweeping filter and a wobbling tape echo) and 'kitchen' (the
   original pipes, chimes and kettle). Both keep the same four parts, so the modes don't care. */
window.DT = window.DT || {};
(function (DT) {
  'use strict';
  let ac = null, master = null, wall = null, nb = null, bus = null, pi = 0, crush = null;

  // A minor-key loop the band moves through, one chord per cycle: Dm, Bb, F, C.
  const CHORDS = [
    { root: 73.42, tones: [293.66, 349.23, 440.0] },
    { root: 58.27, tones: [233.08, 293.66, 349.23] },
    { root: 87.31, tones: [261.63, 349.23, 440.0] },
    { root: 65.41, tones: [261.63, 329.63, 392.0] }
  ];
  const PENTA = [587.33, 698.46, 783.99, 880, 1046.5, 1174.66, 1396.91, 1567.98];
  const chord = c => CHORDS[((c % 4) + 4) % 4];

  function init() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { ac = new AC(); }
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      wall = ac.createBiquadFilter(); wall.type = 'lowpass'; wall.frequency.value = 18000; wall.Q.value = 0.5;
      master = ac.createGain(); master.gain.value = 0.85;
      master.connect(wall); wall.connect(comp); comp.connect(ac.destination);
      nb = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.4), ac.sampleRate);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return ac;
  }

  function env(g, t, peak, a, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  }
  function osc(type, f) { const o = ac.createOscillator(); o.type = type; if (f) o.frequency.value = f; return o; }
  function noiseHit(t, v, out, f, q, d, type) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(out);
    s.start(t, Math.random() * 0.3); s.stop(t + d + 0.01);
  }

  const V = {
    drip(t, v, out) {
      const s = osc('sine'), g = ac.createGain();
      s.frequency.setValueAtTime(1550, t); s.frequency.exponentialRampToValueAtTime(520, t + 0.07);
      env(g, t, v * 0.6, 0.004, 0.15); s.connect(g); g.connect(out); s.start(t); s.stop(t + 0.17);
    },
    kalimba(t, v, out, f) {
      f = f || 880;
      const s = osc('sine', f), s2 = osc('sine', f * 5.95), g = ac.createGain(), g2 = ac.createGain();
      env(g, t, v * 0.5, 0.003, 0.7); env(g2, t, v * 0.12, 0.002, 0.06);
      s.connect(g); s2.connect(g2); g.connect(out); g2.connect(out);
      s.start(t); s2.start(t); s.stop(t + 0.75); s2.stop(t + 0.1);
    },
    glass(t, v, out, f) {
      f = f || 1320;
      const c = osc('sine', f), m = osc('sine', f * 3.5), mg = ac.createGain(), g = ac.createGain();
      mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.6);
      m.connect(mg); mg.connect(c.frequency);
      env(g, t, v * 0.3, 0.003, 1.3); c.connect(g); g.connect(out);
      c.start(t); m.start(t); c.stop(t + 1.35); m.stop(t + 1.35);
    },
    block(t, v, out) {
      const s = osc('triangle'), g = ac.createGain();
      s.frequency.setValueAtTime(1150, t); s.frequency.exponentialRampToValueAtTime(900, t + 0.04);
      env(g, t, v * 0.55, 0.001, 0.07); s.connect(g); g.connect(out); s.start(t); s.stop(t + 0.09);
      noiseHit(t, v * 0.25, out, 2400, 6, 0.03);
    },
    fridge(t, v, out) {
      const s = osc('sawtooth'), f = ac.createBiquadFilter(), g = ac.createGain();
      s.frequency.setValueAtTime(104, t); s.frequency.exponentialRampToValueAtTime(92, t + 0.2);
      f.type = 'lowpass'; f.Q.value = 4;
      f.frequency.setValueAtTime(950, t); f.frequency.exponentialRampToValueAtTime(220, t + 0.22);
      env(g, t, v * 0.55, 0.01, 0.27); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.3);
    },
    pipe(t, v, out, f) {
      f = f || 146.83;
      const s = osc('sawtooth', f), s2 = osc('sine', f / 2), fl = ac.createBiquadFilter(), g = ac.createGain();
      fl.type = 'lowpass'; fl.Q.value = 6;
      fl.frequency.setValueAtTime(1100, t); fl.frequency.exponentialRampToValueAtTime(160, t + 0.35);
      env(g, t, v * 0.42, 0.006, 0.5);
      s.connect(fl); s2.connect(fl); fl.connect(g); g.connect(out);
      s.start(t); s2.start(t); s.stop(t + 0.55); s2.stop(t + 0.55);
    },
    guitar(t, v, out, f) {
      // A short pick scrape and a damped power chord leave room for the drip.
      const filter = ac.createBiquadFilter(), gain = ac.createGain();
      filter.type = 'lowpass'; filter.Q.value = 1;
      filter.frequency.setValueAtTime(2100, t);
      filter.frequency.exponentialRampToValueAtTime(330, t + 0.085);
      env(gain, t, v * 0.24, 0.003, 0.16);
      filter.connect(gain); gain.connect(out);
      for (const ratio of [1, 1.5]) {
        const string = osc('sawtooth', f * ratio);
        string.connect(filter); string.start(t); string.stop(t + 0.17);
      }
      noiseHit(t, v * 0.13, out, 1850, 1.8, 0.024);
    },
    drum(t, v, out) {
      const s = osc('sine'), g = ac.createGain();
      s.frequency.setValueAtTime(190, t); s.frequency.exponentialRampToValueAtTime(75, t + 0.22);
      env(g, t, v * 0.75, 0.002, 0.32); s.connect(g); g.connect(out); s.start(t); s.stop(t + 0.35);
      noiseHit(t, v * 0.3, out, 900, 1, 0.06, 'lowpass');
    },
    kick(t, v, out) {
      const s = osc('sine'), g = ac.createGain();
      s.frequency.setValueAtTime(140, t); s.frequency.exponentialRampToValueAtTime(48, t + 0.18);
      env(g, t, v * 0.95, 0.002, 0.38); s.connect(g); g.connect(out); s.start(t); s.stop(t + 0.4);
    },
    tick(t, v, out) { noiseHit(t, v * 0.13, out, 5200, 0.7, 0.025, 'highpass'); },
    // Jungle kit. House noises pushed hard: the boiler thumps, a cupboard door cracks, cutlery rattles.
    jkick(t, v, out) {
      const s = osc('sine'), g = ac.createGain();
      s.frequency.setValueAtTime(170, t); s.frequency.exponentialRampToValueAtTime(44, t + 0.12);
      env(g, t, v, 0.002, 0.3); s.connect(g); g.connect(out); s.start(t); s.stop(t + 0.32);
      noiseHit(t, v * 0.25, out, 3000, 1, 0.012, 'bandpass');
    },
    jsnare(t, v, out, d) {
      d = d || 0.16;
      const s = osc('triangle'), g = ac.createGain();
      s.frequency.setValueAtTime(240, t); s.frequency.exponentialRampToValueAtTime(170, t + 0.05);
      env(g, t, v * 0.5, 0.001, d * 0.5); s.connect(g); g.connect(out); s.start(t); s.stop(t + d * 0.5 + 0.02);
      noiseHit(t, v * 0.55, out, 1900, 0.9, d, 'bandpass');
      noiseHit(t, v * 0.3, out, 6000, 0.7, d * 0.6, 'highpass');
    },
    jhat(t, v, out, d) { noiseHit(t, v * 0.22, out, 7500, 0.8, d || 0.03, 'highpass'); },
    chop(t, v, out) { V.jsnare(t, v * 0.9, out, 0.11); },
    reese(t, v, out, f) { reeseNote(t, v * 0.8, out, f || 146.83, 0.26, 0); }
  };

  // Detuned saws, a sine underneath and a lowpass that opens on the attack: the reese.
  function reeseNote(t, v, out, f, d, glideTo) {
    const fl = ac.createBiquadFilter(), g = ac.createGain(), end = t + d;
    fl.type = 'lowpass'; fl.Q.value = 5;
    fl.frequency.setValueAtTime(1300, t); fl.frequency.exponentialRampToValueAtTime(260, t + Math.min(d, 0.5));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.34, t + 0.012);
    g.gain.setValueAtTime(v * 0.3, Math.max(t + 0.013, end - 0.06)); g.gain.exponentialRampToValueAtTime(0.0001, end);
    fl.connect(g); g.connect(out);
    [[-14, 'sawtooth'], [14, 'sawtooth'], [0, 'sine']].forEach(([cents, type]) => {
      const s = osc(type, f); s.detune.value = cents;
      if (glideTo) { s.frequency.setValueAtTime(f, t + d * 0.65); s.frequency.exponentialRampToValueAtTime(glideTo, end); }
      s.connect(type === 'sine' ? g : fl); s.start(t); s.stop(end + 0.02);
    });
  }

  const BAND = {
    pipes(t, c, out) { V.pipe(t, 0.55, out, chord(c).root * 2); },
    chimes(t, k, out) { V.glass(t, 0.32, out, PENTA[((k % PENTA.length) + PENTA.length) % PENTA.length]); },
    kettle(t, c, dur, out) {
      const ch = chord(c), d = Math.max(1.2, dur), a = Math.min(0.6, d * 0.3);
      [ch.tones[0] / 2, ch.tones[2] / 2].forEach(f => [-6, 6].forEach(cents => {
        const s = osc('sawtooth', f), fl = ac.createBiquadFilter(), g = ac.createGain();
        s.detune.value = cents; fl.type = 'lowpass'; fl.frequency.value = 650;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.04, t + a);
        g.gain.setValueAtTime(0.04, t + d * 0.75);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
        s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.3);
      }));
    }
  };

  /* ---------- Jungle ---------- */
  const JMIX = 0.34; // sits the jungle band at about the kitchen band's loudness, under your thumbs
  // Per-run effects, hung off the run's bus so stopping silences the echoes too.
  function jfx(out) {
    if (out._j) return out._j;
    const J = {}, lfos = [];
    J.mix = ac.createGain(); J.mix.gain.value = JMIX; J.mix.connect(out);
    // Drums go through a soft clipper for a bit of dusty grit.
    if (!crush) {
      crush = new Float32Array(1024);
      for (let k = 0; k < 1024; k++) { const x = k / 511.5 - 1; crush[k] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
    }
    const sh = ac.createWaveShaper(); sh.curve = crush;
    J.drums = ac.createGain(); J.drums.gain.value = 0.62; J.drums.connect(sh); sh.connect(J.mix);
    // Synths sweep through a resonant lowpass, slowly breathing open and shut.
    J.lp = ac.createBiquadFilter(); J.lp.type = 'lowpass'; J.lp.frequency.value = 1300; J.lp.Q.value = 6; J.lp.connect(J.mix);
    J.lfo = osc('sine', 0.15); const ld = ac.createGain(); ld.gain.value = 1000; J.lfo.connect(ld); ld.connect(J.lp.frequency); lfos.push(J.lfo);
    J.syn = ac.createGain(); J.syn.connect(J.lp);
    // Tape echo: feedback through a lowpass, with a slow wobble on the delay time.
    J.send = ac.createGain(); J.dly = ac.createDelay(2); J.dly.delayTime.value = 0.4;
    const dlp = ac.createBiquadFilter(), fb = ac.createGain(), wet = ac.createGain();
    dlp.type = 'lowpass'; dlp.frequency.value = 2200; fb.gain.value = 0.45; wet.gain.value = 0.5;
    J.send.connect(J.dly); J.dly.connect(dlp); dlp.connect(fb); fb.connect(J.dly); dlp.connect(wet); wet.connect(J.mix);
    const wob = osc('sine', 0.4), wd = ac.createGain(); wd.gain.value = 0.0025; wob.connect(wd); wd.connect(J.dly.delayTime); lfos.push(wob);
    J.syn.connect(J.send);
    lfos.forEach(o => o.start());
    J.stop = () => lfos.forEach(o => { try { o.stop(); } catch (e) {} });
    out._j = J; return J;
  }

  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Cut m sixteenths into beats of 4, with 3s where the maths needs them (and a 3+2 or a lone 2 at the edges).
  function beats(m) {
    if (m <= 4) return [m];
    for (let k = 0; k <= 3; k++) { const r = m - 3 * k; if (r >= 0 && r % 4 === 0) return Array(r / 4).fill(4).concat(Array(k).fill(3)); }
    return [3, 2];
  }
  // The break for one cycle. Its sixteenths follow the pattern's own groups, so 7/8 gets a 7/8 break.
  function buildBreak(p, sub, lvl, c) {
    const acc = [...(p.L.length === p.steps && p.R.length ? p.R : p.L.length ? p.L : [0])].map(Math.round);
    if (!acc.includes(0)) acc.unshift(0);
    acc.sort((a, b) => a - b);
    const n = p.steps * sub, hits = Array.from({ length: n }, () => []), units = [];
    acc.forEach((a, k) => { let at = a * sub; const end = (k + 1 < acc.length ? acc[k + 1] : p.steps) * sub; beats(end - at).forEach(m => { units.push([at, m]); at += m; }); });
    const U = units.length;
    units.forEach(([at, m], u) => {
      const snare = U === 1 ? false : u > 0 && (U - 1 - u) % 2 === 0;
      if (snare) {
        hits[at].push(['s', 1]);
        if (lvl >= 2 && m >= 3) hits[at + m - 1].push(['s', 0.28]);
        if (lvl >= 2 && m >= 4 && hash(c, u) < 0.5) hits[at + 2].push(['s', 0.22]);
      } else {
        hits[at].push(['k', 1]);
        if (lvl >= 2 && m >= 4 && (u % 4 === 2 || hash(u, c) < 0.3)) hits[at + 2].push(['k', 0.75]);
        if (lvl >= 2 && m >= 3 && hash(c + 7, u) < 0.45) hits[at + m - 1].push(['s', 0.2]);
      }
      if (U === 1 && m >= 3) hits[at + Math.ceil(m / 2)].push(['s', 1]);
      for (let j = 0; j < m; j++) hits[at + j].push(['h', j === 0 ? 0.9 : j % 2 ? 0.45 : 0.65]);
    });
    // Every fourth cycle, once the band is in, the last beat is chopped into a snare roll.
    if (lvl >= 3 && c % 4 === 3 && U > 1) {
      const [at, m] = units[U - 1];
      for (let j = 0; j < m; j++) hits[at + j] = [['s', 0.35 + 0.65 * (j / Math.max(1, m - 1))], ['r', 1]];
    }
    // Every eighth cycle, the first beat drops out for a breath.
    if (lvl >= 3 && c % 8 === 6 && U > 2) { const [at, m] = units[1]; for (let j = 0; j < m; j++) hits[at + j] = hits[at + j].filter(h => h[0] === 'h'); }
    return hits;
  }
  function nextAfter(list, i, steps) { for (const x of list) if (x > i) return x - i; return list.length ? list[0] + steps - i : steps; }

  function jungleStep(list, cy, i, t, out) {
    const p = cy.p, sd = cy.sd, J = jfx(out), lvl = list.length, ch = chord(cy.c);
    const sub = Math.max(1, Math.round(sd / 0.1)), ss = sd / sub;
    if (i === 0) {
      const len = cy.end - cy.start;
      J.dly.delayTime.setTargetAtTime(Math.min(1.4, Math.max(0.12, sd * (p.steps % 3 ? 3 : 2))), t, 0.25);
      J.lfo.frequency.setValueAtTime(1 / Math.max(1.5, len * 2), t);
      J.send.gain.setValueAtTime(list.includes('kettle') ? 0.55 : 0.3, t);
    }
    // Drums.
    if (!cy.brk || cy.brkL !== lvl) { cy.brk = buildBreak(p, sub, lvl, cy.c); cy.brkL = lvl; }
    for (let j = 0; j < sub; j++) {
      const tt = t + j * ss;
      for (const [k, v] of cy.brk[i * sub + j] || []) {
        if (k === 'k') V.jkick(tt, v * 0.9, J.drums);
        else if (k === 's') V.jsnare(tt, v * 0.75, J.drums, v < 0.5 ? 0.07 : 0.17);
        else if (k === 'h') V.jhat(tt, v * (lvl >= 2 ? 1 : 0.7), J.drums, (i + j) % 4 === 2 && lvl >= 3 ? 0.11 : 0.03);
        else if (k === 'r' && ss > 0.07) V.jsnare(tt + ss / 2, 0.3, J.drums, 0.06);
      }
    }
    // Pipes become the reese: one long growl from each hum to the next.
    if (list.includes('pipes') && (p.Rs.has(i) || (!p.R.length && i === 0))) {
      const span = nextAfter(p.R.length ? p.R : [0], i, p.steps), d = Math.min(2.2, Math.max(0.16, span * sd - 0.02));
      const last = span + i >= p.steps, glide = last && cy.c % 2 === 1 ? chord(cy.c + 1).root : 0;
      reeseNote(t, 0.85, J.mix, ch.root, d, glide);
    }
    // Chimes become a squelchy arpeggio into the echo.
    if (list.includes('chimes') && p.Ls.has(i) && (hash(cy.c, i) < 0.6 || i === 0)) {
      const k = p.L.indexOf(i), f = ch.tones[(k + cy.c) % 3] * (k % 2 ? 2 : 1);
      const s = osc('square', f), fl = ac.createBiquadFilter(), g = ac.createGain();
      fl.type = 'lowpass'; fl.Q.value = 9; fl.frequency.setValueAtTime(3200, t); fl.frequency.exponentialRampToValueAtTime(400, t + 0.12);
      env(g, t, 0.11, 0.003, 0.16); s.connect(fl); fl.connect(g); g.connect(J.syn); s.start(t); s.stop(t + 0.18);
    }
    // Kettle becomes a slow, warbling analog pad.
    if (list.includes('kettle') && i === 0) {
      const d = Math.max(1.2, cy.end - cy.start), a = Math.min(0.5, d * 0.25);
      ch.tones.forEach((f, k) => [-9, 9].forEach(cents => {
        const s = osc('sawtooth', f / 2), g = ac.createGain(), vib = osc('sine', 4.5 + k), vg = ac.createGain();
        s.detune.value = cents; vg.gain.value = 5; vib.connect(vg); vg.connect(s.detune);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + a);
        g.gain.setValueAtTime(0.03, t + d * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
        s.connect(g); g.connect(J.syn); s.start(t); vib.start(t); s.stop(t + d + 0.25); vib.stop(t + d + 0.25);
      }));
    }
    // Guitar becomes a rave stab on each accent, echoed.
    if (list.includes('guitar') && DT.u.accentAt(p, i)) {
      const fl = ac.createBiquadFilter(), g = ac.createGain();
      fl.type = 'bandpass'; fl.Q.value = 1.4; fl.frequency.setValueAtTime(2400, t); fl.frequency.exponentialRampToValueAtTime(700, t + 0.14);
      env(g, t, 0.1, 0.004, 0.18); fl.connect(g); g.connect(J.syn);
      [ch.root * 4, ch.tones[0], ch.tones[2]].forEach(f => { const s = osc('sawtooth', f); s.detune.value = (hash(i, f | 0) - 0.5) * 20; s.connect(fl); s.start(t); s.stop(t + 0.2); });
    }
  }

  DT.sound = {
    style: 'jungle',
    breakFor: buildBreak, // for testing: the drum grid for one cycle
    init,
    ctx: () => ac,
    latency: () => (ac ? (ac.outputLatency || 0) + (ac.baseLatency || 0) : 0),
    left: ['drip', 'kalimba', 'glass', 'block', 'chop'],
    right: ['fridge', 'pipe', 'guitar', 'drum', 'kick', 'reese'],
    names: { drip: 'Tap drip', kalimba: 'Kalimba', glass: 'Glass', block: 'Woodblock', chop: 'Break snare', fridge: 'Fridge hum', pipe: 'Pipe bass', guitar: 'Muted guitar', drum: 'Frame drum', kick: 'Floor thump', reese: 'Reese bass' },
    // A fresh bus per run, so stopping can silence everything already scheduled.
    newBus() { this.killBus(); bus = ac.createGain(); bus.connect(master); return bus; },
    killBus() {
      if (!bus) return; const b = bus; bus = null;
      if (b._j) setTimeout(() => b._j.stop(), 250);
      try { b.gain.cancelScheduledValues(ac.currentTime); b.gain.setValueAtTime(b.gain.value, ac.currentTime); b.gain.linearRampToValueAtTime(0, ac.currentTime + 0.06); } catch (e) {}
      setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 250);
    },
    bus: () => bus || master,
    setWall(on) { if (ac) wall.frequency.setTargetAtTime(on ? 1200 : 18000, ac.currentTime, 0.08); },
    play(name, t, v, out, f) { V[name](t, v, out || master, f); },
    // Your thumbs. Pitched voices follow the band's current chord so they always fit.
    pad(name, t, v, c) {
      const ch = chord(c || 0);
      const f = name === 'kalimba' || name === 'glass' ? ch.tones[(pi++) % 3] * 2 : name === 'pipe' || name === 'reese' ? ch.root * 2 : name === 'guitar' ? ch.root : undefined;
      V[name](t, v, master, f);
      // In the jungle the band ducks under your thumb for a moment, so every tap cuts through.
      if (bus && bus._j) { const g = bus._j.mix.gain; g.cancelScheduledValues(t); g.setValueAtTime(JMIX * 0.5, t); g.setTargetAtTime(JMIX, t + 0.03, 0.06); }
    },
    guide(l, t, v, out) { (l ? V.fridge : V.drip)(t, v, out || master); },
    bandStep(list, cy, i, t, out) {
      if (!list || !list.length) return;
      if (this.style === 'jungle') return jungleStep(list, cy, i, t, out);
      const p = cy.p;
      if (list.includes('guitar') && DT.u.accentAt(p, i)) V.guitar(t, 0.65, out, chord(cy.c).root);
      if (list.includes('pipes') && (p.Rs.has(i) || (!p.R.length && i === 0))) BAND.pipes(t, cy.c, out);
      if (list.includes('chimes') && p.Ls.has(i) && (i * 7 + cy.c * 3) % 4 === 0) BAND.chimes(t, i * 2 + cy.c * 3, out);
      if (list.includes('kettle') && i === 0) BAND.kettle(t, cy.c, cy.end - cy.start, out);
    }
  };
})(window.DT);
