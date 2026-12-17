/* Murmur: the house that remembers you, and the daily rite.
   Pure logic, no drawing: trust, rooms, keepsakes and the gentle fade after a long absence;
   and the rite of the day, the same pattern for everyone, picked from the date in Sydney.
   Saved in local storage on this device only. */
window.DT = window.DT || {};
(function (DT) {
  'use strict';
  const D = DT.data, U = DT.u;

  /* ---------- dates, in Sydney time so everyone shares the same day ---------- */
  let fmt = null;
  try { fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) {}
  function dayKey(when) {
    const d = when == null ? new Date() : new Date(when);
    if (fmt) { const s = fmt.format(d); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; }
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const dayNum = k => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 864e5);
  const daysBetween = (a, b) => dayNum(b) - dayNum(a);
  const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const weekday = k => new Date(dayNum(k) * 864e5).getUTCDay();
  const pretty = k => WEEK[weekday(k)].slice(0, 3) + ' ' + +k.slice(8, 10) + ' ' + MON[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);

  /* ---------- trust ---------- */
  const DAY_CAP = 60;      // trust you can earn in one day, so the house opens over weeks, not one night
  const SHY_AFTER = 7;     // days away before they get shy
  const keepAt = k => 10 + 22 * k; // trust needed for the k-th keepsake (0-based)
  let extra = [];          // lore lines added later from text/keepsakes.json
  const keepsakes = () => D.KEEPSAKES.concat(extra);

  function fresh() { return { trust: 0, best: 0, last: null, day: null, earned: 0, shy: 0, away: 0, left: 0, leftOn: null, unseen: [], opened: ['kitchen'], settled: [] }; }
  function House(store) {
    this.store = store;
    this.s = Object.assign(fresh(), store.get('house', {}));
    this.news = [];
  }
  House.prototype = {
    save() { this.store.set('house', this.s); },
    // Call on start: works out a long absence (shyness) and anything left while you were away.
    wake(today) {
      const s = this.s; today = today || dayKey();
      if (s.last && s.last !== today) {
        const away = daysBetween(s.last, today);
        if (away >= SHY_AFTER && s.trust > 0) {
          // Shy, never gone: they keep the rooms and keepsakes, and a quarter of the warmth (at most 40) fades.
          const loss = Math.min(40, Math.round(s.trust * 0.25), 5 + 3 * (away - SHY_AFTER));
          if (loss > 0 && !(s.shyFrom === s.last)) { s.trust -= loss; s.shy = loss; s.away = away; s.shyFrom = s.last; this.news.push({ k: 'shy', away }); }
        }
      }
      this.deliver(today); this.save(); return this;
    },
    // type 'cycle' = a clean cycle (1); 'bonus' = n for finishing something; 'rite' = the daily rite, outside the daily cap.
    earn(type, n, today) {
      const s = this.s; today = today || dayKey();
      if (s.day !== today) { s.day = today; s.earned = 0; }
      let g = type === 'cycle' ? 1 : n || 1;
      if (type !== 'rite') { g = Math.max(0, Math.min(g, DAY_CAP - s.earned)); s.earned += g; }
      // While they are shy, warmth comes back twice as fast until it is made up.
      if (s.shy > 0 && g > 0) { const back = Math.min(s.shy, g); s.shy -= back; g += back; if (!s.shy) this.news.push({ k: 'warm' }); }
      s.trust += g; s.best = Math.max(s.best, s.trust); s.last = today;
      for (const r of D.ROOMS) if (s.trust >= r.at && !s.opened.includes(r.id)) { s.opened.push(r.id); this.news.push({ k: 'room', r }); }
      this.deliver(today); this.save();
      return g;
    },
    // At most one keepsake is left each day, so they arrive over weeks.
    deliver(today) {
      const s = this.s, all = keepsakes();
      if (s.left < all.length && s.trust >= keepAt(s.left) && s.leftOn !== today) {
        s.unseen.push(s.left); this.news.push({ k: 'keep', i: s.left, x: all[s.left] }); s.left++; s.leftOn = today;
      }
    },
    take() { const n = this.news; this.news = []; return n; },
    seen() { this.s.unseen = []; this.save(); },
    settle(id) { if (this.s.settled.includes(id)) return false; this.s.settled.push(id); this.save(); return true; },
    isOpen(r) { return this.s.opened.includes(r.id); },
    nextRoom() { return D.ROOMS.find(r => !this.isOpen(r)) || null; },
    nextKeep() { return this.s.left < keepsakes().length ? keepAt(this.s.left) : null; },
    left() { const all = keepsakes(); return all.slice(0, this.s.left).map((x, i) => Object.assign({ i, isNew: this.s.unseen.includes(i) }, x)); },
    todayLeft(today) { return this.s.day === (today || dayKey()) ? DAY_CAP - this.s.earned : DAY_CAP; },
    reset() { this.s = fresh(); this.save(); }
  };
  House.addLore = list => { extra = (list || []).filter(x => x && typeof x.x === 'string' && x.x.trim()).map(x => ({ kind: x.kind === 'seed' || x.kind === 'scrap' ? x.kind : 'lore', name: String(x.name || 'A line on the skirting').slice(0, 60), x: String(x.x).slice(0, 280), g: typeof x.g === 'string' ? x.g.replace(/[^x.|]/g, '').slice(0, 64) : undefined })); };
  House.keepAt = keepAt; House.DAY_CAP = DAY_CAP; House.SHY_AFTER = SHY_AFTER;

  /* ---------- the daily rite ---------- */
  // A tiny seeded random generator, so every phone builds the same rite from the same date.
  function rng(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
    let a = h >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const EPOCH = '2026-12-17'; // Rite No. 1
  const ADJ = ['Patient', 'Crooked', 'Late', 'Careful', 'Small', 'Restless', 'Low', 'Slow', 'Bright', 'Quiet', 'Loose', 'Borrowed', 'Second', 'Sleepless'];
  const THING = ['Hinge', 'Gutter', 'Floorboard', 'Letterbox', 'Radiator', 'Pipe', 'Clock', 'Window', 'Stair', 'Sink', 'Curtain Rail', 'Kettle', 'Latch', 'Downpipe'];
  // Easy early in the week, harder towards the weekend, and a long odd meter on Sundays.
  const TIER = [3, 0, 0, 1, 1, 2, 2]; // by weekday, Sunday first
  const POOLS = [
    { against: [[3, 2], [4, 3], [2, 3], [3, 4]], meter: [5, 7], eu: [[3, 8], [5, 8]] },
    { against: [[5, 4], [5, 3], [4, 5], [3, 5]], meter: [9, 10, 11], eu: [[5, 12], [7, 12], [4, 9]] },
    { against: [[7, 4], [7, 3], [5, 6], [4, 7]], meter: [11, 13, 15], eu: [[7, 16], [5, 13], [9, 16]] },
    { against: [[7, 5]], meter: [17, 19, 21, 23], eu: [[7, 18]] }
  ];
  function cutOf(n, r) { const out = []; let left = n; while (left > 0) { const o = [2, 3].filter(x => left - x === 0 || left - x >= 2); const x = o[Math.floor(r() * o.length)]; out.push(x); left -= x; } return out; }
  function rite(key) {
    key = key || dayKey();
    const r = rng('murmur-rite-' + key), tier = TIER[weekday(key)], pool = POOLS[tier];
    const pick = a => a[Math.floor(r() * a.length)];
    const kinds = tier === 3 ? ['meter', 'meter', 'meter', 'against', 'eu'] : ['against', 'meter', 'eu'];
    const kind = pick(kinds), room = pick(D.ROOMS);
    let p, label, math;
    if (kind === 'against') {
      const [a, b] = pick(pool.against), n = U.lcm(a, b);
      p = U.against(a, b, Math.max(2.2, Math.max(a, b) * 0.42)); p.q = a + ' : ' + b;
      label = a + ' against ' + b; math = 'LCM(' + a + ', ' + b + ') = ' + n + '. They meet once a cycle.';
    } else if (kind === 'meter') {
      const n = pick(pool.meter), g = cutOf(n, r), ev = n <= 11 && r() < 0.5 ? 1 : 0;
      p = U.meter(g, n <= 7 ? 0.26 : n > 15 ? 0.15 : 0.19, ev); p.q = n + '/8';
      label = n + '/8, cut ' + g.join('+'); math = n + ' = ' + g.join(' + ') + '. One of ' + U.ways(n).toLocaleString('en') + ' ways to cut ' + n + '.';
    } else {
      const [k, n] = pick(pool.eu), L = U.euclid(k, n), beat = n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : 1;
      p = { steps: n, L, R: U.range(beat).map(j => (j * n) / beat), sd: n > 12 ? 0.15 : 0.19, q: 'E(' + k + ',' + n + ')' };
      label = k + ' over ' + n; math = 'Euclid spreads ' + k + ' over ' + n + ' as ' + U.gaps(L, n).join('+') + '.';
    }
    p.gv = room.gv; p.amb = room.amb;
    return { key, no: daysBetween(EPOCH, key) + 1, date: pretty(key), name: 'The ' + pick(ADJ) + ' ' + pick(THING), label, math,
      tier: ['Easy', 'Medium', 'Hard', 'Long'][tier], room: room.id, p };
  }

  // A rite's result: one row per scored cycle, each cell 't' (locked in), 'h' (hit) or 'm' (missed).
  function summary(rows) {
    let hit = 0, n = 0, stray = 0, clean = 0, err = 0, en = 0;
    for (const r of rows) {
      const h = r.cells.filter(c => c !== 'm').length; hit += h; n += r.cells.length; stray += r.stray;
      if (h === r.cells.length && !r.stray) clean++;
      err += r.err || 0; en += r.en || 0;
    }
    const acc = n ? Math.round((100 * Math.max(0, hit - 0.5 * stray)) / n) : 0;
    return { acc, clean, cycles: rows.length, stray, ms: en ? Math.round((err / en) * 1000) : 0 };
  }
  const tile = r => { const h = r.cells.filter(c => c !== 'm').length; return h === r.cells.length && !r.stray ? '🟧' : h >= r.cells.length * 0.75 ? '🟨' : '⬛'; };
  function shareText(rt, res, url) {
    const s = summary(res.rows);
    return 'Murmur daily rite No. ' + rt.no + ' · ' + rt.date.replace(/ \d{4}$/, '') + '\n' +
      rt.name + ' · ' + rt.label + '\n' +
      res.rows.map(tile).join('') + '\n' +
      s.acc + '% · ' + s.clean + ' of ' + s.cycles + ' clean · ±' + s.ms + ' ms' + (res.mic ? ' · played on a real table' : '') + '\n' +
      (url || 'https://woeman.github.io/murmur/#rite');
  }
  function streak(results, today) {
    let k = today || dayKey(), n = 0;
    if (!results[k]) k = new Date((dayNum(k) - 1) * 864e5).toISOString().slice(0, 10);
    while (results[k]) { n++; k = new Date((dayNum(k) - 1) * 864e5).toISOString().slice(0, 10); }
    return n;
  }

  DT.house = { House, dayKey, daysBetween, pretty, rite, summary, shareText, tile, streak, rng };
})(window.DT);
