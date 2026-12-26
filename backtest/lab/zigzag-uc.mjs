#!/usr/bin/env node
// Ön kayıtlı ölçüm: ZigZag geç onay düzeltmesi (docs/arastirma/on-kayit-zigzag-uc.md). Eski ve düzeltilmiş hesap aynı veride yan yana.
//   node backtest/lab/zigzag-uc.mjs                → docs/backtest/zigzag-uc.json (8 süreç; elliott + eski-veri önbelleği gerekir)
//   --topla                                        parçalar hazırsa yalnız toplama ve karar (aynı ham işlemler)
//   --deneme BTC,ETH                               yalnız sayım basar (plan ve kurulum sayısı), sonuç basmaz, dosya yazmaz
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getHistoryCached } from '../data.js';
import { BT_DEFAULTS } from '../engine.js';
import { stats } from '../report.js';
import { simulateWithExtras, writePlansFile } from '../plans.js';
import { liveVariants, LIVE_NAME_C } from '../sweep.mjs';
import { attachBtc } from './run.mjs';
import { to4h, idxAt, h1Atr, clusterSetups } from './elliott-hoca.js';
import { seriKos, farkAraligi } from './hoca-kontrol.mjs';
import { eskiOku, ESKI } from './eski-veri.mjs';
import { zigzag, zigzagUcDuzelt } from '../../src/core/zigzag.js';

const BIL = 'backtest/cache/elliott', K = 'backtest/cache/zz', DAY = 864e5, PAY = 0.03;
/** Hüküm yuvarlanmamış uçla verilir: 3 basamakta −0,0007 "0" görünüp hükmü çeviriyordu (26.12, koşudan sonra bulundu). */
const fark5 = (a, b, alan = 'R') => farkAraligi(a, b, alan, 2000, 20261225, 5);
const SIFIR = { n: 0, yanlis: 0, kirilan: 0 }, ekle = (a, x) => ({ n: a.n + x.n, yanlis: a.yanlis + x.yanlis, kirilan: a.kirilan + x.kirilan });
const DOLAN = new Set(['stopped', 'tp1_be', 'tp2', 'timeout', 'tp1_timeout', 'time_stop']);

/** Dönüşlerin sayımı: { n, yanlis: önceki dönüşle arasında daha uç bir mum atlanmış, kirilan: ucundan sonra, karşı dönüşten önce aşılmış }. */
export function ucSay(c, pivots) {
  let yanlis = 0, kirilan = 0, n = 0;
  for (let j = 1; j < pivots.length - 1; j++) {
    const p = pivots[j], tepe = p.type === 'H', asar = (a, b) => { for (let i = a; i < b; i++) if (tepe ? c[i].high > p.price : c[i].low < p.price) return true; return false; };
    n++; if (asar(pivots[j - 1].i + 1, p.i)) yanlis++; if (asar(p.i + 1, pivots[j + 1].i)) kirilan++;
  }
  return { n, yanlis, kirilan };
}
/** İki işlem ya da plan listesinin örtüşmesi (anahtarla). */
export function ortus(eski, yeni, key) {
  const a = new Set(eski.map(key)), b = new Set(yeni.map(key)); let ort = 0; for (const x of a) if (b.has(x)) ort++;
  return { eski: a.size, yeni: b.size, ortak: ort };
}
/** zararsız: alt uç > −pay · zararlı: üst uç < 0 · yoksa belirsiz. */
export const hukum = (f) => (!f?.ga95 ? 'sonuçsuz' : f.ga95[1] < 0 ? 'zararlı' : f.ga95[0] > -PAY ? 'zararsız' : 'belirsiz');

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : null; };
const evren = () => { const b = JSON.parse(fs.readFileSync(path.join(BIL, 'run.json'), 'utf8')), e = JSON.parse(fs.readFileSync(path.join(ESKI.dir, 'run.json'), 'utf8')); return { b, bilinen: b.coins, yeni: e.coins }; };
const hal = (yeni, f) => { zigzagUcDuzelt(yeni); try { return f(); } finally { zigzagUcDuzelt(false); } };

/** Bir coin → { kart: { eski, yeni }, uc: { eski, yeni }, plan: { eski, yeni } }. plan yalnız bilinen dönemde (botun verisi OKX). */
export function coinKos(coin, instId, h1, donem) {
  const c4 = to4h(h1), out = { kart: {}, kurulum: {}, uc: {}, plan: {} };
  for (const y of [false, true]) hal(y, () => {
    const ad = y ? 'yeni' : 'eski';
    out.kart[ad] = [['1H', h1], ['4H', c4]].flatMap(([tf, c]) => seriKos(coin, tf, c, h1)).filter((t) => DOLAN.has(t.outcome)).map(({ pts, tags, ...t }) => ({ ...t, donem }));
    out.kurulum[ad] = [['1H', h1], ['4H', c4]].flatMap(([tf, c]) => clusterSetups(c).map((s) => `${coin}|${tf}|${s.pts.map((p) => p.i).join('-')}`));
    out.uc[ad] = [['1H', h1], ['4H', c4]].flatMap(([, c]) => { const a = h1Atr(c); return [2, 3, 4].map((k) => ucSay(c, zigzag(c, a, k).pivots)); }).reduce(ekle, SIFIR);
    if (donem === 'bilinen') out.plan[ad] = simulateWithExtras({ coin, instId, tf: '4H', candles: c4 }, { ...BT_DEFAULTS, plan: { minScore: 50, minRR: 2, maxRiskPct: 5 } }, { '1H': h1 });
  });
  return out;
}
async function parca(no, of, sec) {
  const { b, bilinen, yeni } = evren(), isler = [...bilinen.map((c) => ({ ...c, d: 'bilinen' })), ...yeni.map((c) => ({ ...c, d: 'yeni' }))], out = [];
  for (const [q, x] of isler.entries()) {
    if (q % of !== no || (sec && !(sec.includes(x.coin) && x.d === 'bilinen'))) continue;
    const h1 = x.d === 'yeni' ? eskiOku(x.coin) : await getHistoryCached(x.instId, '1H', b.startMs, b.endMs, { cacheDir: BIL }); if (h1.length < 1500) continue;
    out.push({ coin: x.coin, d: x.d, ...coinKos(x.coin, x.instId, h1, x.d) });
  }
  return out;
}
/** Botun canlıya eşit satırı için mum önbelleği: 1H aynen, 4H 1H'den, 1D OKX'ten. */
async function hazirla() {
  const { b, bilinen } = evren(); fs.mkdirSync(K, { recursive: true });
  for (const c of bilinen) {
    const f = path.join(K, `${c.instId}_4H.json.gz`), h = path.join(K, `${c.instId}_1H.json.gz`), src = path.join(BIL, `${c.instId}_1H.json.gz`); if (!fs.existsSync(src)) continue;
    if (!fs.existsSync(h)) fs.copyFileSync(src, h);
    if (!fs.existsSync(f)) fs.writeFileSync(f, zlib.gzipSync(JSON.stringify({ startMs: b.startMs, endMs: b.endMs, candles: to4h(await getHistoryCached(c.instId, '1H', b.startMs, b.endMs, { cacheDir: BIL })) })));
    await getHistoryCached(c.instId, '1D', b.startMs - 420 * DAY, b.endMs, { cacheDir: K });
  }
}
async function main() {
  const p = arg('parca'), sec = arg('deneme')?.split(',');
  if (p) { const [no, of] = p.split('/').map(Number); fs.writeFileSync(path.join(K, `p${no}.json`), JSON.stringify(await parca(no, of, null))); return; }
  if (process.argv.includes('--hazirla')) { await hazirla(); console.log('hazır'); return; }
  if (sec) { const t0 = Date.now(), r = await parca(0, 1, sec); for (const x of r) console.log('deneme (sonuç yok)', x.coin, 'plan', x.plan.eski.length, x.plan.yeni.length, 'kurulum', ortus(x.kurulum.eski, x.kurulum.yeni, (s) => s), 'uç', x.uc, `${Date.now() - t0} ms`); return; }
  await hazirla(); const { b } = evren(), N = 8, ben = fileURLToPath(import.meta.url), split = b.startMs + (b.endMs - b.startMs) * 2 / 3;
  if (!process.argv.includes('--topla')) await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => execFile(process.execPath, ['--max-old-space-size=4000', ben, '--parca', `${i}/${N}`], (e, so, se) => (e ? no(new Error(se || e.message)) : ok())))));
  const r = Array.from({ length: N }, (_, i) => JSON.parse(fs.readFileSync(path.join(K, `p${i}.json`), 'utf8'))).flat(), al = (al_, ad, d) => r.filter((x) => !d || x.d === d).flatMap((x) => x[al_][ad] || []);
  const topla = (ad, d) => r.filter((x) => x.d === d).map((x) => x.uc[ad]).reduce(ekle, SIFIR);
  const rep = { meta: { prereg: 'docs/arastirma/on-kayit-zigzag-uc.md', pay: PAY, split, coin: { bilinen: r.filter((x) => x.d === 'bilinen').length, yeni: r.filter((x) => x.d === 'yeni').length }, generatedAt: Date.now() }, uc: {}, kart: {}, bot: {} };
  // 1) Fi kartları (kesişime kör limit)
  const oz = (l) => { const s = stats(l), h = stats(l.filter((t) => t.hedgedR != null).map((t) => ({ ...t, R: t.hedgedR }))); return { n: s.n, avgR: s.avgR, pf: s.profitFactor, hedgedR: h.avgR }; }, kap = { eski: [], yeni: [] };
  for (const d of ['yeni', 'bilinen']) {
    const btc = d === 'yeni' ? eskiOku('BTC') : await getHistoryCached('BTC-USDT-SWAP', '1H', b.startMs, b.endMs, { cacheDir: BIL }), btc4 = to4h(btc), L = {};
    for (const ad of ['eski', 'yeni']) { L[ad] = al('kart', ad, d); attachBtc(L[ad], (tf, t) => { const c = tf === '4H' ? btc4 : btc, i = idxAt(c, t + 1) - 1; return i >= 0 ? c[i].close : null; }, 0.05); kap[ad].push(...L[ad]); }
    rep.uc[d] = { eski: topla('eski', d), yeni: topla('yeni', d) };
    rep.kart[d] = { kurulum: ortus(al('kurulum', 'eski', d), al('kurulum', 'yeni', d), (s) => s), islem: ortus(L.eski, L.yeni, (t) => `${t.coin}|${t.tf}|${t.time}|${t.direction}|${t.entry}`), eski: oz(L.eski), yeni: oz(L.yeni), fark: fark5(L.yeni, L.eski), farkHedge: fark5(L.yeni, L.eski, 'hedgedR') };
  }
  rep.kart.hepsi = { eski: oz(kap.eski), yeni: oz(kap.yeni), fark: fark5(kap.yeni, kap.eski), farkHedge: fark5(kap.yeni, kap.eski, 'hedgedR') };
  // 2) Botun canlıya eşit 4H satırı (sweep.mjs)
  const T = {}, vf = path.join(K, 'varyant.json'); fs.writeFileSync(vf, JSON.stringify([{ ...liveVariants().find((v) => v.name === LIVE_NAME_C), dump: true }]));
  for (const ad of ['eski', 'yeni']) {
    const dir = path.join(K, ad), pl = al('plan', ad, 'bilinen').sort((x, y) => x.time - y.time); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({ meta: { split, tfs: ['4H'], fee: 0.05, slip: 0.05, planFields: ['mtfBt', 'cd'] } }));
    writePlansFile(path.join(dir, 'plans.json.gz'), pl.map((t) => ({ coin: t.coin, tf: t.tf, time: t.time, outcome: t.outcome, R: t.R, plan: t.plan, ...(t.mtfBt ? { mtfBt: t.mtfBt } : {}), ...(t.cd ? { cd: t.cd } : {}) })));
    execFileSync(process.execPath, ['--max-old-space-size=6000', 'backtest/sweep.mjs', '--in', dir, '--out', dir, '--cache', K, '--variants', vf, '--only', '--dump', path.join(dir, 'islem.json')], { stdio: ['ignore', 'ignore', 'inherit'] });
    T[ad] = { hepsi: JSON.parse(fs.readFileSync(path.join(dir, 'islem.json'), 'utf8')), plan: pl };
  }
  const D = (ad, f = () => true) => T[ad].hepsi.filter((t) => DOLAN.has(t.outcome) && f(t)), kb = (f) => ({ eski: oz(D('eski', f)), yeni: oz(D('yeni', f)), fark: fark5(D('yeni', f), D('eski', f)), farkHedge: fark5(D('yeni', f), D('eski', f), 'hedgedR') });
  rep.bot = { plan: ortus(T.eski.plan, T.yeni.plan, (t) => `${t.coin}|${t.time}|${t.direction}`), planAyni: ortus(T.eski.plan, T.yeni.plan, (t) => `${t.coin}|${t.time}|${t.direction}|${t.entry}|${t.stop}|${t.tp1}`), sinyal: ortus(T.eski.hepsi, T.yeni.hepsi, (t) => `${t.coin}|${t.time}|${t.d}`),
    hepsi: kb(), egitim: kb((t) => t.time < split), dogrulama: kb((t) => t.time >= split), long: kb((t) => t.d === 1), short: kb((t) => t.d === -1) };
  rep.hukum = { kart: hukum(rep.kart.hepsi.fark), bot: hukum(rep.bot.hepsi.fark) };
  fs.writeFileSync('docs/backtest/zigzag-uc.json', JSON.stringify(rep)); console.log(JSON.stringify(rep, null, 1));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
