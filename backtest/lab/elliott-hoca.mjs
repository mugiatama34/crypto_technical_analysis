#!/usr/bin/env node
// Ön kayıtlı ölçüm: Elliott hocasının yöntemi, K1 onaylı giriş + K2 4. dalga (docs/arastirma/on-kayit-elliott-hoca.md).
//   node backtest/lab/elliott-hoca.mjs                          tam koşu: ilk 50 coin, 36 ay → docs/backtest/elliott-hoca.json
//   node backtest/lab/elliott-hoca.mjs --fetch                  yalnız veri indir
//   --coins BTC,ETH --months 6 --out <klasör>                   deneme (sonuç yorumlanmaz)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getTopCoins, instIdOf } from '../../src/data/okx.js';
import { getHistoryCached } from '../data.js';
import { simulateTrade, BT_DEFAULTS } from '../engine.js';
import { statsCi, stats, mulberry32, meetsStrict, MIN_N } from '../report.js';
import { attachBtc, robustStats } from './run.mjs';
import { EH, to4h, idxAt, wave4Signals, clusterSetups, goldenSetups, confirmEntry, blindPlan, h1Atr } from './elliott-hoca.js';

const H = 3600e3, SEED = 20261221, PLACEBO = 10;
export const BASE = { ...BT_DEFAULTS, feePct: 0.05, slipPct: 0.05, fundingPct8h: 0.01, fillBarTp: 'lower', expireHours: 1e6 };
const O1 = { ...BASE, maxHoldBars: 480, tpScheme: 'half_be' }, O2 = { ...BASE, maxHoldBars: 120, tpScheme: 'single' };
const FILLED = new Set(['stopped', 'tp1_be', 'tp2', 'timeout', 'tp1_timeout', 'time_stop']);

/** Sıralı sinyaller → işlemler (açık işlem varken yeni sinyal yok). list: [{ i, plan }]. */
export function runList(list, candles, tf, o, coin) {
  const out = []; let busy = -1;
  for (const { i, plan } of [...list].sort((a, b) => a.i - b.i)) {
    if (i <= busy || i + 1 >= candles.length) continue;
    const sim = simulateTrade(plan, candles, i + 1, tf, o);
    if (sim.outcome === 'invalid') continue;
    busy = i + (sim.waitBars || 1) + (sim.bars || 0);
    out.push({ coin, tf, direction: plan.direction, time: candles[i].time, entry: plan.entry, stop: plan.stop, tp1: plan.tp1, tp2: plan.tp2, ...sim, tags: plan.tags });
  }
  return out;
}

/** Bir coin → { K1, K2, blind, funnel }. */
export function runCoin(coin, h1) {
  const c4 = to4h(h1), atr1 = h1Atr(h1);
  const sig2 = wave4Signals(c4);
  const K2 = runList(sig2, c4, '4H', { ...O2, lowerCandles: h1 }, coin);
  for (const t of K2) { const i = idxAt(c4, t.time); t.tags = { ...t.tags, slow: i + (t.waitBars || 0) - t.tags.extI >= t.tags.impBars }; }
  const lb = [];
  const follow = (setups, blind) => {
    const list = [], seen = new Set(), f = { setups: setups.length, touched: 0, five: 0, plans: 0 };
    for (const s of setups) {
      const from = idxAt(h1, c4[s.i].time + 4 * H);
      if (blind) { const b = blindPlan(s); if (b) lb.push({ i: from - 1, plan: b }); }
      const r = confirmEntry(s, h1, atr1, from);
      if (!r) continue;
      f.touched++; if (r.j != null) f.five++;
      if (!r.plan) continue;
      const key = `${r.j}:${r.e}:${s.d}`; if (seen.has(key)) continue;
      seen.add(key); f.plans++; list.push({ i: r.j, plan: r.plan });
    }
    return { trades: runList(list, h1, '1H', O1, coin), f };
  };
  const k1 = follow(clusterSetups(c4), true), k1g = follow(goldenSetups(c4), false);
  return { c4, K1: k1.trades, K1g: k1g.trades, K2, blind: runList(lb, h1, '1H', O1, coin), funnel: { K1: k1.f, K1g: k1g.f } };
}

/** Plasebo: aynı coin / yön / stop % / hedef R, aynı dilimde rastgele an, piyasa girişi. */
export function placeboOf(trades, candles, tf, o, split, rnd, reps = PLACEBO) {
  const cut = idxAt(candles, split), out = [];
  for (const t of trades) {
    if (!FILLED.has(t.outcome)) continue;
    const d = t.direction === 'long' ? 1 : -1, sp = Math.abs(t.entry - t.stop) / t.entry, r1 = Math.abs(t.tp1 - t.entry) / t.entry, r2 = Math.abs(t.tp2 - t.entry) / t.entry;
    const [lo, hi] = t.time < split ? [60, cut - 1] : [Math.max(60, cut), candles.length - 2];
    if (hi - lo < 50) continue;
    for (let q = 0; q < reps; q++) {
      const i = lo + Math.floor(rnd() * (hi - lo)), px = candles[i + 1].open;
      const plan = { d, direction: t.direction, entry: px, stop: px * (1 - d * sp), tp1: px * (1 + d * r1), tp2: px * (1 + d * r2), inZone: true, atr: px * sp };
      out.push({ coin: t.coin, tf, direction: t.direction, time: candles[i].time, entry: px, stop: plan.stop, ...simulateTrade(plan, candles, i + 1, tf, o) });
    }
  }
  return out;
}

const pick = (s) => ({ n: s.n, signals: s.signals, avgR: s.avgR, pf: s.profitFactor, win: s.winRate, ci90: s.ci90 ?? null, outcomes: s.outcomes });
export function summary(trades, split) {
  const one = (ts) => { const h = ts.filter((t) => t.hedgedR != null).map((t) => ({ ...t, R: t.hedgedR })), rb = robustStats(ts); return { ...pick(statsCi(ts)), hedgedR: stats(h).avgR, hedgedCi90: statsCi(h).ci90, robustR: rb.avgR, droppedMonth: rb.droppedMonth ?? null, weeks: new Set(ts.filter((t) => FILLED.has(t.outcome)).map((t) => Math.floor(t.time / (7 * 86400e3)))).size }; };
  return { train: one(trades.filter((t) => t.time < split)), valid: one(trades.filter((t) => t.time >= split)) };
}
export function verdictOf({ train: a, valid: b }) {
  if (a.n < MIN_N || b.n < MIN_N) return 'sonuçsuz';
  return meetsStrict({ ...a, profitFactor: a.pf }, { ...b, profitFactor: b.pf }) && a.hedgedR > 0 && b.hedgedR > 0 && a.robustR > 0 && b.robustR > 0 ? 'geçti (aday)' : 'geçmedi';
}

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true) : d; };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function main() {
  const months = +arg('months', 36), out = String(arg('out', 'docs/backtest')), coinsArg = arg('coins', ''), top = +arg('top', 50);
  const trial = !!coinsArg || months !== 36 || top !== 50;
  if (trial && path.resolve(out) === path.resolve('docs/backtest')) { console.error('Deneme koşusu docs/backtest\'e yazmaz: --out ver.'); process.exit(2); }
  const cacheDir = 'backtest/cache/elliott', metaFile = path.join(cacheDir, 'run.json');
  // Dönem ve coin listesi ilk indirmede sabitlenir (yeniden koşu aynı veriyle)
  let run = null; try { run = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { /* ilk */ }
  if (!run || trial) {
    const endMs = Math.floor(Date.now() / (4 * H)) * 4 * H;
    run = { endMs, startMs: endMs - months * 30 * 86400e3, coins: coinsArg ? String(coinsArg).split(',').map((c) => ({ coin: c, instId: instIdOf(c) })) : (await getTopCoins(top, {})).map((c) => ({ coin: c.coin, instId: c.instId })) };
    if (!trial) { fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(metaFile, JSON.stringify(run)); }
  }
  const dir = trial ? path.join(out, 'cache') : cacheDir, series = [];
  // Coin'ler paralel; istek aralığını okxGet'in ortak hız sınırlayıcısı ('history' hattı) tutar
  const got = new Map(), queue = [...run.coins];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let c; (c = queue.shift());) for (let a = 0; a < 4; a++) {
      try { const h1 = await getHistoryCached(c.instId, '1H', run.startMs, run.endMs, { cacheDir: dir }); got.set(c.coin, h1); log(`  ${c.coin} ${h1.length} mum`); break; }
      catch (e) { log(`  ${c.coin} deneme ${a + 1}: ${e.message}`); await new Promise((r) => setTimeout(r, 3000 * (a + 1))); }
    }
  }));
  const missing = run.coins.filter((c) => !got.has(c.coin)).map((c) => c.coin);
  if (missing.length) throw new Error(`veri eksik: ${missing.join(', ')}`);
  for (const c of run.coins) if (got.get(c.coin).length >= 1500) series.push({ coin: c.coin, h1: got.get(c.coin) });
  if (arg('fetch', false)) { log(`veri tamam: ${series.length} seri`); return; }
  const split = run.startMs + (run.endMs - run.startMs) * 2 / 3, rnd = mulberry32(SEED);
  const all = { K1: [], K1g: [], K2: [], blind: [], pK1: [], pK1g: [], pK2: [] }, zero = () => ({ setups: 0, touched: 0, five: 0, plans: 0 }), funnel = { K1: zero(), K1g: zero() };
  let btc1 = null, btc4 = null;
  for (const s of series) {
    const r = runCoin(s.coin, s.h1);
    if (s.coin === 'BTC') { btc1 = s.h1; btc4 = r.c4; }
    for (const g of ['K1', 'K1g']) for (const k of Object.keys(funnel[g])) funnel[g][k] += r.funnel[g][k];
    all.K1.push(...r.K1); all.K1g.push(...r.K1g); all.K2.push(...r.K2); all.blind.push(...r.blind);
    all.pK1.push(...placeboOf(r.K1, s.h1, '1H', O1, split, rnd)); all.pK1g.push(...placeboOf(r.K1g, s.h1, '1H', O1, split, rnd)); all.pK2.push(...placeboOf(r.K2, r.c4, '4H', O2, split, rnd));
  }
  if (!btc1) throw new Error('BTC serisi yok (hedge hesaplanamaz)');
  const closeAt = (tf, time) => { const c = tf === '4H' ? btc4 : btc1, i = idxAt(c, time + 1) - 1; return i >= 0 ? c[i].close : null; };
  for (const k of Object.keys(all)) attachBtc(all[k], closeAt, 0.05);
  const rep = { meta: { prereg: 'docs/arastirma/on-kayit-elliott-hoca.md', trial, months, startMs: run.startMs, endMs: run.endMs, split, coins: series.map((s) => s.coin), cost: { fee: 0.05, slip: 0.05, funding8h: 0.01 }, params: { ...EH, cluster: undefined }, funnel, placeboReps: PLACEBO, generatedAt: Date.now() }, primary: {}, info: {} };
  for (const k of ['K1', 'K2']) {
    const s = summary(all[k], split); rep.primary[k] = { ...s, verdict: verdictOf(s) };
    const g = (f) => summary(all[k].filter(f), split);
    rep.info[k] = { long: g((t) => t.direction === 'long'), short: g((t) => t.direction === 'short'), slow: g((t) => t.tags.slow), fast: g((t) => !t.tags.slow), placebo: summary(all[`p${k}`], split) };
  }
  rep.info.K1g = { all: summary(all.K1g, split), long: summary(all.K1g.filter((t) => t.direction === 'long'), split), short: summary(all.K1g.filter((t) => t.direction === 'short'), split), placebo: summary(all.pK1g, split) };
  rep.info.K1.blind = summary(all.blind, split);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'elliott-hoca.json'), JSON.stringify(rep));
  if (trial) { log('deneme bitti', JSON.stringify(funnel), Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.length]))); return; } // sayı yok: sonuca tek bakış tam koşuda
  const row = (n, s) => console.log(n.padEnd(12), ...['train', 'valid'].map((x) => `| ${x} n${s[x].n} R ${s[x].avgR} [${s[x].ci90}] PF ${s[x].pf} hedge ${s[x].hedgedR} en iyi ay hariç ${s[x].robustR}`));
  for (const k of ['K1', 'K2']) { console.log(`\n== ${k}: ${rep.primary[k].verdict}`); row('KARAR', rep.primary[k]); for (const [n, s] of Object.entries(rep.info[k])) row(n, s); }
  console.log('\n== K1g (yalnız bilgi)'); for (const [n, s] of Object.entries(rep.info.K1g)) row(n, s);
  console.log(funnel);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
