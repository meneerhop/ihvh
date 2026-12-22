/* MUZIEKFRAGMENTEN EN FOTO'S
   Volgorde muziek: eigen bestand audio/<vraagnummer>.mp3 > officieel voorproefje (Deezer) > voorproefje (Apple iTunes). */
(function (root) {
const E = root.IHVH; let nr = 0;
function jsonp(url, param = 'callback', ms = 7000) { return new Promise((ok, no) => { const n = '__jp' + (++nr), s = document.createElement('script'), done = () => { delete root[n]; s.remove(); clearTimeout(t); }, t = setTimeout(() => { root[n] = () => {}; s.remove(); no(Error('traag')); }, ms); root[n] = d => { done(); ok(d); }; s.onerror = () => { done(); no(Error('fout')); }; s.src = url + (url.includes('?') ? '&' : '?') + param + '=' + n; document.head.appendChild(s); }); }
const has = async u => { try { const r = await fetch(u, { method: 'HEAD', cache: 'no-store' }); return r.ok && !/text\/html/.test(r.headers.get('content-type') || ''); } catch (e) { return false; } };
const cache = {};
async function song(q) {
  const c = cache[q.id]; if (c && Date.now() - c.at < 5 * 60e3) return c;
  const keep = o => (cache[q.id] = { ...o, at: Date.now() });
  for (const x of ['mp3', 'm4a']) if (await has(`audio/${q.id}.${x}`)) return keep({ url: `audio/${q.id}.${x}`, src: 'eigen bestand' });
  const good = (t, a) => E.matches(a, [q.artist, ...(q.artistAlt || [])]) && E.matches(t.replace(/\(.*?\)/g, ''), [q.a, ...(q.alt || [])]);
  if (q.dz) try { const d = await jsonp(`https://api.deezer.com/track/${q.dz}?output=jsonp`); if (d && d.preview) return keep({ url: d.preview, src: 'Fragment via Deezer' }); } catch (e) {}
  try { const d = await jsonp(`https://api.deezer.com/search?limit=8&output=jsonp&q=${encodeURIComponent(q.artist + ' ' + q.a)}`); const h = (d.data || []).find(x => x.preview && good(x.title, x.artist.name)); if (h) return keep({ url: h.preview, src: 'Fragment via Deezer' }); } catch (e) {}
  try { const d = await jsonp(`https://itunes.apple.com/search?media=music&entity=song&limit=10&country=NL&term=${encodeURIComponent(q.artist + ' ' + q.a)}`); const h = (d.results || []).find(x => x.previewUrl && good(x.trackName, x.artistName)); if (h) return keep({ url: h.previewUrl, src: 'Fragment via Apple Music' }); } catch (e) {}
  return null;
}
const imgs = {}; const tryImg = u => new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth > 50 ? u : null); i.onerror = () => ok(null); i.src = u; setTimeout(() => ok(null), 12000); });
async function photo(q) { if (imgs[q.id]) return imgs[q.id]; for (const x of ['jpg', 'png', 'webp']) if (await has(`fotos/${q.id}.${x}`)) return (imgs[q.id] = await tryImg(`fotos/${q.id}.${x}`)); if (!q.img) return null; let u = await tryImg(q.img); if (!u) { await new Promise(r => setTimeout(r, 1200)); u = await tryImg(q.imgPage.replace('/wiki/File:', '/wiki/Special:FilePath/') + '?width=1280'); } return (imgs[q.id] = u); }
root.MEDIA = { song, photo };
})(window);
