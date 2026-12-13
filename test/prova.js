// Prova l'app contro i servizi veri: stampa i risultati e salva gli screenshot.
const { chromium } = require('playwright');
const out = s => console.log(s);
async function treni(nome, one, t, modes) {
  const u = 'https://api.transitous.org/api/v6/one-to-all?' + new URLSearchParams({ one, maxTravelTime: '60', time: t.toISOString(), transitModes: modes, preTransitModes: 'WALK', maxPreTransitTime: '900' });
  const j = await (await fetch(u, { headers: { 'User-Agent': 'dove-arrivo/1.0 (github.com/francesco-tagliani/ai)' } })).json();
  const tr = (j.all || []).filter(x => x.k > 0);
  out(nome + ' [' + modes + ']: ' + (j.all || []).length + ' fermate, ' + tr.length + ' con mezzi. Esempi: ' + tr.slice(0, 6).map(x => x.place.name + ' ' + x.duration + 'min k' + x.k + ' ' + (x.place.modes || []).join('/')).join(' | '));
}
async function api() {
  { const t = new Date(); t.setUTCHours(9, 0, 0, 0); while ([0, 6].includes(t.getUTCDay())) t.setUTCDate(t.getUTCDate() + 1);
    await treni('Bologna Centrale', '44.5056,11.3430', t, 'RAIL');
    await treni('Bologna Centrale', '44.5056,11.3430', t, 'TRANSIT');
    await treni('Casalecchio Garibaldi', '44.4752,11.2780', t, 'TRANSIT');
    await treni('Casalecchio Garibaldi', '44.4752,11.2780', t, 'RAIL'); }
  const t = new Date(); t.setUTCHours(9, 0, 0, 0); // un giorno feriale alle 10 italiane
  while ([0, 6].includes(t.getUTCDay())) t.setUTCDate(t.getUTCDate() + 1);
  const u = 'https://api.transitous.org/api/v6/one-to-all?' + new URLSearchParams({ one: '44.4760,11.2756', maxTravelTime: '60', time: t.toISOString(),
    transitModes: 'RAIL,SUBURBAN,REGIONAL_RAIL,REGIONAL_FAST_RAIL,LONG_DISTANCE,HIGHSPEED_RAIL,NIGHT_RAIL,METRO', preTransitModes: 'WALK', maxPreTransitTime: '900' });
  const r = await fetch(u, { headers: { 'User-Agent': 'dove-arrivo/1.0 (github.com/francesco-tagliani/ai)' } }); const txt = await r.text(); out('raw: ' + txt.slice(0, 300)); const j = JSON.parse(txt);
  out('API transitous ' + r.status + ' fermate: ' + (j.all || []).length);
  for (const x of (j.all || []).filter(x => /Bologna/i.test(x.place.name)).slice(0, 8)) out('  ' + x.place.name + ' duration=' + x.duration + ' k=' + x.k);
  const v = await fetch('https://valhalla1.openstreetmap.de/isochrone?json=' + encodeURIComponent(JSON.stringify({ locations: [{ lat: 44.476, lon: 11.2756 }], costing: 'auto', contours: [{ time: 30 }], polygons: true })));
  out('API valhalla ' + v.status);
  const n = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=Silla', { headers: { 'User-Agent': 'dove-arrivo-test' } });
  out('API nominatim ' + n.status + ' ' + JSON.stringify((await n.json())[0]?.display_name));
}
async function ui() {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 860 } });
  p.on('pageerror', e => out('ERRORE pagina: ' + e.message));
  p.on('response', async r => { if (r.url().includes('transitous')) { out('pagina->transitous ' + r.status() + ' ' + decodeURIComponent(r.url()).slice(0, 400)); out('  risposta: ' + (await r.text().catch(() => '')).slice(0, 600)); } });
  await p.goto('http://localhost:8000/'); await p.waitForTimeout(1500);
  const step = async (name, fn) => { await fn(); await p.waitForFunction(() => !/Calcolo|Cerco|Carico/.test(document.querySelector('#msg').textContent), null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500); out(name + ': ' + await p.textContent('#msg')); await p.screenshot({ path: 'shot-' + name + '.png' }); };
  await step('cerca-casalecchio', async () => { await p.fill('#q', 'Casalecchio di Reno'); await p.press('#q', 'Enter'); await p.waitForTimeout(3000); });
  await step('auto-30min', async () => { await p.click('#modes >> text=Auto'); await p.click('#times >> text=30 min'); });
  await step('treno-1h', async () => { await p.click('#modes >> text=Treno'); await p.click('#times >> text=1 h'); });
  await step('treno-1h-feriale', async () => { await p.fill('#dep', '2026-12-14T10:00'); await p.dispatchEvent('#dep', 'change'); });
  await step('aereo-6h', async () => { await p.click('#modes >> text=Aereo'); await p.click('#times >> text=6 h'); });
  await step('cerca-silla-piedi', async () => { await p.click('#modes >> text=A piedi'); await p.fill('#q', 'Silla, Gaggio Montano'); await p.press('#q', 'Enter'); await p.waitForTimeout(3000); });
  await step('montagne', async () => { await p.click('#lay'); });
  await step('satellite', async () => { await p.click('#lay'); });
  await b.close();
}
(async () => { await api().catch(e => out('API errore ' + e.message)); })();
