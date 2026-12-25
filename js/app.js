/* Murmur: engine, modes and screens. */
(function () {
  'use strict';
  const Snd = DT.sound, D = DT.data, FXL = DT.fx, U = DT.u, prep = U.prep, range = U.range;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const app = $('#app');
  const store = {
    get(k, d) { try { const v = localStorage.getItem('murmur.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('murmur.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const set = Object.assign({ ticks: true, buzz: true, delay: 0, pace: 100, win: 'generous', lv: 'chop', rv: 'kick', fx: true, style: 'jungle', keys: 'dx', prog: 'rotation', bass: 'sub808' }, store.get('set', {}));
  // Dec 2026: thumbs default to the break snare and the floor thump. Move older saved settings over once.
  if (!set.v2) { set.lv = 'chop'; set.rv = 'kick'; set.v2 = true; }
  if (!set.v3) { set.win = 'generous'; set.v3 = true; } // Dec 2026: a wider default timing window
  try { localStorage.setItem('murmur.set', JSON.stringify(set)); } catch (e) {}
  if (!Snd.keyNames[set.keys]) set.keys = 'dx';
  if (!Snd.progNames[set.prog] || !set.v4) { set.prog = 'rotation'; set.v4 = true; }
  if (!set.v5) { set.bass = 'sub808'; set.keys = 'dx'; set.v5 = true; } // Will's pick: 808 sub with FM piano
  if (!Snd.bassNames[set.bass]) set.bass = 'sub808';
  Snd.style = set.style; Snd.keys = set.keys; Snd.prog = set.prog; Snd.bass = set.bass;
  const saveSet = () => store.set('set', set);
  const done = new Set(store.get('done', []));
  const best = store.get('best', {});
  const bench = Object.assign({ mode: 'against', a: 5, b: 4, g: [2, 2, 3], ev: 1, band: false }, store.get('bench', {}));
  const WIN = { tight: 0.09, fair: 0.15, generous: 0.24 };
  const pad2 = i => String(i).padStart(2, '0');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lat = () => Snd.latency() + set.delay / 1000;
  const fbText = bd => { const ms = Math.round(bd * 1000); return Math.abs(ms) <= 20 ? 'locked' : ms < 0 ? -ms + ' ms early' : ms + ' ms late'; };

  /* ---------- the house that remembers you, and the mic ---------- */
  const HS = DT.house, house = new HS.House(store).wake(), MIC = DT.mic;
  // Extra keepsake lines can be dropped into text/keepsakes.json later; the game works the same without the file.
  if (location.protocol !== 'file:' && window.fetch) fetch('text/keepsakes.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : [])).then(a => {
    if (!Array.isArray(a) || !a.length) return;
    HS.House.addLore(a); house.deliver(HS.dayKey()); house.save(); news(); if (screenName === 'home') renderHome();
  }).catch(() => {});
  const rites = store.get('rites', {});
  const saveRites = () => { const k = Object.keys(rites).sort(); k.slice(0, Math.max(0, k.length - 90)).forEach(x => delete rites[x]); store.set('rites', rites); };
  Object.assign(set, Object.assign({ mic: false, micS: 55, micOut: 'phones', micSplit: 'near', micDelay: 90, micRatio: 1 }, set));
  const micOn = () => set.mic && MIC && MIC.on;
  // Knocks reach us a little after they happen, so wait that long before calling a beat missed.
  const grace = () => (micOn() ? Math.max(0, set.micDelay / 1000 - lat()) + 0.05 : 0);
  const toastQ = [];
  let toastT = 0;
  function news() {
    for (const n of house.take()) {
      if (n.k === 'room') toastQ.push('A door has opened: ' + n.r.name.toLowerCase() + '. Find it in the house.');
      else if (n.k === 'keep') toastQ.push('Something was left for you behind the skirting board.');
      else if (n.k === 'warm') toastQ.push('They have warmed to you again.');
      else if (n.k === 'shy') toastQ.push('You were away ' + n.away + ' days, so they have gone a little shy. Play and they warm back up twice as fast.');
    }
    if (!toastT) nextToast();
    if (screenName === 'home') renderHomeTags();
  }
  function nextToast() {
    const el = $('#toast'), t = toastQ.shift();
    if (!t) { el.hidden = true; toastT = 0; return; }
    el.textContent = t; el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    toastT = setTimeout(nextToast, Math.max(3200, t.length * 55));
  }
  function earn(type, n) { house.earn(type, n); news(); }

  /* ---------- screen helpers ---------- */
  const ui = {
    status(t) { $('#status').textContent = t; },
    log(a, b, lines, math, grid) {
      $('#lt1').textContent = a; $('#lt2').textContent = b; $('#ll').textContent = lines || '';
      $('#lm').textContent = math || ''; $('#lm').hidden = !math;
      const gd = $('#grid');
      if (grid && grid.length) { gd.hidden = false; gd.children[0].textContent = grid[0] || ''; gd.children[1].textContent = grid[1] || ''; } else gd.hidden = true;
    },
    centre(r, p, f) { if (r != null) $('#ratio').textContent = r; if (p != null) $('#pips').innerHTML = p; if (f != null) $('#fb').textContent = f; },
    pips(n, k) { return range(n).map(j => '<i class="' + (j < k ? 'on' : '') + '"></i>').join(''); },
    glow(x) { FX.glow = Math.max(0, Math.min(1, x)); $('#glow').style.opacity = (0.06 + 0.94 * Math.max(0, Math.min(1, x))).toFixed(3); },
    noise(x) { $('#noise').style.width = Math.max(0, Math.min(1, x)) * 100 + '%'; },
    go(label, on) { const b = $('#go'); b.textContent = label; b.classList.toggle('on', !!on); learnTag(); },
    ctx(label) { const b = $('#mMenu'); b.hidden = !label; b.textContent = label || ''; },
    padNames() { $('#padLs').textContent = Snd.names[set.lv] + ' · F'; $('#padRs').textContent = Snd.names[set.rv] + ' · J'; },
    pace() { $('#paceV').textContent = 'Pace ' + Math.round(set.pace * (M && M.speed ? M.speed() : 1)) + '%'; }
  };
  function gridOf(p) {
    if (p.steps > 16) return null; prep(p);
    const row = (name, s) => name + ' ' + range(p.steps).map(i => (s.has(i) ? 'x' : '·')).join(' ');
    return [p.L.length ? row('drip', p.Ls) : '', p.R.length ? row('hum ', p.Rs) : ''];
  }
  function flash(l) { const el = l ? $('#padR') : $('#padL'); el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 90); if (FXL && set.fx) { FXL.press(el); FXL.dust.kick(0.2); } }

  /* ---------- engine: one transport shared by every mode ---------- */
  let M = null;
  const E = { on: false, c: 0, step: 0, nextT: 0, cy: null, cycles: new Map(), tg: [[], []], fx: [], timer: 0, ending: false, endT: 0, to: [], bus: null };
  const paceMul = () => (M && M.fixed ? 1 : 100 / set.pace) * ((M && M.slow) || 1);
  function run() {
    const ac = Snd.init();
    if (!ac) { ui.status('Sound is not available in this browser.'); return false; }
    halt();
    E.c = 0; E.step = 0; E.cy = null; E.cycles.clear(); E.tg = [[], []]; E.fx = []; E.ending = false;
    E.nextT = ac.currentTime + (M.lead || 0.3); E.bus = Snd.newBus(); E.on = true;
    feel.reset(); app.classList.add('playing'); keepAwake(true);
    E.timer = setInterval(sched, 25); sched();
    return true;
  }
  function halt() {
    if (E.on) { E.on = false; clearInterval(E.timer); Snd.killBus(); keepAwake(false); }
    app.classList.remove('playing');
    E.to.forEach(clearTimeout); E.to = [];
  }
  // Keep the screen lit while a pattern plays, so mic play on a table never dims and pauses. Browsers without it just carry on.
  let lock = null, awake = false, sleepT = 0;
  async function keepAwake(on) {
    clearTimeout(sleepT); awake = on;
    if (!on) { sleepT = setTimeout(() => { if (lock) { lock.release().catch(() => {}); lock = null; } }, 3000); return; }
    if (lock || !navigator.wakeLock) return;
    try {
      const w = await navigator.wakeLock.request('screen');
      if (lock || !awake) { w.release().catch(() => {}); return; }
      lock = w; w.addEventListener('release', () => { if (lock === w) lock = null; });
    } catch (e) {}
  }
  function later(fn, t) { const ac = Snd.ctx(); E.to.push(setTimeout(fn, Math.max(0, (t - ac.currentTime + lat()) * 1000))); }
  function sched() {
    if (!E.on) return;
    const ac = Snd.ctx(), m = M, ahead = ac.currentTime + (m.ahead || 0.12);
    while (E.on && !E.ending && E.nextT < ahead) {
      if (E.step === 0) {
        const p = m.pattern(E.c);
        if (!p) { E.ending = true; E.endT = E.nextT; break; }
        prep(p);
        const sd = p.sd * paceMul(), base = WIN[set.win] || 0.11;
        const cy = { c: E.c, p, sd, start: E.nextT, end: E.nextT + p.steps * sd, n: p.n, hit: 0, stray: 0, taps: 0,
          win: p.gap.map(g => Math.min(base, g * sd * 0.5)) };
        cy.scoring = m.scoring ? m.scoring(cy) : true;
        E.cycles.set(E.c, cy); E.cy = cy;
        if (m.onCycle) m.onCycle(cy);
        if (set.buzz && m.buzz !== false && navigator.vibrate) {
          E.to.push(setTimeout(() => { try { navigator.vibrate(25); } catch (e) {} }, Math.max(0, (E.nextT - ac.currentTime) * 1000)));
        }
      }
      const cy = E.cy, p = cy.p, i = E.step, t = E.nextT;
      for (const l of [0, 1]) {
        if ((l ? p.Rs : p.Ls).has(i)) {
          const gv = m.guide ? m.guide(cy, l, i) : 1;
          if (gv > 0) Snd.guide(l, t, gv, E.bus, p.kit, p.gv);
          E.tg[l].push({ t, c: cy.c, i, hit: false, miss: false });
        }
      }
      // Drum patterns skip the tick: its click on the beat sat right beside your snare's crack and sounded like a second hit.
      if (set.ticks && m.ticks !== false && !p.kit) Snd.play('tick', t, i === 0 ? 1 : 0.45, E.bus);
      if (m.onStep) m.onStep(cy, i, t);
      E.step++; E.nextT += cy.sd;
      if (E.step >= p.steps) { E.step = 0; E.c++; }
    }
  }
  function cycleAt(tt) {
    let f = null;
    for (const cy of E.cycles.values()) { if (tt >= cy.start && tt < cy.end) return cy; if (cy.start <= tt) f = cy; }
    return f;
  }
  function nearest(l, tt) {
    let best = null, bd = 9;
    for (const x of E.tg[l]) { if (x.hit || x.miss) continue; const d = tt - x.t; if (Math.abs(d) < Math.abs(bd)) { bd = d; best = x; } }
    return best ? { x: best, d: bd } : null;
  }
  // How tight you are: every scored hit since Begin, as seconds early (minus) or late (plus), for each thumb.
  const feel = {
    h: [],
    reset() { this.h = []; this.strip(); },
    add(l, d) { this.h.push([l, d]); if (this.h.length > 600) this.h.shift(); this.strip(); },
    sums() {
      const of = a => (a.length ? { n: a.length, mean: Math.round(a.reduce((x, y) => x + y[1], 0) / a.length * 1000), off: Math.round(a.reduce((x, y) => x + Math.abs(y[1]), 0) / a.length * 1000) } : null);
      return this.h.length < 6 ? null : { all: of(this.h), L: of(this.h.filter(x => !x[0])), R: of(this.h.filter(x => x[0])) };
    },
    word: off => (off <= 25 ? 'Locked in' : off <= 45 ? 'Tight' : off <= 80 ? 'Loose' : 'Very loose'),
    lean: m => (Math.abs(m) < 12 ? 'centred on the beat' : m < 0 ? 'rushing by ' + -m + ' ms' : 'dragging by ' + m + ' ms'),
    short() { const s = this.sums(); return s ? ' ' + this.word(s.all.off) + ': ' + s.all.off + ' ms off on average, ' + this.lean(s.all.mean) + '.' : ''; },
    text() {
      const s = this.sums(); if (!s) return '';
      let t = this.short().trim();
      const both = s.L && s.R && s.L.n >= 4 && s.R.n >= 4;
      // Thumbs pulling opposite ways cancel out in the average, so name each one instead.
      if (both && Math.abs(s.L.mean - s.R.mean) >= 25) t = this.word(s.all.off) + ': ' + s.all.off + ' ms off on average. Left thumb ' + this.lean(s.L.mean) + ', right thumb ' + this.lean(s.R.mean) + '.';
      if (both) {
        const k = s.L.off - s.R.off;
        t += Math.abs(k) < 10 ? ' Your thumbs match.' : k > 0 ? ' Your left thumb drifts more (' + s.L.off + ' ms, right ' + s.R.off + ' ms).' : ' Your right thumb drifts more (' + s.R.off + ' ms, left ' + s.L.off + ' ms).';
      }
      if (!micOn() && Math.abs(s.all.mean) >= 50 && Math.abs(s.all.mean) > s.all.off * 0.85) t += ' A lean that steady is often the phone, not you. Try Calibrate in Tune.';
      return t;
    },
    // A small strip in the dial: the middle is the beat, left is early, right is late.
    strip() {
      const c = $('#feel'), on = this.h.length > 0 && M !== Quiet && M !== Leak;
      c.hidden = !on; if (!on) return;
      const { w, h, d } = fit(c), x = c.getContext('2d'); if (!w) return;
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
      x.fillStyle = 'rgba(233,223,199,.22)'; x.fillRect(0, h / 2 - 0.5, w, 1); x.fillStyle = 'rgba(233,223,199,.75)'; x.fillRect(w / 2 - 0.5, 0, 1, h);
      const a = this.h.slice(-12);
      a.forEach(([l, v], k) => { x.fillStyle = rgba(COL[l], (k + 1) / a.length); x.fillRect(w / 2 + Math.max(-1, Math.min(1, v / 0.15)) * (w / 2 - 2) - 1, l ? h / 2 : 1, 2, h / 2 - 1); });
    },
    // The bigger picture on the results card: a row for each thumb.
    chart(c) {
      const { w, h, d } = fit(c), x = c.getContext('2d'); if (!w) return;
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
      const rows = [0, 1].filter(l => this.h.some(y => y[0] === l)), rh = (h - 18) / rows.length, X = v => w / 2 + Math.max(-1, Math.min(1, v / 0.2)) * (w / 2 - 6);
      x.fillStyle = 'rgba(232,163,61,.10)'; x.fillRect(X(-0.025), 0, X(0.025) - X(-0.025), h - 18);
      x.fillStyle = 'rgba(233,223,199,.6)'; x.fillRect(w / 2 - 0.5, 0, 1, h - 18);
      rows.forEach((l, k) => {
        const y = k * rh, mine = this.h.filter(q => q[0] === l), a = Math.max(0.14, Math.min(0.7, 9 / mine.length));
        x.fillStyle = rgba(COL[l], a); mine.forEach(q => x.fillRect(X(q[1]) - 1, y + 4, 2, rh - 8));
        const m = X(mine.reduce((p, q) => p + q[1], 0) / mine.length);
        x.fillStyle = rgba(COL[l], 1); x.beginPath(); x.moveTo(m - 5, y); x.lineTo(m + 5, y); x.lineTo(m, y + 7); x.closePath(); x.fill();
      });
      x.fillStyle = '#91866f'; x.font = '12px "IBM Plex Mono",monospace'; x.textBaseline = 'bottom';
      x.textAlign = 'left'; x.fillText('early', 0, h); x.textAlign = 'center'; x.fillText('on the beat', w / 2, h); x.textAlign = 'right'; x.fillText('late', w, h);
    }
  };
  // A knock from the mic has no thumb. Give it to whichever layer has a beat closest to it, or to both when they share one.
  function lanesFor(tt) {
    if (M.rightOff && M.rightOff()) return [0];
    if (M.leftOff && M.leftOff()) return [1];
    const a = nearest(0, tt), b = nearest(1, tt);
    if (!a || !b) return [b && !a ? 1 : 0];
    if (Math.abs(a.x.t - b.x.t) < 0.004) return [0, 1];
    return Math.abs(a.d) <= Math.abs(b.d) ? [0] : [1];
  }
  function judgeTap(l, tt, now) {
    const n = nearest(l, tt), cy = n ? E.cycles.get(n.x.c) : null;
    if (n && cy && Math.abs(n.d) <= cy.win[l]) {
      n.x.hit = true; cy.hit++; cy.taps++;
      if (cy.scoring) feel.add(l, n.d);
      E.fx.push({ k: Math.abs(n.d) < 0.04 ? 'tight' : 'hit', l, i: n.x.i, t0: now });
      if (M.onHit) M.onHit(cy, l, n.d);
    } else {
      const c2 = cycleAt(tt);
      E.fx.push({ k: 'stray', l, fr: c2 ? (((tt - c2.start) / (c2.end - c2.start)) % 1 + 1) % 1 : 0, t0: now });
      if (c2) { c2.stray++; c2.taps++; }
      if (M.onStray) M.onStray(c2, l);
    }
  }
  // o.at: when the tap really happened, on the audio clock (the mic knows this); o.silent: the table already made the sound.
  function tap(l, o) {
    o = o || {};
    const ac = Snd.init(); if (!ac || !M) return;
    if (l === 1 && M.rightOff && M.rightOff()) { if (o.at == null) return; l = 0; }
    if (l === 0 && M.leftOff && M.leftOff()) { if (o.at == null) return; l = 1; }
    const tt = o.at != null ? o.at : ac.currentTime - lat(), now = performance.now();
    const ls = l == null ? (E.on ? lanesFor(tt) : [0]) : [l];
    for (const k of ls) {
      flash(k);
      if (!o.silent) { if (M.voice) M.voice(k, ac.currentTime); else Snd.pad(k ? set.rv : set.lv, ac.currentTime, 0.9, E.cy ? E.cy.c : 0); }
    }
    if (!E.on || (M.tappable && !M.tappable())) return;
    for (const k of ls) judgeTap(k, tt, now);
  }

  /* ---------- drawing ---------- */
  const COL = [[232, 163, 61], [233, 223, 199]], RED = [207, 74, 62];
  const rgba = (c, a) => 'rgba(' + c.join(',') + ',' + Math.max(0, a).toFixed(3) + ')';
  function fit(c) {
    const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return { w: r.width, h: r.height, d };
  }
  // Lit glass beads, drawn once per colour and size and then stamped. Light comes from the top left.
  const beadCache = new Map();
  function bead(c, r, lit, d) {
    const key = c.join() + r + lit + d;
    let s = beadCache.get(key); if (s) return s;
    const pad = r * (lit ? 2.6 : 0.9), size = Math.ceil((r + pad) * 2 * d);
    s = document.createElement('canvas'); s.width = s.height = size;
    const x = s.getContext('2d'), m = size / 2; x.scale(d, d);
    const o = m / d, hx = o - r * 0.38, hy = o - r * 0.42;
    if (lit) { const halo = x.createRadialGradient(o, o, r * 0.6, o, o, r + pad); halo.addColorStop(0, rgba(c, 0.45)); halo.addColorStop(1, rgba(c, 0)); x.fillStyle = halo; x.beginPath(); x.arc(o, o, r + pad, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.ellipse(o + r * 0.18, o + r * 0.42, r * 1.02, r * 0.86, 0, 0, 7); x.fill();
    const g = x.createRadialGradient(hx, hy, r * 0.05, o, o, r);
    if (lit) { g.addColorStop(0, '#fff8e8'); g.addColorStop(0.35, rgba(c, 1)); g.addColorStop(1, rgba(c.map(v => v * 0.55), 1)); }
    else { g.addColorStop(0, rgba(c, 0.32)); g.addColorStop(0.45, '#1c1510'); g.addColorStop(1, '#070504'); }
    x.fillStyle = g; x.beginPath(); x.arc(o, o, r, 0, 7); x.fill();
    x.strokeStyle = rgba(c, lit ? 1 : 0.85); x.lineWidth = 1.5; x.stroke();
    x.fillStyle = lit ? 'rgba(255,255,255,.85)' : 'rgba(255,244,220,.5)';
    x.beginPath(); x.ellipse(hx, hy, r * 0.3, r * 0.2, -0.6, 0, 7); x.fill();
    beadCache.set(key, s); if (beadCache.size > 40) beadCache.delete(beadCache.keys().next().value);
    return s;
  }
  function stamp(x, s, a, b, d, k) { const z = (s.width / d) * (k || 1); x.drawImage(s, a - z / 2, b - z / 2, z, z); }
  // The recessed dial face and its bezel change only when the canvas does, so they are cached too.
  let faceC = null, faceK = '';
  function face(w, h, d, cx, cy, R) {
    const key = w + 'x' + h + 'x' + d;
    if (faceK === key) return faceC;
    faceK = key; faceC = faceC || document.createElement('canvas');
    faceC.width = Math.round(w * d); faceC.height = Math.round(h * d);
    const x = faceC.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
    const well = x.createRadialGradient(cx, cy - R * 0.35, R * 0.1, cx, cy, R + 6);
    well.addColorStop(0, 'rgba(42,31,20,.55)'); well.addColorStop(0.75, 'rgba(16,12,8,.5)'); well.addColorStop(1, 'rgba(0,0,0,.65)');
    x.fillStyle = well; x.beginPath(); x.arc(cx, cy, R + 6, 0, 7); x.fill();
    const rim = x.createLinearGradient(0, cy - R, 0, cy + R);
    rim.addColorStop(0, 'rgba(240,222,190,.30)'); rim.addColorStop(0.5, 'rgba(120,96,66,.16)'); rim.addColorStop(1, 'rgba(0,0,0,.7)');
    x.strokeStyle = rim; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, R + 8, 0, 7); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, R + 5.5, 0, 7); x.stroke();
    return faceC;
  }
  // Sparks thrown off a hit. Seeded from the hit's start time, so no particle state is kept.
  function sparks(x, a, b, c, k, seed, n, reach) {
    const e = 1 - (1 - k) * (1 - k);
    for (let j = 0; j < n; j++) {
      const r1 = Math.sin(seed * 12.9898 + j * 78.233) * 43758.5453, rnd = r1 - Math.floor(r1);
      const ang = (j / n) * Math.PI * 2 + rnd * 0.9, dist = reach * e * (0.55 + rnd * 0.6);
      x.fillStyle = rgba(c, (1 - k) * 0.95);
      x.fillRect(a + Math.cos(ang) * dist - 1, b + Math.sin(ang) * dist - 1 + k * k * 10, 2, 2);
    }
  }
  const FX = { shake: 0, glow: 0 };
  function drawDial(x, w, h, d, p, fr, cd, o) {
    o = o || {};
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    if (!p || w < 10) return; prep(p);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 14, both = p.R.length > 0, rad = [R * 0.84, R * 0.58], dr = p.steps > 30 ? 4.5 : 6, TAU = Math.PI * 2;
    if (R < 12) return;
    if (FX.shake > 0 && o.now) { const s = FX.shake * 2.5; x.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    x.drawImage(face(w, h, d, cx, cy, R), 0, 0, w, h);
    const pt = (f, r) => [cx + Math.cos(-Math.PI / 2 + f * TAU) * r, cy + Math.sin(-Math.PI / 2 + f * TAU) * r];
    const cur = fr >= 0 ? Math.floor(fr * p.steps + 1e-6) : -1;
    // Beat one lights the bezel, so the cycle can be felt as well as seen.
    if (fr >= 0) { const k = 1 - (fr * cd) / 0.35; if (k > 0) { x.strokeStyle = rgba(COL[0], 0.5 * k * k); x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, R + 8, 0, 7); x.stroke(); } }
    // Engraved pulse notches: a dark pit with a lit lower lip.
    const nr = p.steps > 32 ? 1.4 : 2;
    for (let i = 0; i < p.steps; i++) {
      const [a, b] = pt(i / p.steps, R);
      x.fillStyle = 'rgba(0,0,0,.7)'; x.beginPath(); x.arc(a, b - 0.6, nr + 0.5, 0, 7); x.fill();
      x.fillStyle = i === cur ? rgba(COL[1], 0.95) : rgba(COL[1], 0.24); x.beginPath(); x.arc(a, b + 0.4, nr, 0, 7); x.fill();
    }
    x.lineWidth = 1;
    for (let l = 0; l < (both ? 2 : 1); l++) {
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.arc(cx, cy - 0.8, rad[l], 0, 7); x.stroke();
      x.strokeStyle = rgba(COL[1], 0.08); x.beginPath(); x.arc(cx, cy + 0.6, rad[l], 0, 7); x.stroke();
    }
    if (!o.hide) {
      [p.L, p.R].forEach((list, l) => {
        if (list.length < 2) return;
        x.beginPath();
        list.forEach((s, k) => { const [a, b] = pt(s / p.steps, rad[l]); if (k) x.lineTo(a, b); else x.moveTo(a, b); });
        x.closePath();
        x.strokeStyle = rgba(COL[l], 0.07); x.lineWidth = 5; x.stroke();
        x.strokeStyle = rgba(COL[l], l ? 0.32 : 0.42); x.lineWidth = 1.2; x.stroke();
      });
    }
    if (fr >= 0) {
      const ang = -Math.PI / 2 + fr * TAU, trail = 0.55;
      if (x.createConicGradient) {
        const cg = x.createConicGradient(ang - trail, cx, cy);
        cg.addColorStop(0, rgba(COL[1], 0)); cg.addColorStop(trail / TAU, rgba(COL[1], 0.11)); cg.addColorStop(trail / TAU + 0.001, rgba(COL[1], 0)); cg.addColorStop(1, rgba(COL[1], 0));
        x.fillStyle = cg; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R + 2, ang - trail, ang); x.closePath(); x.fill();
      }
      const [a, b] = pt(fr, 40), [c2, d2] = pt(fr, R + 8);
      x.strokeStyle = rgba(COL[1], 0.12); x.lineWidth = 4; x.beginPath(); x.moveTo(a, b); x.lineTo(c2, d2); x.stroke();
      x.strokeStyle = rgba(COL[1], 0.6); x.lineWidth = 1.25; x.stroke();
      x.fillStyle = rgba(COL[1], 0.9); x.beginPath(); x.arc(c2, d2, 2, 0, 7); x.fill();
    }
    if (!o.hide) {
      [p.L, p.R].forEach((list, l) => list.forEach(s => {
        const [a, b] = pt(s / p.steps, rad[l]);
        const since = fr < 0 ? 9 : ((fr - s / p.steps + 1) % 1) * cd, lit = since < 0.18;
        stamp(x, bead(COL[l], dr, false, d), a, b, d);
        if (lit) {
          const k = since / 0.18; x.globalAlpha = 1 - k * k;
          stamp(x, bead(COL[l], dr, true, d), a, b, d, 1 + 0.35 * (1 - k));
          x.globalAlpha = 1;
        }
      }));
    }
    if (o.fx) {
      for (const f of o.fx) {
        const k = (o.now - f.t0) / 600; if (k > 1) continue;
        const r = rad[f.l] || rad[0];
        if (f.k === 'stray') {
          const [a, b] = pt(f.fr, r), c = o.soft ? COL[1] : RED;
          x.fillStyle = rgba(c, (1 - k) * (o.soft ? 0.5 : 1)); x.beginPath(); x.arc(a, b, 3.5, 0, 7); x.fill();
          if (!o.soft) for (let j = 0; j < 4; j++) { x.fillRect(a + (Math.random() - 0.5) * 18, b + (Math.random() - 0.5) * 18, 2, 1); }
          continue;
        }
        if (f.i == null || f.i >= p.steps) continue;
        const [a, b] = pt(f.i / p.steps, r);
        x.lineWidth = f.k === 'tight' ? 2 : 1.4;
        x.strokeStyle = f.k === 'miss' ? rgba(RED, 1 - k) : rgba(COL[f.l], 1 - k);
        x.beginPath(); x.arc(a, b, dr + 3 + k * (f.k === 'miss' ? 6 : 16), 0, 7); x.stroke();
        if (f.k !== 'miss') sparks(x, a, b, COL[f.l], k, f.t0, f.k === 'tight' ? 12 : 7, f.k === 'tight' ? 30 : 20);
      }
    }
  }
  function dropPath(x, cx, y, r) {
    x.beginPath(); x.moveTo(cx, y - r * 1.9);
    x.bezierCurveTo(cx + r * 0.9, y - r * 0.9, cx + r, y - r * 0.2, cx + r, y);
    x.arc(cx, y, r, 0, Math.PI);
    x.bezierCurveTo(cx - r, y - r * 0.2, cx - r * 0.9, y - r * 0.9, cx, y - r * 1.9);
    x.closePath();
  }
  function drawLanes(x, w, h, d, tt, now) {
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    const lead = 1.7, top = h * 0.19, hitY = h - 12, span = hitY - top;
    const depthAt = dt => 1 - dt / lead;
    const widthAt = depth => w * (0.35 + 0.65 * depth);
    const laneX = (lane, depth) => w / 2 + (lane ? 1 : -1) * widthAt(depth) / 4;
    const line = (left, right, y, color, weight) => {
      x.strokeStyle = color; x.lineWidth = weight;
      x.beginPath(); x.moveTo(left, y); x.lineTo(right, y); x.stroke();
    };
    // Cover the printed lanes completely. Every visible note comes from the chart.
    const surface = x.createLinearGradient(0, top, 0, h);
    surface.addColorStop(0, '#17130f'); surface.addColorStop(1, '#241d17');
    x.fillStyle = surface; x.strokeStyle = '#927348'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(w * 0.325, top); x.lineTo(w * 0.675, top);
    x.lineTo(w * 1.025, h); x.lineTo(-w * 0.025, h); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = '#58432f'; x.beginPath(); x.moveTo(w / 2, top); x.lineTo(w / 2, h); x.stroke();
    line(0, w, hitY, '#f1d8a3', 2);
    for (let lane = 0; lane < 2; lane++) {
      x.strokeStyle = rgba(COL[lane], 0.65); x.lineWidth = 1.5;
      x.beginPath(); x.ellipse(laneX(lane, 1), hitY, 17, 6, 0, 0, Math.PI * 2); x.stroke();
    }
    const note = (lane, depth, missed) => {
      const scale = 0.48 + 0.52 * depth;
      x.save(); x.translate(laneX(lane, depth), top + depth * span); x.scale(scale, scale);
      drawNote(x, lane, 0, 0, missed ? 0.4 : 1, w / 2, missed);
      x.restore();
    };
    const cy = tt == null ? null : cycleAt(tt);
    let heat = 0;
    if (cy && tt >= cy.start && tt < cy.end) {
      const pulse = (tt - cy.start) / cy.sd;
      const step = Math.floor(pulse);
      if (U.accentAt(cy.p, step)) heat = Math.max(0, 1 - (pulse - step) * cy.sd / 0.18);
    }
    $('#stage').style.setProperty('--heat', heat.toFixed(2));
    if (tt == null) {
      const p = M.preview();
      [p.L, p.R].forEach((list, lane) => list.forEach(step => note(lane, 0.84 - step / p.steps * 0.78, false)));
      return;
    }
    for (const cy of E.cycles.values()) {
      for (let i = 1; i < cy.p.steps; i++) {
        const dp = depthAt(cy.start + i * cy.sd - tt);
        if (dp > 0 && dp < 1) line((w - widthAt(dp)) / 2 + 6, (w + widthAt(dp)) / 2 - 6, top + dp * span, 'rgba(146,115,72,' + (0.05 + 0.13 * dp).toFixed(3) + ')', 1);
      }
      const depth = depthAt(cy.start - tt);
      if (depth > 0 && depth < 1) line((w - widthAt(depth)) / 2, (w + widthAt(depth)) / 2, top + depth * span, '#584733', 1);
    }
    for (let lane = 0; lane < 2; lane++) {
      for (const target of E.tg[lane]) {
        const dt = target.t - tt;
        if (!target.hit && dt <= lead && dt >= -0.35) note(lane, depthAt(dt), target.miss);
      }
    }
    for (const f of E.fx) {
      const k = (now - f.t0) / 500; if (k > 1) continue;
      const cxL = laneX(f.l, 1);
      if (f.k === 'stray') { x.fillStyle = rgba(RED, 1 - k); x.beginPath(); x.arc(cxL + (f.l ? -1 : 1) * 22, hitY, 3, 0, 7); x.fill(); continue; }
      x.strokeStyle = f.k === 'miss' ? rgba(RED, 1 - k) : rgba(COL[f.l], 1 - k); x.lineWidth = f.k === 'tight' ? 2.5 : 1.5;
      x.beginPath(); x.arc(cxL, hitY, 14 + k * 26, 0, 7); x.stroke();
      if (f.k === 'tight') { x.beginPath(); x.arc(cxL, hitY, 8 + k * 14, 0, 7); x.stroke(); }
      if (f.k !== 'miss') sparks(x, cxL, hitY - 4, COL[f.l], k, f.t0, f.k === 'tight' ? 14 : 8, f.k === 'tight' ? 44 : 28);
    }
  }
  function drawNote(x, l, cxL, y, a, lw, missed) {
    const c = missed ? RED : COL[l], dk = c.map(v => v * 0.45);
    // Contact shadow on the board, then a halo, then the lit body with a specular glint.
    x.fillStyle = 'rgba(0,0,0,' + (0.45 * a).toFixed(3) + ')'; x.beginPath(); x.ellipse(cxL + 3, y + 9, l ? Math.min(34, lw * 0.21) : 10, 3.5, 0, 0, 7); x.fill();
    x.fillStyle = rgba(c, 0.16 * a); x.beginPath(); x.arc(cxL, y - (l ? 0 : 4), 20, 0, 7); x.fill();
    if (!l) {
      const g = x.createRadialGradient(cxL - 3, y - 5, 1, cxL, y, 12);
      g.addColorStop(0, rgba([255, 246, 226], a)); g.addColorStop(0.4, rgba(c, a)); g.addColorStop(1, rgba(dk, a));
      x.fillStyle = g; dropPath(x, cxL, y, 9); x.fill();
      x.fillStyle = rgba([255, 250, 240], 0.75 * a); x.beginPath(); x.ellipse(cxL - 3.5, y - 3, 2, 3.2, -0.4, 0, 7); x.fill();
    } else {
      const bw = Math.min(70, lw * 0.42), L = cxL - bw / 2;
      const g = x.createLinearGradient(0, y - 5, 0, y + 5);
      g.addColorStop(0, rgba([255, 250, 238], a)); g.addColorStop(0.35, rgba(c, a)); g.addColorStop(1, rgba(dk, a));
      x.fillStyle = g; x.beginPath(); x.moveTo(L + 5, y - 5); x.arcTo(L + bw, y - 5, L + bw, y + 5, 5); x.arcTo(L + bw, y + 5, L, y + 5, 5); x.arcTo(L, y + 5, L, y - 5, 5); x.arcTo(L, y - 5, L + bw, y - 5, 5); x.closePath(); x.fill();
      x.fillStyle = rgba([255, 255, 255], 0.5 * a); x.fillRect(L + 6, y - 3.5, bw * 0.45, 1.2);
    }
  }

  /* ---------- modes ---------- */
  const Logs = {
    id: 'logs', title: 'Logs', ctxLabel: 'All logs',
    enter() { this.load(Math.min(D.LOGS.length - 1, store.get('cur', 0))); },
    load(i) {
      halt(); this.unhush(); this.i = i; const r = D.LOGS[i]; this.r = r; this.p = prep(r.p);
      this.streak = 0; this.noise = 0; this.need = this.needFor();
      ui.log('Log ' + pad2(i + 1), r.t, r.lines, r.math, gridOf(this.p)); ui.centre(this.p.q, '', '');
      ui.status('Press Begin. Listen first, then copy it.'); store.set('cur', i); this.ui();
    },
    learn() { return { p: this.p, name: this.r.t, back: 'Back to the log' }; },
    needFor() { return this.p.steps * this.p.sd * paceMul() > 4 ? 2 : 3; },
    rightOff() { return !this.p.R.length; },
    preview() { return this.p; },
    pattern() { return this.p; },
    scoring(cy) { return cy.c >= this.listen; },
    guide(cy) {
      if (cy.c < this.listen) return 1;
      let s = this.streak; const pv = E.cycles.get(cy.c - 1);
      if (pv && pv.scoring && pv.hit === pv.n && !pv.stray) s++;
      return s >= this.need - 1 ? 0 : 1;
    },
    go() {
      if (E.on) { halt(); this.ui(); ui.status('Stopped.' + feel.short()); return; }
      this.rough = 0; this.unhush(); this.need = this.needFor();
      this.listen = this.p.steps * this.p.sd * paceMul() < 2.5 ? 2 : 1; this.streak = 0; this.noise = 0;
      if (run()) ui.status('Listen' + (this.listen > 1 ? ' for two cycles' : '') + ', then join in.');
      this.ui();
    },
    judge(cy) {
      if (!cy.scoring) { if (cy.c === this.listen - 1) ui.status(this.p.R.length ? 'Join in. Left thumb drip, right thumb hum.' : 'Join in with your left thumb.'); return; }
      const miss = cy.n - cy.hit, clean = !miss && !cy.stray;
      this.streak = clean ? this.streak + 1 : 0; this.rough = clean ? 0 : (this.rough || 0) + 1;
      if (this.streak >= this.need) { this.finish(); return; }
      const why = (miss ? 'Missed ' + miss : 'Every beat caught') + (cy.stray ? ', ' + cy.stray + ' stray tap' + (cy.stray > 1 ? 's' : '') : '');
      ui.status(clean ? (this.streak >= this.need - 1 ? 'Clean. The house goes quiet. Keep it alive.' : 'Clean cycle. ' + this.streak + ' of ' + this.need + '.') : why + '. ' + (this.rough >= 3 && this.p.R.length ? 'Learn it, above, builds this up one thumb at a time.' : 'The house plays again.'));
      this.ui();
    },
    onHit(cy, l, bd) { if (cy.scoring) ui.centre(null, null, fbText(bd)); },
    onStray(cy) { if (cy && cy.scoring) { this.noise++; if (this.noise >= 5) this.hush(); } },
    frame(dt) { this.noise = Math.max(0, this.noise - dt * 1.1); ui.noise(this.noise / 5); },
    hush() {
      halt(); this.quiet = true; this.streak = 0; this.noise = 0; app.classList.add('hush');
      ui.status("Too much noise. They've gone quiet."); this.ui();
      this.qt = setTimeout(() => { this.quiet = false; app.classList.remove('hush'); this.go(); ui.status('They are back. Listen, then join in gently.'); }, 3800);
    },
    unhush() { clearTimeout(this.qt); this.quiet = false; app.classList.remove('hush'); },
    finish() {
      halt(); if (!done.has(this.i)) earn('bonus', 6); done.add(this.i); store.set('done', [...done]); this.streak = this.need; this.ui(); ui.status('Transcribed.');
      const last = this.i >= D.LOGS.length - 1;
      results({ art: 'logs/log-' + pad2(this.i + 1), title: 'Log ' + pad2(this.i + 1) + ' transcribed', text: this.r.out, feel: true,
        stats: [[done.size + ' / ' + D.LOGS.length, 'logs transcribed']],
        a: { label: 'Again', fn: () => this.go() },
        b: last ? { label: 'Try Leak', fn: () => goScreen('leak') } : { label: 'Next log', fn: () => this.load(this.i + 1) } });
    },
    ui() {
      ui.go(E.on ? 'Stop' : 'Begin', E.on); ui.centre(null, ui.pips(this.need, this.streak));
      ui.glow(this.quiet ? 0 : !E.on && done.has(this.i) ? 1 : this.streak / this.need);
      $('#padR').disabled = !this.p.R.length;
    },
    menu() { renderLogs(); openSheet('#sLogs'); },
    leave() { this.unhush(); }
  };

  const Leak = {
    id: 'leak', title: 'Leak', ctxLabel: 'Tracks', view: 'lanes', ahead: 2.4, lead: 2.1,
    enter() { this.load(Math.min(D.TRACKS.length - 1, store.get('track', 0))); },
    load(k) {
      halt(); this.k = k; const tr = D.TRACKS[k]; this.tr = tr; this.seq = [];
      tr.sections.forEach((s, si) => { prep(s.p); for (let r = 0; r < s.cycles; r++) this.seq.push(si); });
      const b = best['leak' + k];
      ui.log(tr.level, tr.name, tr.desc, b ? 'Best: ' + b.grade + ', ' + b.acc + '% accuracy.' : 'Not played yet.', null);
      this.reset(); ui.status('Drops fall onto the skirting board. Tap as each one lands.'); store.set('track', k); this.ui();
    },
    reset() { this.score = 0; this.combo = 0; this.max = 0; this.perf = 0; this.good = 0; this.miss = 0; this.stray = 0; this.trust = 70; this.si = -1; },
    preview() { return this.tr.sections[0].p; },
    pattern(c) { const si = this.seq[c]; return si == null ? null : this.tr.sections[si].p; },
    scoring() { return true; },
    // In drum patterns your thumbs are the kick and snare. A guide hit in the same sound would flam with your tap
    // and sound like a double hit, so the drops on screen do the guiding instead.
    guide(cy) { return cy.p.kit ? 0 : 0.3; },
    onCycle(cy) {
      cy.si = this.seq[cy.c];
      if (cy.si !== this.si) { this.si = cy.si; const s = this.tr.sections[cy.si]; later(() => ui.status(s.say), cy.start); }
      // Build up through the last cycle of each section, and drop into the next.
      const nx = this.seq[cy.c + 1], pv = this.seq[cy.c - 1];
      cy.build = nx != null && nx !== cy.si && this.tr.sections[nx].band.length > 0;
      cy.drop = cy.c > 0 && pv !== cy.si && this.tr.sections[cy.si].band.length > 0;
      // A long rise over the last few cycles of a section (up to four, at most half the section), into a big breakthrough.
      let rem = 0; while (this.seq[cy.c + rem + 1] === cy.si) rem++;
      const after = this.seq[cy.c + rem + 1], span = Math.min(4, Math.floor(this.tr.sections[cy.si].cycles / 2));
      if (after != null && this.tr.sections[after].band.length > 0 && span >= 2 && rem < span) { cy.rise0 = (span - 1 - rem) / span; cy.rise1 = (span - rem) / span; }
      if (cy.drop) { const ps = this.tr.sections[pv]; cy.big = !!ps && Math.floor(ps.cycles / 2) >= 2 && ps.band.length > 0; }
      // The band heats up with your combo: more hats, a brighter filter, harder drums.
      cy.heat = Math.min(1, this.combo / 24);
    },
    onStep(cy, i, t) { Snd.bandStep(this.tr.sections[cy.si].band, cy, i, t, E.bus); },
    go() {
      if (E.on) { halt(); ui.status('Stopped.'); this.ui(); return; }
      this.reset(); if (run()) ui.status('Get ready. Drops incoming.'); this.ui();
    },
    onHit(cy, l, bd) {
      const pf = Math.abs(bd) <= 0.075; if (pf) this.perf++; else this.good++;
      this.combo++; this.max = Math.max(this.max, this.combo);
      this.score += (pf ? 100 : 60) * (1 + Math.min(3, Math.floor(this.combo / 10)));
      this.trust = Math.min(100, this.trust + 3); ui.centre(null, null, pf ? 'Perfect' : 'Good'); stamp(pf ? 'perfect' : 'good'); this.ui();
    },
    onMiss() { this.miss++; this.combo = 0; this.trust -= 4; ui.centre(null, null, 'Miss'); stamp('miss'); this.check(); this.ui(); },
    onStray() { this.stray++; this.combo = 0; this.trust -= 2; this.check(); this.ui(); },
    check() { if (this.trust <= 0 && E.on) { halt(); this.trust = 0; this.ui(); ui.status("Too many misses. They've gone quiet."); this.results(true); } },
    onEnd() { this.ui(); this.results(false); },
    results(failed) {
      const all = this.perf + this.good + this.miss || 1, acc = Math.round(((this.perf + this.good * 0.7) / all) * 100);
      const grade = failed ? 'Gone quiet' : acc >= 95 ? 'Fluent' : acc >= 85 ? 'Clear' : acc >= 70 ? 'Muffled' : 'Static';
      const lines = { Fluent: 'Every drop read. They will be talking about this for weeks.', Clear: 'Clear enough to transcribe. A few drops lost to the carpet.', Muffled: 'They caught the gist through the wall.', Static: 'Mostly noise, but they heard you trying.' };
      if (!failed) { earn('bonus', { Fluent: 8, Clear: 5, Muffled: 3, Static: 1 }[grade]); const key = 'leak' + this.k, b = best[key]; if (!b || this.score > b.score) { best[key] = { score: this.score, acc, grade }; store.set('best', best); } }
      results({ title: failed ? 'They went quiet' : this.tr.name + ': ' + grade,
        text: failed ? 'The drops kept falling, but nobody was listening any more. Try a lower pace or a more generous timing window in Tune.' : lines[grade] + ' ' + pick(D.ENDS), feel: true,
        stats: [[this.score.toLocaleString('en'), 'score'], [acc + '%', 'accuracy'], [this.max, 'best combo'], [this.perf, 'perfect'], [this.good, 'good'], [this.miss, 'missed']],
        a: { label: 'Tracks', fn: () => this.menu() }, b: { label: 'Play again', fn: () => this.go() } });
    },
    ui() {
      ui.go(E.on ? 'Stop' : 'Begin', E.on); ui.centre(this.score.toLocaleString('en'), this.combo > 1 ? '×' + this.combo : '');
      ui.glow(this.trust / 100); ui.noise(0); $('#padR').disabled = false;
    },
    menu() { renderTracks(); openSheet('#sTracks'); }
  };

  const Eaves = {
    id: 'eaves', title: 'Eavesdrop', ctxLabel: 'New round', buzz: false, ticks: false,
    enter() { this.round(); },
    round() { this.qs = D.quiz(); this.k = 0; this.right = 0; this.ask(); },
    ask() {
      halt(); const q = this.qs[this.k]; this.q = q; prep(q.p); this.answered = false; this.cycles = 2;
      ui.log('Question ' + (this.k + 1) + ' of ' + this.qs.length, q.prompt, q.hint, null, null);
      ui.centre('?', this.k ? this.right + ' right so far' : '', '');
      renderAnswers(q); ui.status('Press Listen. It plays twice, through the wall.'); this.ui();
    },
    hideTargets() { return !this.answered; },
    tappable() { return false; },
    preview() { return this.q.p; },
    pattern(c) { return c < this.cycles ? this.q.p : null; },
    scoring() { return false; },
    guide() { return 1; },
    go() {
      if (this.answered) { halt(); if (this.k < this.qs.length - 1) { this.k++; this.ask(); } else this.results(); return; }
      if (E.on) { halt(); this.ui(); return; }
      Snd.init(); Snd.setWall(true); this.cycles = 2; if (run()) ui.status('Listening…'); this.ui();
    },
    onEnd() { this.ui(); if (!this.answered) ui.status('Choose an answer, or listen again.'); },
    answer(j) {
      if (this.answered || !this.q || j >= this.q.options.length) return;
      this.answered = true; const q = this.q, ok = j === q.ans; if (ok) { this.right++; earn('bonus', 1); }
      $$('#answers .ans').forEach((b, n) => { b.classList.toggle('ok', n === q.ans); b.classList.toggle('no', n === j && !ok); b.disabled = true; });
      ui.centre(q.p.q, this.right + ' of ' + (this.k + 1) + ' right', '');
      ui.status((ok ? 'Right. ' : 'Not quite: it was ' + q.options[q.ans] + '. ') + q.explain);
      halt(); Snd.init(); Snd.setWall(false); this.cycles = 1; run(); this.ui();
    },
    results() {
      halt(); const n = this.qs.length, b = store.get('eaves', 0); if (this.right > b) store.set('eaves', this.right);
      results({ title: this.right + ' of ' + n,
        text: this.right === n ? 'Every pattern named. You could pass for one of them.' : this.right >= n * 0.75 ? 'Sharp ears. The wall is getting thinner.' : this.right >= n / 2 ? 'Half the house makes sense now.' : 'Thick walls tonight. Try Quiet hours, then come back.',
        more: pick(D.ENDS),
        stats: [[this.right + ' / ' + n, 'this round'], [Math.max(b, this.right) + ' / ' + n, 'best']],
        a: { label: 'House', fn: () => goScreen('home') }, b: { label: 'New round', fn: () => this.round() } });
    },
    ui() {
      ui.go(this.answered ? (this.k < this.qs.length - 1 ? 'Next' : 'Results') : E.on ? 'Stop' : 'Listen', E.on && !this.answered);
      ui.glow(this.right / this.qs.length); ui.noise(0);
    },
    menu() { this.round(); },
    leave() { Snd.setWall(false); }
  };

  const pick = a => a[Math.floor(Math.random() * a.length)];
  // Night notes: a fresh one each time the house drifts, unseen ones first.
  const notesSeen = new Set(store.get('notes', []));
  function nightNote() {
    let pool = D.NOTES.map((_, i) => i).filter(i => !notesSeen.has(i));
    if (!pool.length) { notesSeen.clear(); pool = D.NOTES.map((_, i) => i); }
    const i = pick(pool); notesSeen.add(i); store.set('notes', [...notesSeen]); return D.NOTES[i];
  }
  function introFor(name) {
    const fit = D.INTROS.filter(r => r.only === name);
    return pick(fit.length && Math.random() < 0.5 ? fit : D.INTROS.filter(r => !r.only)).x;
  }
  const Quiet = {
    id: 'quiet', title: 'Quiet hours', ctxLabel: 'Hold', slow: 1.15,
    enter() { this.k = 0; this.hold = false; this.level = 0; this.cnt = 0; this.played = 0; this.show(); ui.status('No score and no fail. Press Begin and join in whenever you like.'); this.ui(); },
    show() { const d = D.DRIFT[this.k]; ui.log('Now playing', d.name, nightNote().x, d.math, gridOf(prep(d.p))); ui.centre(d.p.q); },
    preview() { return prep(D.DRIFT[this.k].p); },
    pattern(c) {
      if (c > 0) {
        const cur = prep(D.DRIFT[this.k].p), cd = cur.steps * cur.sd * paceMul();
        this.cnt++; this.played++;
        if (!this.hold && this.cnt >= Math.max(4, Math.round(18 / cd))) {
          this.cnt = 0; this.k = (this.k + 1) % D.DRIFT.length;
          const name = D.DRIFT[this.k].name;
          later(() => { this.show(); ui.status('The house drifts to ' + name.toLowerCase() + '.'); }, E.nextT);
        }
      }
      return prep(D.DRIFT[this.k].p);
    },
    scoring() { return true; },
    guide() { return 0.45; },
    onStep(cy, i, t) {
      const b = []; if (this.level >= 1) b.push('chimes'); if (this.level >= 3) b.push('pipes'); if (this.level >= 5) b.push('kettle');
      Snd.bandStep(b, cy, i, t, E.bus);
    },
    judge(cy) {
      const before = this.level;
      if (cy.n && cy.hit / cy.n >= 0.6) this.level = Math.min(6, this.level + 1);
      else if (!cy.taps) this.level = Math.max(0, this.level - 1);
      if (this.level > before) { const m = Snd.style === 'jungle' ? { 1: 'The cupboards start to rattle.', 3: 'The pipes growl in.', 5: 'The kettle starts to sing.' } : Snd.style === 'techno' ? { 1: 'Something hisses in the walls.', 3: 'The boiler starts to pound.', 5: 'The kettle starts to scream.' } : { 1: 'Wind chimes join you.', 3: 'The pipes join in.', 5: 'The kettle starts to sing.' }; if (m[this.level]) ui.status(m[this.level]); }
      else if (this.level < before && this.level === 0) ui.status('Just the house again.');
      this.ui();
    },
    go() {
      if (E.on) { halt(); if (this.played >= 8) store.set('quietLong', 1); ui.status(this.played >= 8 ? pick(D.ENDS) : 'Paused.'); this.ui(); return; }
      this.cnt = 0; this.played = 0; if (run()) ui.status(introFor(D.DRIFT[this.k].name)); this.ui();
    },
    ui() {
      ui.go(E.on ? 'Pause' : 'Begin', E.on); ui.centre(null, this.level ? ui.pips(6, this.level) : '', '');
      ui.glow(this.level / 6); ui.noise(0); ui.ctx(this.hold ? 'Drift' : 'Hold'); $('#padR').disabled = false;
    },
    menu() { this.hold = !this.hold; ui.status(this.hold ? 'Holding this pattern.' : 'Drifting again.'); this.ui(); }
  };

  // Loops: a loop station. Play one part with both thumbs; four clean cycles locks it, and it keeps playing on the beat
  // while you move to the next part. When every part is locked the house grooves, builds, and shifts: some parts slip
  // and must be locked again. Locked loops play the part on the grid, so phone and Bluetooth delay never smear them.
  const ORDER = ['drums', 'bass', 'keys', 'lead'];
  const PART = {
    drums: { name: 'Drums', L: 'Snare', R: 'Kick', tell: 'Right thumb kick, left thumb snare.' },
    bass: { name: 'Bass', L: 'Octave', R: 'Root', tell: 'Right thumb the low root, left thumb the octave pop. The notes follow the chords.' },
    keys: { name: 'Keys', L: 'Top', R: 'Chord', tell: 'Right thumb the whole chord, left thumb the top notes.' },
    lead: { name: 'Lead', L: 'High', R: 'Lead', tell: 'Each tap plays the next note of the tune. Right thumb the line, left thumb the answer.' }
  };
  const Loops = {
    id: 'loops', title: 'Loops', ctxLabel: 'Scene', ticks: false, need: 4, groove: 4,
    enter() { this.from = 0; this.reset(); },
    reset() {
      halt(); this.k = this.from; this.locked = new Set(); this.hits = 0; this.err = 0; this.cycles = 0; this.locks = 0;
      this.startScene(false); ui.status('Press Begin. Listen, then copy the drums.'); this.ui();
    },
    scene() { return D.LOOPS[this.k]; },
    pat(inst) {
      const sc = this.scene(), pt = sc.parts[inst], key = this.k + inst;
      this.pc = this.pc || {};
      if (!this.pc[key]) this.pc[key] = prep({ steps: sc.steps, L: pt.L, R: pt.R, sd: sc.sd, q: sc.q, kit: inst === 'drums' });
      return this.pc[key];
    },
    startScene(drop) {
      const sc = this.scene();
      [...this.locked].forEach(x => { if (!sc.keep.includes(x)) this.locked.delete(x); });
      this.phase = 'play'; this.part = ORDER.find(x => !this.locked.has(x)); this.fresh = true; this.streak = 0; this.gc = 0;
      this.dropNext = drop; this.show();
    },
    show() {
      const sc = this.scene(), P = PART[this.part], p = this.pat(this.part || 'drums');
      const rack = ORDER.map(x => (this.locked.has(x) ? '● ' : '○ ') + PART[x].name.toLowerCase()).join('   ');
      const row = (nm, s) => nm.padEnd(6) + range(p.steps).map(i => (s.has(i) ? 'x' : '·')).join(' ');
      ui.log('Scene ' + (this.k + 1) + ' of ' + D.LOOPS.length + ' · ' + sc.q, sc.name,
        this.phase === 'groove' ? 'Every part locked. The house plays it back to you. Jam on the lead if you like.' : sc.lines + ' ' + P.tell,
        rack, this.phase === 'groove' || p.steps > 16 ? null : [row(P.R.toLowerCase(), p.Rs), row(P.L.toLowerCase(), p.Ls)]);
      if (this.phase !== 'groove') { $('#padLs').textContent = P.L + ' · F'; $('#padRs').textContent = P.R + ' · J'; }
    },
    preview() { return this.pat(this.part || 'drums'); },
    pattern(c) {
      if (this.phase === 'groove') {
        if (this.gc >= this.groove) {
          if (this.k >= D.LOOPS.length - 1) return null;
          this.k++; this.startScene(true);
          const sc = this.scene(), slip = ORDER.filter(x => !this.locked.has(x)).map(x => PART[x].name.toLowerCase());
          later(() => { this.show(); ui.status(sc.name + '. ' + (slip.length === 4 ? 'Everything slipped.' : 'The ' + slip.join(' and ') + ' slipped.') + ' Listen, then lock the ' + PART[this.part].name.toLowerCase() + '.'); this.ui(); }, E.nextT);
        } else { this.gc++; return this.pat('lead'); }
      }
      if (this.fresh) { this.fresh = false; this.listenEnd = c + (this.locked.size ? 1 : 2); }
      return this.pat(this.part);
    },
    scoring(cy) {
      const sc = this.scene();
      cy.k = this.k; cy.part = this.phase === 'groove' ? null : this.part; cy.beats = sc.beats;
      cy.listen = cy.part && cy.c < this.listenEnd;
      cy.build = this.phase === 'groove' && this.gc === this.groove && this.k < D.LOOPS.length - 1;
      cy.drop = this.dropNext; this.dropNext = false;
      cy.lock = this.lockNext; this.lockNext = false;
      return !!cy.part && !cy.listen;
    },
    guide() { return 0; },
    tappable() { return this.phase !== 'groove'; },
    onStep(cy, i, t) {
      // A part locked part-way through a cycle you are still playing starts on the next downbeat, so it never doubles your taps.
      const parts = ORDER.filter(x => this.locked.has(x) && x !== cy.part).map(x => ({ inst: x, p: this.pat(x), nR: this.scene().parts[x].nR, nL: this.scene().parts[x].nL }));
      // While you listen, the part you are about to play sounds too, softer.
      if (cy.listen) parts.push({ inst: cy.part, p: cy.p, nR: this.scene().parts[cy.part].nR, nL: this.scene().parts[cy.part].nL, v: 0.55 });
      Snd.loopStep(parts, cy, i, t, E.bus);
    },
    // Your thumbs play the part you are on, with the note of the nearest target for keys and lead.
    voice(l, t) {
      const inst = this.phase === 'groove' ? 'lead' : this.part, ac = Snd.ctx(), tt = ac.currentTime - lat(), cy = cycleAt(tt);
      let k = 0, d = 0.25;
      if (cy) {
        const list = l ? cy.p.R : cy.p.L, n = cy.p.steps, at = ((tt - cy.start) / cy.sd + n) % n, sp = this.scene().parts[inst];
        let bj = 0, bd = 99;
        list.forEach((s, j) => { const dd = Math.min(Math.abs(s - at), n - Math.abs(s - at)); if (dd < bd) { bd = dd; bj = j; } });
        const notes = sp && (l ? sp.nR : sp.nL);
        if (notes) k = notes[bj % notes.length];
        if (list.length) d = ((list[(bj + 1) % list.length] - list[bj] + n) % n || n) * cy.sd;
      }
      Snd.loopTap(inst, l, t, k, d);
    },
    judge(cy) {
      if (cy.k !== this.k || cy.part !== this.part || this.phase !== 'play') return;
      if (cy.listen) { if (cy.c === this.listenEnd - 1) ui.status('Your turn. ' + PART[this.part].tell); return; }
      this.cycles++;
      const miss = cy.n - cy.hit, clean = !miss && cy.stray <= 1;
      this.streak = clean ? this.streak + 1 : 0;
      if (this.streak >= this.need) { this.lock(); return; }
      if (!cy.taps) { this.listenEnd = cy.c + 3; ui.status('Listen again, then join in.'); }
      else ui.status(clean ? 'Clean. ' + this.streak + ' of ' + this.need + '.' : (miss ? 'Missed ' + miss : 'Too many stray taps') + '. Go again.');
      this.ui();
    },
    onHit(cy, l, bd) { this.hits++; this.err += Math.abs(bd); ui.centre(null, null, fbText(bd)); },
    lock() {
      const was = PART[this.part].name; this.locked.add(this.part); this.locks++; earn('bonus', 2); this.lockNext = true; this.streak = 0;
      this.part = ORDER.find(x => !this.locked.has(x));
      if (!this.part) { this.phase = 'groove'; this.gc = 0; ui.status(was + ' locked. Every part is in. Listen to the house play.'); }
      else { this.fresh = true; ui.status(was + ' locked. Now the ' + PART[this.part].name.toLowerCase() + ': listen first.'); }
      this.show(); this.ui();
    },
    go() {
      if (E.on) { halt(); ui.status('Paused. Your locked loops are kept.' + feel.short()); this.ui(); return; }
      if (this.phase === 'play') this.fresh = true;
      if (run()) ui.status(this.phase === 'groove' ? 'The house plays.' : 'Listen, then copy the ' + PART[this.part].name.toLowerCase() + '.');
      this.ui();
    },
    onEnd() {
      const ms = this.hits ? Math.round((this.err / this.hits) * 1000) : 0;
      if (this.from === 0) store.set('loops', 1);
      results({ art: 'cards/loops', title: 'The whole house is playing', text: 'Every part locked, through four, seven and five. Somewhere behind the skirting board, someone is taking notes.', feel: true,
        stats: [[this.locks, 'parts locked'], [this.cycles, 'cycles played'], [ms + ' ms', 'average timing error']],
        a: { label: 'House', fn: () => goScreen('home') }, b: { label: 'Again', fn: () => { this.from = 0; this.reset(); } } });
      this.ui();
    },
    ui() {
      ui.go(E.on ? 'Pause' : 'Begin', E.on);
      ui.centre(this.phase === 'groove' ? 'Groove' : PART[this.part].name, this.phase === 'groove' ? ui.pips(4, 4) : ui.pips(this.need, this.streak));
      ui.glow(this.locked.size / 4); ui.noise(0); ui.ctx('Scene ' + (this.from + 1)); $('#padR').disabled = false;
    },
    // Jump to the next scene, to practise the seven or the five straight away.
    menu() { this.from = (this.from + 1) % D.LOOPS.length; this.reset(); ui.status('Starting from scene ' + (this.from + 1) + ': ' + this.scene().name + '. Press Begin.'); }
  };

  function fromBench() {
    const b = bench;
    if (b.mode === 'against') {
      const n = U.lcm(b.a, b.b), d = U.gcd(b.a, b.b), cd = Math.max(1.8, Math.max(b.a, b.b) * 0.3);
      return { steps: n, L: U.even(b.a, n), R: U.even(b.b, n), sd: cd / n, q: b.a + ' : ' + b.b, name: b.a + ' against ' + b.b,
        lines: 'Drip ' + b.a + ' times and hum ' + b.b + ' times in the same span.',
        math: 'LCM(' + b.a + ', ' + b.b + ') = ' + n + '. They meet every ' + n + ' pulses.' + (d > 1 ? ' They share a factor of ' + d + ', so it is really ' + b.a / d + ' against ' + b.b / d + ', ' + d + ' times over.' : '') };
    }
    const n = U.sum(b.g), s = U.starts(b.g), w = U.ways(n);
    return { steps: n, L: b.ev ? range(n) : s, R: b.ev ? s : [0], sd: 0.19, q: n + '/8', name: n + '/8, cut ' + (b.g.length > 6 ? 'into ' + b.g.length + ' groups' : b.g.join('+')),
      lines: b.ev ? 'Left: every pulse. Right: where each group starts.' : 'Left: where each group starts. Right: beat one.',
      math: n + ' = ' + b.g.join(' + ') + '. ' + w.toLocaleString('en') + ' way' + (w === 1 ? '' : 's') + ' to cut ' + n + ' into twos and threes.' };
  }
  const Bench = {
    id: 'bench', title: 'Workbench', ctxLabel: 'Edit',
    enter() { this.load(); },
    load() { halt(); this.p = prep(fromBench()); this.streak = 0; ui.log('Workbench', this.p.name, this.p.lines, this.p.math, gridOf(this.p)); ui.centre(this.p.q, '', ''); ui.status('Press Begin, or Edit to build something new.'); this.ui(); },
    learn() { return { p: this.p, name: this.p.name, back: 'Back to the bench' }; },
    preview() { return this.p; },
    pattern() { return this.p; },
    scoring() { return true; },
    guide() { return 1; },
    rightOff() { return !this.p.R.length; },
    onStep(cy, i, t) { if (bench.band) Snd.bandStep(['pipes', 'chimes', 'kettle'], cy, i, t, E.bus); },
    judge(cy) {
      const miss = cy.n - cy.hit, clean = !miss && !cy.stray; this.streak = clean ? this.streak + 1 : 0;
      ui.status(clean ? 'Clean. Streak ' + this.streak + '.' : (miss ? 'Missed ' + miss : 'Every beat caught') + (cy.stray ? ', ' + cy.stray + ' stray' : '') + '. Streak reset.');
      this.ui();
    },
    onHit(cy, l, bd) { ui.centre(null, null, fbText(bd)); },
    go() { if (E.on) { halt(); ui.status('Stopped.' + feel.short()); this.ui(); return; } this.streak = 0; if (run()) ui.status('Playing. Join in when ready.'); this.ui(); },
    ui() { ui.go(E.on ? 'Stop' : 'Begin', E.on); ui.centre(null, this.streak ? 'streak ' + this.streak : ''); ui.glow(Math.min(1, this.streak / 6)); ui.noise(0); $('#padR').disabled = !this.p.R.length; },
    menu() { renderBench(); openSheet('#sBench'); }
  };


  /* ---------- the house: rooms that open as the Quen come to trust you ---------- */
  const Room = {
    id: 'room', title: 'The house', ctxLabel: 'Rooms', ticks: false, need: 6,
    enter() { this.load(store.get('room', 'kitchen')); },
    load(id) {
      halt(); const r = D.ROOMS.find(x => x.id === id && house.isOpen(x)) || D.ROOMS[0];
      this.r = r; this.p = prep(Object.assign({}, r.p, { gv: r.gv })); this.streak = 0;
      ui.log('Room ' + (D.ROOMS.indexOf(r) + 1) + ' of ' + D.ROOMS.length, r.name, house.s.settled.includes(r.id) ? r.lines + ' ' + r.settled : r.lines, r.math, gridOf(this.p));
      ui.centre(this.p.q, '', '');
      ui.status(house.s.settled.includes(r.id) ? 'Settled. Play here whenever you like.' : 'Press Begin. Six clean cycles in a row settles the room.');
      store.set('room', r.id); this.ui();
      $('#padLs').textContent = Snd.names[r.gv[0]] || r.gv[0]; $('#padRs').textContent = Snd.names[r.gv[1]] || r.gv[1];
    },
    preview() { return this.p; },
    pattern() { return this.p; },
    rightOff() { return !this.p.R.length; },
    scoring(cy) { return cy.c >= this.listen; },
    guide(cy) { return cy.c < this.listen ? 1 : this.streak >= 3 ? 0 : 0.5; },
    learn() { return { p: this.p, name: this.r.name, back: 'Back to the room' }; },
    voice(l, t) { Snd.roomPad(this.r.gv[l], t, 0.9); },
    onStep(cy, i, t) { Snd.room(this.r.amb, cy, i, t, E.bus); },
    go() {
      if (E.on) { halt(); ui.status('Stopped.' + feel.short()); this.ui(); return; }
      this.streak = 0; this.listen = this.p.steps * this.p.sd * paceMul() < 2.5 ? 2 : 1;
      if (run()) ui.status('Listen to the room, then join in.'); this.ui();
    },
    judge(cy) {
      if (!cy.scoring) { if (cy.c === this.listen - 1) ui.status('Join in. Left thumb ' + (Snd.names[this.r.gv[0]] || 'left') + ', right thumb ' + (Snd.names[this.r.gv[1]] || 'right') + '.'); return; }
      const miss = cy.n - cy.hit, clean = !miss && !cy.stray;
      this.streak = clean ? this.streak + 1 : 0;
      if (this.streak >= this.need && !house.s.settled.includes(this.r.id)) { this.settle(); return; }
      ui.status(clean ? (this.streak === 3 ? 'Clean. The room goes quiet; carry it.' : 'Clean. ' + Math.min(this.streak, this.need) + ' of ' + this.need + '.') : (miss ? 'Missed ' + miss : 'Every beat caught') + (cy.stray ? ', ' + cy.stray + ' stray' : '') + '. Again.');
      this.ui();
    },
    onHit(cy, l, bd) { if (cy.scoring) ui.centre(null, null, fbText(bd)); },
    settle() {
      halt(); house.settle(this.r.id); earn('bonus', 5); this.ui();
      results({ title: this.r.name + ' is settled', text: this.r.settled, more: 'Trust ' + house.s.trust + '.', feel: true,
        stats: [[house.s.settled.length + ' / ' + D.ROOMS.length, 'rooms settled'], [house.s.opened.length + ' / ' + D.ROOMS.length, 'rooms open']],
        a: { label: 'The house', fn: () => this.menu() }, b: { label: 'Keep playing', fn: () => this.go() } });
    },
    ui() {
      ui.go(E.on ? 'Stop' : 'Begin', E.on); ui.centre(null, ui.pips(this.need, Math.min(this.need, this.streak)));
      ui.glow(house.s.settled.includes(this.r.id) ? 1 : this.streak / this.need); ui.noise(0); $('#padR').disabled = !this.p.R.length;
    },
    menu() { renderHouse(); openSheet('#sHouse'); }
  };
  const MOODS = [[0, 'Wary'], [30, 'Curious'], [80, 'Used to you'], [150, 'Warming'], [240, 'Trusting'], [350, 'Fond'], [480, 'Close'], [620, 'Family']];
  const mood = t => MOODS.filter(m => t >= m[0]).pop()[1];
  const ICON = {
    seed: '<svg viewBox="0 0 40 40"><path d="M20 7c7 6 8 15 0 26C12 22 13 13 20 7Z"/><path d="M20 12v18" class="b"/></svg>',
    scrap: '<svg viewBox="0 0 40 40"><path d="M7 9h26l-3 22H9Z" class="b"/><path d="M12 16h3M18 16h2M24 16h3M12 23h2M17 23h5M25 23h2"/></svg>',
    lore: '<svg viewBox="0 0 40 40"><path d="M6 30h28" class="b"/><path d="M9 24c3-5 5-5 7 0s4 5 7 0 4-5 7 0"/></svg>'
  };
  function renderHouse(open) {
    const s = house.s, nx = house.nextRoom(), nk = house.nextKeep();
    $('#hsMood').textContent = mood(s.trust) + ' · trust ' + s.trust;
    const lo = nx ? (D.ROOMS[D.ROOMS.indexOf(nx) - 1] || { at: 0 }).at : 0;
    $('#hsBar').style.width = (nx ? Math.max(0, Math.min(1, (s.trust - lo) / (nx.at - lo))) * 100 : 100) + '%';
    const left = house.todayLeft();
    $('#hsNext').textContent = (nx ? 'Next room at trust ' + nx.at + '. ' : 'Every room is open. ') +
      (s.shy ? 'They are shy after your time away, so trust comes back twice as fast for the next ' + s.shy + '. ' : '') +
      (left > 0 ? 'Clean cycles today can still earn ' + left + '.' : 'That is all the trust today can hold. The daily rite still counts.');
    $('#roomList').innerHTML = D.ROOMS.map((r, k) => {
      const on = house.isOpen(r), st = s.settled.includes(r.id);
      return '<button class="row' + (on ? '' : ' locked') + '" data-room="' + r.id + '"' + (on ? '' : ' disabled') + '><span class="n">' + pad2(k + 1) + '</span><span>' + esc(on ? r.name : 'A closed door') +
        '<small>' + esc(on ? r.lines : 'Opens at trust ' + r.at + '.') + '</small></span><span class="q">' + (on ? esc(r.p.q) : '') + '</span><i class="d' + (st ? ' on' : '') + '"></i></button>';
    }).join('');
    const ks = house.left();
    $('#keepList').innerHTML = ks.length ? ks.map(k => '<button class="keep' + (k.isNew ? ' new' : '') + '" data-k="' + k.i + '">' + (ICON[k.kind] || ICON.lore) + '<span>' + esc(k.name) + '</span></button>').join('')
      : '<p class="none">Nothing yet. Play cleanly and something small may be left out for you.</p>';
    $('#keepN').textContent = ks.length ? ks.length + ' found.' + (nk != null ? ' The next might come at trust ' + nk + ', one a day at most.' : '') : '';
    $('#keepView').hidden = true;
    if (open != null) showKeep(open);
  }
  function showKeep(i) {
    const k = house.left().find(x => x.i === i); if (!k) return;
    const rows = k.g ? k.g.split('|').map(r => r.split('').map(c => (c === 'x' ? 'x' : '·')).join(' ')).join('\n') : '';
    $('#keepView').innerHTML = '<b>' + esc(k.name) + '</b><p>' + esc(k.x) + '</p>' + (rows ? '<pre>' + esc(rows) + '</pre>' : '');
    $('#keepView').hidden = false;
    $$('#keepList .keep').forEach(b => b.classList.toggle('cur', +b.dataset.k === i));
  }
  $('#roomList').addEventListener('click', e => { const b = e.target.closest('[data-room]'); if (!b || b.disabled) return; closeSheets(); if (M !== Room) { store.set('room', b.dataset.room); goScreen('room'); } else Room.load(b.dataset.room); });
  $('#keepList').addEventListener('click', e => { const b = e.target.closest('.keep'); if (b) showKeep(+b.dataset.k); });
  function openHouse() { renderHouse(); openSheet('#sHouse'); house.seen(); renderHomeTags(); }

  /* ---------- the daily rite: one pattern a day, the same for everyone ---------- */
  const Rite = {
    id: 'rite', title: 'Daily rite', ctxLabel: 'Today', ticks: false, trust: false, cycles: 8,
    get fixed() { return this.mode === 'rite'; },
    enter() { this.mode = 'practice'; this.load(); },
    load() {
      halt(); const rt = HS.rite(); this.rt = rt; this.p = prep(rt.p); this.rows = []; this.spent = false;
      ui.log('Rite No. ' + rt.no + ' · ' + rt.date, rt.name, rt.label + '. ' + rt.tier + ' today. ' + (rites[rt.key] ? 'You have played it. Practise as much as you like.' : 'Practise first, then play it once for real: eight cycles.'), rt.math, gridOf(this.p));
      ui.centre(this.p.q, '', ''); ui.status(rites[rt.key] ? 'Today\'s rite is played. Press Today for your card.' : 'Press Begin to practise, or Today to play the rite.');
      $('#padLs').textContent = Snd.names[rt.p.gv[0]] || ''; $('#padRs').textContent = Snd.names[rt.p.gv[1]] || '';
      this.ui();
    },
    // Not during the rite itself: leaving part-way would spend the day's one go.
    learn() { return this.mode === 'rite' && E.on ? null : { p: this.p, name: this.rt.name, back: 'Back to the rite' }; },
    noPace() { return this.mode === 'rite' && E.on; },
    preview() { return this.p; },
    pattern(c) { return this.mode === 'rite' && c >= this.listen + this.cycles ? null : this.p; },
    scoring(cy) { cy.tight = 0; cy.err = 0; return cy.c >= this.listen; },
    // Guided for the first three scored cycles, faint for the next three, then on your own.
    guide(cy) { if (cy.c < this.listen) return 1; const k = (cy.c - this.listen) % this.cycles; return k < 3 ? 1 : k < 6 ? 0.35 : 0; },
    voice(l, t) { Snd.roomPad(this.rt.p.gv[l], t, 0.9); },
    onStep(cy, i, t) { Snd.room(this.rt.p.amb, cy, i, t, E.bus); },
    rightOff() { return !this.p.R.length; },
    start(mode) {
      halt(); if (this.rt.key !== HS.dayKey()) this.load();
      if (mode === 'rite' && rites[this.rt.key]) mode = 'practice';
      this.mode = mode; this.rows = []; this.spent = false;
      this.listen = this.p.steps * this.p.sd * paceMul() < 2.5 ? 2 : 1;
      if (run()) ui.status(mode === 'rite' ? 'The rite. Listen, then play. Eight cycles, one go.' : 'Practice. Listen, then join in.');
      this.ui();
    },
    go() {
      if (E.on) { halt(); ui.status(this.mode === 'rite' ? 'Stopped. The rest of the rite counts as missed.' : 'Stopped.' + feel.short()); this.ui(); return; }
      this.start(this.mode === 'rite' && !rites[this.rt.key] ? 'rite' : 'practice');
    },
    onHit(cy, l, bd) { if (!cy.scoring) return; if (Math.abs(bd) < 0.04) cy.tight++; cy.err += Math.abs(bd); ui.centre(null, null, fbText(bd)); },
    judge(cy) {
      if (!cy.scoring) { if (cy.c === this.listen - 1) ui.status('Join in.'); return; }
      const miss = cy.n - cy.hit, clean = !miss && !cy.stray;
      if (this.mode === 'rite') {
        if (!this.spent) { this.spent = true; rites[this.rt.key] = { rows: [], partial: true }; saveRites(); }
        this.rows.push({ cells: 't'.repeat(cy.tight) + 'h'.repeat(Math.max(0, cy.hit - cy.tight)) + 'm'.repeat(miss), stray: cy.stray, err: cy.err, en: cy.hit });
        rites[this.rt.key].rows = this.rows.map(r => Object.assign({}, r, { cells: r.cells.split('') })); saveRites();
        ui.status((clean ? 'Clean.' : miss ? 'Missed ' + miss + '.' : cy.stray + ' stray.') + ' ' + this.rows.length + ' of ' + this.cycles + '.');
      } else ui.status(clean ? 'Clean.' : (miss ? 'Missed ' + miss : 'Every beat caught') + (cy.stray ? ', ' + cy.stray + ' stray' : '') + '.');
      this.ui();
    },
    onEnd() { this.finish(); },
    finish() {
      if (this.mode !== 'rite' || !this.spent) return;
      const n = this.p.n;
      while (this.rows.length < this.cycles) this.rows.push({ cells: 'm'.repeat(n), stray: 0, err: 0, en: 0 });
      rites[this.rt.key] = { rows: this.rows.map(r => Object.assign({}, r, { cells: r.cells.split('') })), mic: !!micOn(), at: Date.now() }; saveRites();
      this.mode = 'practice'; this.spent = false; earn('rite', 8); this.ui();
      ui.status('Rite played. Here is your card.'); renderRite(); openSheet('#sRite'); $('#rtMsg').textContent = feel.text();
    },
    ui() {
      // Leaving the rite part-way (Stop, Tune or the phone locking) still spends today's go.
      if (this.mode === 'rite' && this.spent && !E.on) { this.finish(); return; }
      ui.go(E.on ? 'Stop' : this.mode === 'rite' ? 'Play the rite' : 'Practise', E.on);
      const rr = rites[this.rt.key];
      ui.centre(null, this.mode === 'rite' && E.on ? ui.pips(this.cycles, this.rows.length) : rr && rr.rows && !rr.partial ? HS.summary(rr.rows).acc + '%' : '');
      ui.glow(rr && rr.rows && !rr.partial ? HS.summary(rr.rows).clean / this.cycles : 0); ui.noise(0); $('#padR').disabled = !this.p.R.length;
    },
    menu() { renderRite(); openSheet('#sRite'); },
    leave() { if (this.mode === 'rite' && this.spent) { halt(); this.finish(); closeSheets(); } }
  };
  const riteUrl = () => (/^https?:/.test(location.protocol) ? location.origin + location.pathname : 'https://woeman.github.io/murmur/') + '#rite';
  let card = null;
  function renderRite() {
    const rt = HS.rite(), rr = rites[rt.key], played = rr && rr.rows && !rr.partial;
    $('#rtDate').textContent = 'Rite No. ' + rt.no + ' · ' + rt.date;
    $('#rtName').textContent = rt.name; $('#rtLabel').textContent = rt.label + ' · ' + rt.tier;
    $('#rtMath').textContent = rt.math;
    const st = HS.streak(rites, rt.key);
    $('#rtStreak').textContent = st > 1 ? st + ' days in a row.' : '';
    $('#rtPlay').hidden = !!played; $('#rtPractise').hidden = false; $('#rtDone').hidden = !played;
    if (played) {
      const s = HS.summary(rr.rows);
      $('#rtStats').innerHTML = [[s.acc + '%', 'accuracy'], [s.clean + ' / ' + s.cycles, 'clean cycles'], ['±' + s.ms + ' ms', 'average timing']].map(x => '<div class="stat"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>').join('');
      $('#rtTiles').textContent = rr.rows.map(HS.tile).join('');
      card = riteCard(rt, rr); const img = $('#rtCard'); img.src = card.toDataURL('image/png'); img.hidden = false;
      $('#rtMsg').textContent = '';
    }
  }
  // The share card: 1080 by 1350, the dial drawn the same way as in the game, with today's result under it.
  function riteCard(rt, rr) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), s = HS.summary(rr.rows), mono = '"IBM Plex Mono", ui-monospace, monospace', serif = 'Georgia, "Times New Roman", serif';
    const bg = x.createRadialGradient(W / 2, 520, 60, W / 2, 600, 900); bg.addColorStop(0, '#2a1d12'); bg.addColorStop(1, '#0d0a07');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(233,223,199,.14)'; x.lineWidth = 2; x.strokeRect(36, 36, W - 72, H - 72);
    x.textAlign = 'center'; x.fillStyle = '#e8a33d'; x.font = '600 34px ' + mono; x.fillText('MURMUR · DAILY RITE No. ' + rt.no, W / 2, 112);
    x.fillStyle = '#91866f'; x.font = '28px ' + mono; x.fillText(rt.date, W / 2, 156);
    const dc = document.createElement('canvas'); dc.width = dc.height = 640;
    drawDial(dc.getContext('2d'), 640, 640, 1, rt.p, -1, 1, {}); x.drawImage(dc, (W - 640) / 2, 180);
    x.fillStyle = '#e9dfc7'; x.font = 'italic 64px ' + serif; x.fillText(rt.name, W / 2, 900);
    x.fillStyle = '#e8a33d'; x.font = '34px ' + mono; x.fillText(rt.label, W / 2, 952);
    const n = rr.rows.length, sz = 74, gap = 14, x0 = (W - (n * sz + (n - 1) * gap)) / 2;
    rr.rows.forEach((r, k) => {
      const t = HS.tile(r); x.fillStyle = t === '🟧' ? '#e8a33d' : t === '🟨' ? '#b8995a' : '#2b221a';
      x.beginPath(); x.roundRect ? x.roundRect(x0 + k * (sz + gap), 1000, sz, sz, 10) : x.rect(x0 + k * (sz + gap), 1000, sz, sz); x.fill();
      x.strokeStyle = 'rgba(233,223,199,.18)'; x.stroke();
    });
    x.fillStyle = '#e9dfc7'; x.font = '600 40px ' + mono; x.fillText(s.acc + '%  ·  ' + s.clean + ' of ' + s.cycles + ' clean  ·  ±' + s.ms + ' ms', W / 2, 1144);
    x.fillStyle = '#91866f'; x.font = '28px ' + mono;
    x.fillText(rr.mic ? 'Played on a real table.' : 'Played with two thumbs.', W / 2, 1196);
    x.fillText(riteUrl().replace(/^https?:\/\//, ''), W / 2, 1262);
    return c;
  }
  const riteText = () => { const rt = HS.rite(), rr = rites[rt.key]; return HS.shareText(rt, rr, riteUrl()); };
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
    const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); return ok;
  }
  $('#rtPlay').onclick = () => { closeSheets(); if (M !== Rite) goScreen('rite'); Rite.start('rite'); };
  $('#rtPractise').onclick = () => { closeSheets(); if (M !== Rite) goScreen('rite'); Rite.start('practice'); };
  $('#rtShare').onclick = async () => {
    const t = riteText(), msg = $('#rtMsg');
    const blob = card && await new Promise(r => card.toBlob(r, 'image/png'));
    const file = blob && window.File ? new File([blob], 'murmur-rite-' + HS.rite().no + '.png', { type: 'image/png' }) : null;
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: t }); msg.textContent = ''; return; }
      if (navigator.share) { await navigator.share({ text: t }); msg.textContent = ''; return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    msg.textContent = (await copyText(t)) ? 'Copied. Paste it anywhere.' : 'Sharing is not available here. Use Save picture.';
  };
  $('#rtCopy').onclick = async () => { $('#rtMsg').textContent = (await copyText(riteText())) ? 'Copied. Paste it anywhere.' : 'Copying is blocked here.'; };
  $('#rtSave').onclick = () => {
    if (!card) return;
    card.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'murmur-rite-' + HS.rite().no + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
  };

  /* ---------- Learn it: one thumb, the other thumb, then both, slowly at first and speeding up ---------- */
  const STEPS = [['L', 0.7], ['R', 0.7], ['B', 0.55], ['B', 0.7], ['B', 0.85], ['B', 1]];
  const HAND = { L: 'Left thumb', R: 'Right thumb', B: 'Both thumbs' };
  let lesson = null;
  const Learn = {
    id: 'learn', title: 'Learn it', ctxLabel: 'Skip step', need: 2, k: 0, src: {},
    get slow() { return 1 / this.speed(); },
    get trust() { return this.src.from !== 'rite'; },
    speed() { return STEPS[this.k][1]; },
    hand() { return STEPS[this.k][0]; },
    enter() {
      if (!lesson) { const i = store.get('cur', 0), r = D.LOGS[i] && D.LOGS[i].p.R.length ? D.LOGS[i] : D.LOGS[2]; lesson = { p: r.p, name: r.t, from: 'logs', back: 'Back to the log' }; }
      this.src = lesson; const p = lesson.p, cut = (L, R) => prep(Object.assign({}, p, { L, R, _ok: false }));
      this.ps = { L: cut(p.L, []), R: cut([], p.R), B: cut(p.L, p.R) };
      this.k = 0; this.streak = 0; this.show(); ui.status('Press Begin. Your left thumb first; the house plays the rest.'); this.ui();
    },
    p() { return this.ps[this.hand()]; },
    preview() { return this.p(); },
    leftOff() { return this.hand() === 'R'; },
    rightOff() { return this.hand() === 'L'; },
    show() {
      ui.log('Step ' + (this.k + 1) + ' of ' + STEPS.length, this.src.name, HAND[this.hand()] + (this.hand() === 'B' ? (this.speed() < 1 ? ', slowly.' : ', at full pace.') : ' alone. The house plays the other part.') + ' Two clean cycles moves you on.', '', gridOf(this.p()));
      const gv = this.src.p.gv; if (gv) { $('#padLs').textContent = Snd.names[gv[0]] || gv[0]; $('#padRs').textContent = Snd.names[gv[1]] || gv[1]; }
      ui.pace();
    },
    // Move to step k from the cycle about to start. A change of hands gets a cycle to listen to first.
    to(k, say, t) {
      const was = this.hand(); this.k = k; this.streak = 0; this.rough = 0; if (this.hand() !== was) this.fresh = true;
      later(() => { this.show(); ui.status(say); this.ui(); }, t);
    },
    pattern(c) {
      const pv = E.cycles.get(c - 1);
      if (pv && pv.scoring && pv.st === this.k && pv.hit === pv.n && !pv.stray && this.streak + 1 >= this.need) {
        pv.used = true;
        if (this.k >= STEPS.length - 1) return null;
        const h = STEPS[this.k + 1][0], pc = Math.round(set.pace * STEPS[this.k + 1][1]);
        this.to(this.k + 1, h === 'R' ? 'Good. Now your right thumb. Listen first.' : this.hand() === 'R' ? 'Now both, slowly. Listen first.' : 'Good. A little faster: ' + pc + '%.', E.nextT);
      }
      if (this.fresh) { this.fresh = false; this.listenEnd = c + (this.p().steps * this.p().sd * paceMul() < 2.5 ? 2 : 1); }
      return this.p();
    },
    scoring(cy) { cy.st = this.k; return cy.c >= this.listenEnd; },
    guide(cy) { return cy.scoring ? 0.55 : 1; },
    voice(l, t) { const gv = this.src.p.gv; if (gv) Snd.roomPad(gv[l], t, 0.9); else Snd.pad(l ? set.rv : set.lv, t, 0.9, E.cy ? E.cy.c : 0); },
    // While one thumb works, the house plays the other part softly, so you hear where yours sits.
    onStep(cy, i, t) {
      const h = STEPS[cy.st][0]; if (h === 'B') return;
      const l = h === 'L' ? 1 : 0; if ((l ? this.ps.B.Rs : this.ps.B.Ls).has(i)) Snd.guide(l, t, 0.35, E.bus, false, cy.p.gv);
    },
    judge(cy) {
      if (cy.used || cy.st !== this.k) return;
      if (!cy.scoring) { if (cy.c === this.listenEnd - 1) ui.status('Join in. ' + HAND[this.hand()] + '.'); return; }
      const miss = cy.n - cy.hit, clean = !miss && !cy.stray;
      this.streak = clean ? this.streak + 1 : 0; this.rough = clean ? 0 : this.rough + 1;
      if (clean) ui.status('Clean. ' + Math.min(this.streak, this.need) + ' of ' + this.need + '.');
      else if (this.rough >= 3 && this.hand() === 'B' && this.speed() > 0.55) { this.to(this.k - 1, 'Easing back a little. Take your time.', E.cy ? E.cy.end : 0); return; }
      else ui.status((miss ? 'Missed ' + miss : 'Every beat caught') + (cy.stray ? ', ' + cy.stray + ' stray' : '') + '. ' + (this.rough >= 3 ? 'Stop tapping for a cycle and just listen.' : 'Again.'));
      this.ui();
    },
    onHit(cy, l, bd) { if (cy.scoring) ui.centre(null, null, fbText(bd)); },
    go() {
      if (E.on) { halt(); ui.status('Stopped.' + feel.short()); this.show(); this.ui(); return; }
      this.streak = 0; this.rough = 0; this.fresh = true; this.listenEnd = 0;
      if (run()) ui.status('Listen, then join in. ' + HAND[this.hand()] + '.'); this.ui();
    },
    onEnd() {
      const seen = store.get('learned', []); if (!seen.includes(this.src.name)) { store.set('learned', seen.concat(this.src.name).slice(-60)); if (this.trust) earn('bonus', 3); }
      this.ui();
      results({ title: 'You have it: ' + this.src.name, text: 'One thumb, then the other, then both at full pace.', feel: true,
        a: { label: 'Again', fn: () => { this.enter(); } }, b: { label: this.src.back, fn: () => goScreen(this.src.from) } });
    },
    ui() {
      ui.go(E.on ? 'Stop' : 'Begin', E.on); ui.centre({ L: 'Left', R: 'Right', B: this.src.p.q }[this.hand()], ui.pips(this.need, Math.min(this.need, this.streak)));
      ui.glow((this.k + this.streak / this.need) / STEPS.length); ui.noise(0);
      $('#padL').disabled = this.leftOff(); $('#padR').disabled = this.rightOff();
    },
    menu() { this.k = (this.k + 1) % STEPS.length; this.streak = 0; this.show(); ui.status('Step ' + (this.k + 1) + ': ' + HAND[this.hand()].toLowerCase() + ', ' + Math.round(set.pace * this.speed()) + '%. Press Begin.'); },
    leave() { $('#padL').disabled = false; }
  };
  // The Learn it button beside a pattern's name. In a lesson it takes you back.
  function learnTag() {
    const b = $('#learn'), x = M === Learn ? null : M && M.learn && M.learn();
    b.hidden = !(M === Learn || (x && x.p.L.length && x.p.R.length));
    b.textContent = M === Learn ? 'Back' : 'Learn it'; b.classList.toggle('nudge', M === Logs && Logs.rough >= 3);
  }
  $('#learn').onclick = () => {
    if (M === Learn) { goScreen(Learn.src.from); return; }
    const x = M && M.learn && M.learn(); if (!x) return;
    lesson = Object.assign({ from: M.id }, x); goScreen('learn');
  };

  /* ---------- screens and sheets ---------- */
  const MODES = { learn: Learn, logs: Logs, leak: Leak, loops: Loops, eaves: Eaves, quiet: Quiet, bench: Bench, room: Room, rite: Rite };
  const HASH = { learn: 'learn', logs: 'logs', leak: 'leak', loops: 'loops', eaves: 'eavesdrop', quiet: 'quiet', bench: 'workbench', room: 'house', rite: 'rite', info: 'how-to-play' };
  let screenName = 'home';
  function goScreen(name, fromHash) {
    halt(); closeSheets(); if (M && M.leave) M.leave();
    $$('.screen').forEach(s => (s.hidden = true));
    screenName = name;
    if (MODES[name]) {
      M = MODES[name]; $('#play').hidden = false; app.className = 'm-' + name; dressMode(name);
      $('#mTitle').textContent = M.title; ui.ctx(M.ctxLabel);
      $('#pads').hidden = name === 'eaves'; $('#answers').hidden = name !== 'eaves';
      ui.noise(0); ui.padNames(); ui.pace(); $('#fb').textContent = ''; M.enter();
    } else {
      M = null; app.className = ''; dressMode(null); const s = name === 'info' ? '#info' : '#home'; $(s).hidden = false; $(s).scrollTop = 0;
      if (name !== 'info') { screenName = 'home'; renderHome(); }
    }
    const shown = $$('.screen').find(sc => !sc.hidden);
    if (shown && set.fx && !(FXL && FXL.calm.matches)) { shown.classList.toggle('crt-in', false); void shown.offsetWidth; shown.classList.add('crt-in'); }
    syncMic();
    if (!fromHash) { const h = HASH[name] || ''; if (location.hash.slice(1) !== h) { skipHash = true; location.hash = h; } }
  }
  let skipHash = false;
  function fromHashName() { const h = location.hash.slice(1); return Object.keys(HASH).find(k => HASH[k] === h) || 'home'; }
  addEventListener('hashchange', () => { if (skipHash) { skipHash = false; return; } const k = fromHashName(); if (k !== screenName) goScreen(k, true); });

  function openSheet(id) { $$('.sheet').forEach(s => (s.hidden = true)); $(id).hidden = false; }
  function closeSheets() { stopCal(); $$('.sheet').forEach(s => (s.hidden = true)); if (micTune) { micTune = false; micCal = micTeach = null; syncMic(); } }
  $$('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) closeSheets(); }));

  function results(o) {
    const img = $('#dArt');
    if (o.art) { img.dataset.art = o.art; loadArt(img); } else { img.hidden = true; img.removeAttribute('src'); }
    $('#dT').textContent = o.title; $('#dP').textContent = (o.text || '') + (o.more ? ' ' + o.more : '');
    $('#dS').innerHTML = (o.stats || []).map(s => '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>').join('');
    const A = $('#dA'), B = $('#dB');
    const ft = o.feel ? feel.text() : ''; $('#dFeel').hidden = !ft; $('#dFeelT').textContent = ft;
    A.textContent = o.a.label; B.textContent = o.b.label;
    A.onclick = () => { closeSheets(); o.a.fn(); }; B.onclick = () => { closeSheets(); o.b.fn(); };
    openSheet('#sDone'); if (ft) feel.chart($('#dFeelC'));
  }

  function renderHome() {
    $('#hLogs').textContent = done.size ? done.size + ' / ' + D.LOGS.length : '';
    const grades = Object.values(best).map(b => b.grade); const order = ['Fluent', 'Clear', 'Muffled', 'Static'];
    const top = order.find(g => grades.includes(g)); $('#hLeak').textContent = top || '';
    $('#hLoops').textContent = $('#hLoops2').textContent = store.get('loops', 0) ? 'all locked' : '';
    const eb = store.get('eaves', 0); $('#hEaves').textContent = eb ? eb + ' / 8' : '';
    renderShelf(); renderMoon(); renderHomeTags();
  }
  function renderHomeTags() {
    const s = house.s, unseen = s.unseen.length;
    $('#hHouse').textContent = unseen ? unseen + ' new' : 'trust ' + s.trust;
    $('#hHouseD').textContent = mood(s.trust) + '. ' + s.opened.length + ' of ' + D.ROOMS.length + ' rooms open' + (s.left ? ', ' + s.left + ' thing' + (s.left > 1 ? 's' : '') + ' found.' : '.');
    const rt = HS.rite(), rr = rites[rt.key];
    $('#hRite').textContent = rr && rr.rows && !rr.partial ? HS.summary(rr.rows).acc + '%' : 'new';
    $('#hRiteD').textContent = 'No. ' + rt.no + ': ' + rt.name + ', ' + rt.label + '.';
  }
  const AWARDS = [
    ['first-night', 'First night', 'Transcribe your first log', () => done.size > 0],
    ['perfect-leak', 'Perfect leak', 'Play a Leak track Fluent', () => Object.values(best).some(b => b.grade === 'Fluent')],
    ['loop-master', 'Loop master', 'Lock every part in Loops', () => !!store.get('loops', 0)],
    ['eavesdropper', 'Eavesdropper', 'Name all eight in Eavesdrop', () => store.get('eaves', 0) >= 8],
    ['quiet-hours', 'Quiet hours', 'Stay eight cycles in Quiet hours', () => !!store.get('quietLong', 0)],
    ['seven-nights', 'Seven nights', 'Play on seven different nights', () => store.get('nights', []).length >= 7]
  ];
  // Tonight's moon, worked out from the date alone (mean lunar month from the new moon of 6 Jan 2000).
  const MOON = [['new', 'New moon'], ['waxing-crescent', 'Waxing crescent'], ['first-quarter', 'First quarter'], ['waxing-gibbous', 'Waxing gibbous'], ['full', 'Full moon'], ['waning-gibbous', 'Waning gibbous'], ['last-quarter', 'Last quarter'], ['waning-crescent', 'Waning crescent']];
  function renderMoon() {
    const S = 29.530588853, age = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % S + S) % S;
    const m = MOON[Math.round(age / S * 8) % 8], lit = Math.round((1 - Math.cos(2 * Math.PI * age / S)) / 2 * 100);
    $('#moon').innerHTML = '<img src="art/moon/' + m[0] + '.webp" alt="" width="40" height="40" onerror="this.remove()"><span><b>Tonight\'s moon</b>' + esc(m[1]) + ', ' + lit + '% lit</span>';
  }
  function renderShelf() {
    const got = AWARDS.filter(a => a[3]()), have = a => got.includes(a);
    $('#shelfN').textContent = got.length + ' of ' + AWARDS.length + ' earned. Stamps are kept on this device.';
    $('#shelf').innerHTML = (got.length ? '' : '<div class="none"><img src="art/empty/achievements.webp" alt="" onerror="this.remove()">Nothing here yet. Finish your first log and its stamp lands on this shelf.</div>') +
      AWARDS.map(a => '<figure class="' + (have(a) ? 'got' : '') + '">' + '<img src="art/awards/' + a[0] + '.webp" alt="" loading="lazy">' + '<b>' + esc(a[1]) + '</b><br>' + esc(a[2]) + '</figure>').join('');
  }
  const TEX = ['lamp-lit-desk', 'quiet-street', 'rain-on-window', 'stars-over-rooftops'];
  function renderLogs() {
    $('#sLogs > div').style.setProperty('--tex', 'url("art/textures/' + TEX[Math.floor(Date.now() / 864e5) % TEX.length] + '.webp")');
    $('#logList').innerHTML = (done.size >= D.LOGS.length ? '<div class="caught"><img src="art/empty/all-caught-up.webp" alt="" onerror="this.remove()"><p>Every log is transcribed. Play any of them again below.</p></div>' : '') + D.LOGS.map((r, i) => '<button class="row' + (Logs.i === i ? ' cur' : '') + '" data-i="' + i + '"><span class="n">' + pad2(i + 1) + '</span><span>' + esc(r.t) + '</span><span class="q">' + esc(r.p.q) + '</span><i class="d' + (done.has(i) ? ' on' : '') + '"></i></button>').join('');
  }
  $('#logList').addEventListener('click', e => { const b = e.target.closest('.row'); if (!b) return; closeSheets(); Logs.load(+b.dataset.i); });
  function renderTracks() {
    $('#trackList').innerHTML = D.TRACKS.map((t, k) => { const b = best['leak' + k]; return '<button class="row' + (Leak.k === k ? ' cur' : '') + '" data-k="' + k + '"><span class="n">' + esc(t.level) + '</span><span>' + esc(t.name) + '<small>' + esc(t.desc) + '</small>' + bandToks(t) + '</span><span class="q">' + (b ? esc(b.grade) : '') + '</span><i class="d' + (b ? ' on' : '') + '"></i></button>'; }).join('');
    $$('#trackList img.tok').forEach(loadArt);
  }
  function bandToks(t) {
    const used = new Set(); t.sections.forEach(s => (s.band || []).forEach(b => used.add(b)));
    const toks = Object.keys(BAND).filter(b => used.has(b)).map(b => '<img class="tok" data-art="tokens/' + BAND[b] + '" alt="">').join('');
    return toks ? '<span class="toks">' + toks + '</span>' : '';
  }
  $('#trackList').addEventListener('click', e => { const b = e.target.closest('.row'); if (!b) return; closeSheets(); Leak.load(+b.dataset.k); });
  function renderAnswers(q) {
    const box = $('#answers'); box.className = 'answers n' + q.options.length;
    box.innerHTML = q.options.map((o, j) => '<button class="ans" data-j="' + j + '"><span>' + esc(o) + '</span><small>' + (j + 1) + '</small></button>').join('');
  }
  $('#answers').addEventListener('click', e => { const b = e.target.closest('.ans'); if (b) Eaves.answer(+b.dataset.j); });

  function shuffleCut(n) { const out = []; let r = n; while (r > 0) { const o = [2, 3].filter(x => r - x === 0 || r - x >= 2); const x = o[Math.floor(Math.random() * o.length)]; out.push(x); r -= x; } return out; }
  function renderBench() {
    const b = bench;
    $$('#bMode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === b.mode));
    $('#bAgainst').hidden = b.mode !== 'against'; $('#bMeter').hidden = b.mode !== 'meter';
    $('#bA').textContent = b.a; $('#bB').textContent = b.b;
    $('#bG').textContent = b.g.length ? b.g.join('+') : 'Add some groups';
    $$('#bEv button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.ev === b.ev));
    $('#bBand').checked = !!b.band;
    const empty = b.mode === 'meter' && !b.g.length; $('#bRead').textContent = empty ? '' : fromBench().math; $('#bLoad').disabled = empty;
    store.set('bench', b);
  }
  $('#sBench').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || t.id === 'bLoad') return;
    const b = bench, n = U.sum(b.g), a = t.dataset.act;
    if (t.dataset.m) b.mode = t.dataset.m;
    if (t.dataset.ev) b.ev = +t.dataset.ev;
    if (t.dataset.add && n + +t.dataset.add <= 64) b.g.push(+t.dataset.add);
    if (t.dataset.pre) b.g = t.dataset.pre.split(',').map(Number);
    if (a === 'a-') b.a = Math.max(1, b.a - 1); if (a === 'a+') b.a = Math.min(16, b.a + 1);
    if (a === 'b-') b.b = Math.max(1, b.b - 1); if (a === 'b+') b.b = Math.min(16, b.b + 1);
    if (a === 'undo') b.g.pop(); if (a === 'clear') b.g = []; if (a === 'shuf' && n >= 2) b.g = shuffleCut(n);
    renderBench();
  });
  $('#bBand').onchange = e => { bench.band = e.target.checked; renderBench(); };
  $('#bLoad').onclick = () => { closeSheets(); if (M !== Bench) goScreen('bench'); else Bench.load(); };

  function renderTune() {
    const seg = (list, cur) => list.map(v => '<button data-v="' + v + '" aria-pressed="' + (cur === v) + '">' + (TOKEN[v] ? '<img class="tok" data-art="tokens/' + TOKEN[v] + '" alt="">' : '') + esc(Snd.names[v]) + '</button>').join('');
    $('#oLv').innerHTML = seg(Snd.left, set.lv); $('#oRv').innerHTML = seg(Snd.right, set.rv);
    $$('#oLv img.tok, #oRv img.tok').forEach(loadArt);
    $$('#oWin button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === set.win));
    $$('#oStyle button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === set.style));
    $('#oProg').innerHTML = Object.keys(Snd.progNames).map(k => '<button data-p="' + k + '" aria-pressed="' + (set.prog === k) + '">' + esc(Snd.progNames[k]) + '</button>').join('');
    $('#oBass').innerHTML = Object.keys(Snd.bassNames).map(k => '<button data-b="' + k + '" aria-pressed="' + (set.bass === k) + '">' + esc(Snd.bassNames[k]) + '</button>').join('');
    $('#oKeys').innerHTML = Object.keys(Snd.keyNames).map(k => '<button data-k="' + k + '" aria-pressed="' + (set.keys === k) + '">' + esc(Snd.keyNames[k]) + '</button>').join('');
    $('#oFx').checked = set.fx; $('#oTick').checked = set.ticks; $('#oBuzz').checked = set.buzz; $('#oDelay').value = set.delay; $('#oDv').textContent = set.delay + ' ms';
    renderMic(); $('#oMicDelay').value = set.micDelay;
  }
  function pickVoice(side, e) {
    const b = e.target.closest('button'); if (!b) return;
    set[side] = b.dataset.v; saveSet(); renderTune(); ui.padNames();
    const ac = Snd.init(); if (ac) Snd.pad(set[side], ac.currentTime, 0.9, 0);
  }
  $('#oLv').onclick = e => pickVoice('lv', e);
  $('#oRv').onclick = e => pickVoice('rv', e);
  $('#oWin').onclick = e => { const b = e.target.closest('button'); if (!b) return; set.win = b.dataset.w; saveSet(); renderTune(); };
  $('#oProg').onclick = e => { const b = e.target.closest('button'); if (!b) return; set.prog = Snd.prog = b.dataset.p; saveSet(); renderTune(); };
  $('#oBass').onclick = e => { const b = e.target.closest('button'); if (!b) return; set.bass = Snd.bass = b.dataset.b; saveSet(); renderTune(); };
  $('#oKeys').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; set.keys = Snd.keys = b.dataset.k; saveSet(); renderTune();
    const ac = Snd.init(); if (ac) [146.83, 174.61, 220, 261.63].forEach(f => Snd.key(set.keys, ac.currentTime + 0.02, 0.12, null, f, 0.6));
  };
  $('#oStyle').onclick = e => { const b = e.target.closest('button'); if (!b) return; set.style = Snd.style = b.dataset.s; saveSet(); renderTune(); };
  $('#oTick').onchange = e => { set.ticks = e.target.checked; saveSet(); };
  $('#oFx').onchange = e => { set.fx = e.target.checked; saveSet(); store.set('glassSlow', false); effects(); };
  $('#oBuzz').onchange = e => { set.buzz = e.target.checked; saveSet(); };
  $('#oDelay').oninput = e => { set.delay = +e.target.value; $('#oDv').textContent = set.delay + ' ms'; saveSet(); };
  let armed = false;
  $('#oReset').onclick = e => {
    if (!armed) { armed = true; e.target.textContent = 'Tap again to clear'; setTimeout(() => { armed = false; e.target.textContent = 'Reset'; }, 3000); return; }
    done.clear(); store.set('done', []); Object.keys(best).forEach(k => delete best[k]); store.set('best', {}); store.set('eaves', 0); house.reset();
    armed = false; e.target.textContent = 'Cleared';
  };
  // Calibration: twelve woodblock clicks; the median gap between click and tap becomes the ear delay.
  let cal = null;
  function stopCal() { if (!cal) return; clearTimeout(cal.t); cal = null; Snd.killBus(); }
  function calibrate(say, finish) {
    const ac = Snd.init(); if (!ac) return;
    stopCal();
    const n = 12, iv = 0.6, bus = Snd.newBus(), t0 = ac.currentTime + 0.8, clicks = range(n).map(k => t0 + k * iv);
    clicks.forEach((t, k) => Snd.play('block', t, k % 4 === 0 ? 1 : 0.7, bus));
    cal = { taps: [], clicks }; say('Tap the big button on every click.');
    cal.t = setTimeout(() => {
      const c = cal; cal = null; if (!c) return;
      const off = c.taps.map(tp => { let b = 9; for (const ck of c.clicks.slice(2)) { const d = tp - ck; if (Math.abs(d) < Math.abs(b)) b = d; } return b; }).filter(d => Math.abs(d) < 0.3).sort((a, b) => a - b);
      if (off.length < 5) { say('Not enough taps landed. Try again.'); finish(false); return; }
      const med = off[off.length >> 1];
      set.delay = Math.max(-100, Math.min(250, Math.round(((med - Snd.latency()) * 1000) / 5) * 5)); saveSet();
      say('Done. Ear delay set to ' + set.delay + ' ms.'); finish(true);
    }, (t0 - ac.currentTime + n * iv + 0.4) * 1000);
  }
  $('#oCal').onclick = () => { $('#calBox').hidden = false; calibrate(t => { $('#calMsg').textContent = t; }, ok => { if (ok) renderTune(); }); };
  ['#calPad', '#fcPad'].forEach(id => $(id).addEventListener('pointerdown', e => {
    e.preventDefault(); const ac = Snd.ctx(), el = e.currentTarget; if (!cal || !ac) return;
    cal.taps.push(ac.currentTime); el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 90);
  }));
  // The first time you press Begin, offer to match the game to this phone. Asked once, and easy to skip.
  let afterCal = null;
  const wantsCal = () => !store.get('calAsked', 0) && !set.delay && !set.mic && M && M !== Eaves;
  function offerCal(fn) {
    store.set('calAsked', 1); afterCal = fn;
    $('#fcPad').hidden = true; $('#fcMsg').textContent = ''; $('#fcGo').textContent = 'Match my phone'; $('#fcSkip').hidden = false; $('#fcSkip').textContent = 'Not now'; $('#fcGo').hidden = false; $('#fcGo').dataset.done = '';
    openSheet('#sCal');
  }
  const playOn = () => { closeSheets(); const f = afterCal; afterCal = null; if (f) f(); };
  $('#fcSkip').onclick = playOn;
  $('#fcGo').onclick = e => {
    if (e.currentTarget.dataset.done) { playOn(); return; }
    $('#fcPad').hidden = false; $('#fcGo').hidden = true;
    calibrate(t => { $('#fcMsg').textContent = t; }, ok => { $('#fcGo').hidden = false; $('#fcGo').textContent = ok ? 'Start playing' : 'Try again'; $('#fcGo').dataset.done = ok ? '1' : ''; $('#fcPad').hidden = ok; $('#fcSkip').hidden = ok; });
  };

  /* ---------- mic play: knock on a table and the knock is the tap ---------- */
  let micBusy = false, micTune = false, micCal = null, micTeach = null, lvlNow = 0;
  const micWanted = () => set.mic && !document.hidden && (micTune || (!!M && M !== Eaves));
  async function syncMic() {
    if (!MIC || micBusy) return;
    if (micWanted() && !MIC.on) {
      const ac = Snd.init(); if (!ac) return;
      micBusy = true;
      const ok = await MIC.start(ac, { speaker: set.micOut === 'speaker', thr: MIC.thrOf(set.micS), onKnock, onLevel: v => { lvlNow = v; drawMicLevel(); } });
      micBusy = false;
      if (!ok) { set.mic = false; saveSet(); $('#micMsg').textContent = MIC.err; if (M) ui.status(MIC.err); }
      if (MIC.on && !micWanted()) MIC.stop();
    } else if (!micWanted() && MIC.on) MIC.stop();
    micUi();
  }
  function micUi() {
    const live = !!(MIC && MIC.on);
    $('#mMic').hidden = !set.mic; $('#mMic').classList.toggle('live', live);
    if (!$('#sTune').hidden) { $('#oMic').checked = set.mic; $('#micBox').hidden = !set.mic; }
  }
  function onKnock(m) {
    const tag = $('#mMic'); tag.classList.remove('knock'); void tag.offsetWidth; tag.classList.add('knock');
    $('#micLvl').classList.add('knock'); setTimeout(() => $('#micLvl').classList.remove('knock'), 120);
    if (micCal) { micCal.knocks.push(m); return; }
    if (micTeach) { micTeach.r.push(m.ratio); teachStep(); return; }
    if (!M || M === Eaves || !$('#sTune').hidden) return;
    const at = m.t - set.micDelay / 1000;
    let l = null;
    // High and low: a knuckle (bright) plays the left layer, a palm or fist (dull) plays the right.
    if (set.micSplit === 'split' && !(M.rightOff && M.rightOff()) && !(M.leftOff && M.leftOff())) l = m.ratio >= set.micRatio ? 0 : 1;
    tap(l, { at, silent: true });
  }
  // The meter runs on the same scale as the sensitivity slider, so the marker shows where a knock has to reach.
  const meterPos = v => Math.max(0, Math.min(1, 1 + (66 * Math.log10(Math.max(v, 1e-6) / 0.3)) / 100));
  function drawMicLevel() { if ($('#sTune').hidden) return; $('#micLvl').style.width = meterPos(lvlNow) * 100 + '%'; }
  function renderMic() {
    $('#oMic').checked = set.mic; $('#micBox').hidden = !set.mic; $('#oMicS').value = set.micS;
    $('#micThr').style.left = (1 - set.micS / 100) * 100 + '%';
    $$('#oMicOut button').forEach(b => b.setAttribute('aria-pressed', b.dataset.o === set.micOut));
    $$('#oMicSplit button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === set.micSplit));
    $('#oMicTeach').hidden = set.micSplit !== 'split';
    $('#oMicDv').textContent = set.micDelay + ' ms';
    if (MIC && !MIC.supported()) { $('#oMic').disabled = true; $('#micMsg').textContent = 'This browser cannot use the microphone.'; }
  }
  $('#oMic').onchange = e => { set.mic = e.target.checked; saveSet(); if (set.mic) $('#micMsg').textContent = 'Allow the microphone when your browser asks. Then knock on the table and watch the meter.'; renderMic(); syncMic(); };
  $('#oMicS').oninput = e => { set.micS = +e.target.value; saveSet(); $('#micThr').style.left = (1 - set.micS / 100) * 100 + '%'; MIC.setThr(MIC.thrOf(set.micS)); };
  $('#oMicOut').onclick = e => { const b = e.target.closest('button'); if (!b) return; set.micOut = b.dataset.o; saveSet(); renderMic(); if (MIC.on) { MIC.stop(); syncMic(); } };
  $('#oMicSplit').onclick = e => { const b = e.target.closest('button'); if (!b) return; set.micSplit = b.dataset.s; saveSet(); renderMic(); };
  // Calibrate: knock along with twelve clicks. The typical gap between click and knock becomes the mic delay,
  // and the knocks and the quiet before them set the sensitivity.
  $('#oMicCal').onclick = async () => {
    const msg = $('#micMsg');
    if (!MIC.on) { await syncMic(); if (!MIC.on) return; }
    const ac = Snd.ctx(), n = 12, iv = 0.6, t0 = ac.currentTime + 1.2, clicks = range(n).map(k => t0 + k * iv);
    MIC.setThr(MIC.thrOf(88));
    micCal = { knocks: [], clicks, floor: 0 };
    const floorT = setInterval(() => { if (micCal && ac.currentTime < t0 - 0.1) micCal.floor = Math.max(micCal.floor, lvlNow); }, 50);
    clicks.forEach((t, k) => Snd.play('block', t, k % 4 === 0 ? 1 : 0.7));
    msg.textContent = 'Stay quiet for a second, then knock on the table with every click.';
    setTimeout(() => { if (micCal) msg.textContent = 'Knock with every click.'; }, (t0 - ac.currentTime) * 1000);
    setTimeout(() => {
      clearInterval(floorT); const c = micCal; micCal = null; if (!c) return;
      const offs = c.knocks.map(m => { let b = 9; for (const ck of c.clicks.slice(2)) { const d = m.t - ck; if (Math.abs(d) < Math.abs(b)) b = d; } return { d: b, pk: m.peak }; })
        .filter(o => o.d > -0.1 && o.d < 0.45);
      if (offs.length < 5) { MIC.setThr(MIC.thrOf(set.micS)); msg.textContent = 'Only ' + offs.length + ' knocks were heard. Knock harder or closer to the phone, then try again.'; return; }
      const ds = offs.map(o => o.d).sort((a, b) => a - b), pk = offs.map(o => o.pk).sort((a, b) => a - b);
      set.micDelay = Math.max(0, Math.min(400, Math.round((ds[ds.length >> 1] * 1000) / 5) * 5));
      const thr = Math.max(c.floor * 2.5, pk[pk.length >> 1] * 0.3, 0.004);
      set.micS = Math.max(0, Math.min(100, Math.round(-66 * Math.log10(thr / 0.3))));
      saveSet(); MIC.setThr(MIC.thrOf(set.micS)); renderMic();
      msg.textContent = 'Done. Heard ' + offs.length + ' knocks. Mic delay ' + set.micDelay + ' ms, sensitivity ' + set.micS + '.';
    }, (t0 - ac.currentTime + n * iv + 0.6) * 1000);
  };
  $('#oMicDelay').oninput = e => { set.micDelay = +e.target.value; saveSet(); $('#oMicDv').textContent = set.micDelay + ' ms'; };
  // Teach high and low: four knuckle knocks, then four palm thumps. The split sits between the two sounds.
  function teachStep() {
    const t = micTeach, msg = $('#micMsg');
    if (t.stage === 0 && t.r.length >= 4) { t.hi = t.r.slice(); t.r = []; t.stage = 1; msg.textContent = 'Now four low thumps: a palm or fist on the table, or a low drum.'; return; }
    if (t.stage === 1 && t.r.length >= 4) {
      const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], h = med(t.hi), l = med(t.r);
      micTeach = null;
      if (h < l * 1.6) { msg.textContent = 'Those two sounded too alike. Try a knuckle on wood, then a palm on something softer.'; return; }
      set.micRatio = Math.sqrt(h * l); saveSet(); msg.textContent = 'Learned. High knocks play the left layer and low thumps play the right.';
    }
  }
  $('#oMicTeach').onclick = async () => {
    if (!MIC.on) { await syncMic(); if (!MIC.on) return; }
    micTeach = { stage: 0, r: [] }; $('#micMsg').textContent = 'Four high knocks, with a knuckle or a fingernail.';
  };

  /* Each mode gets its own room behind the dial, and its card beside the game on wide screens. */
  const SCENE = { loops: 'rooms/leaking-hallway', eaves: 'rooms/listening-wall', quiet: 'rooms/kitchen-3am' };
  const CARD = { logs: 'logs', leak: 'leak', loops: 'loops', eaves: 'eavesdrop', quiet: 'quiet-hours', bench: 'workbench' };
  const BAND = { chimes: 'wind-chimes', pipes: 'pipe-bass', kettle: 'kettle', guitar: 'muted-guitar' };
  const TOKEN = { drip: 'tap-drip', fridge: 'fridge-hum', kalimba: 'kalimba', glass: 'glass', pipe: 'pipe-bass', drum: 'frame-drum' };
  function findArt(key, cb) {
    const exts = ['webp', 'png', 'jpg'];
    const tryNext = k => {
      if (k >= exts.length) return cb(null);
      const im = new Image();
      im.onload = () => cb(im.src); im.onerror = () => tryNext(k + 1);
      im.src = 'art/' + key + '.' + exts[k];
    };
    tryNext(0);
  }
  let cardFor = null;
  function dressMode(name) {
    const room = $('#stage > img[data-art]'), key = (name && SCENE[name]) || 'room';
    if (room.dataset.art !== key) { room.dataset.art = key; room.classList.toggle('scene', key !== 'room'); loadArt(room); }
    cardFor = name;
    const prints = $('.house-prints'), card = name && CARD[name];
    if (!card || !matchMedia('(min-width: 960px)').matches) { prints.style.removeProperty('--mode-card'); return; }
    findArt('cards/' + card, src => {
      if (cardFor !== name) return;
      if (src) prints.style.setProperty('--mode-card', 'url("' + src + '")'); else prints.style.removeProperty('--mode-card');
    });
  }
  const stamps = {};
  ['perfect', 'good', 'miss'].forEach(k => findArt('stamps/' + k, src => { if (src) stamps[k] = src; }));
  function stamp(k) {
    if (!stamps[k] || !set.fx || (FXL && FXL.calm.matches) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = $('.stamp-pop'), img = box.firstElementChild;
    if (img.getAttribute('src') !== stamps[k]) img.src = stamps[k];
    if (box.animate) box.animate([
      { opacity: 0, transform: 'translate(-50%,-50%) scale(1.35) rotate(-8deg)' },
      { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)', offset: 0.18 },
      { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)', offset: 0.7 },
      { opacity: 0, transform: 'translate(-50%,-50%) scale(.96) rotate(-4deg)' }
    ], { duration: 460, easing: 'ease-out' });
  }

  /* ---------- art: drop images into art/ and they appear ---------- */
  function loadArt(img) {
    const PNG_ONLY = ['cards/leak', 'cards/logs', 'cards/loops', 'cards/tune', 'cards/workbench', 'home', 'room',
      'mode-eavesdrop', 'mode-leak', 'mode-logs', 'mode-loops', 'mode-quiet', 'mode-workbench', 'tokens/kettle', 'tokens/wind-chimes'];
    // These pictures exist only as PNG, so ask for that first and skip a failed WebP request on every load.
    const key = img.dataset.art, exts = PNG_ONLY.includes(key) ? ['png', 'webp', 'jpg'] : ['webp', 'png', 'jpg'];
    img.hidden = true; if (img.parentElement) img.parentElement.classList.remove('has-art');
    const tryNext = k => {
      if (k >= exts.length) { img.removeAttribute('src'); return; }
      img.onerror = () => tryNext(k + 1);
      img.onload = () => { img.hidden = false; if (img.parentElement) img.parentElement.classList.add('has-art'); };
      img.src = 'art/' + key + '.' + exts[k];
    };
    tryNext(0);
  }
  // The page starts on the printed matchbox, so the plain fallback menu never flashes first.
  // Only if the picture can't load does the box drop back to the plain list.
  const sleeve = $('#sleeve');
  const dropSleeve = () => $('#matchbox').classList.remove('printed');
  sleeve.addEventListener('error', dropSleeve);
  if (sleeve.complete && !sleeve.naturalWidth) dropSleeve();

  /* ---------- mode cards: tapping a mode on the box says what it is before you go in ---------- */
  const INTRO = {
    logs: { tag: 'The story. Start here.',
      p: 'Ten rhythms hidden in the house. Listen, then copy each one with your thumbs.',
      h: 'Tap gently. Tap wildly and they hide.' },
    leak: { tag: 'Falling notes, like Guitar Hero.',
      p: 'Drops fall down two lanes. Tap as each one lands.',
      h: 'Combos score more. Seven tracks, easy to hard.' },
    eaves: { tag: 'Listen and guess. No tapping.',
      p: 'A rhythm plays through the wall. Pick its name from the answers.',
      h: 'Eight questions a round.' },
    quiet: { tag: 'No score, no fail.',
      p: 'The house plays slowly. Join in whenever you like, or just listen.',
      h: 'Play along and the band joins you.' },
    bench: { tag: 'Build your own.',
      p: 'Make any rhythm, like 7 against 4, and play it on the dial.',
      h: 'Nothing is scored.' },
    loops: { tag: 'Build a song, one part at a time.',
      p: 'Copy the drums, then bass, keys and a tune.',
      h: 'Each part keeps playing once you lock it in.' },
  };
  function intro(k) {
    const m = MODES[k], t = INTRO[k], img = $('#smArt');
    $('#smT').textContent = m.title; $('#smTag').textContent = t.tag; $('#smP').textContent = t.p; $('#smH').textContent = t.h;
    img.dataset.art = 'cards/' + CARD[k]; loadArt(img);
    const go = $('#smGo'); go.textContent = 'Play ' + m.title; go.onclick = () => goScreen(k);
    openSheet('#sMode'); go.focus({ preventScroll: true });
  }

  $$('img[data-art]').forEach(loadArt);

  /* ---------- wiring ---------- */
  $$('[data-go]').forEach(b => b.addEventListener('click', () => (b.closest('#home') && INTRO[b.dataset.go]) ? intro(b.dataset.go) : goScreen(b.dataset.go)));
  $$('[data-home]').forEach(b => b.addEventListener('click', () => goScreen('home')));
  $$('[data-tune]').forEach(b => b.addEventListener('click', () => { halt(); if (M) M.ui(); renderTune(); $('#calBox').hidden = true; openSheet('#sTune'); if (set.mic) $('#micFold').open = true; micTune = true; $('#micMsg').textContent = ''; syncMic(); }));
  $('#houseTag').onclick = openHouse;
  $('#riteTag').onclick = () => { goScreen('rite'); renderRite(); openSheet('#sRite'); };
  $('#mMenu').onclick = () => { if (M) { if (M !== Quiet) halt(); M.menu(); if (M.ui) M.ui(); } };
  const begin = () => { if (M) M.go(); const n = store.get('nights', []), d = new Date().toDateString(); if (!n.includes(d)) { n.push(d); store.set('nights', n.slice(-30)); } };
  $('#go').onclick = () => { if (!E.on && wantsCal()) offerCal(begin); else begin(); };
  const pace = d => {
    if (M && M.noPace && M.noPace()) { ui.status('The rite plays at 100% pace. Practise at any pace.'); return; }
    set.pace = Math.max(50, Math.min(150, set.pace + d)); saveSet(); ui.pace();
    if (!M) return;
    if (M === Logs) Logs.need = Logs.needFor();
    if (E.on && M !== Leak && M !== Eaves) { halt(); M.go(); } else M.ui();
  };
  $('#pDn').onclick = () => pace(-10); $('#pUp').onclick = () => pace(10);
  [['#padL', 0], ['#padR', 1]].forEach(([id, l]) => {
    const el = $(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); if (!el.disabled) tap(l); });
    el.addEventListener('contextmenu', e => e.preventDefault());
  });
  addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('.sheet:not([hidden])')) { if (e.key === 'Escape') closeSheets(); return; }
    if (!M) return;
    const k = e.key.toLowerCase();
    if (M === Eaves && /^[1-3]$/.test(k)) { Eaves.answer(+k - 1); return; }
    if (k === 'f' || k === 'd') { e.preventDefault(); tap(0); }
    else if (k === 'j' || k === 'k') { e.preventDefault(); tap(1); }
    else if (k === ' ') { e.preventDefault(); M.go(); }
    else if (k === 'escape') goScreen('home');
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && E.on && M) { halt(); M.ui(); ui.status('Paused while you were away.'); } syncMic(); });

  /* ---------- living effects: glass over the dial, dust, a tilting matchbox ---------- */
  function effects() {
    if (!FXL) return;
    const want = set.fx && !FXL.calm.matches;
    if (want) FXL.dust.start(); else FXL.dust.stop();
    if (want && !store.get('glassSlow', false)) FXL.glass.start($('#dial')); else FXL.glass.stop();
    document.documentElement.classList.toggle('fx', want);
  }
  if (FXL) { FXL.tilt.init($('#matchbox')); effects(); }

  // Every clean scored cycle, in any mode but Eavesdrop and the daily rite, earns a little trust.
  function trustFor(cy) { if (M.trust === false || !cy.scoring || !cy.n || cy.hit < cy.n || cy.stray) return; earn('cycle'); }

  /* ---------- frame loop ---------- */
  let last = performance.now();
  const hero = $('#heroDial'), hctx = hero.getContext('2d'), cv = $('#dial'), g = cv.getContext('2d');
  const heroP = prep(U.against(3, 4, 4.2));
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const ac = Snd.ctx();
    if (M && E.on && ac) {
      const tt = ac.currentTime - lat(), gr = grace();
      for (const l of [0, 1]) {
        for (const x of E.tg[l]) {
          if (x.hit || x.miss) continue;
          const cy = E.cycles.get(x.c);
          if (cy && tt > x.t + cy.win[l] + gr) { x.miss = true; if (cy.scoring) { E.fx.push({ k: 'miss', l, i: x.i, t0: now }); if (M !== Quiet) FX.shake = 1; if (M.onMiss) M.onMiss(cy, l, x); } }
        }
        E.tg[l] = E.tg[l].filter(x => tt - x.t < 3);
      }
      for (const [k, cy] of E.cycles) { if (tt > cy.end + 0.2 + gr) { E.cycles.delete(k); trustFor(cy); if (M.judge) M.judge(cy); if (!E.on) break; } }
      if (E.on && E.ending && tt > E.endT + 0.3 + gr) { halt(); if (M.onEnd) M.onEnd(); }
    }
    E.fx = E.fx.filter(f => now - f.t0 < 650);
    FX.shake = Math.max(0, FX.shake - dt * 7);
    if (M && M.frame) M.frame(dt);
    if (screenName === 'home' && !$('#matchbox').classList.contains('printed') && !$('#hero').classList.contains('has-art')) {
      const s = fit(hero); drawDial(hctx, s.w, s.h, s.d, heroP, (now / 4200) % 1, 4.2, {});
    } else if (M) {
      const s = fit(cv), tt = E.on && ac ? ac.currentTime - lat() : null;
      if (M.view === 'lanes') drawLanes(g, s.w, s.h, s.d, tt, now);
      else {
        const cy = tt != null ? cycleAt(tt) : null;
        const p = cy ? cy.p : M.preview(), fr = cy ? Math.max(0, (tt - cy.start) / (cy.end - cy.start)) : -1;
        drawDial(g, s.w, s.h, s.d, p, fr, cy ? cy.end - cy.start : 1, { hide: M.hideTargets && M.hideTargets(), fx: E.fx, now, soft: M === Quiet });
      }
      if (FXL && FXL.glass.on) {
        const noise = M === Logs ? (Logs.quiet ? 1 : Logs.noise / 5) : M === Leak ? Math.max(0, (35 - Leak.trust) / 35) * 0.7 : 0;
        if (!FXL.glass.render({ bloom: 0.9 + 0.9 * FX.glow, noise, sheen: M.view === 'lanes' ? 0 : 1, dt })) store.set('glassSlow', true);
      }
    }
    if (FXL) { FXL.dust.frame(dt, FX.glow); FXL.tilt.frame(dt, screenName === 'home' && $('#matchbox').classList.contains('printed')); }
    requestAnimationFrame(frame);
  }

  if (/[?&]debug/.test(location.search)) window.__murmur = { E, tap, Snd, lat, Loops, house, Rite, Room, rites, set, onKnock, MIC, Learn, Logs, feel };
  window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => ({ screen: screenName }));
  setTimeout(news, 900);
  const start = d => { const s = (d && d.screen) || fromHashName(); goScreen(MODES[s] || s === 'info' ? s : 'home', true); requestAnimationFrame(frame); };
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start); else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
})();
