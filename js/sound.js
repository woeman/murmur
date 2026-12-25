/* Drip Theory: sound engine.
   Everything is synthesised with the Web Audio API, so there are no audio files to load.
   Pad voices are what your thumbs play; guide voices are the house (drip and fridge);
   the band is the backing instruments that join in Leak, Quiet hours and the Workbench.
   The band has three styles: 'jungle' (chopped breakbeats cut to the meter, minor extended
   chords, salsa percussion and montuno, 808s, an acid line, and a cool-jazz vamp in fives),
   'techno' (dark, a kick on every beat of the meter, rolling hats and ratchets) and 'kitchen'
   (the original pipes, chimes and kettle). All keep the same four parts, so the modes don't care. */
window.DT = window.DT || {};
(function (DT) {
  'use strict';
  let ac = null, master = null, wall = null, nb = null, bus = null, pi = 0, crush = null;
  const curves = {};
  // A soft clipper; higher k drives harder.
  function curve(k) {
    if (curves[k]) return curves[k];
    const c = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); }
    return (curves[k] = c);
  }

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
      comp.threshold.value = -14; comp.ratio.value = 8; comp.attack.value = 0.002; comp.release.value = 0.12;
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
    // Floor thump: a deep sine that falls to 36 Hz. A little drive adds overtones so phone speakers can still show it.
    kick(t, v, out) {
      const s = osc('sine'), g = ac.createGain(), sh = ac.createWaveShaper(); sh.curve = curve(3);
      s.frequency.setValueAtTime(130, t); s.frequency.exponentialRampToValueAtTime(52, t + 0.07); s.frequency.exponentialRampToValueAtTime(36, t + 0.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.5, t + 0.003);
      g.gain.setValueAtTime(v * 0.42, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      s.connect(sh); sh.connect(g); g.connect(out); s.start(t); s.stop(t + 0.64);
      noiseHit(t, v * 0.2, out, 2600, 1.2, 0.01, 'bandpass');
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
    // Break snare: a hard crack on top, a short driven body, and a rattle. Harsh on purpose.
    chop(t, v, out) {
      const sh = ac.createWaveShaper(), g = ac.createGain(); sh.curve = curve(5); g.gain.value = 0.4;
      sh.connect(g); g.connect(out);
      const s = osc('triangle'), sg = ac.createGain();
      s.frequency.setValueAtTime(330, t); s.frequency.exponentialRampToValueAtTime(185, t + 0.04);
      env(sg, t, v * 0.6, 0.001, 0.07); s.connect(sg); sg.connect(sh); s.start(t); s.stop(t + 0.09);
      noiseHit(t, v * 0.9, sh, 2100, 1.1, 0.12, 'bandpass');
      noiseHit(t, v * 0.42, out, 5200, 0.9, 0.045, 'highpass');
    },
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
  const hz = m => 440 * Math.pow(2, (m - 69) / 12); // MIDI note to hertz
  // Each chord: a bass root, a four-note voicing for pads and stabs, and a run of notes for sequences and solos.
  const mk = (name, root, voice, run) => ({ name, root: hz(root), voice: voice.map(hz), run: run.map(hz), tones: run.slice(0, 3).map(m => hz(m - 12)) });
  // D minor and dark: i9, iv11, a lydian flat six, then a dominant with a flat nine pulling home.
  const JCH = [
    mk('Dm9', 38, [53, 57, 60, 64], [62, 65, 69, 72, 76]),
    mk('Gm11', 43, [53, 58, 60, 62], [67, 70, 72, 74, 77]),
    mk('Ebmaj7#11', 39, [55, 58, 62, 69], [63, 67, 69, 70, 74]),
    mk('A7b9', 45, [55, 58, 61, 64], [69, 70, 73, 76, 79])
  ];
  // Fives get their own cool-jazz vamp: an original two-chord minor swing, rocking between i11 and iv9.
  const VAMP = [
    mk('Dm11', 38, [53, 57, 60, 67], [62, 65, 67, 69, 72]),
    mk('Gm9', 43, [58, 62, 65, 69], [67, 70, 72, 74, 77])
  ];
  // An original sax-like line over the vamp, two cycles long: [pulse, MIDI note, length in pulses], in fives.
  const LEAD = [
    [[0, 69, 1.4], [1.5, 72, 0.45], [2, 74, 0.9], [3, 76, 1.8]],
    [[0, 77, 0.9], [1, 74, 0.45], [1.5, 72, 0.45], [2, 70, 0.9], [3, 69, 0.45], [3.5, 67, 1.3]]
  ];
  const isFive = p => p.steps === 5 || p.steps === 10;
  let curCh = null; // the jungle band's current chord, so pitched thumbs fit it
  // Progressions for the Jungle band, one chord per cycle. Voicings move by small steps, and every
  // run note is a chord tone, so nothing strays out of the key. rm is the bass root (MIDI).
  const mkv = (name, root, voice) => { const c = mk(name, root, voice, voice.map(m => m + 12).concat(root + 24).sort((a, b) => a - b)); c.rm = root; return c; };
  const PROGS = {
    // The original four: i9, iv11, a lydian bII, and a flat-nine dominant home.
    dusk: [mkv('Dm9', 38, [53, 57, 60, 64]), mkv('Gm11', 43, [53, 58, 60, 62]), mkv('Ebmaj7#11', 39, [55, 58, 62, 69]), mkv('A7b9', 45, [55, 58, 61, 64])],
    // Backstairs: minor two-fives. i9, ii half-diminished, V7b9, i9, then VI, iv, ii again, and a #9 dominant.
    backstairs: [mkv('Dm9', 38, [53, 57, 60, 64]), mkv('Em7b5', 40, [55, 58, 62, 64]), mkv('A7b9', 45, [55, 58, 61, 64]), mkv('Dm9', 38, [53, 57, 60, 64]),
      mkv('Bbmaj9', 46, [53, 57, 60, 62]), mkv('Gm9', 43, [53, 57, 58, 62]), mkv('Em7b5', 40, [52, 55, 58, 62]), mkv('A7#9', 45, [55, 61, 64, 72])],
    // Line cliché: an inner voice falls D, C#, C, B under D minor, then iv9, a dorian IV9, III, and ii-V home.
    cliche: [mkv('Dm9', 38, [53, 57, 62, 64]), mkv('Dm(maj7)', 38, [53, 57, 61, 64]), mkv('Dm7', 38, [53, 57, 60, 64]), mkv('Dm6', 38, [53, 57, 59, 62]),
      mkv('Gm9', 43, [53, 57, 58, 62]), mkv('C9', 36, [52, 55, 58, 62]), mkv('Fmaj7', 41, [52, 57, 60, 64]), mkv('A7b9b13', 45, [55, 58, 61, 65])],
    // Undertow: darkest. i11, the phrygian bII, VI, iv, ii half-diminished, bII again, V7b9, and a i(maj9) that never quite settles.
    undertow: [mkv('Dm11', 38, [53, 57, 60, 67]), mkv('Ebmaj7#11', 39, [55, 58, 62, 69]), mkv('Bbmaj9', 46, [53, 57, 60, 62]), mkv('Gm11', 43, [53, 58, 60, 62]),
      mkv('Em7b5', 40, [52, 55, 58, 62]), mkv('Ebmaj7#11', 39, [55, 58, 62, 67]), mkv('A7b9', 45, [55, 58, 61, 64]), mkv('Dm(maj9)', 38, [53, 57, 61, 64])]
  };
  // Rotation: the three progressions in turn, each followed by a spell on a D pedal so the ear can rest.
  // Line cliché and Undertow are stretched out, with chords held for two cycles and a few added on the way.
  const PEDAL = [mkv('Dm9', 38, [53, 57, 60, 64]), mkv('Dm11', 38, [53, 57, 60, 67]), mkv('Gm9/D', 38, [53, 57, 58, 62]), mkv('Dm9', 38, [53, 57, 62, 64])];
  const [cl, bs, ut] = [PROGS.cliche, PROGS.backstairs, PROGS.undertow];
  PROGS.rotation = [].concat(
    PEDAL,
    [cl[0], cl[0], cl[1], cl[1], cl[2], cl[2], cl[3], cl[3], cl[4], cl[5], cl[6], mkv('Bbmaj7', 46, [53, 57, 62, 65]), mkv('Em7b5', 40, [52, 55, 58, 62]), cl[7]],
    PEDAL,
    bs,
    PEDAL,
    [ut[0], ut[0], ut[1], ut[2], ut[3], ut[3], ut[4], ut[5], mkv('Gm6', 43, [52, 55, 58, 62]), ut[6], ut[6], ut[7]]
  );
  const progNow = () => PROGS[DT.sound.prog] || PROGS.rotation;
  const jchord = (p, c) => { if (isFive(p)) return VAMP[((c % 2) + 2) % 2]; const P = progNow(); return P[((c % P.length) + P.length) % P.length]; };

  // Per-run effects, hung off the run's bus so stopping silences the echoes too.
  function jfx(out) {
    if (out._j) return out._j;
    const J = {}, lfos = [];
    // The highpass sweeps up through a build-up and snaps open on the drop.
    J.hp = ac.createBiquadFilter(); J.hp.type = 'highpass'; J.hp.frequency.value = 20; J.hp.Q.value = 2; J.hp.connect(out);
    J.base = JMIX; J.mix = ac.createGain(); J.mix.gain.value = JMIX; J.mix.connect(J.hp);
    // Drums go through a soft clipper for a bit of dusty grit.
    if (!crush) {
      crush = new Float32Array(1024);
      crush = curve(2.2);
    }
    const sh = ac.createWaveShaper(); sh.curve = curve(4);
    J.drums = ac.createGain(); J.drums.gain.value = 0.62; J.drums.connect(sh); sh.connect(J.mix);
    J.perc = ac.createGain(); J.perc.gain.value = 0.5; J.perc.connect(J.mix);
    // Synths sweep through a resonant lowpass, slowly breathing open and shut.
    J.lp = ac.createBiquadFilter(); J.lp.type = 'lowpass'; J.lp.frequency.value = 1500; J.lp.Q.value = 6; J.lp.connect(J.mix);
    J.lfo = osc('sine', 0.15); const ld = ac.createGain(); ld.gain.value = 1100; J.lfo.connect(ld); ld.connect(J.lp.frequency); lfos.push(J.lfo);
    J.syn = ac.createGain(); J.syn.connect(J.lp);
    // Keys and the lead skip the sweep, so they stay clear.
    J.keys = ac.createGain(); J.keys.connect(J.mix);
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


  // Electric keyboards for the montuno and comping. Pick one in Tune.
  const KEYS = {
    // Rhodes: a sine tine with an FM bark on the attack and a slow tremolo.
    rhodes(t, v, out, f, d) {
      const c = osc('sine', f), m = osc('sine', f), mg = ac.createGain(), tine = osc('sine', f * 14), tg = ac.createGain(), g = ac.createGain();
      mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.25);
      m.connect(mg); mg.connect(c.frequency);
      env(tg, t, v * 0.12, 0.001, 0.05); tine.connect(tg); tg.connect(out);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
      c.connect(g); g.connect(out);
      [c, m, tine].forEach(o => { o.start(t); o.stop(t + d + 0.3); });
    },
    // Wurlitzer: a reedy triangle pushed into drive, so it barks when played hard.
    wurli(t, v, out, f, d) {
      const a = osc('triangle', f), b = osc('square', f * 2), bg = ac.createGain(), sh = ac.createWaveShaper(), fl = ac.createBiquadFilter(), g = ac.createGain();
      sh.curve = curve(2.5); bg.gain.setValueAtTime(0.35, t); bg.gain.exponentialRampToValueAtTime(0.02, t + 0.12);
      fl.type = 'lowpass'; fl.frequency.setValueAtTime(f * 8, t); fl.frequency.exponentialRampToValueAtTime(f * 3, t + 0.3);
      a.connect(sh); b.connect(bg); bg.connect(sh); sh.connect(fl); fl.connect(g); g.connect(out);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.8, t + 0.005); g.gain.exponentialRampToValueAtTime(v * 0.3, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
      [a, b].forEach(o => { o.start(t); o.stop(t + d + 0.25); });
    },
    // FM electric piano, the glassy 80s kind: two operator pairs, one bright and bell-like.
    dx(t, v, out, f, d) {
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(v * 0.3, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.4);
      g.connect(out);
      [[1, f * 0.9, 0.6], [14, f * 2.2, 0.05]].forEach(([ratio, depth, fall]) => {
        const c = osc('sine', f), m = osc('sine', f * ratio), mg = ac.createGain();
        mg.gain.setValueAtTime(depth, t); mg.gain.exponentialRampToValueAtTime(Math.max(1, depth * 0.03), t + fall);
        m.connect(mg); mg.connect(c.frequency); c.connect(g); c.start(t); m.start(t); c.stop(t + d + 0.45); m.stop(t + d + 0.45);
      });
    }
  };

  // Salsa and 808 voices.
  const JV = {
    // 808 boom: a long sine that drops in pitch, pushed into a little distortion.
    boom(t, v, out, f, d) {
      const s = osc('sine'), g = ac.createGain(), sh = ac.createWaveShaper(); sh.curve = crush;
      s.frequency.setValueAtTime(f * 2.2, t); s.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.005);
      g.gain.setValueAtTime(v * 0.8, t + Math.max(0.02, d * 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(g); g.connect(sh); sh.connect(out); s.start(t); s.stop(t + d + 0.02);
    },
    // 808 cowbell: two square waves a fifth-ish apart through a bandpass.
    bell(t, v, out) {
      const fl = ac.createBiquadFilter(), g = ac.createGain();
      fl.type = 'bandpass'; fl.frequency.value = 2640; fl.Q.value = 1.2;
      g.gain.setValueAtTime(v * 0.3, t); g.gain.exponentialRampToValueAtTime(v * 0.08, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      fl.connect(g); g.connect(out);
      [540, 800].forEach(f => { const s = osc('square', f); s.connect(fl); s.start(t); s.stop(t + 0.32); });
    },
    clave(t, v, out) {
      const s = osc('sine', 2500), g = ac.createGain();
      env(g, t, v * 0.35, 0.001, 0.06); s.connect(g); g.connect(out); s.start(t); s.stop(t + 0.07);
    },
    timbale(t, v, out, hi) {
      const s = osc('sine'), g = ac.createGain(), f = hi ? 520 : 390;
      s.frequency.setValueAtTime(f * 1.15, t); s.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      env(g, t, v * 0.45, 0.001, 0.28); s.connect(g); g.connect(out); s.start(t); s.stop(t + 0.3);
      noiseHit(t, v * 0.3, out, 3200, 2, 0.18, 'bandpass');
    },
    ride(t, v, out) {
      const fl = ac.createBiquadFilter(), g = ac.createGain();
      fl.type = 'highpass'; fl.frequency.value = 4500;
      g.gain.setValueAtTime(v * 0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      fl.connect(g); g.connect(out);
      [3150, 4730, 6120].forEach(f => { const s = osc('square', f); s.connect(fl); s.start(t); s.stop(t + 0.46); });
      noiseHit(t, v * 0.12, out, 7000, 0.8, 0.2, 'highpass');
    },
    // Electric-piano-ish key: sine with a bell partial and a quick knock.
    key(t, v, out, f, d) {
      const s = osc('triangle', f), s2 = osc('sine', f * 4.01), g = ac.createGain(), g2 = ac.createGain();
      env(g, t, v, 0.003, d); env(g2, t, v * 0.25, 0.002, 0.08);
      s.connect(g); s2.connect(g2); g.connect(out); g2.connect(out);
      s.start(t); s2.start(t); s.stop(t + d + 0.02); s2.stop(t + 0.1);
    },
    // Funky bass: a fingered bass with a filter snap, octave pops, slides and dead-note ghosts.
    fbass(t, v, out, f, d, kind, slideFrom) {
      const a = osc('sawtooth', f), b = osc('square', f), fl = ac.createBiquadFilter(), g = ac.createGain(), sh = ac.createWaveShaper(); sh.curve = curve(1.8);
      const bright = kind === 'pop' ? 3200 : kind === 'ghost' ? 500 : 1500;
      if (slideFrom) { [a, b].forEach(o => { o.frequency.setValueAtTime(slideFrom, t); o.frequency.exponentialRampToValueAtTime(f, t + Math.min(0.06, d * 0.5)); }); }
      b.detune.value = 6;
      fl.type = 'lowpass'; fl.Q.value = kind === 'pop' ? 6 : 3;
      fl.frequency.setValueAtTime(bright, t); fl.frequency.exponentialRampToValueAtTime(Math.max(140, f * 1.6), t + (kind === 'ghost' ? 0.03 : 0.16));
      const dd = kind === 'ghost' ? 0.045 : d;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * (kind === 'ghost' ? 0.5 : 1), t + 0.004);
      g.gain.setValueAtTime(v * 0.7, t + Math.max(0.01, dd * 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, t + dd);
      a.connect(fl); b.connect(fl); fl.connect(sh); sh.connect(g); g.connect(out);
      [a, b].forEach(o => { o.start(t); o.stop(t + dd + 0.02); });
      if (kind === 'ghost') noiseHit(t, v * 0.3, out, 900, 2, 0.03, 'bandpass');
      // A sine sub under the root notes keeps the floor solid on big speakers.
      if (kind === 'root') { const s = osc('sine', f), sg = ac.createGain(); env(sg, t, v * 0.6, 0.004, d); s.connect(sg); sg.connect(out); s.start(t); s.stop(t + d + 0.02); }
    },
    // Breathy sax-ish lead: saw and triangle, a filter that opens on the attack, late vibrato, a puff of breath.
    lead(t, v, out, f, d) {
      const a = osc('sawtooth', f), b = osc('triangle', f * 1.002), fl = ac.createBiquadFilter(), g = ac.createGain();
      const vib = osc('sine', 5.2), vg = ac.createGain();
      vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(d, 0.5));
      vib.connect(vg); vg.connect(a.frequency); vg.connect(b.frequency);
      fl.type = 'lowpass'; fl.Q.value = 2; fl.frequency.setValueAtTime(700, t); fl.frequency.linearRampToValueAtTime(2100, t + 0.07); fl.frequency.exponentialRampToValueAtTime(1300, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.04);
      g.gain.setValueAtTime(v * 0.85, t + Math.max(0.05, d - 0.07)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      a.connect(fl); b.connect(fl); fl.connect(g); g.connect(out);
      [a, b, vib].forEach(o => { o.start(t); o.stop(t + d + 0.02); });
      noiseHit(t, v * 0.25, out, 1800, 1.5, 0.08, 'bandpass');
    },
    // Acid line: a saw through a squelchy resonant lowpass.
    acid(t, v, out, f, d, acc) {
      const s = osc('sawtooth', f), fl = ac.createBiquadFilter(), g = ac.createGain();
      fl.type = 'lowpass'; fl.Q.value = 13;
      fl.frequency.setValueAtTime(acc ? 2600 : 1100, t); fl.frequency.exponentialRampToValueAtTime(220, t + d);
      env(g, t, v * (acc ? 1.3 : 1), 0.003, d); s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.02);
    }
  };

  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const euc = (k, n) => { const s = new Set(); for (let i = 0; i < n; i++) if ((i * k) % n < k) s.add(i); return s; };
  // Cut m sixteenths into beats of 4, with 3s where the maths needs them (and a 3+2 or a lone 2 at the edges).
  function beats(m) {
    if (m <= 4) return [m];
    for (let k = 0; k <= 3; k++) { const r = m - 3 * k; if (r >= 0 && r % 4 === 0) return Array(r / 4).fill(4).concat(Array(k).fill(3)); }
    return [3, 2];
  }
  // The beats of one cycle. They follow the pattern's own groups, so 7/8 gets a 7/8 break.
  function unitsOf(p, sub) {
    const acc = [...(p.L.length === p.steps && p.R.length ? p.R : p.L.length ? p.L : [0])].map(Math.round);
    if (!acc.includes(0)) acc.unshift(0);
    acc.sort((a, b) => a - b);
    const units = [];
    acc.forEach((a, k) => { let at = a * sub; const end = (k + 1 < acc.length ? acc[k + 1] : p.steps) * sub; beats(end - at).forEach(m => { units.push([at, m]); at += m; }); });
    return units;
  }
  // The drums for one cycle, as a list of hits on each sixteenth.
  function buildBreak(p, sub, lvl, c, build) {
    const n = p.steps * sub, hits = Array.from({ length: n }, () => []), units = unitsOf(p, sub), U = units.length, jazz = isFive(p);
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
      if (jazz) {
        // Swung ride for the fives: ding on the beat, ga-ding on the last sixteenth.
        hits[at].push(['d', 0.9]); if (m >= 3) hits[at + m - 1].push(['d', 0.5]);
        if (lvl >= 2) for (let j = 1; j < m; j += 2) hits[at + j].push(['h', 0.35]);
      } else for (let j = 0; j < m; j++) hits[at + j].push(['h', j === 0 ? 0.9 : j % 2 ? 0.45 : 0.65]);
    });
    // Clave: five strokes spread as evenly as the cycle allows (Euclid again), turned each cycle.
    const cl = euc(Math.max(2, Math.round(n * 5 / 16)), n), rot = (c % 2) * Math.round(n / 2);
    for (let i = 0; i < n; i++) if (cl.has(i)) hits[(i + rot) % n].push(['c', i === 0 ? 1 : 0.75]);
    // Every fourth cycle, once the band is in, the last beat becomes a fill: snare and timbales trading.
    if (lvl >= 3 && c % 4 === 3 && U > 1) {
      const [at, m] = units[U - 1];
      for (let j = 0; j < m; j++) {
        const v = 0.35 + 0.65 * (j / Math.max(1, m - 1));
        hits[at + j] = j % 2 ? [['t', v, j % 4 === 1]] : [['s', v], ['r', 1]];
      }
    }
    // Every eighth cycle, a beat drops out for a breath.
    if (lvl >= 3 && c % 8 === 6 && U > 2) { const [at, m] = units[1]; for (let j = 0; j < m; j++) hits[at + j] = hits[at + j].filter(h => h[0] === 'h' || h[0] === 'c'); }
    if (build) addRoll(hits, n);
    // In a drum pattern your thumbs are the kick and snare, so the band leaves those to you.
    // Only quiet ghost snares stay, so nothing in the band sounds like a second tap.
    if (p.kit) hits.forEach((h, k) => { hits[k] = h.filter(x => x[0] !== 'k' && x[0] !== 's' && x[0] !== 'r'); });
    return hits;
  }
  // Build-up roll over the second half of a cycle: eighths, then sixteenths, then thirty-seconds, getting louder.
  function addRoll(hits, n) {
    const from = Math.floor(n / 2);
    for (let s = from; s < n; s++) {
      const f = (s - from) / Math.max(1, n - from), v = 0.3 + 0.6 * f;
      hits[s] = hits[s].filter(h => h[0] === 'h');
      if (f < 0.25 ? (s - from) % 2 === 0 : true) hits[s].push(['s', Math.min(0.85, v)]);
      if (f >= 0.6) hits[s].push(['r', 1]);
    }
  }
  // Build-ups and drops, shared by Jungle and Techno. The mode marks the last cycle of a section (build) and the first of the next (drop).
  function buildAndDrop(cy, i, t, J, root) {
    if (i !== 0) return;
    const len = cy.end - cy.start;
    if (cy.build) {
      // Riser: noise through a bandpass sweeping up, and a saw climbing an octave, both swelling.
      const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = nb; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 3;
      fl.frequency.setValueAtTime(300, t); fl.frequency.exponentialRampToValueAtTime(7000, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + len);
      s.connect(fl); fl.connect(g); g.connect(J.mix); s.start(t); s.stop(t + len);
      const o = osc('sawtooth', root * 2), og = ac.createGain(), of = ac.createBiquadFilter();
      o.frequency.setValueAtTime(root * 2, t); o.frequency.exponentialRampToValueAtTime(root * 4, t + len);
      of.type = 'lowpass'; of.frequency.setValueAtTime(400, t); of.frequency.exponentialRampToValueAtTime(5000, t + len);
      og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.12, t + len);
      o.connect(of); of.connect(og); og.connect(J.mix); o.start(t); o.stop(t + len);
      // A cymbal swells into the drop. (The ride hits that speed up are played on the grid in the step loop.)
      swell(t + len * 0.4, len * 0.6, J.mix);
      // Thin the low end out as it climbs.
      J.hp.frequency.setValueAtTime(20, t); J.hp.frequency.exponentialRampToValueAtTime(700, t + len * 0.97);
    }
    // The long rise: a slow whoosh across several cycles. Each cycle carries its slice, from rise0 to rise1 (0 to 1).
    if (cy.rise1 != null) {
      const f = r => 180 * Math.pow(50, r), v = r => 0.02 + 0.3 * r * r;
      const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = nb; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 1.6;
      fl.frequency.setValueAtTime(f(cy.rise0), t); fl.frequency.exponentialRampToValueAtTime(f(cy.rise1), t + len);
      g.gain.setValueAtTime(v(cy.rise0), t); g.gain.linearRampToValueAtTime(v(cy.rise1), t + len);
      s.connect(fl); fl.connect(g); g.connect(J.mix); s.start(t); s.stop(t + len + 0.005);
      // The synth filter closes down as it rises, so the breakthrough opens everything at once.
      J.lp.frequency.setTargetAtTime(1500 - 900 * cy.rise1, t, len / 2);
    }
    if (cy.drop) {
      J.hp.frequency.cancelScheduledValues(t); J.hp.frequency.setValueAtTime(20, t);
      J.lp.frequency.cancelScheduledValues(t); J.lp.frequency.setValueAtTime(3200, t); J.lp.frequency.setTargetAtTime(1500, t + len, len);
      JV.boom(t, 0.5, J.mix, root / 2 > 30 ? root / 2 : root, 1.4);
      hoover(t, J, root * 4, 0.9);
      crash(t, 0.5, J.mix, 2.4);
      if (cy.big) {
        // The breakthrough: a second crash, a downward whoosh, and the choir on the chord.
        crash(t, 0.22, J.mix, 3.2);
        const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
        s.buffer = nb; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 1.2;
        fl.frequency.setValueAtTime(9000, t); fl.frequency.exponentialRampToValueAtTime(200, t + 1.6);
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        s.connect(fl); fl.connect(g); g.connect(J.mix); s.start(t); s.stop(t + 1.62);
      }
    }
  }
  // Heat from your combo opens the synth filter and pushes the drums harder.
  function heatUp(J, t, heat) {
    J.lp.frequency.setTargetAtTime(1500 + 2200 * heat, t, 0.4);
    J.drums.gain.setTargetAtTime(0.62 + 0.25 * heat, t, 0.4);
  }
  // The rave hoover: a stack of detuned saws that dips in pitch and swoops back up.
  function hoover(t, J, f, d) {
    const fl = ac.createBiquadFilter(), g = ac.createGain();
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(3200, t); fl.frequency.exponentialRampToValueAtTime(900, t + d); fl.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
    g.gain.setValueAtTime(0.08, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    fl.connect(g); g.connect(J.syn);
    [-25, -9, 0, 9, 25].forEach(c => {
      const s = osc('sawtooth', f); s.detune.value = c;
      s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.08); s.frequency.exponentialRampToValueAtTime(f, t + 0.3);
      s.connect(fl); s.start(t); s.stop(t + d + 0.02);
    });
  }
  function choir(t, J, voice, d) {
    const out = ac.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.05, t + 0.4);
    out.gain.setValueAtTime(0.05, t + d * 0.85); out.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2); out.connect(J.syn);
    const fs = [[800, 8], [1150, 10], [2900, 12]].map(([f, q]) => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; b.connect(out); return b; });
    voice.forEach((f, k) => [-6, 6].forEach(c => { const s = osc('sawtooth', f); s.detune.value = c + k * 2; fs.forEach(b => s.connect(b)); s.start(t); s.stop(t + d + 0.25); }));
  }
  // Cymbals. A crash rings for about two seconds from a looped noise buffer, with metal partials on top.
  function crash(t, v, out, d) {
    d = d || 2;
    const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; s.loop = true; hp.type = 'highpass'; hp.frequency.value = 4200;
    g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(v * 0.12, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(hp); hp.connect(g); g.connect(out); s.start(t, Math.random() * 0.3); s.stop(t + d);
    const bp = ac.createBiquadFilter(), mg = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = 7400; bp.Q.value = 0.8;
    mg.gain.setValueAtTime(v * 0.05, t); mg.gain.exponentialRampToValueAtTime(0.0001, t + d * 0.7); bp.connect(mg); mg.connect(out);
    [3870, 5210, 6750, 8930].forEach(f => { const o = osc('square', f); o.connect(bp); o.start(t); o.stop(t + d * 0.7); });
  }
  // A cymbal swelling up to the drop: noise rising in volume and brightness, like a crash played backwards.
  function swell(t, len, out) {
    const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; s.loop = true; hp.type = 'highpass';
    hp.frequency.setValueAtTime(2500, t); hp.frequency.exponentialRampToValueAtTime(7000, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + len);
    s.connect(hp); hp.connect(g); g.connect(out); s.start(t); s.stop(t + len + 0.01);
  }
  // Bass instruments for the Jungle band's bassline. Each takes the same notes; kind is root, note, pop or ghost.
  const BASSES = {
    funk: (t, v, out, f, d, kind, from) => JV.fbass(t, v, out, f, d, kind, from),
    // 808: a driven sine that drops into each note. Ghosts are left out; pops become short high booms.
    sub808(t, v, out, f, d, kind, from) {
      if (kind === 'ghost') return;
      const s = osc('sine'), g = ac.createGain(), sh = ac.createWaveShaper(); sh.curve = curve(2.5);
      s.frequency.setValueAtTime(from || f * 1.5, t); s.frequency.exponentialRampToValueAtTime(f, t + (from ? 0.06 : 0.03));
      const dd = kind === 'pop' ? Math.min(d, 0.12) : Math.max(d, 0.25);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 1.3, t + 0.004);
      g.gain.setValueAtTime(v * 1.1, t + dd * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dd);
      s.connect(sh); sh.connect(g); g.connect(out); s.start(t); s.stop(t + dd + 0.02);
    },
    // Analog synth bass: square and saw through two resonant lowpasses, with a filter that snaps shut.
    moog(t, v, out, f, d, kind, from) {
      const a = osc('square', f), b = osc('sawtooth', f / 2), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain();
      if (from) [a, b].forEach((o, k) => { const x = k ? from / 2 : from, y = k ? f / 2 : f; o.frequency.setValueAtTime(x, t); o.frequency.exponentialRampToValueAtTime(y, t + 0.05); });
      const top = kind === 'pop' ? 2600 : kind === 'ghost' ? 300 : 1400, dd = kind === 'ghost' ? 0.05 : d;
      [f1, f2].forEach(fl => { fl.type = 'lowpass'; fl.Q.value = 5; fl.frequency.setValueAtTime(top, t); fl.frequency.exponentialRampToValueAtTime(Math.max(120, f * 1.2), t + 0.14); });
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * (kind === 'ghost' ? 0.6 : 1.4), t + 0.004);
      g.gain.setValueAtTime(v * 1.1, t + dd * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dd);
      a.connect(f1); b.connect(f1); f1.connect(f2); f2.connect(g); g.connect(out);
      [a, b].forEach(o => { o.start(t); o.stop(t + dd + 0.02); });
    },
    // Reese: the detuned growl, playing the line. Ghosts are left out.
    reese(t, v, out, f, d, kind) {
      if (kind === 'ghost') return;
      reeseNote(t, v * 1.6, out, f, Math.max(0.1, d), 0);
    }
  };
  const BASS = (t, v, out, f, d, kind, from) => (BASSES[DT.sound.bass] || BASSES.funk)(t, v, out, f, d, kind, from);
  // A drone under everything: two low saws beating against each other, and a thin, eerie fifth above.
  function drone(cy, i, t, J, root, growl) {
    if (i !== 0) return;
    const d = Math.max(1.2, cy.end - cy.start) + 0.1;
    const fl = ac.createBiquadFilter(), g = ac.createGain(), sh = ac.createWaveShaper(); sh.curve = curve(3);
    fl.type = 'lowpass'; fl.frequency.value = 260; fl.Q.value = growl ? 9 : 3;
    // With the full band in, the drone growls: its filter wobbles in time with the pulse.
    if (growl) { const w = osc('sine', 1 / Math.max(0.15, cy.sd * 2)), wg = ac.createGain(); wg.gain.value = 180; w.connect(wg); wg.connect(fl.frequency); w.start(t); w.stop(t + d + 0.12); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.08);
    g.gain.setValueAtTime(0.09, t + d - 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.1);
    fl.connect(sh); sh.connect(g); g.connect(J.mix);
    [-7, 7].forEach(c => { const o = osc('sawtooth', root); o.detune.value = c; o.connect(fl); o.start(t); o.stop(t + d + 0.12); });
    const hi = osc('sine', root * 6), hg = ac.createGain(), tr = osc('sine', 0.7), tg = ac.createGain();
    hg.gain.value = 0.012; tg.gain.value = 0.01; tr.connect(tg); tg.connect(hg.gain);
    hi.connect(hg); hg.connect(J.syn); [hi, tr].forEach(o => { o.start(t); o.stop(t + d + 0.12); });
  }
  function nextAfter(list, i, steps) { for (const x of list) if (x > i) return x - i; return list.length ? list[0] + steps - i : steps; }

  function jungleStep(list, cy, i, t, out) {
    const p = cy.p, sd = cy.sd, J = jfx(out), lvl = list.length, ch = jchord(p, cy.c), nx = jchord(p, cy.c + 1), heat = cy.heat || 0;
    const sub = Math.max(1, Math.round(sd / 0.1)), ss = sd / sub, has = k => list.includes(k);
    if (i === 0) {
      curCh = ch;
      if (J.base !== 0.25) { J.base = 0.25; J.mix.gain.setValueAtTime(J.base, t); }
      const len = cy.end - cy.start;
      J.dly.delayTime.setTargetAtTime(Math.min(1.4, Math.max(0.12, sd * (p.steps % 3 ? 3 : 2))), t, 0.25);
      J.lfo.frequency.setValueAtTime(1 / Math.max(1.5, len * 2), t);
      J.send.gain.setValueAtTime(has('kettle') ? 0.55 : 0.3, t);
    }
    if (!cy.brk || cy.brkL !== lvl) { cy.brk = buildBreak(p, sub, lvl, cy.c, cy.build); cy.brkL = lvl; cy.units = unitsOf(p, sub); }
    buildAndDrop(cy, i, t, J, ch.root); if (lvl >= 2) drone(cy, i, t, J, hz(38), lvl >= 3);
    if (i === 0) heatUp(J, t, heat);
    if (has('guitar') && i === 0 && cy.c % 2 === 0) hoover(t, J, ch.root * 4, Math.min(1.2, (cy.end - cy.start) * 0.6));
    const units = cy.units, U = units.length;
    const unitAt = s => { for (let u = U - 1; u >= 0; u--) if (s >= units[u][0]) return u; return 0; };
    for (let j = 0; j < sub; j++) {
      const tt = t + j * ss, s = i * sub + j, u = unitAt(s), [at, m] = units[u], pos = s - at;
      // Drums and percussion.
      for (const [k, v, x] of cy.brk[s] || []) {
        if (k === 'k') { V.jkick(tt, v * 0.9, J.drums); if (u === 0 && pos === 0) JV.boom(tt, 0.5, J.mix, 49, 0.5); }
        else if (k === 's') V.jsnare(tt, v * 0.75, J.drums, v < 0.5 ? 0.07 : 0.17);
        else if (k === 'h') {
          V.jhat(tt, v * (lvl >= 2 ? 1 : 0.7), J.drums, (i + j) % 4 === 2 && lvl >= 3 ? 0.11 : 0.03);
          if (heat > 0.35 && ss > 0.06) V.jhat(tt + ss / 2, 0.4 + 0.4 * heat, J.drums, 0.015);
          if (heat > 0.75 && ss > 0.08 && hash(s, cy.c) < 0.3) [1, 2].forEach(r => V.jhat(tt + (r * ss) / 3, 0.6, J.drums, 0.012));
        }
        else if (k === 'r' && ss > 0.07) V.jsnare(tt + ss / 2, 0.3, J.drums, 0.06);
        else if (k === 'd') JV.ride(tt, v, J.perc);
        else if (k === 'c') JV.clave(tt, v * (lvl >= 2 ? 1 : 0.7), J.perc);
        else if (k === 't') JV.timbale(tt, v, J.perc, x);
      }
      // Soft cymbals through the rise, on the grid: quarters, then eighths, then sixteenths, getting louder.
      if (cy.rise1 != null || cy.build) {
        const r = cy.rise1 != null ? cy.rise0 + (cy.rise1 - cy.rise0) * (s / (p.steps * sub)) : 0.5 + 0.5 * (s / (p.steps * sub));
        const every = r < 0.35 ? 4 : r < 0.7 ? 2 : 1;
        if ((s % every === 0) && (m >= 4 || pos === 0 || every === 1)) JV.ride(tt, 0.15 + 0.6 * r, J.perc);
      }
      // Guitar brings the 808 cowbell, on every beat and the odd pickup.
      if (has('guitar') && (pos === 0 || (m >= 4 && pos === 3 && hash(cy.c, u) < 0.4))) JV.bell(tt, pos === 0 ? (u === 0 ? 1 : 0.75) : 0.5, J.perc);
      // Pipes: a funky bass that plays around the keys. It takes the downbeats and the "and"s the montuno leaves,
      // pops the octave, ghosts dead notes, and walks chromatically into the next chord.
      if (has('pipes') && !cy.build) {
        const r = ch.rm || 38, seven = /maj/.test(ch.name) ? 11 : /6/.test(ch.name) && !/7/.test(ch.name) ? 9 : 10, five = /b5/.test(ch.name) ? 6 : 7;
        const nr = nx.rm || 38, last = s === p.steps * sub - 1, len = Math.max(0.08, ss * 1.6), hv = hash(s, cy.c);
        if (last && sub * p.steps > 2) BASS(tt, 0.32, J.mix, hz(nr + (hv < 0.5 ? -1 : 1)), ss * 0.9, 'note');
        else if (pos === 0 && u === 0) BASS(tt, 0.4, J.mix, hz(r), Math.max(len, ss * 3), 'root', hv < 0.3 ? hz(r - 2) : 0);
        else if (pos === 0) BASS(tt, 0.33, J.mix, hz(r + (u % 2 ? five : 0)), len, u % 2 ? 'note' : 'root');
        else if (pos === 2 && m >= 3) BASS(tt, 0.3, J.mix, hz(r + (hv < 0.55 ? 12 : seven)), ss * 0.8, hv < 0.55 ? 'pop' : 'note', hv > 0.85 ? hz(r + seven - 2) : 0);
        else if (pos === 1 && hv < 0.45) BASS(tt, 0.3, J.mix, hz(r), ss, 'ghost');
        else if (pos === 3 && hv < 0.35) BASS(tt, 0.26, J.mix, hz(r + 12), ss * 0.7, 'pop');
      }
      // Chimes: the keys. Every note is a tone of the current chord (its 9ths, 11ths and so on included),
      // so it all stays in key. Every note sits on a beat or the "and" between beats, never a stray sixteenth,
      // and nothing is strummed. The comping style changes every two cycles, and the voicing inverts each cycle.
      if (has('chimes')) {
        const K = KEYS[DT.sound.keys] || KEYS.dx;
        const vo = ch.voice.map(f => f * 2).sort((x, y) => x - y);
        for (let k = 0; k < cy.c % 3; k++) vo.push(vo.shift() * 2); // first, second inversion
        const run = ch.run, style = cy.rise1 != null || cy.build ? 2 : Math.floor(hash(cy.c >> 1, 17) * 4);
        const beat = pos === 0, and = m >= 4 && pos === 2, onGrid = beat || and;
        const fill = cy.c % 4 === 3 && !cy.build && u === U - 1 && U > 1, land = cy.c % 4 === 0 && cy.c > 0 && s === 0;
        const chordAt = (v, d) => vo.forEach(f => K(tt, v, J.keys, f, d));
        if (land) chordAt(0.06, Math.min(0.9, ss * m * 2)); // a fill always lands on the next beat one
        else if (fill) { if (onGrid) K(tt, 0.08, J.keys, run[run.length - 1 - (beat ? 0 : 1)] * 2, ss * (m >= 4 ? 2 : m) * 0.9); }
        else if (style === 0) {
          // Montuno: the chord on the "and"s, with a single octave note answering every other one.
          if (and || (m < 4 && beat && u % 2 === 1)) { if ((u + cy.c) % 2 === 0) chordAt(0.05, ss * 1.8); else { const f = run[(u + cy.c) % run.length]; K(tt, 0.08, J.keys, f, ss * 1.8); K(tt, 0.05, J.keys, f * 2, ss * 1.5); } }
        } else if (style === 1) {
          // Broken chord in even eighths: up the chord tones, then back down.
          if (onGrid) { const len = run.length, k = (u * 2 + (and ? 1 : 0)) % (len * 2 - 2), idx = k < len ? k : len * 2 - 2 - k; K(tt, 0.07, J.keys, run[idx] * (idx > 2 ? 1 : 2), ss * (m >= 4 ? 2 : m)); }
        } else if (style === 2) {
          // Held chords on beat one and halfway through the cycle.
          if (s === 0 || (U > 2 && u === Math.floor(U / 2) && beat)) chordAt(0.055, Math.min(1.2, ss * m * 2));
        } else {
          // Charleston: the chord on beat one and on the "and" of the second beat, then again halfway.
          if (s === 0 || (u === 1 && and) || (U > 3 && u === Math.floor(U / 2) && beat) || (U > 3 && u === Math.floor(U / 2) + 1 && and)) chordAt(0.055, ss * 1.8);
        }
      }
      // Kettle: an acid line, gated by Euclid and walking the chord's run with leaps.
      if (has('kettle') && lvl >= 3) {
        const n = p.steps * sub, gate = euc(Math.ceil(n * 0.56), n);
        if (gate.has((s + cy.c * 3) % n)) {
          const walk = [0, 2, 1, 3, 4, 2, 0, 3], idx = walk[(s + cy.c) % walk.length], acc = pos === 0 || hash(s, cy.c) < 0.2;
          JV.acid(tt, 0.07, J.syn, ch.run[idx] / (hash(cy.c, s) < 0.35 ? 4 : 2), ss * 0.9, acc);
        }
      }
    }
    // More of the house joins as the band fills up.
    for (let j = 0; j < sub; j++) {
      const tt = t + j * ss, s = i * sub + j, u = unitAt(s), [at, m] = units[u], pos = s - at;
      // Shaker on every sixteenth, leaning on the offbeats.
      if (lvl >= 2) noiseHit(tt, (pos % 2 ? 0.09 : 0.05) * (1 + heat), J.perc, 6500, 1.2, 0.04, 'bandpass');
      // Bongos answer the clave: a high and a low skin on the offbeats.
      if (has('chimes') && pos % 2 === 1 && hash(s, cy.c + 3) < 0.55) JV.timbale(tt, 0.35, J.perc, hash(s, 9) < 0.5);
      // Tambourine on the backbeats.
      if (has('guitar') && pos === 0 && u > 0 && (U - 1 - u) % 2 === 0) noiseHit(tt, 0.2, J.perc, 8000, 2, 0.12, 'bandpass');
    }
    // Choir: formant-filtered saws singing "aah" on the chord, once the whole band is in.
    if (lvl >= 4 && i === 0) choir(t, J, ch.voice, Math.max(1.2, cy.end - cy.start));
    // Pipes also growl underneath: a quiet reese from each hum to the next.
    // (The reese used to growl here; the funky bass carries the low end now.)
    // Kettle: a slow, warbling pad on the extended chord.
    if (has('kettle') && i === 0) {
      const d = Math.max(1.2, cy.end - cy.start), a = Math.min(0.5, d * 0.25);
      ch.voice.forEach((f, k) => [-9, 9].forEach(cents => {
        const s = osc('sawtooth', f), g = ac.createGain(), vib = osc('sine', 4.5 + k), vg = ac.createGain();
        s.detune.value = cents; vg.gain.value = 5; vib.connect(vg); vg.connect(s.detune);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.022, t + a);
        g.gain.setValueAtTime(0.022, t + d * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
        s.connect(g); g.connect(J.syn); s.start(t); vib.start(t); s.stop(t + d + 0.25); vib.stop(t + d + 0.25);
      }));
    }
    // Kettle in a five: the sax-like lead plays its two-cycle line over the vamp.
    if (has('kettle') && i === 0 && isFive(p)) {
      const scale = p.steps / 5;
      LEAD[((cy.c % 2) + 2) % 2].forEach(([at, m, len]) => JV.lead(t + at * scale * sd, 0.09, J.keys, hz(m), len * scale * sd));
    }
    // Guitar: a rave stab on each accent, voiced with the extensions, echoed.
    if (has('guitar') && DT.u.accentAt(p, i)) {
      const fl = ac.createBiquadFilter(), g = ac.createGain();
      fl.type = 'bandpass'; fl.Q.value = 1.4; fl.frequency.setValueAtTime(2400, t); fl.frequency.exponentialRampToValueAtTime(700, t + 0.14);
      env(g, t, 0.08, 0.004, 0.18); fl.connect(g); g.connect(J.syn);
      ch.voice.forEach(f => { const s = osc('sawtooth', f * 2); s.detune.value = (hash(i, f | 0) - 0.5) * 20; s.connect(fl); s.start(t); s.stop(t + 0.2); });
    }
  }

  /* ---------- Techno ---------- */
  // Evil techno: the boiler room at 3am. One dark chord, a phrygian half-step up on every fourth cycle.
  const TCH = [
    mk('Dm(b9)', 38, [50, 51, 57, 60], [50, 51, 53, 57, 60]),
    mk('Ebmaj7#11', 39, [51, 55, 57, 62], [51, 55, 57, 58, 62])
  ];
  const tchord = c => TCH[((c % 4) + 4) % 4 === 3 ? 1 : 0];
  const TV = {
    clap(t, v, out) { [0, 0.011, 0.023].forEach((o, k) => noiseHit(t + o, v * (k === 2 ? 0.6 : 0.35), out, 1300, 1.6, k === 2 ? 0.16 : 0.015, 'bandpass')); },
    hat(t, v, out, d) { noiseHit(t, v * 0.26, out, 8800, 1.1, d || 0.025, 'highpass'); },
    // Rolling bass: a short, dirty saw-and-square stab after each kick.
    bass(t, v, out, f, d) {
      const a = osc('sawtooth', f), b = osc('square', f * 0.5), fl = ac.createBiquadFilter(), g = ac.createGain(), sh = ac.createWaveShaper(); sh.curve = crush;
      fl.type = 'lowpass'; fl.Q.value = 4; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(160, t + d);
      env(g, t, v, 0.002, d); a.connect(fl); b.connect(fl); fl.connect(sh); sh.connect(g); g.connect(out);
      a.start(t); b.start(t); a.stop(t + d + 0.02); b.stop(t + d + 0.02);
    },
    // A metallic hit: two inharmonic squares through a narrow bandpass.
    metal(t, v, out, f) {
      const fl = ac.createBiquadFilter(), g = ac.createGain();
      fl.type = 'bandpass'; fl.Q.value = 6; fl.frequency.setValueAtTime(f * 3, t); fl.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.2);
      env(g, t, v, 0.002, 0.25); fl.connect(g); g.connect(out);
      [f, f * 1.414, f * 2.37].forEach(x => { const s = osc('square', x); s.connect(fl); s.start(t); s.stop(t + 0.27); });
    }
  };

  function technoStep(list, cy, i, t, out) {
    const p = cy.p, sd = cy.sd, J = jfx(out), lvl = list.length + Math.round((cy.heat || 0) * 2), ch = tchord(cy.c), has = k => list.includes(k);
    const sub = Math.max(1, Math.round(sd / 0.1)), ss = sd / sub, n = p.steps * sub;
    if (i === 0) {
      curCh = ch;
      J.dly.delayTime.setTargetAtTime(Math.min(1.4, Math.max(0.12, sd * (p.steps % 3 ? 1.5 : 0.75))), t, 0.05);
      J.lfo.frequency.setValueAtTime(1 / Math.max(1.5, (cy.end - cy.start) * 4), t);
      J.send.gain.setValueAtTime(0.45, t);
    }
    if (!cy.units) cy.units = unitsOf(p, sub);
    buildAndDrop(cy, i, t, J, ch.root); if (lvl >= 1) drone(cy, i, t, J, hz(38), lvl >= 3);
    if (i === 0) heatUp(J, t, cy.heat || 0);
    if (has('guitar') && i === 0 && cy.c % 4 === 0) hoover(t, J, ch.root * 4, Math.min(1.4, (cy.end - cy.start) * 0.8));
    if (cy.build && !cy.roll) { cy.roll = Array.from({ length: n }, () => []); addRoll(cy.roll, n); }
    const roll = cy.roll;
    const units = cy.units, U = units.length;
    const unitAt = s => { for (let u = U - 1; u >= 0; u--) if (s >= units[u][0]) return u; return 0; };
    for (let j = 0; j < sub; j++) {
      const tt = t + j * ss, s = i * sub + j, u = unitAt(s), [, m] = units[u], pos = s - units[u][0];
      const swell = 0.6 + 0.4 * (s / n); // hats build across each cycle
      // Kick on every beat, the meter's own beats, with a sub tail.
      if (pos === 0 && !p.kit) { V.jkick(tt, 1, J.drums); JV.boom(tt, 0.35, J.mix, 46, Math.min(0.5, m * ss)); }
      // Clap on the backbeats.
      if (pos === 0 && !p.kit && U > 1 && u > 0 && (U - 1 - u) % 2 === 0) TV.clap(tt, 0.9, J.drums);
      if (roll) for (const [k, v] of roll[s]) { if (k === 's') TV.clap(tt, v, J.drums); else if (k === 'r' && ss > 0.07) TV.clap(tt + ss / 2, 0.4, J.drums); }
      // Hats: every sixteenth, an open hat on the offbeat, then rolls and ratchets as the band joins.
      const off = pos === Math.floor(m / 2);
      TV.hat(tt, (off ? 1 : pos % 2 ? 0.55 : 0.75) * swell, J.drums, off ? 0.13 : 0.022);
      if (lvl >= 2 && ss > 0.06) TV.hat(tt + ss / 2, 0.4 * swell, J.drums, 0.015);
      if (lvl >= 3 && hash(s, cy.c) < 0.28 && ss > 0.08) [1, 2].forEach(k => TV.hat(tt + (k * ss) / 3, 0.5 * swell, J.drums, 0.012));
      if (lvl >= 3 && cy.c % 4 === 3 && s >= n - Math.min(n / 2, sub * 4)) for (let k = 1; k < 4; k++) TV.hat(tt + (k * ss) / 4, (0.3 + 0.7 * (s / n)) * 0.6, J.drums, 0.01);
      // Pipes: rolling bass on the sixteenths between kicks.
      if (has('pipes') && pos > 0 && (m < 4 || pos !== 2 || hash(cy.c, s) < 0.5)) TV.bass(tt, 0.32, J.mix, ch.root * (pos === m - 1 && hash(s, 3) < 0.25 ? 2 : 1), ss * 0.8);
      // Kettle: a screaming acid line, gated by Euclid.
      if (has('kettle') && lvl >= 3 && euc(Math.ceil(n * 0.62), n).has((s + cy.c * 5) % n)) {
        const walk = [0, 1, 0, 3, 2, 0, 4, 1], idx = walk[(s + cy.c) % walk.length], acc = pos === 0 || hash(cy.c, s) < 0.25;
        JV.acid(tt, 0.075, J.syn, ch.run[idx] / (hash(s, cy.c) < 0.4 ? 2 : 1), ss * 0.85, acc);
      }
      // Chimes: a cold, echoing arpeggio on the offbeats.
      if (has('chimes') && off) { const f = ch.run[(s + cy.c) % ch.run.length] * 2; const sq = osc('square', f), g = ac.createGain(); env(g, tt, 0.05, 0.002, 0.12); sq.connect(g); g.connect(J.syn); sq.start(tt); sq.stop(tt + 0.14); }
    }
    // Kettle: a dissonant drone under everything.
    if (has('kettle') && i === 0) {
      const d = Math.max(1.2, cy.end - cy.start);
      ch.voice.slice(0, 3).forEach((f, k) => [-12, 12].forEach(cents => {
        const s = osc('sawtooth', f / 2), g = ac.createGain(); s.detune.value = cents + k;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.02, t + 0.4);
        g.gain.setValueAtTime(0.02, t + d * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.15);
        s.connect(g); g.connect(J.syn); s.start(t); s.stop(t + d + 0.2);
      }));
    }
    // Guitar: a metal hit on each accent, thrown into the echo.
    if (has('guitar') && DT.u.accentAt(p, i)) TV.metal(t, 0.07, J.syn, ch.root * 4);
  }

  /* ---------- Loops ---------- */
  // One note of a part in Loops. The same voice plays your thumb and, once locked, the loop, so a locked part
  // sounds just like you did. l: 1 = right thumb, 0 = left. k picks the note for keys and lead. d is how long it rings.
  const midiOf = f => Math.round(69 + 12 * Math.log2(f / 440));
  function loopNote(inst, l, t, v, out, ch, k, d) {
    const r = ch.rm || midiOf(ch.root), run = ch.run, top = run.length - 1;
    if (inst === 'drums') {
      if (l) { V.jkick(t, v, out); JV.boom(t, v * 0.4, out, 49, 0.35); } else V.jsnare(t, v * 0.9, out, 0.16);
    } else if (inst === 'bass') {
      if (l) JV.fbass(t, v * 0.5, out, hz(r), Math.max(0.12, d), 'root');
      else JV.fbass(t, v * 0.45, out, hz(r + 12), Math.max(0.1, Math.min(d, 0.3)), 'pop');
    } else if (inst === 'keys') {
      const K = KEYS[DT.sound.keys] || KEYS.rhodes, len = Math.max(0.15, Math.min(d, 0.6));
      if (l) ch.voice.forEach(f => K(t, v * 0.09, out, f, len));
      else ch.voice.slice(-2).forEach(f => K(t, v * 0.1, out, f * 2, len));
    } else if (inst === 'lead') {
      JV.lead(t, v * 0.12, out, run[Math.max(0, Math.min(top, k == null ? 0 : k))], Math.max(0.12, Math.min(d * 0.95, 0.9)));
    }
  }
  // Each step of Loops: the house's quiet ticking, a low drone, the parts you have locked, and the build and drop
  // between scenes. parts: [{ inst, p, nR, nL, v }] where p is that part's pattern.
  function loopStep(parts, cy, i, t, out) {
    const p = cy.p, J = jfx(out), ch = jchord(p, cy.c);
    if (i === 0) {
      curCh = ch;
      if (J.base !== 0.3) { J.base = 0.3; J.mix.gain.setValueAtTime(0.3, t); }
      J.dly.delayTime.setTargetAtTime(Math.min(1.2, cy.sd * 3), t, 0.2);
      J.send.gain.setValueAtTime(0.25, t);
      drone(cy, i, t, J, hz(38), parts.length >= 3);
      if (cy.lock) { crash(t, 0.55, J.mix, 1.6); JV.boom(t, 0.5, J.mix, 49, 0.6); }
    }
    buildAndDrop(cy, i, t, J, ch.root);
    const beat = cy.beats && cy.beats.includes(i);
    V.jhat(t, beat ? 0.75 : i % 2 ? 0.35 : 0.5, J.drums, 0.03);
    if (i % 2 === 1 && cy.sd > 0.07) noiseHit(t, 0.05, J.perc, 6500, 1.2, 0.04, 'bandpass');
    for (const pt of parts) {
      const q = pt.p, steps = q.steps;
      [q.L, q.R].forEach((list, l) => {
        const k = list.indexOf(i); if (k < 0) return;
        const notes = l ? pt.nR : pt.nL, d = nextAfter(list, i, steps) * cy.sd;
        loopNote(pt.inst, l, t, pt.v || 0.85, out, ch, notes ? notes[k % notes.length] : null, d);
      });
    }
  }

  // Rooms in the house: fixed pitches for the room voices, and a quiet background per room.
  const ROOMF = { kalimba: 659.25, glass: 1318.5, pipe: 110, guitar: 110 };
  function roomDrone(t, d, f, v, out, type, cut) {
    const s = osc(type || 'sawtooth', f), fl = ac.createBiquadFilter(), g = ac.createGain();
    fl.type = 'lowpass'; fl.frequency.value = cut || 240;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.4, d * 0.3));
    g.gain.setValueAtTime(v, t + d * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.25);
  }
  function gust(t, d, v, out, f) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 2.5;
    fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f * 1.6, t + d * 0.5); fl.frequency.exponentialRampToValueAtTime(f, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.3); s.stop(t + d + 0.02);
  }
  const AMB = {
    fridge(cy, i, t, out) { if (i === 0) roomDrone(t, cy.end - cy.start, 50, 0.05, out); },
    clock(cy, i, t, out) { const n = Math.max(2, Math.round(0.5 / cy.sd)); if (i % n === 0) V.tick(t, 1.6, out); },
    machine(cy, i, t, out) { if (i === 0) { roomDrone(t, cy.end - cy.start, 41, 0.08, out, 'triangle', 160); roomDrone(t, cy.end - cy.start, 82.4, 0.02, out); } },
    drip(cy, i, t, out) { if ((i * 5 + cy.c * 3) % 7 === 0) V.drip(t + cy.sd * 0.5, 0.12, out); },
    rain(cy, i, t, out) { for (let k = 0; k < 3; k++) if (Math.random() < 0.55) noiseHit(t + Math.random() * cy.sd, 0.03 + Math.random() * 0.04, out, 3000 + Math.random() * 4000, 3, 0.03, 'bandpass'); },
    wind(cy, i, t, out) { if (i === 0) gust(t, cy.end - cy.start, 0.05, out, 420 + (cy.c % 3) * 90); }
  };

  DT.sound = {
    style: 'jungle',
    prog: 'rotation',
    bass: 'sub808',
    bassNames: { funk: 'Funk', sub808: '808', moog: 'Synth', reese: 'Reese' },
    progNames: { rotation: 'Rotation', undertow: 'Undertow', backstairs: 'Backstairs', cliche: 'Line cliché', dusk: 'Dusk' },
    // For the demos: the chords of a progression.
    progChords: name => PROGS[name],
    fbass: (t, v, out, f, d, kind, from) => JV.fbass(t, v, out, f, d, kind, from),
    crash: (t, v, out, d) => crash(t, v, out, d),
    swell: (t, len, out) => swell(t, len, out),
    keys: 'dx',
    keyNames: { rhodes: 'Rhodes', wurli: 'Wurli', dx: 'FM piano' },
    // For the keyboard demos: play one key voice.
    key(name, t, v, out, f, d) { KEYS[name](t, v, out || master, f, d); },
    loopStep,
    // Your thumb in Loops: the part's own voice, on the house's current chord.
    loopTap(inst, l, t, k, d) { loopNote(inst, l, t, 0.9, master, curCh || jchord({ steps: 16 }, 0), k, d); },
    breakFor: buildBreak, // for testing: the drum grid for one cycle
    chordNow: () => curCh,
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
      const ch = this.style !== 'kitchen' && curCh ? curCh : chord(c || 0);
      const f = name === 'kalimba' || name === 'glass' ? ch.tones[(pi++) % 3] * 2 : name === 'pipe' || name === 'reese' ? ch.root * 2 : name === 'guitar' ? ch.root : undefined;
      V[name](t, v, master, f);
      // In the jungle the band ducks under your thumb for a moment, so every tap cuts through.
      if (bus && bus._j) { const g = bus._j.mix.gain; g.cancelScheduledValues(t); g.setValueAtTime(bus._j.base * 0.5, t); g.setTargetAtTime(bus._j.base, t + 0.03, 0.06); }
    },
    // The house's guide. Drum patterns (kit) are guided by the boiler's thump and a cupboard's snap instead.
    // A room in the house can bring its own pair of noises instead (gv: [left, right]).
    guide(l, t, v, out, kit, gv) {
      if (gv && V[gv[l]]) return V[gv[l]](t, v, out || master, ROOMF[gv[l]]);
      (kit ? (l ? V.kick : V.chop) : l ? V.fridge : V.drip)(t, v, out || master);
    },
    // A room's own noise played by your thumb, at a fixed pitch so it always matches the house.
    roomPad(name, t, v) { if (V[name]) V[name](t, v, master, ROOMF[name]); },
    // Each room's background: quiet, so it sits under the drips and hums.
    room(kind, cy, i, t, out) { if (AMB[kind]) AMB[kind](cy, i, t, out || master); },
    bandStep(list, cy, i, t, out) {
      if (!list || !list.length) return;
      if (this.style === 'jungle') return jungleStep(list, cy, i, t, out);
      if (this.style === 'techno') return technoStep(list, cy, i, t, out);
      const p = cy.p;
      if (list.includes('guitar') && DT.u.accentAt(p, i)) V.guitar(t, 0.65, out, chord(cy.c).root);
      if (list.includes('pipes') && (p.Rs.has(i) || (!p.R.length && i === 0))) BAND.pipes(t, cy.c, out);
      if (list.includes('chimes') && p.Ls.has(i) && (i * 7 + cy.c * 3) % 4 === 0) BAND.chimes(t, i * 2 + cy.c * 3, out);
      if (list.includes('kettle') && i === 0) BAND.kettle(t, cy.c, cy.end - cy.start, out);
    }
  };
})(window.DT);
