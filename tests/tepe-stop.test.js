import test from 'node:test';
import assert from 'node:assert/strict';
import { tepeStop, esli, karar } from '../backtest/lab/tepe-stop.mjs';
test('tepe stopu: P0’ın 0,1 ATR önü; bugünkü stoptan yakınsa ya da %5’i aşıyorsa yok', () => {
  assert.ok(Math.abs(tepeStop({ p0: 104, d: -1, giris: 100, stop: 103, atr: 1 }) - 103.9) < 1e-9); assert.ok(Math.abs(tepeStop({ p0: 96, d: 1, giris: 100, stop: 97, atr: 1 }) - 96.1) < 1e-9);
  assert.equal(tepeStop({ p0: 104, d: -1, giris: 100, stop: 103.95, atr: 1 }), null); assert.equal(tepeStop({ p0: 106, d: -1, giris: 100, stop: 103, atr: 1 }), null);
});
test('tepe stopu kararı: her koşul gerekir, az işlem sonuçsuz', () => {
  const t = (R, y, g) => ({ R, time: g * 864e5, entryTime: g * 864e5, yeni: { R: y } }); assert.equal(esli([t(-1, 1, 1), t(1, 1, 2)]).fark, 1);
  const f = (fark, n = 200) => ({ fark, n, ga95: [0.01, 1] }), y = { hepsi: f(1), ilk: f(1), son: f(1), ilkHedge: f(1), sonHedge: f(1) };
  assert.equal(karar(y, { hepsi: f(1) }), 'geçti (aday)'); assert.equal(karar({ ...y, son: f(-1) }, { hepsi: f(1) }), 'geçmedi'); assert.equal(karar({ ...y, hepsi: { ...f(1), ga95: [-0.01, 1] } }, { hepsi: f(1) }), 'geçmedi'); assert.equal(karar({ ...y, ilk: f(1, 99) }, { hepsi: f(1) }), 'sonuçsuz');
});
