/* VERBINDING – drie manieren, dezelfde berichten:
   1. lokaal   : server.js op je laptop (WebSocket via wifi)
   2. supabase : Supabase Realtime (voor GitHub Pages)
   3. proef    : alleen tabbladen in dezelfde browser, om te oefenen            */
(function (root) {
'use strict';
const C = root.SHOW_CONFIG || {};
async function detect() {
  const u = new URLSearchParams(location.search); if (u.has('proef')) return { mode: 'proef' };
  try { const c = new AbortController(); const t = setTimeout(() => c.abort(), 2500); const r = await fetch('lokaal.json', { cache: 'no-store', signal: c.signal }); clearTimeout(t); if (r.ok) { const j = await r.json(); if (j.lokaal) return { mode: 'lokaal', ip: j.ip, port: j.port }; } } catch (e) {}
  if (C.supabaseUrl && C.supabaseKey) return { mode: 'supabase' };
  return { mode: 'proef' };
}
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('laden mislukt: ' + src)); document.head.appendChild(s); }); }
async function connect(onmsg, onstatus) {
  const info = await detect(), room = 'ihvh-' + (C.kamer || 'kerst2026'); let status = 'verbinden'; const set = s => { if (s !== status) { status = s; onstatus(s); } };
  const api = { info, room, get status() { return status; }, send() { return false; }, kick() {} }; onstatus(status);
  if (info.mode === 'proef') { const bc = new BroadcastChannel(room); bc.onmessage = e => onmsg(e.data); api.send = m => { bc.postMessage(m); return true; }; setTimeout(() => set('verbonden')); return api; }
  if (info.mode === 'lokaal') {
    let ws, back = 500; const open = () => { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?k=' + encodeURIComponent(room)); ws.onopen = () => { back = 500; set('verbonden'); }; ws.onmessage = e => { try { onmsg(JSON.parse(e.data)); } catch (x) {} }; ws.onclose = () => { set('weg'); setTimeout(open, back); back = Math.min(5000, back * 1.6); }; ws.onerror = () => ws.close(); };
    open(); api.send = m => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; }; api.kick = () => { if (ws && ws.readyState > 1) return; try { ws.send('{"t":"_"}'); } catch (e) { ws.close(); } }; return api;
  }
  await loadScript('vendor/supabase.js');
  const sb = root.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 30 } } });
  let ch, gen = 0, timer; const open = async () => { const g = ++gen; clearTimeout(timer); if (ch) { const o = ch; ch = null; try { await sb.removeChannel(o); } catch (e) {} } if (g !== gen) return;
    ch = sb.channel(room, { config: { broadcast: { self: false, ack: false } } }); ch.on('broadcast', { event: 'm' }, p => onmsg(p.payload));
    ch.subscribe(st => { if (g !== gen) return; if (st === 'SUBSCRIBED') set('verbonden'); else { set('weg'); clearTimeout(timer); timer = setTimeout(open, 2000); } }); };
  open(); api.send = m => { if (status !== 'verbonden' || !ch) return false; ch.send({ type: 'broadcast', event: 'm', payload: m }); return true; };
  api.kick = () => { if (status !== 'verbonden') open(); }; api.reopen = open; return api;
}
root.NET = { connect, detect };
})(window);
