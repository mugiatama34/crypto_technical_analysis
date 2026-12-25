// Hoca kontrolü (src/scan/hoca.js) ve ölçüm yardımcıları (backtest/lab/hoca-kontrol.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { hocaKontrol, HOCA_AD } from '../src/scan/hoca.js';
import { seriKos, farkAraligi, karar } from '../backtest/lab/hoca-kontrol.mjs';

/** [[mum sayısı, hedef fiyat], …] → düz bacaklı mumlar (saatlik). */
function yol(bas, bacaklar) {
  const m = []; let p = bas;
  for (const [n, h] of bacaklar) { const a = p; for (let j = 1; j <= n; j++) { const c = a + ((h - a) * j) / n; m.push({ time: m.length * 3600e3, open: p, high: Math.max(p, c), low: Math.min(p, c), close: c, volume: 1 }); p = c; } }
  return m;
}
const uc = (m, i, ust) => ({ i, price: ust ? m[i].high : m[i].low });
const madde = (h, id) => h.madde.find((x) => x.id === id);
// Long: itki 100 → 120 (içi 5 parça), A 113,5, B, C bölgeye ~107,6
const itki = [[4, 106], [3, 102.5], [6, 115], [3, 110.5], [4, 120]];
const kur = (nA, nB, B, nC, C) => { const m = yol(100, [...itki, [nA, 113.5], [nB, B], [nC, C]]); return { mum: m, pts: [{ i: 0, price: 100 }, uc(m, 19, 1), uc(m, 19 + nA, 0), uc(m, 19 + nA + nB, 1)], giris: 107.6, atr: 1.5, k: 3 }; };

test('yavaş geliş: itkiden uzun süren düzeltme ✓, kısa süren ✗, bölgeye gelmemişse bekler', () => {
  const y = hocaKontrol(kur(10, 8, 116.5, 8, 107.5)); assert.equal(y.hal, 'yavas'); assert.equal(madde(y, 'yavas').ok, true);
  const h = hocaKontrol(kur(3, 3, 116.5, 3, 107.5)); assert.equal(h.hal, 'hizli'); assert.equal(madde(h, 'yavas').ok, false);
  const b = hocaKontrol(kur(3, 3, 116.5, 3, 112)); assert.equal(b.hal, 'bekle'); assert.equal(madde(b, 'yavas').ok, null); assert.match(madde(b, 'yavas').metin, /en erken \d+ saat sonra/);
  assert.equal(madde(b, 'c').ok, null); assert.equal(y.of, 5); assert.deepEqual(y.madde.map((x) => x.id), Object.keys(HOCA_AD)); assert.equal(y.n, y.madde.filter((x) => x.ok).length);
});
test('itkinin içi 5 parça ✓; tek parça itki "sayılamadı"', () => {
  assert.equal(madde(hocaKontrol(kur(10, 8, 116.5, 8, 107.5)), 'itki').ok, true);
  const m = yol(100, [[20, 120], [10, 113.5], [8, 116.5], [8, 107.5]]), k = { ...kur(10, 8, 116.5, 8, 107.5), mum: m };
  assert.equal(madde(hocaKontrol(k), 'itki').ok, null);
});
test('short ayna: aynı maddeler', () => {
  const k = kur(10, 8, 116.5, 8, 107.5), a = 220, y = { ...k, giris: a - k.giris, pts: k.pts.map((p) => ({ i: p.i, price: a - p.price })), mum: k.mum.map((m) => ({ ...m, open: a - m.open, close: a - m.close, high: a - m.low, low: a - m.high })) };
  assert.deepEqual(hocaKontrol(y).madde.filter((x) => ['yavas', 'itki', 'c'].includes(x.id)).map((x) => x.ok), hocaKontrol(k).madde.filter((x) => ['yavas', 'itki', 'c'].includes(x.id)).map((x) => x.ok));
});
test('yalnız verilen mumlara bakar: sonradan gelen mumlar önceki anın sonucunu değiştirmez', () => {
  const k = kur(10, 8, 116.5, 8, 107.5), son = k.mum.length - 1, ek = yol(107.5, [[10, 90]]).map((m, j) => ({ ...m, time: (son + 1 + j) * 3600e3 }));
  assert.deepEqual(hocaKontrol({ ...k, mum: [...k.mum, ...ek], son }), hocaKontrol(k));
});
test('ölçüm: etiket yalnız dolanlara, dolum mumu girişe değer; fark aralığı ve karar', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, h1 = []; let p = 100;
  for (let i = 0; i < 26000; i++) { const o = p; p *= 1 + (r() - 0.5) * 0.02; h1.push({ time: i * 3600e3, open: o, high: Math.max(o, p) * (1 + r() * 0.003), low: Math.min(o, p) * (1 - r() * 0.003), close: p, volume: 1 + r() }); }
  const t = seriKos('X', '1H', h1, h1), d = t.filter((x) => x.tags); assert.ok(d.length > 3);
  for (const x of d) { const m = h1[x.time / 3600e3 + (x.waitBars || 1)]; assert.ok(m.low <= x.entry && m.high >= x.entry, 'dolum mumu'); }
  const y = (R, g) => Array.from({ length: 60 }, (_, i) => ({ R, time: (g + i) * 86400e3, tf: '1H' })), f = farkAraligi(y(1, 0), y(0, 0)); assert.equal(f.fark, 1); assert.deepEqual(f.ga95, [1, 1]);
  const S = (n, a) => ({ train: { n, avgR: a, hedgedR: a }, valid: { n, avgR: a, hedgedR: a } });
  assert.equal(karar(S(99, 1), S(200, 0), { ga95: [1, 1] }), 'sonuçsuz'); assert.equal(karar(S(200, 1), S(200, 0), { ga95: [0.1, 1] }), 'geçti (aday)'); assert.equal(karar(S(200, 1), S(200, 0), { ga95: [-0.1, 1] }), 'geçmedi');
});
