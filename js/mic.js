/* Murmur: play on a real table. The microphone listens for sharp knocks (onsets) and each one counts as a tap.
   Nothing is recorded or sent anywhere: the sound is read a few milliseconds at a time, on this device, and thrown away. */
window.DT = window.DT || {};
(function (DT) {
  'use strict';

  // The detector is one plain function so the same code runs in the audio worklet, in the fallback and in tests.
  // It keeps a fast envelope (the knock) and a slow one (the room), and calls a knock an onset when the fast one
  // jumps over the threshold and well above the room. It then measures 12 ms of the knock to tell high from low.
  function makeDetector(sr) {
    const aHi = Math.exp((-2 * Math.PI * 1800) / sr), aLo = 1 - Math.exp((-2 * Math.PI * 260) / sr);
    const fall = Math.exp(-1 / (0.006 * sr)), room = Math.exp(-1 / (0.25 * sr));
    const refr = Math.round(0.07 * sr), meas = Math.round(0.012 * sr), lvlN = Math.round(0.05 * sr);
    let thr = 0.08, hpX = 0, hpY = 0, lp = 0, dc = 0, fast = 0, slow = 0.002, since = 1e9, m = -1, eh = 0, el = 0, pk = 0, t0 = 0, lv = 0, ln = 0;
    return {
      set(v) { if (v > 0) thr = v; },
      // x: a block of samples; t: the audio clock time of its first sample. Returns knocks and, every 50 ms, a level.
      run(x, t, out) {
        for (let i = 0; i < x.length; i++) {
          dc += (x[i] - dc) * 0.002; const s = x[i] - dc, a = s < 0 ? -s : s;
          hpY = aHi * (hpY + s - hpX); hpX = s; lp += aLo * (s - lp);
          fast = a > fast ? a : fast * fall;
          since++;
          if (m >= 0) {
            eh += hpY * hpY; el += lp * lp; if (a > pk) pk = a;
            if (++m >= meas) { out.push({ k: 'on', t: t0, peak: pk, ratio: (eh + 1e-9) / (el + 1e-9) }); m = -1; }
          } else {
            if (fast > thr && fast > slow * 4 && since > refr) { since = 0; m = 0; eh = el = 0; pk = a; t0 = t + i / sr; }
            slow = slow * room + a * (1 - room);
          }
          if (fast > lv) lv = fast;
          if (++ln >= lvlN) { out.push({ k: 'lvl', v: lv }); lv = 0; ln = 0; }
        }
        return out;
      }
    };
  }

  const WORKLET = 'const makeDetector = ' + makeDetector.toString() + ';\n' +
    'class Knock extends AudioWorkletProcessor {\n' +
    '  constructor() { super(); this.d = makeDetector(sampleRate); this.port.onmessage = e => this.d.set(e.data.thr); }\n' +
    '  process(ins) { const x = ins[0] && ins[0][0]; if (x) { const o = this.d.run(x, currentTime, []); for (const m of o) this.port.postMessage(m); } return true; }\n' +
    '}\nregisterProcessor("murmur-knock", Knock);';

  const S = { on: false, stream: null, src: null, node: null, sink: null, det: null, thr: 0.08, onKnock: null, onLevel: null, err: '' };
  const supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (window.AudioContext || window.webkitAudioContext));

  async function start(ac, o) {
    stop();
    S.onKnock = o.onKnock; S.onLevel = o.onLevel; S.thr = o.thr || S.thr; S.err = '';
    if (!supported()) { S.err = 'This browser cannot use the microphone.'; return false; }
    // Phones switch to a quieter call mode when the mic opens. Ask for the normal play-and-record route where the browser lets us.
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
    try {
      S.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !!o.speaker, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    } catch (e) {
      S.err = e && e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your browser settings.' : 'No microphone was found.';
      return false;
    }
    if (ac.state !== 'running') try { await ac.resume(); } catch (e) {}
    S.src = ac.createMediaStreamSource(S.stream);
    S.sink = ac.createGain(); S.sink.gain.value = 0; S.sink.connect(ac.destination);
    const msg = m => { if (m.k === 'on') { if (S.onKnock) S.onKnock(m); } else if (S.onLevel) S.onLevel(m.v); };
    let ok = false;
    if (ac.audioWorklet && window.AudioWorkletNode) {
      try {
        const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
        await ac.audioWorklet.addModule(url); URL.revokeObjectURL(url);
        S.node = new AudioWorkletNode(ac, 'murmur-knock', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
        S.node.port.onmessage = e => msg(e.data); S.node.port.postMessage({ thr: S.thr }); ok = true;
      } catch (e) { S.node = null; }
    }
    if (!ok && ac.createScriptProcessor) {
      // Older browsers: a script processor. Its clock is a little rougher, which calibration absorbs.
      S.det = makeDetector(ac.sampleRate); S.det.set(S.thr);
      S.node = ac.createScriptProcessor(256, 1, 1);
      S.node.onaudioprocess = e => { const x = e.inputBuffer.getChannelData(0); S.det.run(x, e.playbackTime - x.length / ac.sampleRate, []).forEach(msg); };
      ok = true;
    }
    if (!ok) { stop(); S.err = 'This browser cannot listen to the microphone here.'; return false; }
    S.src.connect(S.node); S.node.connect(S.sink); S.on = true;
    return true;
  }
  function stop() {
    S.on = false;
    try { if (S.src) S.src.disconnect(); if (S.node) S.node.disconnect(); if (S.sink) S.sink.disconnect(); } catch (e) {}
    if (S.stream) S.stream.getTracks().forEach(t => t.stop());
    S.stream = S.src = S.node = S.sink = S.det = null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {}
  }
  function setThr(v) { S.thr = v; if (S.node && S.node.port) S.node.port.postMessage({ thr: v }); if (S.det) S.det.set(v); }
  // Sensitivity 0 to 100 maps to a threshold from 0.3 (only hard knocks) down to 0.009 (a fingertip).
  const thrOf = s => 0.3 * Math.pow(10, -s / 66);

  DT.mic = { makeDetector, start, stop, setThr, thrOf, supported, get on() { return S.on; }, get err() { return S.err; } };
})(window.DT);
