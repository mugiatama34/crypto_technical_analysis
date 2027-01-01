#!/usr/bin/env node
// Ön kayıtlı ölçüm: stop son tepenin (long'da dibin) hemen önüne konsa sonuç iyileşir mi (docs/arastirma/on-kayit-tepe-stop.md).
//   node backtest/lab/tepe-stop.mjs   → docs/backtest/tepe-stop.json (8 süreç; veri: eski-veri.mjs + 36 aylık OKX önbelleği)
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { simulateTrade } from '../engine.js';
import { mulberry32, entryTimeOf, MIN_N } from '../report.js';
import { attachBtc } from './run.mjs';
import { BASE, summary } from './elliott-hoca.mjs';
import { to4h, idxAt, h1Atr } from './elliott-hoca.js';
import { seriKos } from './hoca-kontrol.mjs';
import { eskiOku, ESKI } from './eski-veri.mjs';

export const STOP = { tampon: 0.1, enUzak: 0.05 };
/** P0'ın 0,1 ATR girişe yakın tarafı; bugünkü stoptan uzak ve girişten en çok %5 değilse null. */
export function tepeStop({ p0, d, giris, stop, atr }, o = STOP) { const y = p0 + d * o.tampon * atr; return y > 0 && d * (stop - y) > 0 && (d * (giris - y)) / giris <= o.enUzak ? y : null; }
/** Eşli fark (yeni R − eski R), güne göre bloklu bootstrap, %95. */
export function esli(L, alan = 'R', reps = 4000) {
  const g = new Map(); for (const t of L) { const x = t.yeni[alan] - t[alan]; if (!Number.isFinite(x)) continue; const q = Math.floor(entryTimeOf(t) / 864e5), v = g.get(q) || [0, 0]; v[0] += x; v[1]++; g.set(q, v); }
  const G = [...g.values()], n = G.reduce((s, v) => s + v[1], 0), rnd = mulberry32(20270101), o = []; if (!n) return { n: 0, fark: null, ga95: null };
  for (let r = 0; r < reps; r++) { let a = 0, b = 0; for (let i = 0; i < G.length; i++) { const v = G[Math.floor(rnd() * G.length)]; a += v[0]; b += v[1]; } o.push(a / b); } o.sort((a, b) => a - b);
  const y = (p) => +o[Math.floor(p * (reps - 1))].toFixed(3); return { n, gun: G.length, fark: +(G.reduce((s, v) => s + v[0], 0) / n).toFixed(3), ga95: [y(0.025), y(0.975)] };
}
export function karar(y, b) {
  if (y.ilk.n < MIN_N || y.son.n < MIN_N) return 'sonuçsuz';
  return [y.ilk, y.son, y.ilkHedge, y.sonHedge, b.hepsi].every((x) => x.fark > 0) && y.hepsi.ga95[0] > 0 ? 'geçti (aday)' : 'geçmedi';
}
const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : null; }, KL = 'backtest/cache/tepe-stop', BIL = 'backtest/cache/elliott', js = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
async function parca(no, of) {
  const b = js(path.join(BIL, 'run.json')), isler = [...js(path.join(ESKI.dir, 'run.json')).coins.map((c) => ({ d: 'yeni', coin: c.coin })), ...b.coins.map((c) => ({ d: 'bilinen', ...c }))], out = { l: [], dolan: 0, sapma: 0 };
  for (const [q, x] of isler.entries()) {
    if (q % of !== no) continue; const h1 = x.d === 'yeni' ? eskiOku(x.coin) : await getHistoryCached(x.instId, '1H', b.startMs, b.endMs, { cacheDir: BIL }); if (h1.length < 1500) continue;
    for (const [tf, c] of [['1H', h1], ['4H', to4h(h1)]]) {
      const A = h1Atr(c), sim = { ...BASE, maxHoldBars: tf === '1H' ? 480 : 120, tpScheme: 'half_be', ...(tf === '4H' ? { lowerCandles: h1 } : {}) };
      for (const t of seriKos(x.coin, tf, c, h1)) {
        if (!t.tags) continue; out.dolan++; const d = t.direction === 'long' ? 1 : -1, i = idxAt(c, t.time), atr = A[i];
        const kos = (stop) => ({ coin: x.coin, tf, direction: t.direction, time: t.time, entry: t.entry, tp1: t.tp1, tp2: t.tp2, stop, ...simulateTrade({ d, direction: t.direction, entry: t.entry, stop, tp1: t.tp1, tp2: t.tp2, inZone: false, atr, expireBars: Math.max(20, Math.min(200, 3 * (t.pts[1].i - t.pts[0].i))) }, c, i + 1, tf, sim) });
        if (Math.abs(kos(t.stop).R - t.R) > 1e-9) out.sapma++;
        const s = tepeStop({ p0: t.pts[0].price, d, giris: t.entry, stop: t.stop, atr }); if (s == null) continue; const y = kos(s); delete t.pts; delete t.tags; out.l.push({ ...t, d: x.d, yeni: y });
      }
    }
  }
  return out;
}
async function main() {
  const p = arg('parca'); if (p) { const [no, of] = p.split('/').map(Number); fs.mkdirSync(KL, { recursive: true }); fs.writeFileSync(path.join(KL, `${no}.json`), JSON.stringify(await parca(no, of))); return; }
  const N = 8, ben = fileURLToPath(import.meta.url); await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => execFile(process.execPath, ['--max-old-space-size=3000', ben, '--parca', `${i}/${N}`], (e, so, se) => (e ? no(new Error(se || e.message)) : ok())))));
  const r = Array.from({ length: N }, (_, i) => js(path.join(KL, `${i}.json`))), b = js(path.join(BIL, 'run.json')), rep = { meta: { prereg: 'docs/arastirma/on-kayit-tepe-stop.md', dolan: r.reduce((s, x) => s + x.dolan, 0), sapma: r.reduce((s, x) => s + x.sapma, 0), generatedAt: Date.now() } }, KAR = new Set(['tp1_be', 'tp2', 'tp1_timeout']);
  for (const d of ['yeni', 'bilinen']) {
    const L = r.flatMap((x) => x.l).filter((t) => t.d === d), btc = d === 'yeni' ? eskiOku('BTC') : await getHistoryCached('BTC-USDT-SWAP', '1H', b.startMs, b.endMs, { cacheDir: BIL }), btc4 = to4h(btc), bak = (tf, t) => { const c = tf === '4H' ? btc4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; };
    attachBtc(L, bak, 0.05); attachBtc(L.map((t) => t.yeni), bak, 0.05);
    const [a, z] = d === 'yeni' ? [ESKI.bas, ESKI.son] : [b.startMs, b.endMs], split = a + (z - a) * 2 / 3, ilk = L.filter((t) => t.time < split), son = L.filter((t) => t.time >= split), s = L.filter((t) => t.outcome === 'stopped'), med = (v) => +v.sort((x, y) => x - y)[v.length >> 1].toFixed(4), tum = (l) => summary(l, -Infinity).valid;
    rep[d] = { split, hepsi: esli(L), ilk: esli(ilk), son: esli(son), ilkHedge: esli(ilk, 'hedgedR'), sonHedge: esli(son, 'hedgedR'), eski: tum(L), yeni: tum(L.map((t) => t.yeni)),
      bilgi: { stopOlan: s.length, yineStop: s.filter((t) => t.yeni.outcome === 'stopped').length, hedefeDonen: s.filter((t) => KAR.has(t.yeni.outcome)).length, tp1Eski: +(L.filter((t) => KAR.has(t.outcome)).length / L.length).toFixed(3), tp1Yeni: +(L.filter((t) => KAR.has(t.yeni.outcome)).length / L.length).toFixed(3), stopEski: med(L.map((t) => Math.abs(t.entry - t.stop) / t.entry)), stopYeni: med(L.map((t) => Math.abs(t.entry - t.yeni.stop) / t.entry)),
        ...Object.fromEntries([['1H', (t) => t.tf === '1H'], ['4H', (t) => t.tf === '4H'], ['long', (t) => t.direction === 'long'], ['short', (t) => t.direction === 'short']].map(([k, f]) => [k, esli(L.filter(f))])) } };
  }
  rep.karar = karar(rep.yeni, rep.bilinen); fs.writeFileSync('docs/backtest/tepe-stop.json', JSON.stringify(rep)); console.log(JSON.stringify(rep, null, 1));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
