import test from 'node:test';
import assert from 'node:assert/strict';
import { build, mirror, patch, randomWalk } from './helpers.js';
import { kurulumlar, oynat, kos, donusler, kararS1, kararS2 } from '../backtest/lab/dalga4-yavas.mjs';
import { BASE } from '../backtest/lab/elliott-hoca.mjs';
import { h1Atr, wave4Signals } from '../backtest/lab/elliott-hoca.js';

const SIM = { ...BASE, maxHoldBars: 480, tpScheme: 'half_be' };
// 0-1-2-3 yukarı; 3'ün ucundan sonra 119'da yatay (0,382 ≈ 115,9'un üstü), sonra istenen mumda değme
const taban = (son = [[140, 119]]) => build([[0, 100], [60, 100], [66, 106], [70, 102.5], [84, 125], [88, 119], ...son]);
const K = (c) => kurulumlar(c, h1Atr(c));
const deg = (c, q, e) => patch(c, { [q]: { low: e - 0.05 } });
const c0 = taban(), s0 = K(c0)[0], e0 = s0.plan.entry, sinir = s0.p3.i + s0.imp;

test('kurulum: aynı 2→3 üç ölçekte bir kez; hedef 1 = 3’ün ucu, hedef 2 = −0,236; limit 3 × bacak; short ayna', () => {
  const k = K(c0); assert.equal(k.length, 1); assert.equal(new Set(k.map((s) => `${s.p2.i}:${s.p3.i}`)).size, k.length);
  assert.equal(s0.plan.tp1, s0.p3.price); assert.ok(s0.plan.tp2 > s0.plan.tp1 && s0.plan.stop < e0); assert.equal(s0.plan.expireBars, 3 * s0.imp); assert.ok(s0.i < sinir);
  assert.equal(K(mirror(c0, 230))[0]?.plan.direction, 'short');
});
test('yavaş geliş sınırı: tam bacak süresinde değme dolar, bir mum erken değme iptal eder', () => {
  const g = oynat(deg(c0, sinir, e0), s0, '1H', SIM); assert.equal(g.f, sinir); assert.equal(g.sure, s0.imp); assert.equal(g.yavas, true); assert.equal(g.waitBars, sinir - s0.i); assert.equal(g.entryTime, c0[sinir].time);
  const er = deg(deg(c0, sinir - 1, e0), sinir + 3, e0); assert.equal(oynat(er, s0, '1H', SIM).outcome, 'erken', 'sonra yeniden değse de işlem yok');
  const h = oynat(er, s0, '1H', SIM, false); assert.equal(h.f, sinir - 1); assert.equal(h.yavas, false);
});
test('3’ün ucu dolmadan aşılırsa iptal (bekleme içinde ve limit açıkken); süre dolarsa işlem yok', () => {
  for (const q of [sinir - 2, sinir + 2]) assert.equal(oynat(deg(patch(c0, { [q]: { high: s0.p3.price + 0.1 } }), sinir + 5, e0), s0, '1H', SIM).outcome, 'missed');
  const u = taban([[200, 119]]), son = s0.i + 1 + s0.plan.expireBars; assert.equal(oynat(deg(u, son, e0), s0, '1H', SIM).outcome, 'expired'); assert.equal(oynat(deg(u, son - 1, e0), s0, '1H', SIM).f, son - 1);
});
test('kazanan: dolum → 3’ün ucunda yarı → −0,236; stop ise ≈ −1R', () => {
  const w = taban([[100, 119], [104, 115.5], [125, 135], [140, 135]]), t = kos('X', '1H', w, K(w), SIM).find((x) => x.f != null); assert.equal(t.outcome, 'tp2'); assert.ok(t.R > 2);
  const l = taban([[100, 119], [112, 105], [140, 105]]), y = kos('X', '1H', l, K(l), SIM).find((x) => x.f != null); assert.equal(y.outcome, 'stopped'); assert.ok(y.R < -1 && y.R > -1.3);
});
test('geleceğe bakmaz: kurulum, işlem ve S2 etiketi sonraki mumlardan etkilenmez; kurulumlar tarayıcı kuralının alt kümesi', () => {
  let n = 0, m = 0, dolan = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const c = randomWalk(1500, { seed, step: 1.2 }), A = h1Atr(c), tam = kurulumlar(c, A), kes = 900, k = c.slice(0, kes), y = kurulumlar(k, h1Atr(k)); n += y.length;
    assert.deepEqual(y, tam.filter((s) => s.i < kes));
    const a = kos('X', '1H', c, tam, SIM, { cakisan: true }), b = kos('X', '1H', k, y, SIM, { cakisan: true }); for (const t of b) if (t.f != null && t.outcome !== 'timeout' && t.outcome !== 'tp1_timeout') { dolan++; assert.deepEqual(t, a.find((x) => x.time === t.time && x.entry === t.entry)); }
    const S = donusler(c, A).l, s = donusler(k, h1Atr(k)).l; m += s.length; for (const x of s) assert.ok(S.some((v) => v.time === x.time && v.sekil === x.sekil && v.asti === x.asti && v.yavas === x.yavas));
    const w4 = new Set(wave4Signals(c).map((v) => `${v.i}:${v.plan.entry}:${v.plan.stop}`)); for (const s1 of tam) assert.ok(w4.has(`${s1.i}:${s1.plan.entry}:${s1.plan.stop}`));
  }
  assert.ok(n > 5 && m > 50 && dolan > 2, `${n} ${m} ${dolan}`);
});
test('çift sayım yok: aynı bacak bir kez, pozisyon açıkken gelen dolum alınmaz', () => {
  const c = deg(c0, sinir, e0), iki = [s0, { ...s0, plan: { ...s0.plan, stop: s0.plan.stop - 1 } }];
  assert.equal(kos('X', '1H', c, iki, SIM).length, 1); assert.equal(kos('X', '1H', c, iki, SIM, { cakisan: true }).length, 2);
  for (let seed = 1; seed <= 6; seed++) { const r = randomWalk(1500, { seed, step: 1.2 }), kr = K(r); assert.equal(new Set(kr.map((s) => `${s.p2.i}:${s.p3.i}`)).size, kr.length); const L = kos('X', '1H', r, kr, SIM).filter((x) => x.f != null).sort((a, b) => a.f - b.f); for (let q = 1; q < L.length; q++) assert.ok(L[q].f > L[q - 1].f + L[q - 1].bars); }
});
test('S2: uç aşılırsa 1, 0,618’e inerse 0, aynı mumda ikisi 0; değmeden aşan ve sırası belirsiz olan sayılmaz', () => {
  const bul = (c) => donusler(c, h1Atr(c)).l.filter((x) => x.time === c[sinir].time), ust = s0.p3.price + 0.1;
  const a = bul(patch(deg(c0, sinir, e0), { [sinir + 2]: { high: ust } })); assert.deepEqual(a.map((x) => [x.sekil, x.asti, x.yavas]), [[true, 1, true]]);
  assert.equal(bul(patch(deg(c0, sinir, e0), { [sinir + 2]: { low: 109 } }))[0].asti, 0); assert.equal(bul(patch(deg(c0, sinir, e0), { [sinir + 2]: { low: 109, high: ust } }))[0].asti, 0);
  assert.equal(bul(patch(deg(c0, sinir, e0), { [sinir - 1]: { high: ust } })).length, 0);
  const q = patch(c0, { [sinir]: { low: e0 - 0.05, high: ust } }); assert.equal(bul(q).length, 0); assert.ok(donusler(q, h1Atr(q)).belirsiz >= 1);
  const u = build([[0, 100], [60, 100], [66, 118], [70, 102.5], [84, 125], [88, 119], [140, 119]]), v = patch(deg(u, sinir, e0), { [sinir + 2]: { high: ust } }); assert.equal(donusler(v, h1Atr(v)).l.find((x) => x.time === v[sinir].time)?.sekil, false, '3, 1’in 1,618 katı değil');
});
test('kararlar: her koşul gerekir, az örnek sonuçsuz', () => {
  const x = (o) => ({ n: 200, avgR: 0.1, pf: 1.2, hedgedR: 0.1, ...o }), i = { ilk: x(), son: x(), bilinen: x() }; assert.equal(kararS1(i), 'geçti (aday)');
  for (const k of [{ son: x({ pf: 1.1 }) }, { ilk: x({ hedgedR: 0 }) }, { bilinen: x({ avgR: -0.01 }) }]) assert.equal(kararS1({ ...i, ...k }), 'geçmedi'); assert.equal(kararS1({ ...i, son: x({ n: 99 }) }), 'sonuçsuz');
  const y = { n1: 200, n0: 200, fark: 0.02, ga95: [0.01, 0.03] }; assert.equal(kararS2(y, y), 'ayırıyor'); assert.equal(kararS2({ ...y, ga95: [-0.01, 0.03] }, y), 'ayırmıyor'); assert.equal(kararS2(y, { ...y, fark: -0.01 }), 'ayırmıyor'); assert.equal(kararS2(y, { ...y, n1: 50 }), 'sonuçsuz');
});
