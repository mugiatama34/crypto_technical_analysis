#!/usr/bin/env node
// Ön kayıtlı ölçüm: Hoca kontrolü, "yavaş gelirse al" (docs/arastirma/on-kayit-hoca-kontrol.md). Veri: elliott-hoca.mjs'nin 36 aylık 1H önbelleği.
//   node backtest/lab/hoca-kontrol.mjs                → docs/backtest/hoca-kontrol.json
//   --coins BTC,ETH --out <klasör>                    deneme (docs/backtest'e yazmaz, sonuç yorumlanmaz)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { simulateTrade } from '../engine.js';
import { mulberry32, entryTimeOf, MIN_N } from '../report.js';
import { attachBtc } from './run.mjs';
import { BASE, summary, verdictOf } from './elliott-hoca.mjs';
import { to4h, idxAt, clusterSetups, blindPlan, h1Atr } from './elliott-hoca.js';
import { hocaKontrol, HOCA_AD } from '../../src/scan/hoca.js';

const FILLED = new Set(['stopped', 'tp1_be', 'tp2', 'timeout', 'tp1_timeout', 'time_stop']);
const SIM = { '1H': { ...BASE, maxHoldBars: 480, tpScheme: 'half_be' }, '4H': { ...BASE, maxHoldBars: 120, tpScheme: 'half_be' } };

/** Dolum anındaki etiket: dolum mumundan önceki mumlar + girişe değen yarım mum. */
export function etiketle(c, s, f) {
  const m = c[f], g = s.mid, yarim = { time: m.time, open: m.open, high: Math.max(m.open, g), low: Math.min(m.open, g), close: g, volume: 0 };
  const h = hocaKontrol({ mum: [...c.slice(0, f), yarim], pts: s.pts, giris: g, atr: s.atr, k: s.k, bolgeAtr: 0 });
  return { yavas: c[f].time - c[s.pts[1].i].time >= s.impMs, n: h.n, kalip: h.yapi, ...Object.fromEntries(h.madde.filter((x) => x.id !== 'yavas').map((x) => [x.id, x.ok])) };
}
/** Bir coin × dilim → işlemler. */
export function seriKos(coin, tf, c, h1) {
  const out = []; let dolu = -1;
  for (const s of clusterSetups(c).sort((a, b) => a.i - b.i)) {
    if (s.i <= dolu || s.i + 1 >= c.length) continue;
    const p = blindPlan(s); if (!p) continue;
    p.expireBars = Math.max(20, Math.min(200, 3 * (s.pts[1].i - s.pts[0].i)));
    const r = simulateTrade(p, c, s.i + 1, tf, { ...SIM[tf], ...(tf === '4H' ? { lowerCandles: h1 } : {}) });
    if (r.outcome === 'invalid') continue;
    dolu = s.i + (r.waitBars || 1) + (r.bars || 0);
    const t = { coin, tf, direction: p.direction, time: c[s.i].time, entry: p.entry, stop: p.stop, tp1: p.tp1, tp2: p.tp2, ...r };
    if (FILLED.has(t.outcome)) t.pts = s.pts;
    if (FILLED.has(t.outcome)) t.tags = etiketle(c, s, s.i + (r.waitBars || 1));
    out.push(t);
  }
  return out;
}
/** Güne göre bloklu bootstrap: iki grubun ort. R farkının %95 aralığı. */
export function farkAraligi(a, b, alan = 'R', reps = 2000, tohum = 20261225, basamak = 3) {
  const gun = new Map(), ek = (l, j) => { for (const t of l) if (Number.isFinite(t[alan])) { const g = Math.floor(entryTimeOf(t) / 86400e3), v = gun.get(g) || [0, 0, 0, 0]; v[j] += t[alan]; v[j + 1]++; gun.set(g, v); } };
  ek(a, 0); ek(b, 2);
  const G = [...gun.values()], rnd = mulberry32(tohum), f = (l) => { const s = [0, 0, 0, 0]; for (const v of l) for (let q = 0; q < 4; q++) s[q] += v[q]; return s[1] && s[3] ? s[0] / s[1] - s[2] / s[3] : null; };
  const orn = []; for (let q = 0; q < reps; q++) { const x = f(G.map(() => G[Math.floor(rnd() * G.length)])); if (x != null) orn.push(x); }
  orn.sort((x, y) => x - y); const y = (p) => +orn[Math.floor(p * (orn.length - 1))].toFixed(basamak), o = f(G);
  return { fark: o == null ? null : +o.toFixed(basamak), ga95: orn.length ? [y(0.025), y(0.975)] : null, gun: G.length };
}
export function karar(Y, H, fark) {
  if ([Y.train, Y.valid, H.train, H.valid].some((s) => s.n < MIN_N)) return 'sonuçsuz';
  return ['train', 'valid'].every((x) => Y[x].avgR > H[x].avgR && Y[x].hedgedR > H[x].hedgedR) && fark.ga95[0] > 0 ? 'geçti (aday)' : 'geçmedi';
}

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : d; };
async function main() {
  const out = arg('out', 'docs/backtest'), sec = arg('coins', null)?.split(','), dir = 'backtest/cache/elliott';
  if (sec && path.resolve(out) === path.resolve('docs/backtest')) { console.error('Deneme koşusu docs/backtest\'e yazmaz: --out ver.'); process.exit(2); }
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')), split = run.startMs + (run.endMs - run.startMs) * 2 / 3, all = [], coins = [];
  let btc = null;
  for (const c of run.coins) {
    if (sec && !sec.includes(c.coin) && c.coin !== 'BTC') continue;
    const h1 = await getHistoryCached(c.instId, '1H', run.startMs, run.endMs, { cacheDir: dir });
    if (c.coin === 'BTC') btc = h1;
    if (h1.length < 1500 || (sec && !sec.includes(c.coin))) continue;
    coins.push(c.coin); all.push(...seriKos(c.coin, '1H', h1, h1), ...seriKos(c.coin, '4H', to4h(h1), h1));
    console.log(new Date().toISOString().slice(11, 19), c.coin, all.length);
  }
  const btc4 = to4h(btc); attachBtc(all, (tf, t) => { const c = tf === '4H' ? btc4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; }, 0.05);
  const L = all.filter((t) => t.tags), S = (f) => summary(L.filter(f), split), Yl = L.filter((t) => t.tags.yavas), Hl = L.filter((t) => !t.tags.yavas), Y = summary(Yl, split), H = summary(Hl, split), fark = farkAraligi(Yl, Hl), farkH = farkAraligi(Yl, Hl, 'hedgedR');
  const rep = { meta: { prereg: 'docs/arastirma/on-kayit-hoca-kontrol.md', deneme: !!sec, coins, startMs: run.startMs, endMs: run.endMs, split, plan: all.length, dolan: L.length, generatedAt: Date.now() },
    primary: { yavas: Y, hizli: H, fark, farkHedge: farkH, karar: karar(Y, H, fark), yavasTekBasina: verdictOf(Y) }, info: { hepsi: summary(L, split) } };
  for (const id of Object.keys(HOCA_AD).filter((x) => x !== 'yavas')) for (const v of [true, false]) rep.info[`${HOCA_AD[id]} ${v ? '✓' : '✗'}`] = S((t) => t.tags[id] === v);
  for (const y of ['zigzag', 'flat', 'wxy']) rep.info[`yapı ${y}`] = S((t) => t.tags.kalip === y);
  Object.assign(rep.info, { '✓ 0–1': S((t) => t.tags.n <= 1), '✓ 2': S((t) => t.tags.n === 2), '✓ 3+': S((t) => t.tags.n >= 3) });
  for (const tf of ['1H', '4H']) for (const v of [true, false]) rep.info[`${tf} ${v ? 'yavaş' : 'hızlı'}`] = S((t) => t.tf === tf && t.tags.yavas === v);
  for (const d of ['long', 'short']) for (const v of [true, false]) rep.info[`${d} ${v ? 'yavaş' : 'hızlı'}`] = S((t) => t.direction === d && t.tags.yavas === v);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'hoca-kontrol.json'), JSON.stringify(rep));
  if (sec) { console.log('deneme bitti', all.length, L.length, Yl.length, Hl.length); return; }
  const satir = (ad, s) => console.log(ad.padEnd(26), ...['train', 'valid'].map((x) => `| n${String(s[x].n).padStart(5)} R ${s[x].avgR} PF ${s[x].pf} hedge ${s[x].hedgedR}`));
  console.log(`\nKARAR: ${rep.primary.karar} · yavaş tek başına: ${rep.primary.yavasTekBasina}`, fark, farkH); satir('YAVAŞ', Y); satir('HIZLI', H); for (const [a, s] of Object.entries(rep.info)) satir(a, s);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
