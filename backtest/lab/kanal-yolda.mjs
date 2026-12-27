#!/usr/bin/env node
// Ön kayıtlı ölçüm: girişle hedef arasında ters kanal çizgisi varsa sonuç kötüleşiyor mu (docs/arastirma/on-kayit-kanal-yolda.md). Veri: 36 aylık 1H önbellek.
//   node backtest/lab/kanal-yolda.mjs                 → docs/backtest/kanal-yolda.json
//   --say                                             yalnız etiket sayısı (sonuçlara bakmaz) · --coins BTC,ETH --out <klasör> deneme
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { MIN_N } from '../report.js';
import * as I from '../../src/data/indicators.js';
import { fillAtr } from '../../src/core/zigzag.js';
import { attachBtc } from './run.mjs';
import { summary } from './elliott-hoca.mjs';
import { to4h, idxAt } from './elliott-hoca.js';
import { seriKos, farkAraligi } from './hoca-kontrol.mjs';
import { tersKanal, yolda } from '../../src/scan/kanal.js';

/** İşleme etiket: dolum mumundan ÖNCEKİ kapanmış mumlarla kanal; ön çizgi dolum mumuna uzatılır. */
export function etiket(c, atr, t) {
  const d = t.direction === 'long' ? 1 : -1, f = idxAt(c, t.time) + (t.waitBars || 1), k = tersKanal({ mum: c, atr, d, son: f - 1 });
  const u = k && { ...k, simdi: k.simdi + k.egim };
  return { var: !!u, tp1: yolda(u, d, t.entry, t.tp1), tp2: yolda(u, d, t.entry, t.tp2), oran: u ? (u.simdi - t.entry) / (t.tp1 - t.entry) : null };
}
/** Karar: "yok − var" farkı iki dilimde > 0 (R ve hedge'li R) ve tüm dönem aralığının alt ucu > 0; her grupta dilim başına n ≥ 100. */
export function karar(Yok, Var, fark) {
  if ([Yok.train, Yok.valid, Var.train, Var.valid].some((s) => s.n < MIN_N)) return 'sonuçsuz';
  return ['train', 'valid'].every((x) => Yok[x].avgR > Var[x].avgR && Yok[x].hedgedR > Var[x].hedgedR) && fark.ga95[0] > 0 ? 'geçti (engel)' : 'geçmedi';
}
const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : null; };
async function main() {
  const out = arg('out') || 'docs/backtest', sec = arg('coins')?.split(','), say = process.argv.includes('--say'), dir = 'backtest/cache/elliott';
  if (sec && path.resolve(out) === path.resolve('docs/backtest')) { console.error('Deneme koşusu docs/backtest\'e yazmaz: --out ver.'); process.exit(2); }
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')), split = run.startMs + (run.endMs - run.startMs) * 2 / 3, L = [], coins = []; let btc = null;
  for (const { coin, instId } of run.coins) {
    if (sec && !sec.includes(coin) && coin !== 'BTC') continue;
    const h1 = await getHistoryCached(instId, '1H', run.startMs, run.endMs, { cacheDir: dir }); if (coin === 'BTC') btc = h1;
    if (h1.length < 1500 || (sec && !sec.includes(coin))) continue; coins.push(coin);
    for (const [tf, c] of [['1H', h1], ['4H', to4h(h1)]]) {
      const atr = fillAtr(I.atr(c.map((m) => m.high), c.map((m) => m.low), c.map((m) => m.close), 14));
      for (const t of seriKos(coin, tf, c, h1)) if (t.tags) { t.kanal = etiket(c, atr, t); L.push(t); }
    }
  }
  const V = L.filter((t) => t.kanal.tp1), Y = L.filter((t) => !t.kanal.tp1);
  if (say) { const n = (l) => [l.filter((t) => t.time < split).length, l.filter((t) => t.time >= split).length]; console.log('dolan', n(L), 'kanal var', n(L.filter((t) => t.kanal.var)), 'yolda (TP1)', n(V), 'yolda (TP2)', n(L.filter((t) => t.kanal.tp2))); return; }
  const btc4 = to4h(btc); attachBtc(L, (tf, t) => { const c = tf === '4H' ? btc4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; }, 0.05);
  const TP = new Set(['tp1_be', 'tp2', 'tp1_timeout']), oz = (l) => { const s = summary(l, split), v = (f) => { const x = l.filter(f); return { tp1: x.length ? +(x.filter((t) => TP.has(t.outcome)).length / x.length).toFixed(3) : null, tp2: x.length ? +(x.filter((t) => t.outcome === 'tp2').length / x.length).toFixed(3) : null }; }; return { train: { ...s.train, ...v((t) => t.time < split) }, valid: { ...s.valid, ...v((t) => t.time >= split) } }; };
  const rVar = oz(V), rYok = oz(Y), fark = farkAraligi(Y, V), info = { hepsi: oz(L), 'ters kanal var, çizgi yolda değil': oz(L.filter((t) => t.kanal.var && !t.kanal.tp1)), 'ters kanal hiç yok': oz(L.filter((t) => !t.kanal.var)), 'çizgi TP1 ile TP2 arasında': oz(L.filter((t) => t.kanal.tp2 && !t.kanal.tp1)) };
  for (const [ad, f] of [['1H', (t) => t.tf === '1H'], ['4H', (t) => t.tf === '4H'], ['long', (t) => t.direction === 'long'], ['short', (t) => t.direction === 'short']]) { info[`${ad} yolda`] = oz(V.filter(f)); info[`${ad} yolda değil`] = oz(Y.filter(f)); }
  const rep = { meta: { prereg: 'docs/arastirma/on-kayit-kanal-yolda.md', deneme: !!sec, coins, startMs: run.startMs, endMs: run.endMs, split, dolan: L.length, generatedAt: Date.now() }, primary: { yolda: rVar, degil: rYok, fark, farkHedge: farkAraligi(Y, V, 'hedgedR'), karar: karar(rYok, rVar, fark) }, info };
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'kanal-yolda.json'), JSON.stringify(rep));
  if (sec) { console.log('deneme bitti', L.length, V.length); return; }
  if (arg('dok')) fs.writeFileSync(arg('dok'), JSON.stringify(L.map((t) => ({ coin: t.coin, tf: t.tf, direction: t.direction, time: t.time, waitBars: t.waitBars, entry: t.entry, stop: t.stop, tp1: t.tp1, tp2: t.tp2, R: t.R, hedgedR: t.hedgedR, outcome: t.outcome, kanal: t.kanal }))));
  const satir = (ad, s) => console.log(ad.padEnd(34), ...['train', 'valid'].map((x) => `| n${String(s[x].n).padStart(5)} R ${s[x].avgR} PF ${s[x].pf} hedge ${s[x].hedgedR} TP1 ${s[x].tp1} TP2 ${s[x].tp2}`));
  console.log('KARAR:', rep.primary.karar, fark, rep.primary.farkHedge); satir('YOLDA', rVar); satir('YOLDA DEĞİL', rYok); for (const [a, s] of Object.entries(info)) satir(a, s);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
