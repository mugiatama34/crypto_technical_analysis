#!/usr/bin/env node
// Ön kayıtlı ölçüm: X'ten giriş, üçgenin E'si ve kesişimde RSI maddesi (docs/arastirma/on-kayit-ders-kurulumlari.md). Veri: 36 aylık 1H önbellek.
//   node backtest/lab/ders-kurulumlari.mjs            → docs/backtest/ders-kurulumlari.json
//   --coins ADA,LINK --out <klasör>                   deneme (sayı yazmaz)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { simulateTrade } from '../engine.js';
import { attachBtc } from './run.mjs';
import { BASE, summary, verdictOf } from './elliott-hoca.mjs';
import { to4h, idxAt, asOfTail, planOk, h1Atr, EH } from './elliott-hoca.js';
import { zigzag } from '../../src/core/zigzag.js';
import { seriKos, farkAraligi, karar } from './hoca-kontrol.mjs';
import { xSinyali, ucgenSinyali, rsiOku } from '../../src/scan/dersler.js';

const FILLED = new Set(['stopped', 'tp1_be', 'tp2', 'timeout', 'tp1_timeout', 'time_stop']);
const SIM = { '1H': { ...BASE, maxHoldBars: 480, tpScheme: 'half_be' }, '4H': { ...BASE, maxHoldBars: 120, tpScheme: 'half_be' } };
const TUR = { x: [4, xSinyali], e: [6, ucgenSinyali] };

/** O ana kadarki dönüşlerle görülen kurulumlar: [{ i, s, pts, k, atr }]. */
export function kurulumlar(c, tur) {
  const atr = h1Atr(c), [n, f] = TUR[tur], zz = EH.ks.map((k) => zigzag(c, atr, k)), out = [], gor = new Set();
  for (let i = 60; i < c.length; i++) for (let z = 0; z < zz.length; z++) {
    const { pivots, tentative } = asOfTail(zz[z], c, i, 6);
    for (const l of tentative ? [pivots, [...pivots, tentative]] : [pivots]) {
      if (l.length < n) continue; const pts = l.slice(-n), key = `${z}:${pts.map((p) => p.i).join('-')}`; if (gor.has(key)) continue;
      const s = f(pts, { mum: c, atr: atr[i], k: EH.ks[z] }); if (!s) continue;
      const u = (s.d * (c[i].close - s.giris)) / atr[i]; if (u <= 0 || u > EH.maxDistAtr) continue;
      const son = pts.at(-1).i; let degdi = false; for (let q = son + 1; q <= i; q++) if (s.d === 1 ? c[q].low <= s.giris : c[q].high >= s.giris) { degdi = true; break; }
      if (degdi) continue; gor.add(key); out.push({ i, s, pts, k: EH.ks[z], atr: atr[i] });
    }
  }
  return out;
}
export function turKos(coin, tf, c, h1, tur) {
  const out = []; let dolu = -1;
  for (const { i, s, pts, atr } of kurulumlar(c, tur)) {
    if (i <= dolu || i + 1 >= c.length) continue;
    const p = { d: s.d, direction: s.d === 1 ? 'long' : 'short', entry: s.giris, stop: s.stop, tp1: s.h1, tp2: s.h2, inZone: false, atr, expireBars: Math.max(20, Math.min(200, pts.at(-1).i - pts[0].i)) }; if (!planOk(p, EH)) continue;
    const r = simulateTrade(p, c, i + 1, tf, { ...SIM[tf], ...(tf === '4H' ? { lowerCandles: h1 } : {}) }); if (r.outcome === 'invalid') continue;
    dolu = i + (r.waitBars || 1) + (r.bars || 0); out.push({ coin, tf, direction: p.direction, time: c[i].time, entry: p.entry, stop: p.stop, tp1: p.tp1, tp2: p.tp2, ...r });
  }
  return out;
}
/** Kesişim işlemlerine dolum anındaki RSI maddesi (dolum mumundan önceki kapanmış mumlar). */
export function rsiEtiketle(l, c) {
  for (const t of l) { if (!t.tags) continue; const f = idxAt(c, t.time) + (t.waitBars || 1), b = Math.max(0, f - 400), mum = c.slice(b, f), [, P1, A, B] = t.pts; if (P1.i < b) { t.rsi = null; continue; }
    const r = rsiOku({ mum, d: t.direction === 'long' ? 1 : -1, once: { i: A.i - b, price: A.price }, bas: P1.i - b - 3, donus: B.i - b, ucFiyat: t.entry }); t.rsi = { ok: r.ok, uyumsuz: r.uyumsuz, kirik: r.kirik != null }; }
}

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : d; };
async function main() {
  const out = arg('out', 'docs/backtest'), sec = arg('coins', null)?.split(','), dir = 'backtest/cache/elliott';
  if (sec && path.resolve(out) === path.resolve('docs/backtest')) { console.error('Deneme koşusu docs/backtest\'e yazmaz: --out ver.'); process.exit(2); }
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')), split = run.startMs + (run.endMs - run.startMs) * 2 / 3, X = [], E = [], K = []; let btc = null, n = 0;
  for (const c of run.coins) {
    if (sec && !sec.includes(c.coin) && c.coin !== 'BTC') continue;
    const h1 = await getHistoryCached(c.instId, '1H', run.startMs, run.endMs, { cacheDir: dir }); if (c.coin === 'BTC') btc = h1;
    if (h1.length < 1500 || (sec && !sec.includes(c.coin))) continue; n++;
    for (const [tf, s] of [['1H', h1], ['4H', to4h(h1)]]) { X.push(...turKos(c.coin, tf, s, h1, 'x')); E.push(...turKos(c.coin, tf, s, h1, 'e')); const k = seriKos(c.coin, tf, s, h1); rsiEtiketle(k, s); K.push(...k); }
  }
  const btc4 = to4h(btc), kap = (tf, t) => { const c = tf === '4H' ? btc4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; }; for (const l of [X, E, K]) attachBtc(l, kap, 0.05);
  const S = (l, f = () => true) => summary(l.filter(f), split), L = K.filter((t) => t.rsi), v = L.filter((t) => t.rsi.ok), y = L.filter((t) => !t.rsi.ok), V = S(v), Y = S(y), fark = farkAraligi(v, y), sx = S(X), se = S(E);
  const rep = { meta: { prereg: 'docs/arastirma/on-kayit-ders-kurulumlari.md', deneme: !!sec, coin: n, startMs: run.startMs, endMs: run.endMs, split, plan: { x: X.length, e: E.length }, dolan: { x: X.filter((t) => FILLED.has(t.outcome)).length, e: E.filter((t) => FILLED.has(t.outcome)).length, kesisim: L.length }, generatedAt: Date.now() },
    primary: { x: { ...sx, karar: verdictOf(sx) }, e: { ...se, karar: verdictOf(se) }, rsi: { var: V, yok: Y, fark, karar: karar(V, Y, fark) } },
    info: { 'X 1H': S(X, (t) => t.tf === '1H'), 'X 4H': S(X, (t) => t.tf === '4H'), 'E 1H': S(E, (t) => t.tf === '1H'), 'E 4H': S(E, (t) => t.tf === '4H'), 'RSI uyumsuzluk var': S(L, (t) => t.rsi.uyumsuz), 'RSI uyumsuzluk yok': S(L, (t) => !t.rsi.uyumsuz), 'RSI çizgisi kırık': S(L, (t) => t.rsi.kirik), 'RSI çizgisi kırık değil': S(L, (t) => !t.rsi.kirik), 'yavaş + RSI': S(L, (t) => t.rsi.ok && t.tags.yavas) } };
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'ders-kurulumlari.json'), JSON.stringify(rep));
  if (sec) { console.log('deneme bitti', JSON.stringify(rep.meta.plan), JSON.stringify(rep.meta.dolan), 'RSI var/yok', v.length, y.length); return; }
  const satir = (ad, s) => console.log(ad.padEnd(26), ...['train', 'valid'].map((x) => `| n${String(s[x].n).padStart(5)} R ${s[x].avgR} PF ${s[x].pf} hedge ${s[x].hedgedR} eniyiayhariç ${s[x].robustR}`));
  console.log(`X: ${rep.primary.x.karar} · E: ${rep.primary.e.karar} · RSI: ${rep.primary.rsi.karar}`, fark); satir('X', sx); satir('E', se); satir('RSI var', V); satir('RSI yok', Y); for (const [a, s] of Object.entries(rep.info)) satir(a, s);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
