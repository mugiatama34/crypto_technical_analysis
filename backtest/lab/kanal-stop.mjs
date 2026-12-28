#!/usr/bin/env node
// Ön kayıtlı ölçüm: stop kanal çizgisinin ya da itki başının arkasına konsa sonuç iyileşir mi (docs/arastirma/on-kayit-kanal-stop.md). Veri: 36 aylık 1H önbellek.
//   node backtest/lab/kanal-stop.mjs                  → docs/backtest/kanal-stop.json
//   --say                                             yalnız stopu değişen işlem sayısı (sonuçlara bakmaz) · --coins BTC,ETH --out <klasör> deneme
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { simulateTrade } from '../engine.js';
import { mulberry32, entryTimeOf, MIN_N } from '../report.js';
import { attachBtc } from './run.mjs';
import { BASE, summary } from './elliott-hoca.mjs';
import { to4h, idxAt, h1Atr } from './elliott-hoca.js';
import { seriKos } from './hoca-kontrol.mjs';
import { tersKanal } from '../../src/scan/kanal.js';

export const STOP = { tampon: 0.2, enUzak: 0.05 };
/** Kanal: orta ve arka çizgiden, bugünkü stopun ÖTESİNDE olup ona en yakını; onun 0,2 ATR arkası. Yoksa ya da stop %5'i geçerse null. */
export function kanalStop({ k, d, giris, stop, atr }, o = STOP) {
  if (!k) return null;
  const c = [k.simdi - d * k.gen / 2, k.simdi - d * k.gen].filter((x) => x > 0 && d * (stop - x) > 0).sort((a, b) => d * (b - a))[0];
  return c == null ? null : sinirla(c - d * o.tampon * atr, d, giris, stop, o);
}
/** İtki başı: son dibin (short'ta tepenin) 0,2 ATR arkası. */
export const itkiStop = ({ p0, d, giris, stop, atr }, o = STOP) => sinirla(p0 - d * o.tampon * atr, d, giris, stop, o);
const sinirla = (y, d, giris, stop, o) => (y > 0 && d * (stop - y) > 0 && d * (giris - y) / giris <= o.enUzak ? y : null);
/** Eşli fark: işlem başına yeni R − eski R; güne göre bloklu bootstrap. İki birincil test olduğu için aralık %97,5. */
export function esliFark(L, alan = 'R', reps = 4000) {
  const g = new Map(); for (const t of L) { const x = t.yeni[alan] - t[alan]; if (!Number.isFinite(x)) continue; const q = Math.floor(entryTimeOf(t) / 86400e3), v = g.get(q) || [0, 0]; v[0] += x; v[1]++; g.set(q, v); }
  const G = [...g.values()], ort = (l) => l.reduce((s, v) => s + v[0], 0) / l.reduce((s, v) => s + v[1], 0), rnd = mulberry32(20261228), orn = [];
  if (!G.length) return { fark: null, ga: null, n: 0 };
  for (let i = 0; i < reps; i++) orn.push(ort(G.map(() => G[Math.floor(rnd() * G.length)]))); orn.sort((a, b) => a - b);
  const y = (p) => +orn[Math.floor(p * (reps - 1))].toFixed(3); return { fark: +ort(G).toFixed(3), ga: [y(0.0125), y(0.9875)], n: G.reduce((s, v) => s + v[1], 0), gun: G.length };
}
export function karar(f) {
  if (f.train.n < MIN_N || f.valid.n < MIN_N) return 'sonuçsuz';
  return [f.train, f.valid, f.trainHedge, f.validHedge].every((x) => x.fark > 0) && f.hepsi.ga[0] > 0 ? 'geçti (aday)' : 'geçmedi';
}
const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : null; };
async function main() {
  const out = arg('out') || 'docs/backtest', sec = arg('coins')?.split(','), say = process.argv.includes('--say'), dir = 'backtest/cache/elliott';
  if (sec && path.resolve(out) === path.resolve('docs/backtest')) { console.error('Deneme koşusu docs/backtest\'e yazmaz: --out ver.'); process.exit(2); }
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')), split = run.startMs + (run.endMs - run.startMs) * 2 / 3, D = { kanal: [], itki: [] }, coins = []; let btc = null, dolan = 0, sapma = 0;
  for (const { coin, instId } of run.coins) {
    if (sec && !sec.includes(coin) && coin !== 'BTC') continue;
    const h1 = await getHistoryCached(instId, '1H', run.startMs, run.endMs, { cacheDir: dir }); if (coin === 'BTC') btc = h1;
    if (h1.length < 1500 || (sec && !sec.includes(coin))) continue; coins.push(coin);
    for (const [tf, c] of [['1H', h1], ['4H', to4h(h1)]]) {
      const A = h1Atr(c), sim = { ...BASE, maxHoldBars: tf === '1H' ? 480 : 120, tpScheme: 'half_be', ...(tf === '4H' ? { lowerCandles: h1 } : {}) };
      for (const t of seriKos(coin, tf, c, h1)) {
        if (!t.tags) continue; dolan++;
        const d = t.direction === 'long' ? 1 : -1, i = idxAt(c, t.time), f = i + (t.waitBars || 1), atr = A[i];
        const kos = (stop) => ({ coin, tf, direction: t.direction, time: t.time, entry: t.entry, tp1: t.tp1, tp2: t.tp2, stop, ...simulateTrade({ d, direction: t.direction, entry: t.entry, stop, tp1: t.tp1, tp2: t.tp2, inZone: false, atr }, c, i + 1, tf, sim) });
        if (!say && kos(t.stop).R !== t.R) sapma++;
        const k0 = tersKanal({ mum: c, atr: A, d, son: f - 1 }), k = k0 && { ...k0, simdi: k0.simdi + k0.egim }, g = { d, giris: t.entry, stop: t.stop, atr };
        for (const [ad, s] of [['kanal', kanalStop({ ...g, k })], ['itki', itkiStop({ ...g, p0: t.pts[0].price })]]) if (s != null) D[ad].push({ ...t, yeni: say ? null : kos(s) });
      }
    }
  }
  const bol = (l) => [l.filter((t) => t.time < split), l.filter((t) => t.time >= split)];
  if (say) { console.log('dolan', dolan, ...Object.entries(D).map(([a, l]) => `${a} ${bol(l).map((x) => x.length)}`)); return; }
  const btc4 = to4h(btc), bak = (tf, t) => { const c = tf === '4H' ? btc4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; }, KAR = new Set(['tp1_be', 'tp2', 'tp1_timeout']), rep = { meta: { prereg: 'docs/arastirma/on-kayit-kanal-stop.md', coins, split, startMs: run.startMs, endMs: run.endMs, dolan, sapma, deneme: !!sec }, sonuc: {} };
  for (const [ad, l] of Object.entries(D)) {
    attachBtc(l, bak, 0.05); attachBtc(l.map((t) => t.yeni), bak, 0.05);
    const F = (x) => { const [a, b] = bol(x); return { hepsi: esliFark(x), train: esliFark(a), valid: esliFark(b), trainHedge: esliFark(a, 'hedgedR'), validHedge: esliFark(b, 'hedgedR') }; }, f = F(l);
    const s = l.filter((t) => t.outcome === 'stopped'), kurt = s.filter((t) => KAR.has(t.yeni.outcome)), uz = (t, x) => Math.abs(t.entry - x) / t.entry, med = (v) => +v.sort((a, b) => a - b)[Math.floor(v.length / 2)]?.toFixed(4);
    rep.sonuc[ad] = { karar: karar(f), fark: f, eski: summary(l, split), yeni: summary(l.map((t) => t.yeni), split), bilgi: { stopOlan: s.length, hedefeDonen: kurt.length, tp1Eski: l.filter((t) => KAR.has(t.outcome)).length / l.length, tp1Yeni: l.filter((t) => KAR.has(t.yeni.outcome)).length / l.length, stopEski: med(l.map((t) => uz(t, t.stop))), stopYeni: med(l.map((t) => uz(t, t.yeni.stop))),
      ...Object.fromEntries([['1H', (t) => t.tf === '1H'], ['4H', (t) => t.tf === '4H'], ['long', (t) => t.direction === 'long'], ['short', (t) => t.direction === 'short']].map(([a, q]) => [a, esliFark(l.filter(q))])) } };
  }
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'kanal-stop.json'), JSON.stringify(rep));
  if (sec) { console.log('deneme bitti, sapma', sapma, 'dolan', dolan); return; }
  if (arg('dok')) fs.writeFileSync(arg('dok'), JSON.stringify(D));
  console.log(JSON.stringify(rep, null, 1));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
