// Dönüş teyidi (src/scan/donus.js): bölgeden sonra ilk 5'li, geri çekilmesi, bozulması.
import test from 'node:test';
import assert from 'node:assert/strict';
import { donusOku, donusCanli, donusAdi, donusMetni, donusSeviye, bolgeDegme } from '../src/scan/donus.js';

const H = 3600e3;
function yol(bas, bacaklar) {
  const m = []; let p = bas;
  for (const [n, h] of bacaklar) { const a = p; for (let j = 1; j <= n; j++) { const c = a + ((h - a) * j) / n; m.push({ time: m.length * H, open: p, high: Math.max(p, c), low: Math.min(p, c), close: c }); p = c; } }
  return m;
}
const ayna = (m) => m.map((x) => ({ ...x, open: 200 - x.open, close: 200 - x.close, high: 200 - x.low, low: 200 - x.high }));
const inis = [[6, 90]], bes = [[4, 93], [3, 91.5], [7, 97], [4, 94.5], [5, 100]];
const bak = (b, d = 1, ek = {}) => { const m = yol(100, [...inis, ...b]), mum = d === 1 ? m : ayna(m); return donusOku({ alt: { '1H': mum }, tf: '4H', bas: 4 * H, d, atr: 3, simdi: 1e15, ...ek }); };
const f = (p) => p.toFixed(2);

test('bölgeye gelmeden yok; alt mum yoksa okunamadı', () => {
  assert.equal(donusOku({ alt: null, tf: '4H', bas: null, d: 1, atr: 3 }).hal, 'yok');
  assert.equal(donusOku({ alt: {}, tf: '4H', bas: 0, d: 1, atr: 3 }).hal, 'veri');
  assert.equal(bolgeDegme(yol(100, inis), 0, 92, 1, 0.5), 4 * H); assert.equal(bolgeDegme(yol(100, inis), 0, 80, 1, 0.5), null);
});
test("ilk 5'li gelir, geri çekilir, ilerler, bozulur", () => {
  const a = bak(bes); assert.equal(a.hal, 'bes'); assert.equal(a.uc.p, 90); assert.equal(a.bes.p, 100); assert.ok(Math.abs(a.bes.giris - Math.exp(Math.log(100) - 0.618 * Math.log(100 / 90))) < 1e-9);
  assert.equal(bak([...bes, [4, 97]]).hal, 'bes'); assert.deepEqual(donusSeviye(a).map((x) => x[1]), [a.bes.giris, 90]); assert.deepEqual(donusSeviye(bak([[14, 99]])), []);
  const g = bak([...bes, [6, 94]]); assert.equal(g.hal, 'geri'); assert.ok(g.geri > 0.55 && g.geri < 0.65);
  assert.equal(bak([...bes, [6, 94], [8, 104]]).hal, 'gitti');
  const k = bak([...bes, [10, 88]]); assert.equal(k.hal, 'kirildi'); assert.equal(k.kirik.p, 90); assert.equal(k.uc.p, 88);
  const y = bak([...bes, [10, 85], [4, 88], [3, 86.5], [7, 92], [4, 89.5], [5, 95]]); assert.equal(y.hal, 'bes'); assert.equal(y.uc.p, 85); assert.ok(y.kirik);
});
test('3 parça, dümdüz ve küçük tepki teyit sayılmaz', () => {
  const u = bak([[6, 95], [5, 92], [7, 98]]); assert.equal(u.hal, 'bekle'); assert.equal(u.parca, 'three');
  assert.equal(bak([[14, 99]]).parca, 'one'); assert.equal(bak([[14, 92]]).parca, 'kucuk');
});
test('short ayna; kapanmamış mum sayılmaz', () => {
  // Yansıtma log ölçüyü biraz değiştirir; sınırdan uzak örneklerde hâl aynı kalır
  for (const b of [bes, [...bes, [6, 93.5]], [...bes, [10, 88]], [[14, 99]]]) { assert.equal(bak(b, -1).parca, bak(b).parca); assert.equal(bak(b, -1).hal, bak(b).hal); }
  const n = 6 + 23 + 10; assert.equal(bak([...bes, [10, 88]], 1, { simdi: (n - 2) * H }).hal, 'geri');
});
test('canlı fiyat hâli ilerletir', () => {
  const a = bak(bes);
  assert.equal(donusCanli({ hal: 'yok', d: 1 }, 90, true).hal, 'bekle'); assert.equal(donusCanli({ hal: 'yok', d: 1 }, 90, false).hal, 'yok');
  assert.equal(donusCanli(a, 94, true).hal, 'geri'); assert.equal(donusCanli(a, 101, true).hal, 'bes'); assert.equal(donusCanli(a, 89, true).hal, 'kirildi');
  assert.equal(donusCanli(donusCanli(a, 94, true), 101, true).hal, 'gitti'); assert.equal(donusCanli(bak([[14, 99]]), 89, true).hal, 'bekle');
});
test('canlı fiyat payı ilerletir; uç geçildikten sonraki geri veriş söylenir', () => {
  const g = bak([...bes, [6, 94]]); assert.ok(donusCanli(g, 90.2, true).geri > 0.95); assert.equal(donusCanli(g, 98, true).geri, g.geri);
  const y = bak([...bes, [6, 94], [8, 104], [8, 95]]); assert.equal(y.hal, 'gitti'); assert.equal(y.son.p, 104); assert.ok(y.son.geri > 0.6); assert.match(donusMetni(y, f), /geri verdi/);
  assert.ok(donusCanli(y, 91, true).son.geri > 0.9); assert.equal(donusCanli(y, 106, true).son.geri, 0);
});
test("uç geçildikten sonra dip kırılırsa da bozuldu denir", () => {
  const k = bak([...bes, [6, 94], [8, 104], [14, 88]]); assert.equal(k.hal, 'kirildi'); assert.equal(k.kirik.p, 90);
  assert.equal((donusMetni(donusCanli(bak(bes), 89, true), f).match(/beklenir|bakılır/g) || []).length, 2);
});
test("alt dilimde gelmiş 5'li, üst dilim 3 parça dese de silinmez", () => {
  // 1H: 5'linin içi görünmez (saatte tek yönlü), 15m: 5 parça
  const m15 = yol(100, [[8, 90], [5, 93], [4, 91.5], [8, 97], [5, 94.5], [6, 100], [24, 94], [30, 104]]).map((x, i) => ({ ...x, time: i * H / 4 }));
  const h1 = []; for (let i = 0; i + 4 <= m15.length; i += 4) { const q = m15.slice(i, i + 4); h1.push({ time: q[0].time, open: q[0].open, high: Math.max(...q.map((x) => x.high)), low: Math.min(...q.map((x) => x.low)), close: q[3].close }); }
  const o = (alt) => donusOku({ alt, tf: '4H', bas: 0, d: 1, atr: 3, simdi: 1e15 });
  assert.equal(o({ '1H': h1 }).hal, 'bekle'); const y = o({ '1H': h1, '15m': m15 }); assert.equal(y.hal, 'gitti'); assert.equal(y.tf, '15m');
});
test('her hâlin adı ve cümlesi var', () => {
  for (const d of [1, -1]) for (const b of [bes, [...bes, [6, 94]], [...bes, [6, 94], [8, 104]], [...bes, [10, 88]], [[14, 99]], [[14, 92]], [[6, 95], [5, 92], [7, 98]]]) { const x = bak(b, d), t = donusMetni(x, f) + donusMetni(x, f, true); assert.ok(donusAdi(x)); assert.doesNotMatch(t, /undefined|NaN/); if (process.env.YAZ) console.log(donusAdi(x), '|', t); }
  for (const hal of ['yok', 'veri', 'bekle']) assert.doesNotMatch(donusMetni({ hal, d: 1 }, f), /undefined|NaN/);
});
