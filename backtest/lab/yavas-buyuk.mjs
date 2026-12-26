#!/usr/bin/env node
// Ön kayıtlı ölçüm: "yavaş gelirse al", itkinin süresi BÜYÜK harekete göre + "0,886'dan dönen B'dir" (docs/arastirma/on-kayit-yavas-buyuk.md).
//   node backtest/lab/eski-veri.mjs              önce veri (2021–2023, Bybit)
//   node backtest/lab/yavas-buyuk.mjs            → docs/backtest/yavas-buyuk.json (8 süreç)
//   --deneme BTC,ETH                             sayı basar, sonuç basmaz, dosya yazmaz
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { mulberry32, MIN_N } from '../report.js';
import { attachBtc } from './run.mjs';
import { summary, verdictOf } from './elliott-hoca.mjs';
import { to4h, idxAt, h1Atr } from './elliott-hoca.js';
import { seriKos, farkAraligi } from './hoca-kontrol.mjs';
import { eskiOku, ESKI } from './eski-veri.mjs';
import { zigzag } from '../../src/core/zigzag.js';
import { buyukItki } from '../../src/scan/hoca.js';
import { belirginSayim } from '../../src/scan/altdilim.js';

export const PENCERE = 500, H = 3600e3;
/** Dolum anında büyük itkiye göre süre etiketi. c: mumlar, f: dolum mumu, pts: [P0, P1, A, B]. Yalnız f'den önceki mumları görür. */
export function sureEtiketi(c, f, pts, atr) {
  const bas = Math.max(0, f - PENCERE), [P0, P1] = pts, duz = c[f].time - c[P1.i].time, kucuk = c[P1.i].time - c[P0.i].time;
  const b = P0.i >= bas ? buyukItki({ mum: c.slice(bas, f), pts: [{ ...P0, i: P0.i - bas }, { ...P1, i: P1.i - bas }], atr }) : null;
  return { yavas: duz >= (b ? b.sure : kucuk), yavasK: duz >= kucuk, buyuk: !!b, oran: b?.oran ?? null };
}
export const B_BANT = [['0,50–0,62', 0.5, 0.618], ['0,62–0,79', 0.618, 0.786], ['0,79–0,87', 0.786, 0.87], ['0,886', 0.87, 0.95], ['0,95–1', 0.95, 1]];
/**
 * "B" anları: art arda dört dönüş P0-P1-A-B, B onaylandığı mumda. c: işlem dilimi, ic: iç sayımın yapıldığı mumlar (4H'de 1H, 1H'de kendisi).
 * → [{ time, bant, a: 'uc' | 'bes' | null, p0, vur, c127 }] ; vur: fiyat P1'i aşmadan A'nın sonuna indi mi; p0: yalnız uzaklığa göre beklenen oran.
 */
export function bAnlari(c, tf, ic = c, enCok = 300) {
  const atr = h1Atr(c), out = [], gor = new Set(), L = Math.log;
  for (const k of [2, 3]) {
    const { pivots: P } = zigzag(c, atr, k);
    for (let j = 3; j < P.length; j++) {
      const [P0, P1, A, B] = P.slice(j - 3, j + 1), i = B.at, d = P1.price > P0.price ? 1 : -1; if (i < 60 || i + 1 >= c.length) continue;
      const key = `${P0.i}:${P1.i}:${A.i}:${B.i}`; if (gor.has(key)) continue; gor.add(key);
      if (d * (P1.price - P0.price) < 3 * atr[i] || d * (A.price - P0.price) <= 0 || d * (P1.price - B.price) <= 0) continue;
      const b = L(B.price / A.price) / L(P1.price / A.price), bant = B_BANT.find(([, x, y]) => b >= x && b < y)?.[0]; if (!bant) continue;
      const x = L(c[i].close), ust = d * (L(P1.price) - x), alt = d * (x - L(A.price)); if (!(ust > 0 && alt > 0)) continue;   // onay anında A'nın sonuna zaten inmiş
      const h127 = Math.exp(L(B.price) + 1.272 * (L(A.price) - L(P1.price)));
      let vur = null, c127 = null;
      for (let q = i + 1; q < Math.min(c.length, i + 1 + enCok); q++) {
        const asti = d === 1 ? c[q].high > P1.price : c[q].low < P1.price, in1 = d === 1 ? c[q].low <= A.price : c[q].high >= A.price, in2 = d === 1 ? c[q].low <= h127 : c[q].high >= h127;
        if (asti) { vur ??= false; c127 ??= false; break; } if (in1) vur = true; if (in2) { c127 = true; break; }
      }
      if (vur == null) continue;
      let y1 = P1.i, y2 = A.i, m = c;
      if (ic !== c) { const yer = (t, tepe) => { let e = -1; for (let q = idxAt(ic, t); q < ic.length && ic[q].time < t + 4 * H; q++) if (e < 0 || (tepe ? ic[q].high > ic[e].high : ic[q].low < ic[e].low)) e = q; return e; }; m = ic; y1 = yer(c[P1.i].time, d === 1); y2 = yer(c[A.i].time, d !== 1); }
      const s = y1 >= 0 && y2 > y1 ? belirginSayim(m, { i: y1, price: P1.price }, { i: y2, price: A.price }) : null;
      out.push({ tf, time: c[i].time, bant, a: s?.cls === 'three' || s?.cls === 'five_bad' ? 'uc' : s?.cls === 'five_ok' ? 'bes' : null, p0: ust / (ust + alt), vur, c127: c127 === true });
    }
  }
  return out;
}
/** Güne göre bloklu bootstrap: ort(gerçekleşen − beklenen), %95 aralık. */
export function kenar(l, reps = 2000, tohum = 20261226) {
  if (!l.length) return { n: 0 };
  const g = new Map(); for (const x of l) { const k = Math.floor(x.time / 864e5), v = g.get(k) || [0, 0]; v[0] += +x.vur - x.p0; v[1]++; g.set(k, v); }
  const G = [...g.values()], rnd = mulberry32(tohum), o = []; for (let r = 0; r < reps; r++) { let a = 0, b = 0; for (let q = 0; q < G.length; q++) { const v = G[Math.floor(rnd() * G.length)]; a += v[0]; b += v[1]; } o.push(a / b); }
  o.sort((x, y) => x - y); const ort = (f) => +(l.reduce((p, x) => p + f(x), 0) / l.length).toFixed(3), y = (p) => +o[Math.floor(p * (reps - 1))].toFixed(3);
  return { n: l.length, gun: G.length, oran: ort((x) => +x.vur), beklenen: ort((x) => x.p0), kenar: ort((x) => +x.vur - x.p0), ga95: [y(0.025), y(0.975)], c127: ort((x) => +x.c127) };
}
/** Tek birincil karar. yeni / eski: { Y, H, fark, farkH, tumY, tumH }. */
export function karar(yeni, bilinen) {
  if (yeni.tumY.n < MIN_N || yeni.tumH.n < MIN_N) return 'sonuçsuz';
  const iki = ['train', 'valid'].every((x) => yeni.Y[x].avgR > yeni.H[x].avgR);
  return yeni.fark.ga95[0] > 0 && yeni.farkH.fark > 0 && iki && bilinen.fark.fark > 0 ? 'geçti (aday)' : 'geçmedi';
}

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : null; };
const KLASOR = 'backtest/cache/yavas-buyuk', BIL = 'backtest/cache/elliott';
async function evren() {
  const b = JSON.parse(fs.readFileSync(path.join(BIL, 'run.json'), 'utf8')), e = JSON.parse(fs.readFileSync(path.join(ESKI.dir, 'run.json'), 'utf8'));
  return { b, isler: [...e.coins.map((c) => ({ d: 'yeni', coin: c.coin })), ...b.coins.map((c) => ({ d: 'bilinen', coin: c.coin, instId: c.instId }))] };
}
async function parca(no, of, sec) {
  const { b, isler } = await evren(), out = { islem: [], b: [] };
  const oku = (x) => (x.d === 'yeni' ? eskiOku(x.coin) : getHistoryCached(x.instId, '1H', b.startMs, b.endMs, { cacheDir: BIL }));
  for (const [q, x] of isler.entries()) {
    if (q % of !== no || (sec && !sec.includes(x.coin))) continue;
    const h1 = await oku(x); if (h1.length < 1500) continue; const h4 = to4h(h1);
    for (const [tf, c] of [['1H', h1], ['4H', h4]]) {
      const atr = h1Atr(c);
      for (const t of seriKos(x.coin, tf, c, h1)) { if (!t.pts) continue; const f = idxAt(c, t.time) + (t.waitBars || 1); Object.assign(t, { d: x.d, tags: sureEtiketi(c, f, t.pts, atr[idxAt(c, t.time)]) }); delete t.pts; out.islem.push(t); }
      out.b.push(...bAnlari(c, tf, h1).map((y) => ({ ...y, d: x.d })));
    }
  }
  return out;
}
async function main() {
  const p = arg('parca'), sec = arg('deneme')?.split(',');
  if (p) { const [no, of] = p.split('/').map(Number); fs.mkdirSync(KLASOR, { recursive: true }); fs.writeFileSync(path.join(KLASOR, `${no}.json`), JSON.stringify(await parca(no, of, null))); return; }
  if (sec) { const r = await parca(0, 1, sec); console.log('deneme (sonuç yok): işlem', r.islem.length, 'büyük itkili', r.islem.filter((t) => t.tags.buyuk).length, 'etiketsiz', r.islem.filter((t) => typeof t.tags.yavas !== 'boolean').length, 'B anı', r.b.length, 'A sayılan', r.b.filter((x) => x.a).length); return; }
  const N = 8, ben = fileURLToPath(import.meta.url); fs.rmSync(KLASOR, { recursive: true, force: true });
  await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => execFile(process.execPath, ['--max-old-space-size=3000', ben, '--parca', `${i}/${N}`], (e, so, se) => (e ? no(new Error(se || e.message)) : ok())))));
  const r = Array.from({ length: N }, (_, i) => JSON.parse(fs.readFileSync(path.join(KLASOR, `${i}.json`), 'utf8'))), hep = r.flatMap((x) => x.islem), B = r.flatMap((x) => x.b), { b, isler } = await evren();
  const rep = { meta: { prereg: 'docs/arastirma/on-kayit-yavas-buyuk.md', yeni: { bas: ESKI.bas, son: ESKI.son, coin: isler.filter((x) => x.d === 'yeni').length }, bilinen: { bas: b.startMs, son: b.endMs, coin: b.coins.length }, generatedAt: Date.now() } };
  for (const d of ['yeni', 'bilinen']) {
    const btc = d === 'yeni' ? eskiOku('BTC') : await getHistoryCached('BTC-USDT-SWAP', '1H', b.startMs, b.endMs, { cacheDir: BIL }), btc4 = to4h(btc), L = hep.filter((t) => t.d === d);
    attachBtc(L, (tf, t) => { const c = tf === '4H' ? btc4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; }, 0.05);
    const z = L.map((t) => t.time).sort((x, y) => x - y), split = d === 'yeni' ? z[z.length >> 1] : b.startMs + (b.endMs - b.startMs) * 2 / 3, S = (f) => summary(L.filter(f), split), tum = (l) => summary(l, -Infinity).valid;
    const kars = (f, g) => { const y = L.filter(f), h = L.filter(g); return { Y: summary(y, split), H: summary(h, split), tumY: tum(y), tumH: tum(h), fark: farkAraligi(y, h), farkH: farkAraligi(y, h, 'hedgedR') }; };
    const T = (t) => t.tags; rep[d] = { split, n: L.length, birincil: kars((t) => T(t).yavas, (t) => !T(t).yavas), eskiTanim: kars((t) => T(t).yavasK, (t) => !T(t).yavasK), tek: verdictOf(S((t) => T(t).yavas)),
      bilgi: { 'iki tanıma göre yavaş': tum(L.filter((t) => T(t).yavas)), 'tartışmalı (küçüğe yavaş, büyüğe hızlı)': tum(L.filter((t) => T(t).yavasK && !T(t).yavas)), 'iki tanıma göre hızlı': tum(L.filter((t) => !T(t).yavasK)), 'büyük itki var': tum(L.filter((t) => T(t).buyuk)), 'büyük itki yok': tum(L.filter((t) => !T(t).buyuk)) } };
    for (const tf of ['1H', '4H']) for (const y of [true, false]) rep[d].bilgi[`${tf} ${y ? 'yavaş' : 'hızlı'}`] = tum(L.filter((t) => t.tf === tf && T(t).yavas === y));
    for (const yon of ['long', 'short']) for (const y of [true, false]) rep[d].bilgi[`${yon} ${y ? 'yavaş' : 'hızlı'}`] = tum(L.filter((t) => t.direction === yon && T(t).yavas === y));
    const BB = B.filter((x) => x.d === d); rep[d].b = { asil: kenar(BB.filter((x) => x.bant === '0,886' && x.a === 'uc')) };
    for (const [ad] of B_BANT) for (const a of ['uc', 'bes']) rep[d].b[`${ad} · A ${a === 'uc' ? "3'lü" : "5'li"}`] = kenar(BB.filter((x) => x.bant === ad && x.a === a));
  }
  rep.karar = karar({ ...rep.yeni.birincil }, rep.bilinen.birincil); const kb = [rep.yeni.b.asil, rep.bilinen.b.asil];
  rep.kararB = kb.some((x) => x.n < MIN_N) ? 'sonuçsuz' : kb[0].ga95[0] > 0 && kb[1].kenar > 0 ? 'uzaklığın ötesinde bilgi taşıyor' : 'uzaklığın ötesinde bilgi taşımıyor';
  fs.mkdirSync('docs/backtest', { recursive: true }); fs.writeFileSync('docs/backtest/yavas-buyuk.json', JSON.stringify(rep));
  const s = (ad, x) => console.log(' ', ad.padEnd(42), `n${String(x.n).padStart(5)} R ${x.avgR} PF ${x.pf} hedge ${x.hedgedR}`);
  console.log('KARAR', rep.karar, '| B:', rep.kararB);
  for (const d of ['yeni', 'bilinen']) { const q = rep[d]; console.log(`\n${d} n${q.n} ayrım ${new Date(q.split).toISOString().slice(0, 10)} · yavaş tek başına: ${q.tek}`); for (const [ad, k] of [['BÜYÜK', q.birincil], ['küçük', q.eskiTanim]]) { console.log(ad, 'fark', JSON.stringify(k.fark), 'hedge', JSON.stringify(k.farkH)); s('yavaş', k.tumY); s('hızlı', k.tumH); s('yavaş 1. yarı', k.Y.train); s('hızlı 1. yarı', k.H.train); s('yavaş 2. yarı', k.Y.valid); s('hızlı 2. yarı', k.H.valid); } for (const [a, x] of Object.entries(q.bilgi)) s(a, x); for (const [a, x] of Object.entries(q.b)) console.log('  B', a.padEnd(20), JSON.stringify(x)); }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
