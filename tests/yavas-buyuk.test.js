import test from 'node:test';
import assert from 'node:assert/strict';
import { sureEtiketi, bAnlari, kenar, karar } from '../backtest/lab/yavas-buyuk.mjs';
import { mulberry32 } from '../backtest/report.js';

const H = 3600e3;
/** Köşelerden geçen düz yol: [[mum, fiyat], …]. */
const yol = (bas, l) => { const p = [bas]; for (const [n, f] of l) { const a = p[p.length - 1]; for (let i = 1; i <= n; i++) p.push(a + (f - a) * i / n); } return p.slice(1).map((x, i) => ({ time: i * H, open: p[i], high: Math.max(p[i], x) + 0.05, low: Math.min(p[i], x) - 0.05, close: x, volume: 1 })); };

test('yavaş-büyük: süre büyük itkiye göre ölçülür, dolumdan sonrasını görmez', () => {
  // 40 mumluk büyük yükseliş (100→120, ara 114, →124), sonra düzeltme. Küçük itki yalnız son bacak: 114→124, 10 mum.
  const c = yol(110, [[20, 100], [20, 120], [10, 114], [10, 124], [8, 119], [8, 122], [30, 117]]), t = (i, x) => ({ i, price: x === 'h' ? c[i].high : c[i].low }), pts = [t(49, 'l'), t(59, 'h'), t(67, 'l'), t(75, 'h')];
  const e = sureEtiketi(c, 85, pts, 1); assert.equal(e.buyuk, true); assert.equal(e.yavasK, true); assert.equal(e.yavas, false);       // 26 mum: küçüğe (10) yavaş, büyüğe (40) hızlı
  assert.equal(sureEtiketi(c, 100, pts, 1).yavas, true);                                                                              // 41 mum
  const son = c.map((m, i) => (i > 85 ? { ...m, high: 300, low: 1 } : m)); assert.deepEqual(sureEtiketi(son, 85, pts, 1), e);
});
test('yavaş-büyük: rastgele yürüyüşte B kenarı yok, B anı geleceğe bakmaz', () => {
  const rnd = mulberry32(7), c = []; let x = 100;
  for (let i = 0; i < 150000; i++) { const o = x; let h = x, l = x; for (let q = 0; q < 12; q++) { x *= Math.exp((rnd() - 0.5) * 0.004); h = Math.max(h, x); l = Math.min(l, x); } c.push({ time: i * H, open: o, high: h, low: l, close: x, volume: 1 }); }
  const B = bAnlari(c, '1H'), k = kenar(B, 200); assert.ok(k.n > 2000, String(k.n)); assert.ok(Math.abs(k.kenar) < 0.03, JSON.stringify(k));
  const yari = c.slice(0, 30000), ilk = B.filter((b) => b.time < 29000 * H); assert.deepEqual(bAnlari(yari, '1H').filter((b) => b.time < 29000 * H).map((b) => [b.time, b.bant, b.a, b.p0]).slice(0, 400), ilk.map((b) => [b.time, b.bant, b.a, b.p0]).slice(0, 400));
});
test('yavaş-büyük: karar ölçütü', () => {
  const y = (o = {}) => ({ tumY: { n: 200 }, tumH: { n: 200 }, Y: { train: { avgR: 0.1 }, valid: { avgR: 0.1 } }, H: { train: { avgR: 0 }, valid: { avgR: 0 } }, fark: { fark: 0.1, ga95: [0.01, 0.2] }, farkH: { fark: 0.1 }, ...o });
  assert.equal(karar(y(), y()), 'geçti (aday)'); assert.equal(karar(y({ fark: { fark: 0.1, ga95: [-0.01, 0.2] } }), y()), 'geçmedi'); assert.equal(karar(y(), y({ fark: { fark: -0.1 } })), 'geçmedi'); assert.equal(karar(y({ tumH: { n: 40 } }), y()), 'sonuçsuz');
  assert.equal(karar(y({ H: { train: { avgR: 0.2 }, valid: { avgR: 0 } } }), y()), 'geçmedi');
});
