#!/usr/bin/env node
// Ön kayıtlı ölçüm: 4. dalga, yavaş geliş şartıyla (docs/arastirma/on-kayit-dalga4-yavas.md; tanım kilitli).
//   node backtest/lab/dalga4-yavas.mjs                 → docs/backtest/dalga4-yavas.json (8 süreç; veri: eski-veri.mjs + 36 aylık OKX önbelleği)
//   --deneme BTC,ETH                                   yalnız sayı basar, sonuç basmaz, dosya yazmaz
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { simulateTrade } from '../engine.js';
import { MIN_N } from '../report.js';
import { attachBtc } from './run.mjs';
import { BASE, summary } from './elliott-hoca.mjs';
import { to4h, idxAt, h1Atr } from './elliott-hoca.js';
import { farkAraligi } from './hoca-kontrol.mjs';
import { eskiOku, ESKI } from './eski-veri.mjs';
import { zigzag } from '../../src/core/zigzag.js';
import { W4, logLevel, wave4Plan } from '../../src/ew/wave4.js';

export const D4 = { ks: W4.ks, enCokBekle: 200, minBacakAtr: 3 };
const HEPSI = { ...W4, minStopPct: -Infinity, minRR: -Infinity }; // yalnız şekil
const degdi = (m, d, p) => (d === 1 ? m.low <= p : m.high >= p);   // d yönündeki bacağın geri çekilmesi p'ye indi mi
const asti = (m, d, p) => (d === 1 ? m.high > p : m.low < p);

/** Onaylı dönüşler: her ölçekte art arda son dönüşler [0,1,2,3] (0 ve 1 yoksa yalnız bacak). i: onay mumu. Onay sırasıyla. */
export function onaylar(c, atr, o = D4) {
  const out = [];
  for (const k of o.ks) { const { pivots: P } = zigzag(c, atr, k); for (let j = 1; j < P.length; j++) if (P[j].at >= 60) out.push({ i: P[j].at, k, pts: P.slice(Math.max(0, j - 3), j + 1) }); }
  return out.sort((a, b) => a.i - b.i || a.k - b.k);
}
/** S1 kurulumları: onayda 0,382'ye değmemiş, aynı 2→3 bir kez. → [{ i, k, p2, p3, imp, plan }] */
export function kurulumlar(c, atr, { minStopPct = W4.minStopPct } = {}, o = D4) {
  const out = [], gor = new Set();
  for (const { i, k, pts } of onaylar(c, atr, o)) {
    if (pts.length < 4) continue; const p2 = pts[2], p3 = pts[3], key = `${p2.i}:${p3.i}`; if (gor.has(key)) continue;
    const w = wave4Plan(pts, atr[i], { ...W4, minStopPct }); if (!w) continue;
    let gec = false; for (let q = p3.i + 1; q <= i && !gec; q++) gec = degdi(c[q], w.d, w.entry); if (gec) continue;
    gor.add(key); const imp = p3.i - p2.i;
    out.push({ i, k, p2, p3, imp, plan: { ...w, tp1: p3.price, missTp: p3.price, expireBars: Math.min(o.enCokBekle, 3 * imp) } });
  }
  return out;
}
/** Bir kurulumu oynat. yavas: erken değme (süre < 2→3) işlemi iptal eder; limit ancak o süre dolunca açılır. waitBars onay mumundan sayılır. */
export function oynat(c, s, tf, sim, yavas = true) {
  const { plan: p, i } = s, bas = yavas ? Math.max(i + 1, s.p3.i + s.imp) : i + 1, son = i + 1 + p.expireBars; // limit [i+1, son) mumlarında geçerli
  for (let q = i + 1; q < Math.min(bas, son, c.length); q++) { if (degdi(c[q], p.d, p.entry)) return { outcome: 'erken', R: 0 }; if (p.d * ((p.d === 1 ? c[q].high : c[q].low) - p.missTp) >= 0) return { outcome: 'missed', R: 0 }; }
  if (bas >= son || bas >= c.length) return { outcome: 'expired', R: 0 };
  const r = simulateTrade({ ...p, expireBars: son - bas }, c, bas, tf, sim); if (!r.waitBars) return r;
  const f = bas + r.waitBars - 1; return { ...r, waitBars: f - i, f, entryTime: c[f].time, exitTime: c[f + r.bars].time, sure: f - s.p3.i, yavas: f - s.p3.i >= s.imp };
}
/** Coin × dilim → işlemler. Tek açık işlem: dolum sırasıyla, pozisyon açıkken gelen dolum alınmaz (cakisan: hepsi). */
export function kos(coin, tf, c, kur, sim, { yavas = true, cakisan = false } = {}) {
  const hep = kur.map((s) => ({ coin, tf, direction: s.plan.direction, time: c[s.i].time, entry: s.plan.entry, stop: s.plan.stop, tp1: s.plan.tp1, tp2: s.plan.tp2, imp: s.imp, k: s.k, ...oynat(c, s, tf, sim, yavas) })).filter((t) => t.outcome !== 'invalid');
  if (cakisan) return hep; let dolu = -1; const at = new Set();
  for (const t of hep.filter((x) => x.f != null).sort((a, b) => a.f - b.f || a.time - b.time)) { if (t.f <= dolu) at.add(t); else dolu = t.f + t.bars; }
  return hep.filter((t) => !at.has(t));
}
/**
 * S2: onaylı 2→3 bacakları (≥ 3 ATR), 0,382'ye değdikten sonra önce 3'ün ucu mu (asti 1), 0,618 mi (asti 0).
 * once: onaydan önce değip 0,618'e inmemişler de (sayım onaydan sonra). → { l: [{ time, sekil, asti, yavas }], belirsiz }
 */
export function donusler(c, atr, { once = false } = {}, o = D4) {
  const g = new Map(); let belirsiz = 0;
  for (const { i, pts } of onaylar(c, atr, o)) {
    const p3 = pts.at(-1), p2 = pts.at(-2), key = `${p2.i}:${p3.i}`; if (Math.abs(p3.price - p2.price) < o.minBacakAtr * atr[i]) continue;
    const d = p3.price > p2.price ? 1 : -1, e = logLevel(p2.price, p3.price, 0.382), z = logLevel(p2.price, p3.price, 0.618);
    let ilk = -1, dip = false; for (let q = p3.i + 1; q <= i; q++) { if (ilk < 0 && degdi(c[q], d, e)) ilk = q; if (degdi(c[q], d, z)) { dip = true; break; } }
    if (dip || (ilk >= 0 && !once)) continue;
    const v = g.get(key) || { p2, p3, d, e, z, i, ilk, sekil: false };
    if (i > v.i && (ilk >= 0 || v.ilk >= 0)) continue; // once: etiket sayımın başladığı andaki haliyle kalır
    v.sekil ||= pts.length === 4 && !!wave4Plan(pts, atr[i], HEPSI); g.set(key, v);
  }
  const l = [];
  for (const v of g.values()) {
    let f = v.ilk, s = null;
    if (f < 0) for (let q = v.i + 1; q < c.length; q++) { const a = degdi(c[q], v.d, v.e), b = asti(c[q], v.d, v.p3.price); if (a && b) { belirsiz++; break; } if (b) break; if (a) { f = q; break; } }
    if (f < 0) continue;
    for (let q = v.ilk < 0 ? f : v.i + 1; q < c.length; q++) { if (degdi(c[q], v.d, v.z)) { s = 0; break; } if (asti(c[q], v.d, v.p3.price)) { s = 1; break; } }
    if (s != null) l.push({ time: c[f].time, entryTime: c[f].time, sekil: v.sekil, asti: s, yavas: f - v.p3.i >= v.p3.i - v.p2.i });
  }
  return { l, belirsiz };
}
export function kararS1({ ilk, son, bilinen }) {
  if ([ilk, son, bilinen].some((x) => x.n < MIN_N)) return 'sonuçsuz';
  return [ilk, son].every((x) => x.avgR > 0 && x.pf > 1.1 && x.hedgedR > 0) && bilinen.avgR > 0 ? 'geçti (aday)' : 'geçmedi';
}
export function kararS2(y, b) { return [y.n1, y.n0, b.n1, b.n0].some((n) => n < MIN_N) ? 'sonuçsuz' : y.ga95[0] > 0 && b.fark > 0 ? 'ayırıyor' : 'ayırmıyor'; }
export function oranFarki(l) {
  const a = l.filter((x) => x.sekil), b = l.filter((x) => !x.sekil), o = (v) => (v.length ? +(v.reduce((s, x) => s + x.asti, 0) / v.length).toFixed(4) : null);
  return { n1: a.length, n0: b.length, uyan: o(a), uymayan: o(b), ...farkAraligi(a, b, 'asti', 4000, 20270101, 4) };
}

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : null; }, KL = 'backtest/cache/dalga4-yavas', BIL = 'backtest/cache/elliott', js = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const TUR = ['asil', 'cakisan', 'sartsiz', 'tek', 'dar'];
async function parca(no, of, sec) {
  const b = js(path.join(BIL, 'run.json')), isler = [...js(path.join(ESKI.dir, 'run.json')).coins.map((c) => ({ d: 'yeni', coin: c.coin })), ...b.coins.map((c) => ({ d: 'bilinen', ...c }))], out = { s2: [], once: [], belirsiz: { yeni: 0, bilinen: 0 }, coin: { yeni: 0, bilinen: 0 }, ...Object.fromEntries(TUR.map((t) => [t, []])) };
  for (const [q, x] of isler.entries()) {
    if (q % of !== no || (sec && !sec.includes(x.coin))) continue; const h1 = x.d === 'yeni' ? eskiOku(x.coin) : await getHistoryCached(x.instId, '1H', b.startMs, b.endMs, { cacheDir: BIL }); if (h1.length < 1500) continue; out.coin[x.d]++;
    for (const [tf, c] of [['1H', h1], ['4H', to4h(h1)]]) {
      const A = h1Atr(c), sim = { ...BASE, maxHoldBars: tf === '1H' ? 480 : 120, tpScheme: 'half_be', ...(tf === '4H' ? { lowerCandles: h1 } : {}) }, K = kurulumlar(c, A), ek = (t, l) => out[t].push(...l.map((y) => ({ ...y, d: x.d })));
      ek('asil', kos(x.coin, tf, c, K, sim)); ek('cakisan', kos(x.coin, tf, c, K, sim, { cakisan: true })); ek('sartsiz', kos(x.coin, tf, c, K, sim, { yavas: false })); ek('tek', kos(x.coin, tf, c, K, { ...sim, tpScheme: 'single' }));
      ek('dar', kos(x.coin, tf, c, kurulumlar(c, A, { minStopPct: 0.6 }).filter((s) => Math.abs(s.plan.entry - s.plan.stop) / s.plan.entry < 0.01), sim));
      for (const [ad, oz] of [['s2', {}], ['once', { once: true }]]) { const r = donusler(c, A, oz); out[ad].push(...r.l.map((y) => ({ ...y, tf, d: x.d }))); if (ad === 's2') out.belirsiz[x.d] += r.belirsiz; }
    }
  }
  return out;
}
async function main() {
  const p = arg('parca'), sec = arg('deneme')?.split(',');
  if (p) { const [no, of] = p.split('/').map(Number); fs.mkdirSync(KL, { recursive: true }); fs.writeFileSync(path.join(KL, `${no}.json`), JSON.stringify(await parca(no, of))); return; }
  if (sec) { const r = await parca(0, 1, sec), say = (l, f) => l.reduce((o, t) => ({ ...o, [f(t)]: (o[f(t)] || 0) + 1 }), {}); for (const t of TUR) console.log('deneme (sonuç yok)', t, r[t].length, JSON.stringify(say(r[t], (x) => (x.f != null ? 'dolan' : x.outcome))), 'yavaş olmayan dolum', r[t].filter((x) => x.yavas === false).length); for (const s of ['s2', 'once']) console.log(s, r[s].length, 'şekle uyan', r[s].filter((x) => x.sekil).length); console.log('belirsiz', r.belirsiz, 'coin', r.coin); return; }
  const N = 8, ben = fileURLToPath(import.meta.url); await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => execFile(process.execPath, ['--max-old-space-size=3000', ben, '--parca', `${i}/${N}`], (e, so, se) => (e ? no(new Error(se || e.message)) : ok())))));
  const r = Array.from({ length: N }, (_, i) => js(path.join(KL, `${i}.json`))), b = js(path.join(BIL, 'run.json')), top = (f) => r.reduce((s, x) => s + f(x), 0), rep = { meta: { prereg: 'docs/arastirma/on-kayit-dalga4-yavas.md', generatedAt: Date.now() }, s1: {}, s2: {} };
  for (const d of ['yeni', 'bilinen']) {
    const btc = d === 'yeni' ? eskiOku('BTC') : await getHistoryCached('BTC-USDT-SWAP', '1H', b.startMs, b.endMs, { cacheDir: BIL }), btc4 = to4h(btc), bak = (tf, t) => { const c = tf === '4H' ? btc4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; };
    const L = Object.fromEntries(TUR.map((t) => [t, attachBtc(r.flatMap((x) => x[t]).filter((y) => y.d === d), bak, 0.05)])), [a, z] = d === 'yeni' ? [ESKI.bas, ESKI.son] : [b.startMs, b.endMs], split = a + (z - a) * 2 / 3, tum = (l) => summary(l, -Infinity).valid, uc = (l) => { const s = summary(l, split); return { hepsi: tum(l), ilk: s.train, son: s.valid }; }, say = (o) => L.asil.filter((t) => t.outcome === o).length, hiz = L.sartsiz.filter((t) => t.yavas === false);
    rep.s1[d] = { bas: a, son: z, split, coin: top((x) => x.coin[d]), huni: { kurulum: L.cakisan.length, erken: say('erken'), aşıldı: say('missed'), süresiDoldu: say('expired'), cakismaAtilan: L.cakisan.length - L.asil.length }, ...uc(L.asil),
      bilgi: { 'hızlı gelenler': uc(hiz), 'şart olmasaydı': uc(L.sartsiz), 'tek hedef −0,236': uc(L.tek), 'stop %0,6–1': uc(L.dar), 'çakışanlar dahil': uc(L.cakisan), '1H': uc(L.asil.filter((t) => t.tf === '1H')), '4H': uc(L.asil.filter((t) => t.tf === '4H')), long: uc(L.asil.filter((t) => t.direction === 'long')), short: uc(L.asil.filter((t) => t.direction === 'short')) } };
    const S = r.flatMap((x) => x.s2).filter((y) => y.d === d), O = r.flatMap((x) => x.once).filter((y) => y.d === d);
    rep.s2[d] = { ...oranFarki(S), belirsiz: top((x) => x.belirsiz[d]), bilgi: { 'yavaş gelenler': oranFarki(S.filter((x) => x.yavas)), 'onaydan önce değenler dahil': oranFarki(O) } };
  }
  rep.kararS1 = kararS1({ ilk: rep.s1.yeni.ilk, son: rep.s1.yeni.son, bilinen: rep.s1.bilinen.hepsi }); rep.kararS2 = kararS2(rep.s2.yeni, rep.s2.bilinen);
  fs.writeFileSync('docs/backtest/dalga4-yavas.json', JSON.stringify(rep));
  const s = (ad, x) => console.log(' ', ad.padEnd(28), ...['hepsi', 'ilk', 'son'].map((q) => `| ${q} n${x[q].n} R ${x[q].avgR} PF ${x[q].pf} h ${x[q].hedgedR}`));
  console.log('S1:', rep.kararS1, '| S2:', rep.kararS2); for (const d of ['yeni', 'bilinen']) { const q = rep.s1[d]; console.log(`\n${d} coin ${q.coin}`, JSON.stringify(q.huni)); s('KARAR', q); console.log('   %90', q.hepsi.ci90, 'en iyi ay hariç', q.ilk.robustR, q.son.robustR, 'hafta', q.hepsi.weeks, JSON.stringify(q.hepsi.outcomes)); for (const [a, x] of Object.entries(q.bilgi)) s(a, x); console.log('  S2', JSON.stringify(rep.s2[d])); }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
