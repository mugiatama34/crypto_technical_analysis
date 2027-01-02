#!/usr/bin/env node
// Ön kayıtlı ölçüm: itkinin 0,618'i × ilk bacağın (P1→A) −0,236'sı (docs/arastirma/on-kayit-kesisim-236.md).
//   node backtest/lab/kesisim-236.mjs   → docs/backtest/kesisim-236.json (8 süreç)
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { simulateTrade } from '../engine.js';
import { MIN_N } from '../report.js';
import { attachBtc } from './run.mjs';
import { BASE, summary } from './elliott-hoca.mjs';
import { EH, asOfTail, to4h, idxAt, h1Atr, blindPlan } from './elliott-hoca.js';
import { farkAraligi } from './hoca-kontrol.mjs';
import { eskiOku, ESKI } from './eski-veri.mjs';
import { zigzag } from '../../src/core/zigzag.js';

const ln = Math.log;
/** Dört dönüşte iki seviye (log): { d, l618, l236, b, c127 } | null. Şekil şartları clusterSetups ile aynı. */
export function seviyeler([P0, P1, A, B], atrLog, o = EH.cluster) {
  const [p0, p1, a, b] = [P0, P1, A, B].map((p) => ln(p.price)), d = p1 > p0 ? 1 : -1, L = Math.abs(p1 - p0), la = Math.abs(a - p1), br = la > 0 ? (d * (b - a)) / la : -1;
  if (L < (o.minImpulseAtr ?? 3) * atrLog || d * (p1 - a) <= 0 || br < 0.382 || br > 1) return null;
  const l618 = p1 - d * 0.618 * L, l236 = a - d * 0.236 * la; const l127 = b - d * 1.272 * la;
  return { d, l618, l236, l127, b: br, fark: Math.abs(l618 - l236) / atrLog, c127: Math.abs(l618 - l127) / atrLog <= 0.5 };
}
/** mod 'kesisim': iki seviye ≤ 0,5 ATR, giriş ortası · 'yalin': kesişim aranmaz, giriş 0,618 · 'c127': 0,618 × 1,272 (yalnız sağlama: clusterSetups ile aynı çıkmalı). */
export function kurulumlar(c, mod = 'kesisim', o = EH) {
  const atr = h1Atr(c), out = [], seen = new Set(), zz = o.ks.map((k) => zigzag(c, atr, k));
  for (let i = 60; i < c.length; i++) for (let z = 0; z < zz.length; z++) {
    const { pivots, tentative } = asOfTail(zz[z], c, i), wins = [];
    if (pivots.length >= 4) wins.push(pivots.slice(-4)); if (tentative && pivots.length >= 3) wins.push([...pivots.slice(-3), tentative]);
    for (const w of wins) {
      const key = `${z}:${w.map((q) => q.i).join('-')}`; if (seen.has(key)) continue;
      const s = seviyeler(w, atr[i] / c[i].close); if (!s || (mod === 'kesisim' && s.fark > 0.5) || (mod === 'c127' && !s.c127)) continue;
      const l = mod === 'yalin' ? s.l618 : (s.l618 + (mod === 'c127' ? s.l127 : s.l236)) / 2, mid = Math.exp(l), d = s.d; if (d * (ln(w[2].price) - l) <= 0) continue;
      const dist = d * (c[i].close - mid); if (dist <= 0 || dist > o.maxDistAtr * atr[i]) continue;
      let deg = false; for (let q = w[3].i + 1; q <= i && !deg; q++) deg = d === 1 ? c[q].low <= mid : c[q].high >= mid; if (deg) continue;
      seen.add(key); out.push({ i, d, mid, atr: atr[i], P0: w[0].price, P1: w[1].price, k: o.ks[z], b: s.b, c127: s.c127, kes: s.fark <= 0.5, pts: w.map((p) => ({ i: p.i, price: p.price })) });
    }
  }
  return out;
}
const DOLDU = new Set(['stopped', 'tp1_be', 'tp2', 'timeout', 'tp1_timeout', 'time_stop']);
export function kos(coin, tf, c, h1, mod) {
  const out = []; let dolu = -1;
  for (const s of kurulumlar(c, mod)) {
    if (s.i <= dolu || s.i + 1 >= c.length) continue; const p = blindPlan(s); if (!p) continue;
    p.expireBars = Math.max(20, Math.min(200, 3 * (s.pts[1].i - s.pts[0].i)));
    const r = simulateTrade(p, c, s.i + 1, tf, { ...BASE, maxHoldBars: tf === '1H' ? 480 : 120, tpScheme: 'half_be', ...(tf === '4H' ? { lowerCandles: h1 } : {}) }); if (r.outcome === 'invalid') continue;
    dolu = s.i + (r.waitBars || 1) + (r.bars || 0); if (!DOLDU.has(r.outcome)) continue; const f = s.i + (r.waitBars || 1);
    out.push({ coin, tf, direction: p.direction, time: c[s.i].time, entry: p.entry, stop: p.stop, tp1: p.tp1, tp2: p.tp2, ...r, b: s.b, c127: s.c127, kes: s.kes, yavas: f - s.pts[1].i >= s.pts[1].i - s.pts[0].i });
  }
  return out;
}
export function karar(y, b) {
  if (y.train.n < MIN_N || y.valid.n < MIN_N || b.n < MIN_N) return 'sonuçsuz';
  return ['train', 'valid'].every((x) => y[x].avgR > 0 && y[x].pf > 1.1 && y[x].hedgedR > 0) && b.avgR > 0 ? 'geçti (aday)' : 'geçmedi';
}
const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : null; }, KL = 'backtest/cache/kesisim-236', BIL = 'backtest/cache/elliott', js = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
async function parca(no, of) {
  const b = js(path.join(BIL, 'run.json')), isler = [...js(path.join(ESKI.dir, 'run.json')).coins.map((c) => ({ d: 'yeni', coin: c.coin })), ...b.coins.map((c) => ({ d: 'bilinen', ...c }))], out = [];
  for (const [q, x] of isler.entries()) {
    if (q % of !== no) continue; const h1 = x.d === 'yeni' ? eskiOku(x.coin) : await getHistoryCached(x.instId, '1H', b.startMs, b.endMs, { cacheDir: BIL }); if (h1.length < 1500) continue;
    for (const [tf, c] of [['1H', h1], ['4H', to4h(h1)]]) for (const mod of ['kesisim', 'yalin']) out.push(...kos(x.coin, tf, c, h1, mod).map((t) => ({ ...t, d: x.d, mod })));
  }
  return out;
}
async function main() {
  const p = arg('parca'); if (p) { const [no, of] = p.split('/').map(Number); fs.mkdirSync(KL, { recursive: true }); fs.writeFileSync(path.join(KL, `${no}.json`), JSON.stringify(await parca(no, of))); return; }
  const N = 8, ben = fileURLToPath(import.meta.url); await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => execFile(process.execPath, ['--max-old-space-size=3000', ben, '--parca', `${i}/${N}`], (e, so, se) => (e ? no(new Error(se || e.message)) : ok())))));
  const hep = Array.from({ length: N }, (_, i) => js(path.join(KL, `${i}.json`))).flat(), b = js(path.join(BIL, 'run.json')), rep = { meta: { prereg: 'docs/arastirma/on-kayit-kesisim-236.md', generatedAt: Date.now() } };
  for (const d of ['yeni', 'bilinen']) {
    const L = hep.filter((t) => t.d === d), btc = d === 'yeni' ? eskiOku('BTC') : await getHistoryCached('BTC-USDT-SWAP', '1H', b.startMs, b.endMs, { cacheDir: BIL }), b4 = to4h(btc);
    attachBtc(L, (tf, t) => { const c = tf === '4H' ? b4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; }, 0.05);
    const [a, z] = d === 'yeni' ? [ESKI.bas, ESKI.son] : [b.startMs, b.endMs], split = a + (z - a) * 2 / 3, K = L.filter((t) => t.mod === 'kesisim'), Y = L.filter((t) => t.mod === 'yalin'), tum = (l) => (l.length ? summary(l, -Infinity).valid : { n: 0 }), B = (f) => tum(K.filter(f));
    rep[d] = { split, ana: summary(K, split), tum: tum(K), bilgi: { 'kesişim aranmadan': tum(Y), 'kesişim tutmayan': tum(Y.filter((t) => !t.kes)), fark: farkAraligi(K, Y.filter((t) => !t.kes)), yavaş: B((t) => t.yavas), hızlı: B((t) => !t.yavas), 'B %50–78,6': B((t) => t.b >= 0.5 && t.b <= 0.786), '1,272 de tutan': B((t) => t.c127), '1H': B((t) => t.tf === '1H'), '4H': B((t) => t.tf === '4H'), long: B((t) => t.direction === 'long'), short: B((t) => t.direction === 'short') } };
  }
  rep.karar = karar(rep.yeni.ana, rep.bilinen.tum); fs.writeFileSync('docs/backtest/kesisim-236.json', JSON.stringify(rep));
  const y = (ad, x) => console.log(ad.padEnd(30), `n ${x.n} R ${x.avgR} PF ${x.pf} hedge ${x.hedgedR} ga90 ${x.ci90}`);
  console.log('KARAR', rep.karar); for (const d of ['yeni', 'bilinen']) { console.log(`== ${d}`); y('ilk 2/3', rep[d].ana.train); y('son 1/3', rep[d].ana.valid); y('hepsi', rep[d].tum); for (const [k, v] of Object.entries(rep[d].bilgi)) k === 'fark' ? console.log('fark', JSON.stringify(v)) : y(k, v); }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
