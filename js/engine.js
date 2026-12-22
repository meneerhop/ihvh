/* SPELMOTOR – draait op het tv-scherm en is de enige bron van waarheid.
   Telefoons en regie sturen alleen acties; de tv rekent en verstuurt de spelstand. */
(function (root) {
'use strict';
const TEAMS = [
  { id: 'blauw', name: 'Team Blauw', color: '#1d5bff', players: ['John', 'Diana'] },
  { id: 'oranje', name: 'Team Oranje', color: '#ff7a00', players: ['René', 'Monique'] },
  { id: 'rood', name: 'Team Rood', color: '#e8202a', players: ['Mitchell', 'Dieuwertje'] },
];
const slug = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const PLAYERS = TEAMS.flatMap(t => t.players.map(n => ({ id: slug(n), name: n, team: t.id })));
// één telefoon per team: het team is de deelnemer, de spelers wisselen elkaar af bij het rad en Uit je Bol
const UNITS = TEAMS.map(t => ({ id: t.id, name: t.name, team: t.id }));
const PTEAM = Object.fromEntries([...PLAYERS, ...UNITS].map(p => [p.id, p.team]));
const PNAME = Object.fromEntries([...PLAYERS, ...UNITS].map(p => [p.id, p.name]));

const ROUNDS = [null,
  { n: 1, title: 'De Hollandse Kennisquiz', sub: 'Twintig seconden per vraag. Overleggen mag, maar fluister: de buren luisteren mee.', icon: 'tulp' },
  { n: 2, title: 'Raad het Liedje', sub: 'Titel goed? Punten. Artiest goed? Nog meer punten.', icon: 'noot' },
  { n: 3, title: 'Het Rad van Holland', sub: 'Draai, antwoord en hoop dat het rad je gunstig gezind is.', icon: 'rad' },
  { n: 4, title: 'Uit je Bol', sub: 'Omschrijf het woord aan je partner. Noem het woord zelf niet!', icon: 'ballon' },
  { n: 5, title: 'Wat Gebeurde Er Ook Alweer?', sub: 'Kijk goed naar het beeld. Het wordt langzaam scherp.', icon: 'camera' },
  { n: 6, title: 'Herken de Reclame', sub: 'Je kunt de slogan dromen. Maar van wie was hij ook alweer?', icon: 'tv' },
  { n: 7, title: 'Typisch Nederlands', sub: 'Spreekwoorden, dialecten, gerechten en rare gewoontes.', icon: 'molen' },
  { n: 8, title: 'De Grote Finale', sub: 'Alle punten tellen dubbel. Niemand is nog veilig.', icon: 'ster' },
];
// aantal vragen per ronde (rad: beurten, uit je bol: beurten)
const LENGTHS = {
  kort: { 1: 9, 2: 7, 3: 6, 4: 3, 5: 7, 6: 7, 7: 8, 8: 8 },
  normaal: { 1: 15, 2: 12, 3: 9, 4: 6, 5: 13, 6: 12, 7: 13, 8: 13 },
  oefen: { 1: 2, 2: 2, 3: 3, 4: 3, 5: 2, 6: 2, 7: 2, 8: 5 },
  lang: { 1: 17, 2: 13, 3: 12, 4: 6, 5: 14, 6: 13, 7: 15, 8: 14 },
};
const TIME = { mc: 20, open: 20, music: 30, est: 25 };
const STEP = { cat: 3.2, readBase: 1.6, lock: 1.6, reveal: 12, revealEst: 15, roundIntro: 14, standings: 20, intro: 43, wheelSpin: 7.2, wheelResult: 4.5, descResult: 11, final: 21 };
const WHEEL = [
  { t: 'p', v: 10 }, { t: 'p', v: 75 }, { t: 'p', v: 25 }, { t: 'dubbel', l: 'DUBBEL' },
  { t: 'p', v: 50 }, { t: 'p', v: 10 }, { t: 'p', v: 100 }, { t: 'p', v: 25 },
  { t: 'bonus', l: 'BONUS', v: 125 }, { t: 'p', v: 50 }, { t: 'p', v: 10 }, { t: 'p', v: 75 },
  { t: 'alles', l: 'ALLES OF NIETS' }, { t: 'p', v: 25 }, { t: 'p', v: 50 }, { t: 'p', v: 10 },
];
const WCATS = ['Op de kaart', 'Bouwwerken', 'Smaak & natuur', 'Kunst & historie'];
const wcat = c => ({ 'Aardrijkskunde': 0, 'Staatsinrichting': 0, 'Sport 2026': 0, 'Bouwwerken': 1, 'Eten': 2, 'Natuur': 2 }[c] ?? 3);
const SOUNDS = { intro: 'Introtune', overgang: 'Overgangen', aftel: 'Aftelmuziek', goed: 'Goed antwoord', fout: 'Fout antwoord', tromgeroffel: 'Tromgeroffel', confetti: 'Winnaar en applaus', rad: 'Rad', finale: 'Finalemuziek', fragment: 'Muziekfragmenten', stem: 'Presentatorstem', achtergrond: 'Achtergrondmuziek' };

/* ---------- antwoorden vergelijken ---------- */
const NUM = { nul: 0, een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10 };
function norm(s) {
  return String(s ?? '').toLowerCase().replace(/ø/g, 'o').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' en ').replace(/['’‘`".,!?():;…]/g, '').replace(/[-/_]/g, ' ')
    .replace(/\b(de|het|een|the|a|an|and|en|feat|ft)\b/g, ' ').replace(/\s+/g, ' ').trim();
}
function lev(a, b) {
  if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m + n;
  let p = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) { let prev = p[0]; p[0] = i; for (let j = 1; j <= n; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
  return p[n];
}
function matches(ans, list, exactNum) {
  const x = norm(ans); if (!x) return false;
  for (const raw of list) {
    const y = norm(raw); if (!y) continue; if (x === y) return true;
    const xc = x.replace(/ /g, ''), yc = y.replace(/ /g, ''); if (xc === yc) return true;
    if (exactNum || /^\d+$/.test(yc)) { const m = String(ans).match(/\d+/g); if (m && m.length === 1 && m[0] === yc) return true; continue; }
    const tol = yc.length <= 3 ? 0 : yc.length <= 5 ? 1 : yc.length <= 9 ? 2 : 3;
    if (lev(xc, yc) <= tol) return true;
    if (yc.length >= 5 && (' ' + x + ' ').includes(' ' + y + ' ') && x.length <= y.length + 22) return true;
  }
  return false;
}
function parseNum(s) {
  if (typeof s === 'number') return s; const t = norm(s); if (t in NUM) return NUM[t];
  let c = String(s ?? '').trim().replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(c)) c = c.replace(/\./g, '').replace(',', '.'); else c = c.replace(',', '.');
  const v = parseFloat(c); return Number.isFinite(v) ? v : null;
}

const rnd = n => { if (root.crypto && root.crypto.getRandomValues) { const a = new Uint32Array(1); root.crypto.getRandomValues(a); return a[0] % n; } return Math.floor(Math.random() * n); };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

class Game {
  constructor(bank, words, opts = {}) {
    this.bank = bank; this.words = words; this.clock = opts.clock || (() => Date.now()); this.pin = opts.pin || '';
    this.onchange = opts.onchange || (() => {}); this.dirty = false; this.S = this.fresh();
  }
  fresh() {
    return { v: 2, id: Math.random().toString(36).slice(2, 8), phase: 'lobby', round: 0, len: 'normaal', auto: true, paused: false, pauseRem: null, dead: null, dur: null, kind: null,
      score: { blauw: 0, oranje: 0, rood: 0 }, rs: this.zero(), bonus: this.zero(), players: Object.fromEntries(UNITS.map(p => [p.id, { joined: false, dev: null, seen: 0 }])),
      sets: {}, qi: -1, q: null, used: [], wheel: null, desc: null, usedWords: [], ev: 0, log: [], custom: [], doneRounds: [],
      snd: Object.fromEntries(Object.keys(SOUNDS).map(k => [k, true])), vol: 0.8, mus: { n: 0, cmd: 'stop' }, winner: null, turns: {}, stats: Object.fromEntries(UNITS.map(p => [p.id, { ok: 0, fast: 0 }])) };
  }
  zero() { return { blauw: 0, oranje: 0, rood: 0 }; }
  all() { return this.bank.concat(this.S.custom); }
  byId(id) { return this.all().find(q => q.id === id); }
  touch() { this.dirty = true; }
  flush() { if (this.dirty) { this.dirty = false; this.onchange(); } }
  load(s) { if (s && s.v === 2) { this.S = Object.assign(this.fresh(), s); this.S.snd = Object.assign(this.fresh().snd, s.snd); this.touch(); return true; } return false; }
  /* ---- tijd ---- */
  set(kind, sec) { this.S.kind = kind; this.S.dur = sec; this.S.dead = sec == null ? null : this.clock() + sec * 1000; if (this.S.paused) { this.S.pauseRem = sec == null ? null : sec * 1000; } }
  rem() { const s = this.S; if (s.dead == null) return null; return s.paused ? s.pauseRem : Math.max(0, s.dead - this.clock()); }
  autoSet(sec) { this.set('auto', this.S.auto ? sec : null); }
  tick() {
    const s = this.S, now = this.clock();
    let chg = false; for (const p of UNITS) { const x = s.players[p.id], on = x.joined && now - x.seen < 13000; if (on !== !!x.on) { x.on = on; chg = true; } } if (chg) this.touch();
    if (s.paused || s.dead == null || now < s.dead) { this.flush(); return; }
    s.dead = null; this.next(true); this.flush();
  }
  /* ---- vragen kiezen ---- */
  pool(r) { return this.all().filter(q => q.r === r); }
  build(r) {
    const n = LENGTHS[this.S.len][r]; if (r === 4) return [];
    const avail = shuffle(this.pool(r).filter(q => !this.S.used.includes(q.id)));
    if (r === 3) return avail.map(q => q.id);
    const want = [Math.round(n * .4), Math.round(n * .4)]; want.push(n - want[0] - want[1]);
    if (r === 8) { want[0] = Math.round(n * .2); want[2] = Math.round(n * .35); want[1] = n - want[0] - want[2]; }
    let sel = [];
    const take = f => { const i = avail.findIndex(f); if (i >= 0) sel.push(avail.splice(i, 1)[0]); };
    if (r === 8) { take(q => q.type === 'music'); take(q => q.type === 'music'); take(q => q.type === 'est'); take(q => q.type === 'est'); take(q => q.type === 'est'); }
    if (r === 2) { ['Jaren 80', 'Jaren 90', 'Jaren 00', 'Jaren 10', 'Nederlandse muziek', 'Muziek uit 2026', 'Kerst'].forEach(c => take(q => q.cat === c)); sel = sel.slice(0, n); }
    if (r === 1) for (let i = 0; i < Math.round(n * .45); i++) take(q => q.y26);
    if (r === 5) for (let i = 0; i < 4; i++) take(q => q.y26);
    for (const d of [1, 2, 3]) while (sel.length < n && sel.filter(q => q.d === d).length < want[d - 1] && avail.some(q => q.d === d)) take(q => q.d === d);
    while (sel.length < n && avail.length) sel.push(avail.shift());
    // rustig beginnen, moeilijk eindigen; schattingen en muziek verspreid
    sel = shuffle(sel).sort((a, b) => a.d + (rnd(100) / 70) - (b.d + rnd(100) / 70));
    if (r === 8) { const e = sel.filter(q => q.type === 'est' || q.type === 'music'), o = sel.filter(q => !e.includes(q)); sel = []; while (o.length || e.length) { if (o.length) sel.push(o.shift()); if (o.length > e.length) sel.push(o.shift()); if (e.length) sel.push(e.shift()); } }
    // twee vragen over dezelfde slogan nooit in één show
    const seen = new Set(); return sel.filter(q => !q.slogan || (!seen.has(q.slogan) && seen.add(q.slogan))).map(q => q.id);
  }
  /* ---- verloop ---- */
  start() { const s = this.S; if (s.phase !== 'lobby') return; s.phase = 'intro'; s.ev++; this.autoSet(STEP.intro); this.touch(); }
  toRound(r) {
    const s = this.S; this.stopMusic(); s.round = r; s.rs = this.zero(); s.phase = 'roundIntro'; s.q = null; s.wheel = null; s.desc = null; s.qi = -1; s.ev++;
    s.sets[r] = this.build(r); s.turns[r] = 0; this.autoSet(r === 8 ? STEP.final : STEP.roundIntro); this.touch();
  }
  standings() { const s = this.S; this.stopMusic(); s.phase = 'standings'; s.q = null; s.wheel = null; s.desc = null; s.ev++; if (!s.doneRounds.includes(s.round)) s.doneRounds.push(s.round); this.autoSet(STEP.standings); this.touch(); }
  next(byTimer) {
    const s = this.S; this.touch();
    if (s.paused && !byTimer) this.resume();
    switch (s.phase) {
      case 'lobby': return this.start();
      case 'intro': return this.toRound(1);
      case 'roundIntro': return this.beginRound();
      case 'standings': return s.round >= 8 ? this.finish() : this.toRound(s.round + 1);
      case 'wheel': return this.wheelNext();
      case 'desc': return this.descNext();
      case 'tieIntro': return this.ask(s.sets[9][s.turns[9]++ % s.sets[9].length], { tie: s.tie });
      case 'q': return this.qNext();
      case 'drum': s.phase = 'winner'; s.ev++; this.set(null, null); return;
      default: return;
    }
  }
  beginRound() { const r = this.S.round; if (r === 3) return this.wheelTurn(); if (r === 4) return this.descTurn(); this.nextQ(); }
  nextQ() { const s = this.S, set = s.sets[s.round] || []; s.qi++; if (s.qi >= set.length) return this.standings(); this.ask(set[s.qi]); }
  ask(id, extra = {}) {
    const s = this.S, q = this.byId(id); if (!q) return this.nextQ();
    if (!s.used.includes(id)) s.used.push(id); s.phase = 'q'; s.ev++;
    s.q = { id, step: 'cat', ans: {}, opts: q.type === 'mc' ? shuffle(q.opts) : null, over: {}, mult: s.round === 8 && !extra.tie ? 2 : 1, ...extra };
    this.stopMusic(); this.set('auto', STEP.cat); this.touch();
  }
  tlim(q) { return q.t || TIME[q.type]; }
  qNext() {
    const s = this.S, Q = s.q, q = this.byId(Q.id);
    if (Q.step === 'cat') { Q.step = 'ask'; Q.t0 = this.clock(); s.ev++; this.set('ans', this.tlim(q)); if (q.type === 'music') this.music('play'); return this.touch(); }
    if (Q.step === 'ask') return this.lock();
    if (Q.step === 'lock') return this.reveal();
    if (Q.step === 'reveal') { this.stopMusic(); if (Q.tie) return this.afterTie(); if (Q.wheel) { s.q = null; return this.wheelTurn(); } return this.nextQ(); }
  }
  lock() { const Q = this.S.q; if (!Q || Q.step !== 'ask') return; Q.step = 'lock'; this.S.ev++; this.set('auto', STEP.lock); this.touch(); }
  elig() { const Q = this.S.q; return Q && Q.tie ? Q.tie.slice() : UNITS.map(u => u.id); }
  answer(pid, qk, val) {
    const s = this.S, Q = s.q; if (!Q || Q.step !== 'ask' || qk !== Q.id || s.paused || !this.elig().includes(pid)) return false;
    const q = this.byId(Q.id); let v;
    if (q.type === 'mc') { const i = Number(val); if (!(i >= 0 && i < Q.opts.length)) return false; v = i; }
    else if (q.type === 'music') v = { t: String(val?.t ?? '').slice(0, 80), a: String(val?.a ?? '').slice(0, 80) };
    else v = String(val ?? '').slice(0, 80);
    if (q.type === 'est' && parseNum(v) == null) return false;
    const old = Q.ans[pid]; if (old && JSON.stringify(old.v) === JSON.stringify(v)) return true;
    Q.ans[pid] = { v, ms: this.clock() - Q.t0 }; this.touch();
    const need = this.elig().filter(p => s.players[p].on); if (need.length && need.every(p => Q.ans[p])) { const r = this.rem(); if (r == null || r > 1200) this.set('ans', 1.2); }
    return true;
  }
  judgeOne(q, Q, pid) {
    const a = Q.ans[pid]; let r = { ok: false, part: 0 }; if (!a) return r;
    if (q.type === 'mc') r.ok = Q.opts[a.v] === q.opts[0];
    else if (q.type === 'open') r.ok = matches(a.v, [q.a, ...(q.alt || [])], q.num);
    else if (q.type === 'music') {
      const T = [q.a, ...(q.alt || [])], A = [q.artist, ...(q.artistAlt || [])];
      r.t = matches(a.v.t, T) || matches(a.v.a, T); r.a = matches(a.v.a, A) || matches(a.v.t, A); r.part = (r.t ? 1 : 0) + (r.a ? 1 : 0); r.ok = r.part === 2;
    }
    if (pid in Q.over) { r.ok = Q.over[pid]; if (q.type === 'music') { r.t = r.a = r.ok; r.part = r.ok ? 2 : 0; } }
    return r;
  }
  /* Punten van een vraag berekenen. Puur: dezelfde invoer geeft altijd dezelfde uitkomst. */
  calc() {
    const s = this.S, Q = s.q, q = this.byId(Q.id), res = {}, pts = this.zero(), bon = this.zero(), el = this.elig();
    for (const p of el) res[p] = { ...this.judgeOne(q, Q, p), pts: 0 };
    if (q.type === 'est') {
      const ds = el.filter(p => Q.ans[p]).map(p => ({ p, d: Math.abs(parseNum(Q.ans[p].v) - q.a) })).sort((a, b) => a.d - b.d);
      const uniq = [...new Set(ds.map(x => x.d))]; const base = [20, 10, 5];
      for (const x of ds) { const k = uniq.indexOf(x.d); res[x.p].rank = k + 1; res[x.p].diff = x.d; res[x.p].ok = k === 0; res[x.p].pts = Q.tie ? 0 : (base[k] || 0) * Q.mult; if (x.d === 0 && !Q.tie) { const b = 10 * Q.mult; bon[PTEAM[x.p]] += b; res[x.p].exact = true; } }
    } else if (Q.wheel) {
      for (const p of el) if (p !== Q.wheel.team && res[p].ok) res[p].pts = 10;
      const w = Q.wheel, ok = res[w.team].ok, seg = WHEEL[w.seg];
      if (seg.t === 'alles') res[w.team].pts = ok ? 150 : 0;
      else if (seg.t === 'bonus') { if (ok) res[w.team].pts = seg.v; }
      else if (ok) res[w.team].pts = seg.v * (w.dbl ? 2 : 1);
    } else {
      for (const p of el) { const r = res[p]; if (q.type === 'music') r.pts = r.part * 10 * Q.mult; else if (r.ok) r.pts = q.pts * Q.mult; }
      const right = el.filter(p => res[p].ok).sort((a, b) => Q.ans[a] && Q.ans[b] ? Q.ans[a].ms - Q.ans[b].ms : 0);
      if (right.length) { bon[PTEAM[right[0]]] += 5 * Q.mult; res[right[0]].fast = true; }
    }
    for (const p of el) pts[PTEAM[p]] += res[p].pts; for (const t of TEAMS) pts[t.id] += bon[t.id];
    return { res, pts, bon };
  }
  apply(c, sign) { const s = this.S; for (const t of TEAMS) { s.score[t.id] += sign * c.pts[t.id]; s.rs[t.id] += sign * c.pts[t.id]; s.bonus[t.id] += sign * c.bon[t.id]; } for (const p in c.res) { if (c.res[p].ok) s.stats[p].ok += sign; if (c.res[p].fast) s.stats[p].fast += sign; } }
  reveal() {
    const s = this.S, Q = s.q; if (!Q || Q.step === 'reveal') return; if (Q.wheel) Q.wheel.before = { ...s.score };
    Q.step = 'reveal'; Q.c = this.calc(); this.apply(Q.c, 1); s.ev++;
    if (Q.tie) { const q = this.byId(Q.id); const best = Q.tie.map(t => ({ t, d: Q.c.res[t].diff ?? Infinity })).sort((a, b) => a.d - b.d); Q.tieWin = best[0].d < Infinity && best[0].d < best[1].d ? best[0].t : null; }
    const q = this.byId(Q.id); this.autoSet(q.type === 'est' || q.type === 'music' ? STEP.revealEst : STEP.reveal); this.touch();
  }
  judge(pid, ok) { const Q = this.S.q; if (!Q || Q.step !== 'reveal' || !(pid in Q.c.res) || this.byId(Q.id).type === 'est') return; this.apply(Q.c, -1); Q.over[pid] = !!ok; if (ok && !Q.ans[pid]) Q.ans[pid] = { v: this.byId(Q.id).type === 'mc' ? Q.opts.indexOf(this.byId(Q.id).opts[0]) : this.byId(Q.id).type === 'music' ? { t: '(mondeling)', a: '' } : '(mondeling)', ms: 99999 }; Q.c = this.calc(); this.apply(Q.c, 1); this.touch(); }
  /* ---- rad ---- */
  order() { const s = this.S; return TEAMS.map(t => t.id).sort((a, b) => s.score[a] - s.score[b]); }
  wheelTurn() {
    const s = this.S, n = s.turns[3], tot = LENGTHS[s.len][3]; if (n >= tot) return this.standings();
    if (!s.word3 || n === 0) s.word3 = this.order(); const team = s.word3[n % 3], pl = PLAYERS.filter(p => p.team === team), player = pl[Math.floor(n / 3) % 2].id;
    s.turns[3]++; s.phase = 'wheel'; s.q = null; s.ev++; s.wheel = { team, player, turn: n + 1, turns: tot, step: 'ready', seg: null, cat: null, dbl: false, spin: s.wheel ? s.wheel.spin : 0 };
    this.set('auto', s.auto ? 40 : null); this.touch();
  }
  spin(pid, force) {
    const s = this.S, w = s.wheel; if (s.phase !== 'wheel' || w.step !== 'ready' || (!force && pid !== w.team) || s.paused) return;
    let i; do { i = rnd(WHEEL.length); } while (w.dbl && WHEEL[i].t !== 'p'); w.seg = i;
    const left = s.sets[3].filter(id => !s.usedW || !s.usedW.includes(id)).filter(id => !s.used.includes(id)), cats = [...new Set(left.map(id => wcat(this.byId(id).cat)))];
    if (w.cat == null) w.cat = cats.length ? cats[rnd(cats.length)] : 0; w.step = 'spin'; w.spin++; w.jit = (rnd(100) / 100 - .5) * .7; s.ev++; this.set('auto', STEP.wheelSpin); this.touch();
  }
  wheelNext() {
    const s = this.S, w = s.wheel; this.touch();
    if (w.step === 'ready') return this.spin(null, true);
    if (w.step === 'spin') { w.step = 'result'; s.ev++; return this.set('auto', STEP.wheelResult); }
    if (WHEEL[w.seg].t === 'dubbel') { w.dbl = true; w.step = 'ready'; s.ev++; return this.set('auto', s.auto ? 40 : null); }
    const free = s.sets[3].filter(id => !s.used.includes(id)), id = free.find(i => wcat(this.byId(i).cat) === w.cat) || free[0] || shuffle(this.pool(3))[0].id;
    this.ask(id, { wheel: { team: w.team, player: w.player, seg: w.seg, dbl: w.dbl, cat: w.cat, turn: w.turn, turns: w.turns } });
  }
  /* ---- uit je bol ---- */
  descTurn() {
    const s = this.S, n = s.turns[4], tot = LENGTHS[s.len][4]; if (n >= tot) return this.standings();
    if (!s.word4 || n === 0) s.word4 = this.order(); const team = s.word4[n % 3], pl = PLAYERS.filter(p => p.team === team), k = Math.floor(n / 3) % 2;
    s.turns[4]++; s.phase = 'desc'; s.q = null; s.ev++; s.desc = { team, player: pl[k].id, partner: pl[1 - k].id, turn: n + 1, turns: tot, step: 'ready', good: 0, list: [], cur: null };
    this.set('auto', s.auto ? 75 : null); this.touch();
  }
  word() {
    const s = this.S, d = s.desc; let all = Object.entries(this.words).flatMap(([c, l]) => l.map(w => ({ c, w }))).filter(x => !s.usedWords.includes(x.w));
    if (!all.length) { s.usedWords = []; return this.word(); }
    const last = d.list.slice(-3).map(x => x.c), nw = all.filter(x => !last.includes(x.c)); if (nw.length) all = nw;
    d.cur = all[rnd(all.length)]; s.usedWords.push(d.cur.w);
  }
  descStart(pid, force) { const s = this.S, d = s.desc; if (s.phase !== 'desc' || d.step !== 'ready' || (!force && pid !== d.team) || s.paused) return; d.step = 'count'; s.ev++; this.set('auto', 3.4); this.touch(); }
  descMark(pid, ok, k, force) { const s = this.S, d = s.desc; if (s.phase !== 'desc' || d.step !== 'run' || (!force && pid !== d.team) || s.paused || k !== d.list.length) return; d.list.push({ ...d.cur, ok }); if (ok) { d.good++; s.score[d.team] += 10; s.rs[d.team] += 10; } this.word(); this.touch(); }
  descNext() {
    const s = this.S, d = s.desc; this.touch();
    if (d.step === 'ready') return this.descStart(null, true);
    if (d.step === 'count') { d.step = 'run'; this.word(); s.ev++; return this.set('ans', 60); }
    if (d.step === 'run') { if (d.cur) d.list.push({ ...d.cur, ok: false, last: true }); d.cur = null; d.step = 'result'; s.ev++; return this.autoSet(STEP.descResult); }
    this.descTurn();
  }
  descFlip(i) { const s = this.S, d = s.desc; if (s.phase !== 'desc' || d.step !== 'result' || !d.list[i]) return; const w = d.list[i]; w.ok = !w.ok; const x = w.ok ? 1 : -1; d.good += x; s.score[d.team] += 10 * x; s.rs[d.team] += 10 * x; this.touch(); }
  /* ---- einde ---- */
  leaders() { const s = this.S, m = Math.max(...Object.values(s.score)); return TEAMS.map(t => t.id).filter(t => s.score[t] === m); }
  finish() { const s = this.S, l = this.leaders(); if (l.length > 1) return this.tiebreak(l); s.winner = l[0]; this.drum(); }
  drum() { const s = this.S; s.phase = 'drum'; s.q = null; s.ev++; this.set('auto', 14); this.touch(); }
  tiebreak(l) { const s = this.S; s.tie = l; s.phase = 'tieIntro'; s.q = null; s.ev++; s.sets[9] = s.sets[9] || shuffle(this.pool(9).map(q => q.id)); s.turns[9] = s.turns[9] || 0; this.set('auto', 8); this.touch(); }
  afterTie() { const s = this.S, Q = s.q; if (Q.tieWin) { s.winner = Q.tieWin; if (s.round >= 8 && s.doneRounds.includes(8)) return this.drum(); return this.standings(); } this.tiebreak(Q.tie); }
  /* ---- pauze, muziek ---- */
  pause() { const s = this.S; if (s.paused || s.phase === 'lobby' || s.phase === 'winner') return; s.pauseRem = this.rem(); s.paused = true; this.touch(); }
  resume() { const s = this.S; if (!s.paused) return; s.paused = false; const r = s.pauseRem; if (r != null) { if (s.q && s.q.step === 'ask') s.q.t0 += this.clock() - (s.dead - r); s.dead = this.clock() + r; } s.pauseRem = null; this.touch(); }
  music(cmd) { this.S.mus = { n: this.S.mus.n + 1, cmd }; this.touch(); }
  stopMusic() { if (this.S.mus.cmd !== 'stop') this.music('stop'); }
  replace(id) {
    const s = this.S; if (s.phase !== 'q' || s.q.step === 'reveal') return; const cur = this.byId(s.q.id), ex = s.q.wheel ? { wheel: s.q.wheel } : s.q.tie ? { tie: s.q.tie } : {};
    let q = id && this.byId(id); if (!q) q = shuffle(this.pool(cur.r).filter(x => x.type === cur.type && !s.used.includes(x.id) && !(s.sets[cur.r] || []).includes(x.id)))[0] || shuffle(this.pool(cur.r).filter(x => !s.used.includes(x.id) && !(s.sets[cur.r] || []).includes(x.id)))[0];
    if (!q) return this.skip(); if (!ex.wheel && !ex.tie) s.sets[s.round][s.qi] = q.id; this.ask(q.id, ex);
  }
  skip() { const s = this.S; this.touch(); if (s.phase === 'q') { this.stopMusic(); if (s.q.tie) return this.tiebreak(s.q.tie); if (s.q.wheel) { s.q = null; return this.wheelTurn(); } return this.nextQ(); } if (s.phase === 'wheel') return this.wheelTurn(); if (s.phase === 'desc') return this.descTurn(); this.next(); }
  /* ---- acties van telefoons en regie ---- */
  act(m) {
    const s = this.S, p = m.pid, x = p && s.players[p];
    switch (m.t) {
      case 'join': if (!x) return { err: 'onbekend' }; if (x.joined && x.on && x.dev !== m.dev && !m.force) return { err: 'bezet' }; for (const o of UNITS) if (o.id !== p && s.players[o.id].dev === m.dev) s.players[o.id] = { joined: false, dev: null, seen: 0 }; Object.assign(x, { joined: true, dev: m.dev, seen: this.clock(), on: true }); this.touch(); break;
      case 'ping': if (x && x.dev === m.dev) { x.seen = this.clock(); if (!x.on) { x.on = true; this.touch(); } } break;
      case 'leave': if (x && x.dev === m.dev) { s.players[p] = { joined: false, dev: null, seen: 0 }; this.touch(); } break;
      case 'ans': if (x && x.dev === m.dev) { x.seen = this.clock(); this.answer(p, m.q, m.v); } break;
      case 'spin': if (x && x.dev === m.dev) this.spin(p); break;
      case 'dstart': if (x && x.dev === m.dev) this.descStart(p); break;
      case 'dmark': if (x && x.dev === m.dev) this.descMark(p, !!m.ok, m.k); break;
      case 'adm': if (m.pin !== this.pin) return { err: 'pin' }; this.admin(m.c, m.a || {}); break;
    }
    this.flush();
  }
  admin(c, a) {
    const s = this.S; this.touch();
    ({
      noop() {}, next: () => this.next(), start: () => this.start(), pause: () => this.pause(), resume: () => this.resume(),
      lock: () => this.lock(), reveal: () => { if (s.phase === 'q') { if (s.q.step === 'cat') this.qNext(); this.reveal(); } },
      time: () => { if (s.dead == null && !s.paused) return; if (s.paused) s.pauseRem = Math.max(0, (s.pauseRem || 0) + a.s * 1000); else s.dead = Math.max(this.clock(), s.dead + a.s * 1000); s.dur = Math.max(s.dur, this.rem() / 1000); },
      skip: () => this.skip(), replace: () => this.replace(a.id), round: () => { if (a.r >= 1 && a.r <= 8) { if (s.paused) s.paused = false; this.toRound(a.r); } }, endround: () => { if (s.round) this.standings(); },
      queue: () => { const set = s.sets[s.round]; const q = this.byId(a.id); if (!set || !q || s.round === 4) return; const i = set.indexOf(a.id); if (i > s.qi) set.splice(i, 1); else if (i >= 0) return; if (s.round === 3) { set.unshift(a.id); } else set.splice(s.qi + 1, 0, a.id); s.used = s.used.filter(u => u !== a.id); },
      drop: () => { const set = s.sets[s.round]; const i = set ? set.indexOf(a.id) : -1; if (i > s.qi || (s.round === 3 && i >= 0)) set.splice(i, 1); },
      score: () => { if (a.team in s.score && Number.isFinite(a.d)) { const d = Math.max(a.d, -s.score[a.team]); s.score[a.team] += d; s.rs[a.team] += d; } }, judge: () => this.judge(a.pid, a.ok), flip: () => this.descFlip(a.i),
      music: () => { if (['play', 'pause', 'restart', 'stop'].includes(a.cmd)) this.music(a.cmd); }, snd: () => { if (a.k in s.snd) s.snd[a.k] = !!a.on; }, vol: () => { s.vol = Math.min(1, Math.max(0, +a.v)); },
      auto: () => { s.auto = !!a.on; if (s.kind === 'auto' && !s.auto && ((s.phase === 'q' && s.q.step === 'reveal') || ['standings', 'roundIntro', 'intro'].includes(s.phase) || (s.phase === 'desc' && s.desc.step !== 'count') || (s.phase === 'wheel' && s.wheel.step === 'ready'))) this.set(null, null); else if (s.auto && s.dead == null && !['lobby', 'winner'].includes(s.phase) && !s.paused) this.set('auto', 6); },
      len: () => { if (LENGTHS[a.v]) s.len = a.v; }, tie: () => { const l = this.leaders(); this.tiebreak(l.length > 1 ? l : TEAMS.map(t => t.id)); }, finish: () => { this.stopMusic(); this.finish(); },
      spin: () => this.spin(null, true), dstart: () => this.descStart(null, true), dmark: () => this.descMark(null, a.ok, s.desc ? s.desc.list.length : 0, true), kick: () => { s.players[a.pid] = { joined: false, dev: null, seen: 0 }; },
      addq: () => { const q = a.q; if (q && q.q && q.r >= 1 && q.r <= 8 && q.r !== 4) { q.id = 'eigen-' + (s.custom.length + 1); q.custom = true; q.pts = { 1: 10, 2: 15, 3: 20 }[q.d] || 10; s.custom.push(q); } },
      reset: () => { const keep = { players: s.players, snd: s.snd, vol: s.vol, len: s.len, auto: s.auto, custom: s.custom }; this.S = Object.assign(this.fresh(), keep); },
    }[c] || (() => {}))();
  }
  /* ---- openbare spelstand: bevat nooit een antwoord vóór de onthulling ---- */
  pub() {
    const s = this.S, r = this.rem(), rank = TEAMS.map(t => ({ id: t.id, sc: s.score[t.id] })).sort((a, b) => b.sc - a.sc);
    const o = { gid: s.id, ev: s.ev, phase: s.phase, round: s.round, auto: s.auto, paused: s.paused, len: s.len, rem: r, dur: s.dur, kind: s.kind, snd: s.snd, vol: s.vol, mus: s.mus,
      teams: TEAMS.map(t => ({ id: t.id, score: s.score[t.id], rs: s.rs[t.id], bonus: s.bonus[t.id], pos: rank.findIndex(x => x.sc === s.score[t.id]) + 1 })),
      players: Object.fromEntries(UNITS.map(p => [p.id, { j: s.players[p.id].joined, on: !!s.players[p.id].on, dev: s.players[p.id].dev }])), doneRounds: s.doneRounds, custom: s.custom.length };
    if (s.phase === 'q' && s.q) {
      const Q = s.q, q = this.byId(Q.id), rev = Q.step === 'reveal';
      o.q = { id: Q.id, step: Q.step, type: q.type, cat: q.cat, d: q.d, pts: q.pts, mult: Q.mult, i: Q.wheel ? Q.wheel.turn : s.qi + 1, n: Q.wheel ? Q.wheel.turns : (s.sets[s.round] || []).length, tl: this.tlim(q), y26: !!q.y26, elig: this.elig(), done: Object.keys(Q.ans), wheel: Q.wheel ? { team: Q.wheel.team, player: Q.wheel.player, seg: Q.wheel.seg, dbl: Q.wheel.dbl, cat: Q.wheel.cat } : null, tie: Q.tie || null };
      if (Q.step !== 'cat') Object.assign(o.q, { q: q.q, opts: Q.opts, unit: q.unit, num: !!q.num });
      Object.assign(o.q, { img: q.img || null, credit: q.credit || null, slogan: q.slogan || null, wie: !!q.wie });
      if (rev) Object.assign(o.q, { a: q.type === 'mc' ? q.opts[0] : q.a, ci: q.type === 'mc' ? Q.opts.indexOf(q.opts[0]) : null, artist: q.artist, fact: q.fact, res: Object.fromEntries(Object.entries(Q.c.res).map(([p, v]) => [p, { ...v, v: this.show(q, Q, p) }])), tp: Q.c.pts, tb: Q.c.bon, tieWin: Q.tieWin });
    }
    if (s.phase === 'wheel') { const w = s.wheel; o.w = { ...w, seg: w.step === 'ready' ? (w.dbl ? w.seg : null) : w.seg }; }
    if (s.phase === 'desc') { const d = s.desc; o.d = { team: d.team, player: d.player, partner: d.partner, turn: d.turn, turns: d.turns, step: d.step, good: d.good, k: d.list.length, cat: d.cur ? d.cur.c : null, list: d.step === 'result' ? d.list : null }; }
    if (s.phase === 'tieIntro') o.tie = s.tie;
    if (s.phase === 'winner' || s.phase === 'drum') { o.winner = s.phase === 'winner' ? s.winner : null; o.stats = s.stats; }
    return o;
  }
  show(q, Q, p) { const a = Q.ans[p]; if (!a) return null; if (q.type === 'mc') return Q.opts[a.v]; if (q.type === 'music') return [a.v.t, a.v.a].filter(Boolean).join(' – ') || '–'; return a.v; }
  /* alleen voor één teamtelefoon bestemd */
  priv(pid) {
    const s = this.S, o = { pid };
    if (s.phase === 'q' && s.q && s.q.ans[pid]) { o.q = s.q.id; o.v = s.q.ans[pid].v; }
    if (s.phase === 'desc' && s.desc.team === pid && s.desc.cur) { o.word = s.desc.cur.w; o.wc = s.desc.cur.c; o.k = s.desc.list.length; }
    return o;
  }
  /* voor de regie: wachtrij en gebruikte vragen, zonder antwoorden */
  adminView() { const s = this.S; return { set: s.sets[s.round] || [], qi: s.qi, used: s.used, custom: s.custom.map(q => ({ ...q })), word: s.phase === 'desc' && s.desc.cur ? s.desc.cur.w : null, ans: s.q ? Object.fromEntries(Object.keys(s.q.ans).map(p => [p, this.show(this.byId(s.q.id), s.q, p)])) : null }; }
}
const api = { Game, TEAMS, PLAYERS, UNITS, PTEAM, PNAME, ROUNDS, LENGTHS, WHEEL, WCATS, SOUNDS, matches, norm, parseNum, TIME, STEP };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.IHVH = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
