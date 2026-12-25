// Ders kuralları: alt dilim sayımı, RSI okuması, X'ten giriş, üçgenin E'si, paylaşım kartı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { belirginSayim, altSayim, altCek, altMumSayisi } from '../src/scan/altdilim.js';
import { rsiCizgisi, rsiOku, rsiGenel, rsiMadde, xSinyali, ucgenSinyali, dersAdaylari } from '../src/scan/dersler.js';
import { kurulumSirala } from '../src/scan/setups.js';
import { grupla, kurulumBul } from '../src/ui/sahne/bicim.js';

const S = 3600e3;
/** Köşelerden geçen mumlar: [[mum sayısı, fiyat], ...]. */
function yol(bas, l, ms = S, t0 = 0) {
  const m = []; let p = bas;
  for (const [n, h] of l) { const a = (h - p) / n; for (let i = 0; i < n; i++) { const o = p; p += a; m.push({ time: t0 + m.length * ms, open: o, high: Math.max(o, p), low: Math.min(o, p), close: p, volume: 1 }); } }
  return m;
}
const uc = (m) => [{ i: 0, price: m[0].open }, { i: m.length - 1, price: m.at(-1).close }];

test('belirgin sayım: 5 parça, 3 parça, kuralı bozuk 5, dümdüz', () => {
  const S5 = yol(100, [[6, 110], [5, 105], [12, 130], [6, 121], [8, 140]]); assert.equal(belirginSayim(S5, ...uc(S5)).cls, 'five_ok');
  const S3 = yol(100, [[10, 120], [8, 109], [12, 132]]); assert.equal(belirginSayim(S3, ...uc(S3)).cls, 'three');
  const B = yol(100, [[8, 116], [6, 108], [8, 124], [6, 112], [8, 130]]); assert.equal(belirginSayim(B, ...uc(B)).cls, 'five_bad');   // 4, 1'e girdi
  const D = yol(100, [[40, 140]]), d = belirginSayim(D, ...uc(D)); assert.equal(d.cls, 'one'); assert.ok(d.geri < 0.2);
  assert.equal(belirginSayim(yol(100, [[5, 110]]), { i: 0, price: 100 }, { i: 4, price: 110 }), null);        // mum yetmez
});
test('alt dilim: üst dilimin dönüşü zamanla eşlenir, net çıkan ilk dilim yazılır; veri yoksa null', () => {
  const alt = yol(100, [[24, 110], [20, 105], [48, 130], [24, 121], [32, 140], [8, 138]], S / 4), a = { time: 0, price: 100 }, b = { time: alt[147].time - (alt[147].time % S), price: 140 };
  const c = altSayim({ '15m': alt }, '1H', a, b); assert.equal(c.cls, 'five_ok'); assert.equal(c.tf, '15m'); assert.equal(c.pivots.length, 6); assert.ok(c.pivots.every((p) => Number.isFinite(p.time)));
  assert.equal(altSayim({}, '1H', a, b), null); assert.equal(altSayim({ '15m': alt.slice(10) }, '1H', a, b), null);
});
test('alt dilim çekme: hatalı dilim atlanır, çok uzun geçmiş istenmez', async () => {
  const simdi = 1e12, l = await altCek('1H', simdi - 100 * S, async (d) => { if (d === '5m') throw new Error('x'); return [1]; }, simdi); assert.deepEqual(Object.keys(l), ['15m']);
  assert.equal(altMumSayisi('5m', simdi - 400 * S, simdi), null); assert.equal(altMumSayisi('15m', simdi - 100 * S, simdi), 406);
});
test('RSI çizgisi: düşen tepeler, kapanışla kırılma; ters yönde ayna', () => {
  const R = [50, 60, 70, 60, 45, 55, 62, 50, 38, 44, 50, 57, 64], c = rsiCizgisi(R, 1, 0, R.length - 1); assert.equal(c.a.v, 70); assert.equal(c.b.v, 62); assert.equal(c.kirik, 11);
  assert.equal(rsiCizgisi(R.slice(0, 10), 1, 0, 9).kirik, null); assert.equal(rsiCizgisi(R.map((x) => 100 - x), -1, 0, R.length - 1).kirik, 11);
});
test('RSI uyumsuzluğu: fiyat yeni dipte, RSI değil; açık mum okumaya girmez', () => {
  const m = yol(150, [[20, 152], [14, 120], [12, 132], [30, 118]]), r = rsiOku({ mum: m, d: 1, once: { i: 33, price: 120 }, bas: 0, donus: 45 }); assert.equal(r.uyumsuz, true); assert.ok(r.simdi.v > r.onceki.v);
  assert.equal(rsiOku({ mum: m, d: 1, once: { i: 33, price: 117 }, bas: 0, donus: 45 }).uyumsuz, false); assert.equal(rsiOku({ mum: m, d: 1, once: { i: 33, price: 120 }, bas: 0, donus: 45, kapali: 60 }).R.length, 61);
  assert.equal(rsiMadde(r, 1, 75, true).ok, true); assert.equal(rsiMadde({ ...r, uyumsuz: false, kirik: 10, cizgi: {} }, 1, 75, true).ok, false); assert.equal(rsiMadde(null, 1, 75, false).bekler, true);
  assert.equal(rsiGenel({ mum: m, d: 1, atr: 3 }).uyumsuz, true); assert.equal(rsiGenel({ mum: m.slice(0, 20), d: 1, atr: 3 }), null);
});
test('X\'ten giriş: 0,886 × 1,272 çakışması, stop W başının ötesi, hedefler W ucu ve −0,236; W temiz 5\'liyse yok', () => {
  const L = Math.log, E = Math.exp, w0 = 100, w1 = 130, g = E(L(w1) - 0.786 * (L(w1) - L(w0))), a = 116, b = E(L(g) + 1.272 * (L(w1) - L(a)));
  const m = yol(w0, [[10, 118], [8, 109], [12, w1], [10, a], [8, b]]), P = [0, 29, 39, 47].map((i, j) => ({ i, price: [w0, w1, a, b][j] })), s = xSinyali(P, { mum: m, atr: 2, k: 4 });
  assert.ok(s); assert.equal(s.d, 1); assert.ok(Math.abs(s.giris / g - 1) < 1e-4); assert.ok(Math.abs(s.stop - 99.6) < 1e-6); assert.equal(s.h1, w1); assert.ok(Math.abs(L(s.h2) - (L(w1) + 0.236 * L(1.3))) < 1e-4);
  const m5 = yol(w0, [[6, 110], [5, 105], [8, 122], [4, 117], [7, w1], [10, a], [8, b]]); assert.equal(xSinyali(P, { mum: m5, atr: 2, k: 2 }), null);
});
test('üçgenin E\'si: giriş D − 0,618 × C, stop C\'nin ötesi, hedef 0; C, A\'yı geçerse yok', () => {
  const f = [60, 100, 80, 94, 83.5, 91.5], n = [20, 10, 10, 10, 10], m = yol(f[0], f.slice(1).map((p, j) => [n[j], p])), P = f.map((price, j) => ({ i: j ? n.slice(0, j).reduce((x, y) => x + y) - 1 : 0, price }));
  const s = ucgenSinyali(P, { mum: m, atr: 2, k: 2 }); assert.ok(s); assert.ok(Math.abs(s.giris - Math.exp(Math.log(91.5) - 0.618 * Math.log(94 / 83.5))) < 1e-3); assert.ok(Math.abs(s.stop - 83.1) < 1e-6); assert.equal(s.h1, 100); assert.ok(s.h2 > 100);
  assert.equal(ucgenSinyali(P.map((p, j) => (j === 4 ? { ...p, price: 79 } : p)), { mum: m, atr: 2, k: 2 }), null);
  const pv = () => ({ pivots: P, tentative: null }), x = { mum: m, atr: 2, fiyat: 90 }; assert.equal(dersAdaylari(pv, [2], x).length, 1); assert.equal(dersAdaylari(pv, [2], { ...x, mum: [...m, { high: 90, low: 84.6 }] }).length, 0);
});
test('ders kurulumları listenin sonunda, iki dilimdeki aynı yapı tek kart, bildirim adresi türü karıştırmaz', () => {
  const k = (id, fiyat, tur) => ({ id, yon: 'long', giris: 100, stop: 90, h1: 120, fiyat, atr: 1, tur, hoca: { hal: 'yavas' } }); assert.deepEqual(grupla([k('x', 100.5, 'x'), k('a', 103)]).yakin.map((z) => z.id), ['a', 'x']);
  const s = (tf, tur, giris) => ({ coin: 'A', tf, yon: 'long', tur, giris, uzak: 1 }); assert.equal(kurulumSirala([s('1H', 'e', 100), s('4H', 'e', 100.1), s('1H', undefined, 100), s('4H', undefined, 100)]).length, 3);
  const l = [{ key: 'A|1H|long|x|1|2' }, { key: 'A|1H|long|1|2' }]; assert.equal(kurulumBul(l, 'A|1H|long|7|8'), l[1]); assert.equal(kurulumBul(l, 'A|1H|long|x|7|8'), l[0]);
});
test('paylaşım kartı: ekrandaki seviyeler, geçerli XML; kişisel veri ve adres yok', async () => {
  const { kartSvg, kartMetni } = await import('../src/ui/sahne/kart.js'), m = yol(100, [[30, 130], [20, 112], [15, 122], [20, 110]]).map((c) => [c.time, c.open, c.high, c.low, c.close]);
  const v = { tip: 'k', coin: 'A&B', tf: '1H', yon: 'long', hane: 2, fiyat: 110, fiyatAt: 1, atr: 2, giris: 109, stop: 104, h1: 130, h2: 137, bolge: [108, 110], mum: m, ham: { note: 'GIZLI NOT' }, not: 'GIZLI NOT' }, sev = [['Giriş', 109, '', '', ''], ['Stop', 104, 'eksi', '−4,6% · −1,0R', '']];
  const { svg, w, h } = kartSvg(v, { seviyeler: sev, rsi: null, stil: '.gr{fill:red}' }); assert.equal(w, 540); assert.ok(h > 600); assert.match(svg, /109,00/); assert.match(svg, /A&amp;B/); assert.doesNotMatch(svg, /GIZLI|https?:\/\/(?!www\.w3)|undefined|NaN/); assert.doesNotMatch(svg, /&(?!amp;|lt;|gt;|quot;|#39;)/);
  assert.equal(kartMetni(v, sev), 'A&B 1H Long · Giriş 109,00 · Stop 104,00'); assert.match(kartSvg({ ...v, giris: null }, { seviyeler: [] }).svg, /plan kurulamadı/);
});
test('sayım: 2. ve 4. dalga farklı boydayken kurallı 5\'li "3 parça" sayılmaz', () => {
  const m = yol(100, [[10, 110], [4, 107], [20, 130], [12, 118.5], [12, 130.5]]), c = belirginSayim(m, ...uc(m)); assert.notEqual(c?.cls, 'three'); assert.ok(c.cls === 'five_ok' || c.olasi5);
});
test('RSI paneli: biten işlemde kapanıştan sonrası çizilmez; taramanın uyumsuzluğu cümleye girer', async () => {
  const { rsiGorunumu } = await import('../src/ui/sahne/rsi.js'), m = yol(100, [[40, 130], [30, 110], [30, 125], [60, 150]]).map((c) => [c.time, c.open, c.high, c.low, c.close]), v = { mum: m, tf: '1H', yon: 'long', atr: 2 };
  const k = rsiGorunumu({ ...v, kapandi: 100 * S }); assert.equal(k.dizi.length, 113); assert.equal(rsiGorunumu(v).dizi.length, 160);
  const candles = m.map((c) => ({ time: c[0] })), sg = (kind, direction = 'long') => ({ type: 'divergence', direction, meta: { inds: ['RSI'], kind, a: { i: 70, price: 110 }, b: { i: 100, price: 109 } } });
  assert.match(rsiGorunumu(v, null, { candles, signals: [sg('regular')] }).metin, /^RSI uyumsuz/); assert.match(rsiGorunumu(v, null, { candles, signals: [sg('hidden')] }).metin, /^Gizli RSI/); assert.equal(rsiGorunumu(v, null, { candles, signals: [sg('regular', 'short')] }).uyumsuz, false);
});
test('X / E: stopu görmüş kurulum listelenmez; şart maddeleri sayıma girmez', async () => {
  const { hocaSay } = await import('../src/scan/hoca.js'); assert.deepEqual(hocaSay({ madde: [{ ok: true, sart: true }, { ok: true }, { ok: null }] }), [1, 0, 1]);
  const f = [60, 100, 80, 94, 83.5, 91.5], n = [20, 10, 10, 10, 10], m = yol(f[0], f.slice(1).map((p, j) => [n[j], p])), P = f.map((price, j) => ({ i: j ? n.slice(0, j).reduce((x, y) => x + y) - 1 : 0, price })), g = (low) => dersAdaylari(() => ({ pivots: P, tentative: null }), [2], { mum: [...m, { high: 90, low }], atr: 2, fiyat: 85 }).length;
  assert.equal(g(84.5), 1); assert.equal(g(83), 0);
});
test('alt dilim gelmezse kurulum beklemez', async () => {
  const { kurulumlarAlt, kurulumlarOf } = await import('../src/scan/setups.js'); let bulundu = null;
  for (let s0 = 1; s0 < 400 && !bulundu; s0++) { let s = s0 * 7919; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = []; let p = 100; for (let i = 0; i < 260; i++) { const o = p; p *= 1 + (r() - 0.5) * 0.04; m.push({ time: i * S, open: o, high: Math.max(o, p) * 1.003, low: Math.min(o, p) * 0.997, close: p, volume: 1 }); } const x = { coin: 'X', instId: 'X-USDT-SWAP', tf: '1H', candles: m }; if (kurulumlarOf(x).length) bulundu = x; }
  const simdi = Date.now; Date.now = () => 260 * S; try { const l = kurulumlarAlt(bulundu, () => new Promise(() => {}), undefined, 40); assert.equal((await l).length, kurulumlarOf(bulundu).length); } finally { Date.now = simdi; }
});
test('alt dilimde net çıkmayan bacak kendi dilimindeki kaba sayıma dönmez', async () => {
  const { hocaKontrol } = await import('../src/scan/hoca.js'), m = yol(100, [[6, 110], [5, 105], [12, 130], [6, 121], [8, 140], [20, 122], [10, 134], [15, 118]]), P = [[0, 100], [36, 140], [56, 122], [66, 134]].map(([i, price]) => ({ i, price })), x = { mum: m, pts: P, giris: 117, atr: 3, k: 2 }, itki = (h) => h.madde.find((y) => y.id === 'itki');
  assert.equal(itki(hocaKontrol(x)).ok, true); const h = itki(hocaKontrol({ ...x, say: () => null })); assert.equal(h.ok, null); assert.match(h.metin, /alt dilimlerde de net sayılamadı/);
});
