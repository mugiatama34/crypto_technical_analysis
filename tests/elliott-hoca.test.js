import test from 'node:test';
import assert from 'node:assert/strict';
import { to4h, logLevel, wave4Plan, wave4Signals, clusterSetups, goldenSetups, confirmEntry, h1Atr, planOk, EH } from '../backtest/lab/elliott-hoca.js';
import { runCoin, runList, placeboOf, verdictOf, BASE } from '../backtest/lab/elliott-hoca.mjs';
import { mulberry32 } from '../backtest/report.js';

const H = 3600e3, T0 = Date.UTC(2025, 0, 1);
const rw = (n, seed, vol = 0.012) => { const r = mulberry32(seed); let p = 100; return Array.from({ length: n }, (_, i) => { const o = p; p *= Math.exp((r() - 0.5) * vol * 2); const hi = Math.max(o, p) * (1 + r() * vol / 2), lo = Math.min(o, p) * (1 - r() * vol / 2); return { time: T0 + i * H, open: o, high: hi, low: lo, close: p, volume: 1 }; }); };
/** Düğüm noktalarından (saat, fiyat) düz çizgi 1H mumlar. */
const path = (pts) => { const out = []; for (let k = 1; k < pts.length; k++) { const [a, pa] = pts[k - 1], [b, pb] = pts[k]; for (let q = a; q < b; q++) { const o = pa + (pb - pa) * (q - a) / (b - a), c = pa + (pb - pa) * (q + 1 - a) / (b - a); out.push({ time: T0 + q * H, open: o, high: Math.max(o, c), low: Math.min(o, c), close: c, volume: 1 }); } } return out; };
const mirror = (cs) => cs.map((c) => ({ ...c, open: 1e4 / c.open, close: 1e4 / c.close, high: 1e4 / c.low, low: 1e4 / c.high }));

test('elliott-hoca: 4H toplama ve log seviye', () => {
  const h = rw(10, 1), c = to4h(h);
  assert.equal(c.length, 2); assert.equal(c[0].open, h[0].open); assert.equal(c[1].close, h[7].close);
  assert.equal(c[0].high, Math.max(...h.slice(0, 4).map((x) => x.high)));
  assert.ok(Math.abs(logLevel(100, 400, 0.5) - 200) < 1e-9); assert.ok(logLevel(100, 200, -0.236) > 200);
});

test('elliott-hoca: K2 planı kuralları ve ayna', () => {
  const P = (a) => a.map((price, i) => ({ i: i * 10, price, at: i * 10 }));
  const p = wave4Plan(P([100, 110, 104, 140]), 0.5);
  assert.equal(p.d, 1); assert.ok(p.stop < p.entry && p.tp1 > 140); assert.ok(Math.abs(p.entry - logLevel(104, 140, 0.382)) < 1e-4); assert.equal(p.expireBars, 10); assert.equal(p.missTp, 140);
  assert.equal(wave4Plan(P([100, 110, 99, 140]), 0.5), null, '2, 0 altına indi');
  assert.equal(wave4Plan(P([100, 110, 104, 112]), 0.5), null, '3 kısa');
  assert.equal(wave4Plan(P([100, 118, 101, 137]), 0.5), null, "stop 1'in alanında");
  const s = wave4Plan(P([100, 110, 104, 140].map((x) => 1e4 / x)), 0.5 * 1e4 / 110 / 110);
  assert.equal(s.d, -1); assert.ok(Math.abs(1e4 / s.entry - p.entry) < 0.01);
});

test('elliott-hoca: stop ≥ %1 ve RR ≥ 1,7', () => {
  assert.equal(planOk({ d: 1, entry: 100, stop: 99.5, tp1: 110 }), false);
  assert.equal(planOk({ d: 1, entry: 100, stop: 98, tp1: 103 }), false);
  assert.equal(planOk({ d: 1, entry: 100, stop: 98, tp1: 104 }), true);
});

test("elliott-hoca: K1 onay 5'liyi ister; 3'lüde plan yok; long ↔ short ayna", () => {
  const pre = [[0, 101], [10, 104], [20, 101], [30, 104], [40, 100]]; // ATR ısınması
  const five = path([...pre, [50, 90], [56, 96], [59, 93], [68, 103], [71, 100], [77, 106], [85, 100], [95, 99]]);
  const three = path([...pre, [50, 90], [56, 96], [59, 93], [68, 103], [95, 85]]);
  const s = { d: 1, mid: 92, P0: 80, P1: 130, p1Time: T0, impMs: 20 * H, k: 2 };
  const r = confirmEntry(s, five, h1Atr(five), 41);
  assert.ok(r.plan, 'plan olmalı'); assert.ok(r.plan.stop < 90 && r.plan.entry > 90 && r.plan.entry < 100); assert.equal(r.plan.tp1, 130); assert.ok(r.j > 77);
  assert.equal(confirmEntry({ ...s, P0: 50 }, three, h1Atr(three), 41)?.plan, undefined);
  const cut = five.slice(0, r.j + 1); assert.deepEqual(confirmEntry(s, cut, h1Atr(cut), 41), r, 'plan anında kesilen seride aynı plan');
  assert.equal(confirmEntry(s, five.slice(0, r.j), h1Atr(five.slice(0, r.j)), 41).plan, undefined, 'onaydan önce plan yok');
  const m = mirror(five), rs = confirmEntry({ ...s, d: -1, mid: 1e4 / 92, P0: 125, P1: 1e4 / 130 }, m, h1Atr(m), 41);
  assert.ok(rs.plan && rs.plan.stop > rs.plan.entry);
  assert.equal(confirmEntry({ ...s, P0: 91 }, five, h1Atr(five), 41).plan, undefined, 'itki başı kırıldı');
});

test('elliott-hoca: geleceğe bakmaz (kesilen seride aynı sinyaller)', () => {
  let n1 = 0, n2 = 0;
  for (const seed of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]) {
    const h = rw(4000, seed), c = to4h(h), cut = 700, cc = c.slice(0, cut);
    const f = (x) => JSON.stringify(x);
    const a2 = wave4Signals(c).filter((s) => s.i < cut), b2 = wave4Signals(cc);
    assert.equal(f(a2), f(b2)); n2 += a2.length;
    const a1 = clusterSetups(c).filter((s) => s.i < cut), b1 = clusterSetups(cc);
    assert.equal(f(a1), f(b1)); n1 += a1.length;
    const ag = goldenSetups(c).filter((s) => s.i < cut); assert.equal(f(ag), f(goldenSetups(cc)));
  }
  assert.ok(n1 > 10 && n2 > 3, `${n1} ${n2}`);
});

test('elliott-hoca: koşu: çakışan işlem yok, plasebo aynı stop %, karar ölçütü', () => {
  const h = rw(9000, 11), r = runCoin('X', h);
  for (const [k, ms] of [['K1', H], ['K1g', H], ['K2', 4 * H]]) { let end = -1; for (const t of r[k]) { assert.ok(t.time >= end); end = t.time + ((t.waitBars || 1) + (t.bars || 0)) * ms; } }
  const list = [{ i: 60, plan: { d: 1, direction: 'long', entry: h[60].close * 0.995, stop: h[60].close * 0.97, tp1: h[60].close * 1.05, tp2: h[60].close * 1.08, inZone: false, atr: 1, expireBars: 200, tags: {} } }];
  const tr = runList(list, h, '1H', { ...BASE, maxHoldBars: 480 }, 'X'), pl = placeboOf(tr, h, '1H', BASE, h[6000].time, mulberry32(1), 5);
  if (tr[0].entryFill) { assert.equal(pl.length, 5); for (const p of pl) { assert.ok(p.time < h[6000].time); assert.ok(Math.abs((p.entry - p.stop) / p.entry - (tr[0].entry - tr[0].stop) / tr[0].entry) < 1e-9); } }
  const g = { n: 150, avgR: 0.1, pf: 1.3, hedgedR: 0.05, robustR: 0.02 };
  assert.equal(verdictOf({ train: g, valid: g }), 'geçti (aday)'); assert.equal(verdictOf({ train: g, valid: { ...g, n: 90 } }), 'sonuçsuz'); assert.equal(verdictOf({ train: { ...g, hedgedR: -0.01 }, valid: g }), 'geçmedi');
});
