import test from 'node:test';
import assert from 'node:assert/strict';
import { kanalStop, itkiStop, karar } from '../backtest/lab/kanal-stop.mjs';
const yakin = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
test('kanalStop: bugünkü stopun ötesindeki en yakın çizgi; %5 sınırı; short ayna', () => {
  const g = { d: 1, giris: 100, stop: 98, atr: 1 };
  yakin(kanalStop({ ...g, k: { simdi: 104, gen: 14 } }), 96.8);      // orta 97
  yakin(kanalStop({ ...g, k: { simdi: 104, gen: 8 } }), 95.8);       // orta 100 stopun önünde → arka 96
  assert.equal(kanalStop({ ...g, k: { simdi: 104, gen: 20 } }), null); // orta 94 → %5'ten uzak
  assert.equal(kanalStop({ ...g, k: null }), null);
  yakin(kanalStop({ d: -1, giris: 100, stop: 102, atr: 1, k: { simdi: 96, gen: 14 } }), 103.2);
});
test('itkiStop ve karar', () => {
  yakin(itkiStop({ p0: 97, d: 1, giris: 100, stop: 98, atr: 1 }), 96.8);
  const x = (fark, n = 200) => ({ fark, n, ga: [0.01, 0.2] }), f = { hepsi: x(0.1), train: x(0.1), valid: x(0.1), trainHedge: x(0.1), validHedge: x(0.1) };
  assert.equal(karar(f), 'geçti (aday)'); assert.equal(karar({ ...f, validHedge: x(-0.1) }), 'geçmedi'); assert.equal(karar({ ...f, valid: x(0.1, 50) }), 'sonuçsuz');
});
