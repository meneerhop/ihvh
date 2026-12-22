/* Gedeeld door telefoon en regie: verbinding houden en altijd de laatste spelstand hebben */
(function (root) {
const dev = (() => { try { let d = localStorage.getItem('ihvh-dev'); if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('ihvh-dev', d); } return d; } catch (e) { return Math.random().toString(36).slice(2); } })();
root.KLANT = async function (h) {
  const K = { dev, S: null, at: 0, net: null, n: -1, host: null, live: false, send: m => K.net && K.net.send({ ...m, dev }) };
  const msg = m => { if (m.t === 's') { if (K.host === m.h && m.n < K.n) return; K.host = m.h; K.n = m.n; K.S = m.s; K.at = performance.now(); live(true); h.state(m.s); } else if (m.dev === dev && h[m.t]) h[m.t](m); else if (m.t === 'a' && h.a) h.a(m); else if (m.t === 'foto' && h.foto) h.foto(m); };
  const live = v => { if (v !== K.live) { K.live = v; h.status(v ? 'ok' : (K.net && K.net.status === 'verbonden' ? 'tv' : 'net')); } };
  K.left = () => { const s = K.S; return !s || s.rem == null ? null : s.paused ? s.rem : Math.max(0, s.rem - (performance.now() - K.at)); };
  h.status('net'); K.net = await root.NET.connect(msg, s => { if (s === 'verbonden') { h.status(K.live ? 'ok' : 'tv'); setTimeout(() => K.send({ t: 'hi' }), 50); h.up && h.up(); } else { K.live = false; h.status('net'); } });
  setInterval(() => { if (performance.now() - K.at > 7500) { live(false); if (K.net.status === 'verbonden') K.send({ t: 'hi' }); } }, 1500);
  const wake = () => { if (document.hidden) return; K.net.kick(); K.send({ t: 'hi' }); h.up && h.up(); lock(); }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake);
  const lock = () => { try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {} }; addEventListener('pointerdown', lock, { once: true }); return K;
};
})(window);
