import test from 'node:test';
import assert from 'node:assert/strict';
import { zigzag, zigzagUcDuzelt, pivotsAsOf } from '../src/core/zigzag.js';
import { ucSay, ortus, hukum } from '../backtest/lab/zigzag-uc.mjs';
import { mulberry32 } from '../backtest/report.js';

const M = (l) => l.map(([high, low]) => ({ high, low })), acik = (f) => { zigzagUcDuzelt(true); try { return f(); } finally { zigzagUcDuzelt(false); } };
// Tepe 110 (2. mum); 3. mumda dip 104 ama eşik 8, onaylanmaz; ATR küçülür, 5. mumda dip 105 ile onaylanır; sonra yükseliş.
const C = M([[101, 100], [106, 101], [110, 106], [109, 104], [107, 105.5], [106.5, 105], [109, 105.2], [113, 108], [112, 104]]), A = [2, 2, 2, 8, 6, 4, 4, 4, 4];
/** Oynaklığı değişen rastgele seri. */
const seri = (tohum, n = 4000) => { const r = mulberry32(tohum), c = [], a = []; let x = 100, atr = 1; for (let i = 0; i < n; i++) { const o = x, v = 0.4 + 1.6 * Math.abs(Math.sin(i / 40)); let h = x, l = x; for (let q = 0; q < 6; q++) { x += (r() - 0.5) * v; h = Math.max(h, x); l = Math.min(l, x); } c.push({ high: h, low: l, open: o, close: x }); atr = (atr * 13 + h - l) / 14; a.push(atr); } return { c, a }; };

test('zigzag uç: geç onayda aradaki daha uç mum atlanıyordu; anahtar açıkken bulunur, varsayılan kapalı', () => {
  assert.deepEqual(zigzag(C, A, 1).pivots.map((p) => [p.i, p.price]), [[0, 100], [2, 110], [5, 105], [7, 113]]);
  assert.deepEqual(acik(() => zigzag(C, A, 1)).pivots.map((p) => [p.i, p.price]), [[0, 100], [2, 110], [3, 104], [7, 113]]);
  assert.deepEqual(zigzag(C, A, 1).pivots.map((p) => p.i), [0, 2, 5, 7]);
});
test('zigzag uç: açıkken hiçbir dönüşten önce daha uç mum kalmaz; geçici uç pivotsAsOf ile aynı; geleceğe bakmaz', () => {
  let eski = 0;
  for (let t = 1; t <= 6; t++) { const { c, a } = seri(t);
    for (const k of [1.5, 2, 3]) {
      eski += ucSay(c, zigzag(c, a, k).pivots).yanlis; const z = acik(() => zigzag(c, a, k)); assert.equal(ucSay(c, z.pivots).yanlis, 0);
      for (const i of [500, 1777, 3999]) { const y = acik(() => zigzag(c.slice(0, i + 1), a, k)), s = pivotsAsOf(z, c, i); assert.deepEqual(y.pivots, s.pivots); assert.deepEqual(y.tentative, s.tentative); }
    } }
  assert.ok(eski > 20, String(eski));
});
test('zigzag uç: sabit ATR\'de iki hesap aynıdır', () => {
  const { c } = seri(9), a = new Array(c.length).fill(1.5); assert.deepEqual(acik(() => zigzag(c, a, 2)), zigzag(c, a, 2));
});
test('zigzag uç: örtüşme ve hüküm', () => {
  assert.deepEqual(ortus([1, 2, 3], [2, 3, 4], (x) => x), { eski: 3, yeni: 3, ortak: 2 });
  assert.deepEqual([[0.01, 0.05], [-0.02, 0.01], [-0.04, 0.02], [-0.05, -0.01]].map((ga95) => hukum({ ga95 })), ['zararsız', 'zararsız', 'belirsiz', 'zararlı']);
  // sıfırın hemen altındaki üst uç yuvarlanıp "0" olmaz
  assert.equal(hukum({ ga95: [-0.01392, -0.00074] }), 'zararlı');
});
