import test from 'node:test';
import assert from 'node:assert/strict';
import { tersKanal, yolda } from '../src/scan/kanal.js';
import { karar } from '../backtest/lab/kanal-yolda.mjs';

/** Alçalan kanalda gidip gelen seri: üst çizgi 100'den mum başına 0,1 iner, genişlik 10. */
const seri = (n = 121, yon = 1) => Array.from({ length: n }, (_, i) => {
  const f = Math.abs(((i + 20) % 40) - 20) / 20, x = 100 - 0.1 * i - 10 * f, p = yon === 1 ? x : 200 - x;
  return { time: i * 3600e3, open: p, high: p + 0.2, low: p - 0.2, close: p, volume: 1 };
});
const atr = (c) => c.map(() => 1);

test('Ters kanal: alçalan kanal long için bulunur, short için bulunmaz; aynası da tutar', () => {
  const c = seri(), k = tersKanal({ mum: c, atr: atr(c), d: 1 });
  assert.ok(k); assert.ok(Math.abs(k.egim + 0.1) < 0.02); assert.ok(Math.abs(k.simdi - 88) < 1.5); assert.ok(k.gen > 8 && k.gen < 11); assert.ok(k.on.length >= 3 && k.arka.length >= 2);
  assert.equal(tersKanal({ mum: c, atr: atr(c), d: -1 }), null);
  const a = seri(121, -1), m = tersKanal({ mum: a, atr: atr(a), d: -1 });
  assert.ok(m && Math.abs(m.simdi - (200 - k.simdi)) < 1e-6 && Math.abs(m.egim + k.egim) < 1e-9);
});
test('Ters kanal: kapanışla kırılan çizgi kanal sayılmaz; sonraki mumlara bakılmaz', () => {
  const c = seri(), k = tersKanal({ mum: c, atr: atr(c), d: 1, son: 110 });
  const kirik = c.map((m, i) => (i > 110 ? { ...m, open: 120, high: 121, low: 119, close: 120 } : m));
  assert.equal(tersKanal({ mum: kirik, atr: atr(c), d: 1 }), null);
  assert.deepEqual(tersKanal({ mum: kirik, atr: atr(c), d: 1, son: 110 }), k);
});
test('Yolda: çizgi girişle hedef arasındaysa', () => {
  assert.equal(yolda({ simdi: 95 }, 1, 90, 100), true); assert.equal(yolda({ simdi: 101 }, 1, 90, 100), false); assert.equal(yolda({ simdi: 95 }, -1, 100, 90), true); assert.equal(yolda(null, 1, 90, 100), false);
});
test('Kanal kararı: az işlem sonuçsuz; aralık sıfırı içeriyorsa geçmez', () => {
  const g = (n, R) => ({ train: { n, avgR: R, hedgedR: R }, valid: { n, avgR: R, hedgedR: R } });
  assert.equal(karar(g(200, 0.1), g(50, -0.1), { ga95: [0.1, 0.3] }), 'sonuçsuz');
  assert.equal(karar(g(200, 0.1), g(200, -0.1), { ga95: [-0.01, 0.3] }), 'geçmedi');
  assert.equal(karar(g(200, 0.1), g(200, -0.1), { ga95: [0.01, 0.3] }), 'geçti (engel)');
});
