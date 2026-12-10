/* Drip Theory: sound engine.
   Everything is synthesised with the Web Audio API, so there are no audio files to load.
   Pad voices are what your thumbs play; guide voices are the house (drip and fridge);
   the band is the backing instruments that join in Leak, Quiet hours and the Workbench. */
window.DT = window.DT || {};
(function (DT) {
  'use strict';
  let ac = null, master = null, wall = null, nb = null, bus = null, pi = 0;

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
    tick(t, v, out) { noiseHit(t, v * 0.13, out, 5200, 0.7, 0.025, 'highpass'); }
  };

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

  DT.sound = {
    init,
    ctx: () => ac,
    latency: () => (ac ? (ac.outputLatency || 0) + (ac.baseLatency || 0) : 0),
    left: ['drip', 'kalimba', 'glass', 'block'],
    right: ['fridge', 'pipe', 'guitar', 'drum', 'kick'],
    names: { drip: 'Tap drip', kalimba: 'Kalimba', glass: 'Glass', block: 'Woodblock', fridge: 'Fridge hum', pipe: 'Pipe bass', guitar: 'Muted guitar', drum: 'Frame drum', kick: 'Floor thump' },
    // A fresh bus per run, so stopping can silence everything already scheduled.
    newBus() { this.killBus(); bus = ac.createGain(); bus.connect(master); return bus; },
    killBus() {
      if (!bus) return; const b = bus; bus = null;
      try { b.gain.cancelScheduledValues(ac.currentTime); b.gain.setValueAtTime(b.gain.value, ac.currentTime); b.gain.linearRampToValueAtTime(0, ac.currentTime + 0.06); } catch (e) {}
      setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 250);
    },
    bus: () => bus || master,
    setWall(on) { if (ac) wall.frequency.setTargetAtTime(on ? 1200 : 18000, ac.currentTime, 0.08); },
    play(name, t, v, out, f) { V[name](t, v, out || master, f); },
    // Your thumbs. Pitched voices follow the band's current chord so they always fit.
    pad(name, t, v, c) {
      const ch = chord(c || 0);
      const f = name === 'kalimba' || name === 'glass' ? ch.tones[(pi++) % 3] * 2 : name === 'pipe' ? ch.root * 2 : name === 'guitar' ? ch.root : undefined;
      V[name](t, v, master, f);
    },
    guide(l, t, v, out) { (l ? V.fridge : V.drip)(t, v, out || master); },
    bandStep(list, cy, i, t, out) {
      if (!list || !list.length) return;
      const p = cy.p;
      if (list.includes('guitar') && DT.u.accentAt(p, i)) V.guitar(t, 0.65, out, chord(cy.c).root);
      if (list.includes('pipes') && (p.Rs.has(i) || (!p.R.length && i === 0))) BAND.pipes(t, cy.c, out);
      if (list.includes('chimes') && p.Ls.has(i) && (i * 7 + cy.c * 3) % 4 === 0) BAND.chimes(t, i * 2 + cy.c * 3, out);
      if (list.includes('kettle') && i === 0) BAND.kettle(t, cy.c, cy.end - cy.start, out);
    }
  };
})(window.DT);
