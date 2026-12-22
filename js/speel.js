/* TELEFOON van een speler */
(async function () {
'use strict';
const E = window.IHVH, { TEAMS, PLAYERS, UNITS, PTEAM, PNAME, ROUNDS, WHEEL } = E, WIE = t => PLAYERS.filter(p => p.team === t), duoF = (t, c) => WIE(t).filter(p => FO[p.id]).map(p => `<img class="${c}" src="${FO[p.id]}" alt="">`).join(''), $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const u = new URLSearchParams(location.search); const MK = 'ihvh-ik'; let me = null, K, S = null, priv = {}, key = '', pick = null, out = null, joinT = 0, want = null, note = '', PNAME_last = '', FO = {}; try { me = localStorage.getItem(MK); } catch (e) {} if (PTEAM[me] !== me) me = null;
const store = v => { me = v; try { v ? localStorage.setItem(MK, v) : localStorage.removeItem(MK); } catch (e) {} }, buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }, KL = ['#e8202a', '#1d5bff', '#ff7a00', '#18a34a'];
const m = $('#m'), mid = h => `<div class="mi">${h}</div>`;
if (u.has('dev')) sessionStorage.setItem('d', u.get('dev'));
K = await window.KLANT({
  status(s) { const e = $('#st'); e.classList.toggle('aan', s !== 'ok'); e.textContent = s === 'net' ? 'Verbinding zoeken…' : s === 'tv' ? 'Wachten op het tv-scherm…' : ''; },
  up() { if (me && K) join(me, true); },
  state(s) { S = s; if (!K) return; if (me) { PNAME_last = PNAME[me]; const x = s.players[me]; if (x.j && x.dev !== K.dev) { store(null); key = ''; note = `${PNAME_last} speelt nu op een ander toestel.`; } else if (!x.j && performance.now() - joinT > 2500) join(me, true); } draw(); },
  p(x) { priv = x.p; if (out && priv.q === out.q && JSON.stringify(priv.v) === JSON.stringify(out.v)) { if (!out.ok) { out.ok = true; buzz(35); } } draw(); },
  foto(x) { FO = x.f || {}; if (!me) key = ''; $('#hd')._s = ''; draw(); },
  err(x) { if (x.err === 'bezet') { want = x.pid; if (me === x.pid) store(null); key = ''; draw(); } },
});
function join(id, quiet, force) { joinT = performance.now(); PNAME_last = PNAME[id]; K.send({ t: 'join', pid: id, force: !!force }); store(id); want = null; note = ''; if (!quiet) { buzz(40); key = ''; draw(); } }
setInterval(() => me && K.send({ t: 'ping', pid: me }), 4000);
// antwoord blijven sturen tot de tv het heeft bevestigd
setInterval(() => { if (out && !out.ok && S && S.phase === 'q' && S.q.id === out.q && S.q.step === 'ask') K.send({ t: 'ans', pid: me, q: out.q, v: out.v }); }, 1300);
function send(v) { out = { q: S.q.id, v, ok: false }; K.send({ t: 'ans', pid: me, q: S.q.id, v }); mark(); }
function mark() { const e = $('#sv'); if (!e || !S.q) return; const mine = out && out.q === S.q.id ? out : priv.q === S.q.id ? { v: priv.v, ok: true } : null; e.className = 'ok' + (mine && mine.ok ? '' : ' w'); e.textContent = !mine ? 'Nog geen antwoord verstuurd' : mine.ok ? '✓ Verzonden. Wijzigen kan nog tot de tijd om is.' : 'Versturen…'; e.style.visibility = 'visible'; if (S.q.type === 'mc' && mine) document.querySelectorAll('.ob').forEach(b => b.classList.toggle('k', +b.dataset.i === mine.v)); const g = $('.go'); if (g && mine) g.textContent = mine.ok ? 'Wijziging versturen' : 'Versturen…'; }
function head() { const h = $('#hd'); if (!me || !S) { h.hidden = true; return; } const t = S.teams.find(x => x.id === PTEAM[me]); document.body.className = 't-' + t.id; h.hidden = false; const s = `<div class="hd2">${duoF(me, 'hf')}</div><div class="n"><b>${PNAME[me]}</b><span>${WIE(me).map(p => p.name).join(' & ')}</span></div><div class="s">${t.score}<small>${t.pos}e plaats</small></div>`; if (h._s !== s) { h._s = s; h.innerHTML = s; } }
function draw() {
  head(); if (!S) return set('w', mid('<h1>Ik hou van Holland</h1><p>Zodra het tv-scherm aanstaat, kun je meedoen.</p>'));
  if (!me) return chooser();
  const q = S.phase === 'q' ? S.q : null, tm = PTEAM[me];
  if (S.paused) return set('pz' + S.ev, mid('<h1>Pauze</h1><p>We gaan zo verder.</p>'));
  switch (S.phase) {
    case 'lobby': return set('lob', mid(`<h1>${PNAME[me]} doet mee!</h1><p>${WIE(me).map(p => p.name).join(' en ')}, dit is jullie teamtelefoon. Leg hem tussen jullie in en kijk naar de tv.</p><button class="lk" data-a="weg">Ander team kiezen</button>`));
    case 'intro': return set('int', mid('<h1>De show begint!</h1><p>Kijk naar de tv.</p>'));
    case 'roundIntro': return set('ri' + S.round, mid(`<h2>Ronde ${S.round}</h2><h1>${esc(ROUNDS[S.round].title)}</h1><p>${esc(ROUNDS[S.round].sub)}</p>`));
    case 'standings': return set('sd' + S.round + S.ev, mid('<h1>De stand</h1><p>Kijk naar de tv. Tromgeroffel…</p>'));
    case 'tieIntro': return set('ti' + S.ev, mid(`<h1>Gelijkspel!</h1><p>${S.tie.includes(tm) ? 'Jullie krijgen zo een schattingsvraag. Zit zo dicht mogelijk bij het goede antwoord.' : 'De andere teams krijgen een beslissende vraag.'}</p>`));
    case 'drum': return set('dr', mid('<h1>De uitslag komt eraan…</h1><p>Houd elkaar vast.</p>'));
    case 'winner': { const w = S.winner === tm, b = S.stats[me]; if (key !== 'wn' && w) buzz([80, 60, 80, 60, 300]); return set('wn', mid(`<div class="rs" style="background:${w ? '#18a34a' : '#33406b'}">${w ? '1' : S.teams.find(x => x.id === tm).pos}</div><h1>${w ? 'Gewonnen!' : TEAMS.find(t => t.id === S.winner).name + ' wint'}</h1><p>Jullie hadden ${b.ok} antwoorden goed en waren ${b.fast} keer de snelste.</p>`)); }
    case 'wheel': { const w = S.w, my = w.team === me, wn = PNAME[w.player]; if (w.step === 'ready' && my) { if (key !== 'wr' + S.ev) buzz([60, 50, 60]); return set('wr' + S.ev, mid(`<h1>${w.dbl ? 'Dubbel! Nog een keer' : wn + ' mag draaien!'}</h1><p>Geef de telefoon aan ${wn}.</p><button class="dr" data-a="spin">Draai!</button>`)); } return set('wx' + S.ev, mid(`<h1>${w.step === 'ready' ? wn + ' gaat draaien' : w.step === 'spin' ? 'Het rad draait…' : my ? 'Zo komt jullie vraag' : 'Zo komt de vraag'}</h1><p>${my ? 'Overleggen mag.' : 'Jullie kunnen straks 10 punten meepakken.'}</p>`)); }
    case 'desc': return desc(S.d);
  }
  if (!q) return; const el = q.elig.includes(me);
  if (q.step === 'cat') { out = null; pick = null; return set('qc' + q.id, mid(`<h2>${q.wheel ? 'Beurt' : 'Vraag'} ${q.i} van ${q.n}</h2><h1>${esc(q.cat)}</h1><p>Zet je schrap…</p>`)); }
  if (q.step === 'reveal') { const r = q.res[me]; if (!r) return set('qr' + q.id, mid(`<h1>${esc(q.type === 'est' ? Number(q.a).toLocaleString('nl-NL') + ' ' + q.unit : q.a)}</h1><p>${esc(q.fact)}</p>`)); const est = q.type === 'est', half = r.part === 1, good = r.ok || half || r.pts > 0, k = 'qr' + q.id + r.ok + r.pts; if (key !== k && r.ok) buzz([40, 40, 90]);
    return set(k, mid(`<div class="rs pop" style="background:${good ? '#18a34a' : r.v == null ? '#33406b' : '#c21822'}">${est ? (r.rank ? r.rank + 'e' : '–') : r.ok ? '✓' : half ? '½' : r.v == null ? '–' : '✕'}</div><div class="pt">${r.pts > 0 ? '+' + r.pts : r.pts < 0 ? '−' + -r.pts : r.v == null ? 'Geen antwoord' : '0 punten'}</div><p>Het juiste antwoord:</p><h1>${esc(est ? Number(q.a).toLocaleString('nl-NL') + ' ' + q.unit : q.a)}${q.artist ? '<br><span style="font-size:26px;color:var(--goud)">' + esc(q.artist) + '</span>' : ''}</h1>${r.fast ? '<p>Jullie waren de snelste: bonus!</p>' : ''}`)); }
  if (!el) return set('qn' + q.id + q.step, mid(`<h1>Even toekijken</h1><p>${esc(q.q)}</p>`));
  if (q.step === 'lock') return set('ql' + q.id, mid(`<h1>Tijd is om!</h1><p>${priv.q === q.id ? 'Jullie antwoord is binnen.' : 'Jullie hebben geen antwoord verstuurd.'}</p>`));
  const k = 'qa' + q.id, prevA = priv.q === q.id ? priv.v : null; if (key !== k) { buzz(50); const inp = (id, ph, im = 'text', v = '') => `<input id="${id}" type="text" inputmode="${im}" enterkeyhint="send" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="80" placeholder="${ph}" value="${esc(v)}">`;
    const body = q.type === 'mc' ? `<div class="os">${q.opts.map((o, i) => `<button class="ob" data-i="${i}" style="--k:${KL[i]}"><b>${'ABCD'[i]}</b>${esc(o)}</button>`).join('')}</div>` : q.type === 'music' ? `<form><div style="display:grid;gap:14px"><label>Titel${inp('i1', 'Hoe heet het liedje?', 'text', prevA && prevA.t)}</label><label>Artiest${inp('i2', 'Van wie is het?', 'text', prevA && prevA.a)}</label><button class="go">Verstuur</button></div></form>` : `<form><div style="display:grid;gap:14px">${inp('i1', q.type === 'est' ? 'Jullie schatting' + (q.unit ? ' (' + q.unit + ')' : '') : q.num ? 'Jaartal' : 'Jullie antwoord', q.type === 'est' ? 'decimal' : q.num ? 'numeric' : 'text', prevA)}<button class="go">Verstuur</button></div></form>`;
    set(k, `<div class="tb"><i id="tb"></i></div>${q.slogan ? `<div class="sl">${esc(q.slogan)}</div>` : ''}<div class="q">${esc(q.q)}</div>${body}<div id="sv" class="ok w" role="status"></div>`); if (q.type !== 'mc') { const f = $('form'); f.onsubmit = e => { e.preventDefault(); const a = $('#i1').value.trim(), b = $('#i2') && $('#i2').value.trim(); if (!a && !b) return $('#i1').focus(); if (q.type === 'est' && E.parseNum(a) == null) { const s = $('#sv'); s.className = 'ok w'; s.textContent = 'Vul een getal in.'; return; } send(q.type === 'music' ? { t: a, a: b } : a); if (q.type !== 'music' || (a && b)) document.activeElement.blur(); }; if (matchMedia('(pointer:fine)').matches) $('#i1').focus(); } }
  mark();
}
function desc(d) {
  const a = PNAME[d.player], b = PNAME[d.partner], tm = PTEAM[me]; if (d.team === me) {
    if (d.step === 'ready') { if (key !== 'da' + S.ev) buzz([60, 50, 60]); return set('da' + S.ev, mid(`<h1>Geef de telefoon aan ${a}</h1><p>${a} omschrijft, ${b} raadt en kijkt niet mee. Noem het woord zelf niet, ook geen deel ervan. Ging het mis? Druk op Pas.</p><button class="dr" data-a="dstart">Start</button>`)); }
    if (d.step === 'count') return set('dc', mid('<h1>Klaar voor de start…</h1>'));
    if (d.step === 'run' && priv.word) return set('dw' + priv.k, `<div class="tb"><i id="tb"></i></div>${mid(`<h2 style="color:var(--goud)">${esc(priv.wc)}</h2><div class="wo">${esc(priv.word)}</div><p>${d.good} goed</p>`)}<div class="gp"><button class="p" data-a="pas" data-k="${priv.k}">Pas</button><button class="g" data-a="goed" data-k="${priv.k}">Goed!</button></div>`); }
  if (d.step === 'result') return set('dr' + S.ev + d.good, mid(`<div class="pt">${d.good} goed</div><h1>${TEAMS.find(t => t.id === d.team).name}</h1><p>${d.good * 10} punten erbij</p>`));
  return set('dx' + S.ev, mid(`<h1>${a} en ${b} zijn aan de beurt</h1><p>${tm === d.team ? '' : 'Let op: wordt het woord zelf genoemd? Roep dan “Betrapt!” Dat woord telt niet.'}</p>`));
}
function chooser() { if (want) return set('bez' + want, mid(`<h1>${PNAME[want]} doet al mee</h1><p>Er speelt al een andere telefoon voor dit team. Wil je het overnemen?</p><button class="go" data-a="force">Ja, deze telefoon speelt verder</button><button class="lk" data-a="terug">Terug</button>`)); document.body.className = ''; const s = UNITS.map(p => S.players[p.id].on ? 1 : 0).join(''); set('kies' + s + note, `<div style="text-align:center;padding:10px 0"><h1>Welk team zijn jullie?</h1><p style="margin-top:8px">${note || 'Eén telefoon per team is genoeg.'}</p></div>${TEAMS.map(t => `<button class="tk nt t-${t.id}" data-p="${t.id}"><span class="tf">${duoF(t.id, '')}</span><span><b>${t.name}</b>${t.players.join(' & ')}${S.players[t.id].on ? '<small>doet al mee</small>' : ''}</span></button>`).join('')}`); }
function set(k, h) { if (key === k) return; key = k; m.innerHTML = h; scrollTo(0, 0); }
m.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.p) return join(b.dataset.p); if (b.dataset.i != null) return send(+b.dataset.i);
  switch (b.dataset.a) { case 'spin': K.send({ t: 'spin', pid: me }); buzz([30, 30, 200]); b.disabled = true; setTimeout(() => (b.disabled = false), 1500); break; case 'dstart': K.send({ t: 'dstart', pid: me }); break; case 'goed': case 'pas': if (b._d) return; m.querySelectorAll('.gp button').forEach(x => { x._d = 1; setTimeout(() => (x._d = 0), 900); }); K.send({ t: 'dmark', pid: me, ok: b.dataset.a === 'goed', k: +b.dataset.k }); buzz(b.dataset.a === 'goed' ? 60 : 25); break; case 'weg': K.send({ t: 'leave', pid: me }); store(null); key = ''; draw(); break; case 'force': { const w = want; join(w, false, true); } break; case 'terug': want = null; key = ''; draw(); } });
(function f() { requestAnimationFrame(f); const t = $('#tb'); if (!t || !S) return; const r = K.left(); if (r == null) return; const x = Math.min(1, r / 1000 / (S.phase === 'desc' ? 60 : S.q ? S.q.tl : S.dur)); t.style.transform = `scaleX(${x})`; t.classList.toggle('n', r < 5000); })();
if (me) join(me, true); draw();
})();
