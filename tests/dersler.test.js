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
test('üçgen: D\'den sonra C\'yi geçen mum varsa stop görülmese de kart yok; canlı fiyat C\'yi geçince kart "bozuldu" der', async () => {
  const f = [60, 100, 80, 94, 83.5, 91.5], n = [20, 10, 10, 10, 10], m = yol(f[0], f.slice(1).map((p, j) => [n[j], p])), P = f.map((price, j) => ({ i: j ? n.slice(0, j).reduce((x, y) => x + y) - 1 : 0, price }));
  const say = (low, d = 1) => { const c = (p) => (d === 1 ? p : 160 - p), pv = P.map((p) => ({ ...p, price: c(p.price) })), mm = [...m, { high: 90, low }].map((q) => (d === 1 ? q : { ...q, open: c(q.open), close: c(q.close), high: c(q.low), low: c(q.high) })); return dersAdaylari(() => ({ pivots: pv, tentative: null }), [2], { mum: mm, atr: 2, fiyat: c(85) }).filter((s) => s.tur === 'e').length; };
  assert.equal(say(83.5), 1); assert.equal(say(83.3), 0);                    // stop 83,1: ikisinde de görülmedi; C'ye tam değmek bozmaz
  assert.equal(say(83.5, -1), 1); assert.equal(say(83.3, -1), 0);
  const { yer, konum } = await import('../src/ui/sahne/bicim.js'), k = { yon: 'long', giris: 85, stop: 83.1, h1: 100, atr: 2, ucgenC: 83.5 };
  assert.equal(yer({ ...k, fiyat: 83.3 }), 'bozuk'); assert.equal(konum({ ...k, fiyat: 83.3 }), 'Üçgen bozuldu'); assert.equal(yer({ ...k, fiyat: 83 }), 'stop'); assert.notEqual(yer({ ...k, fiyat: 83.6 }), 'bozuk'); assert.equal(yer({ ...k, yon: 'short', giris: 85, stop: 86.9, h1: 70, ucgenC: 86.5, fiyat: 86.7 }), 'bozuk');
  assert.equal(yer({ ...k, ucgenC: undefined, fiyat: 83.3 }), 'gecti'); assert.equal(yer({ ...k, bozuldu: true, fiyat: 84 }), 'bozuk');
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
  const candles = m.map((c) => ({ time: c[0] })), sg = (kind, direction = 'long', i = 150) => ({ type: 'divergence', direction, meta: { inds: ['RSI'], kind, a: { i: i - 30, price: 110 }, b: { i, price: 109 } } });
  assert.match(rsiGorunumu(v, null, { candles, signals: [sg('regular')] }).metin, /^RSI uyumsuz/); assert.match(rsiGorunumu(v, null, { candles, signals: [sg('hidden')] }).metin, /^Gizli RSI/); assert.equal(rsiGorunumu(v, null, { candles, signals: [sg('regular', 'short')] }).uyumsuz, false); assert.equal(rsiGorunumu(v, null, { candles, signals: [sg('regular', 'long', 100)] }).uyumsuz, false);   // 59 mum önceki uyumsuzluk çizilmez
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
test('büyük itki: bir üst derecedeki hareket bulunur; süre maddesi tartışmalı olur, uyan sayılmaz, sıralama hâli değişmez', async () => {
  const { buyukItki, buyukYaz, hocaCanli, hocaSay, gelisAdi } = await import('../src/scan/hoca.js');
  const m = yol(150, [[10, 100], [30, 120], [6, 112], [10, 140], [20, 124]]), P = [{ i: 45, price: 112 }, { i: 55, price: 140 }], b = buyukItki({ mum: m, pts: P, atr: 3 });
  assert.equal(b, null);                                                                     // fiyatlar uymuyorsa bacak bulunmaz
  const p1 = m.reduce((a, x, i) => (i > 40 && x.high > a.price ? { i, price: x.high } : a), { i: 0, price: 0 }), p0 = m.slice(35, p1.i).reduce((a, x, i) => (x.low < a.price ? { i: i + 35, price: x.low } : a), { i: 0, price: 1e9 });
  const c = buyukItki({ mum: m, pts: [p0, p1], atr: 3 }); assert.ok(Math.abs(c.price - 100) < 1e-6); assert.ok(c.oran > 1.25 && c.sure > (p1.i - p0.i) * S); assert.ok(c.giris < p1.price && c.giris > c.price);
  assert.equal(buyukItki({ mum: yol(100, [[30, 140], [20, 124]]), pts: [{ i: 0, price: 100 }, { i: 29, price: 140 }], atr: 3 }), null);
  const h = { hal: 'yavas', n: 1, madde: [{ id: 'yavas', ok: true, metin: 'İtki 10 saat, düzeltme 20 saat.' }] }, y = buyukYaz(h, c, 20 * S, true);
  assert.deepEqual([y.hal, y.n, y.madde[0].ok, y.madde[0].tartismali, y.buyuk.yavas], ['yavas', 0, null, true, false]); assert.deepEqual(hocaSay(y), [0, 0, 1]); assert.equal(gelisAdi(y), 'Yavaş geliş?'); assert.equal(buyukYaz(h, null, 1, true), h);
  assert.deepEqual([buyukYaz(h, c, 99 * S, true).madde[0].ok, gelisAdi(buyukYaz(h, c, 99 * S, true))], [true, 'Yavaş geliş']);
  // canlı fiyat bölgeye girince tartışmalı işareti yeniden hesaplanır
  const z = { ...y, madde: [...y.madde, { id: 'c', ok: null, bekler: true }] }, pts = [0, 10, 12, 14].map((i) => ({ time: i * S, price: i === 10 ? 140 : 112 })), q = hocaCanli(z, pts, 12 * S); assert.deepEqual([q.hal, q.madde[0].ok, q.madde[0].tartismali], ['hizli', false, undefined]);
});
test('RSI maddesi: fiyat bölgeye gelmeden uyum "şimdilik", sayıya girmez', () => {
  const r = { uyumsuz: true, onceki: { v: 30 }, simdi: { v: 40 }, kirik: null, cizgi: null, R: [] };
  const a = rsiMadde(r, 1, 50, false), b = rsiMadde(r, 1, 50, true); assert.deepEqual([a.ok, a.simdilik], [null, true]); assert.match(a.metin, /gelince yeniden bakılır/); assert.deepEqual([b.ok, b.simdilik], [true, undefined]);
});
test('aynı dönüş noktalarından çıkan kartlar birleşir: kesişim ve büyük dilim kalır, düşenler es olur, bildirimden bulunur', () => {
  const pts = [1, 2, 3, 4].map((p) => ({ time: p, price: 100 + p })), k = (key, tf, tur, uzak, yon = 'short', q = pts) => ({ key, coin: 'A', tf, yon, tur, uzak, giris: 100, stop: 103, h1: 90, h2: 85, pts: q });
  const l = kurulumSirala([k('x', '1H', 'x', 0.1), k('f1', '1H', undefined, 0.5), k('f4', '4H', undefined, 0.6), k('b', '1H', undefined, 1, 'long'), k('c', '4H', 'x', 1, 'short', pts.map((p) => ({ ...p, price: p.price * 2 })))]);
  assert.deepEqual(l.map((x) => x.key), ['f4', 'b', 'c']); assert.deepEqual(l[0].es.map((e) => e.key).sort(), ['f1', 'x']); assert.equal(kurulumBul(l, 'x').key, 'f4'); assert.equal(l[1].es, undefined);
});
test('uyarılar: eski değme, dar stop, ters yön; taze ve geniş kartta boş; bildirimde saat yazmaz', async () => {
  const { uyarilar } = await import('../src/ui/sahne/bicim.js'), { ozetle } = await import('../sunucu/cekirdek.mjs'), k = { key: 'a', coin: 'A', tf: '1H', yon: 'long', giris: 100, stop: 99.2, h1: 110, fiyat: 100, atr: 1, degme: { t: 0, n: 5 } };
  assert.deepEqual(uyarilar(k, [{ yon: 'short', tf: '4H' }, { yon: 'long', tf: '15m' }]).map((x) => x.id), ['degme', 'dar', 'ters']); assert.match(uyarilar(k)[1].uzun, /yaklaşık %14/);
  assert.deepEqual(uyarilar({ ...k, stop: 98, degme: { t: 0, n: 2 } }), []); assert.deepEqual(uyarilar({ ...k, stop: 99.01, degme: null }), []);
  const g = ozetle([{ key: 'a', coin: 'A', tf: '1H', stage: 'zone', price: 100, sig: { entry: 100, stop: 99.2, target: 110, direction: 'long' } }], 3, [k])[0].govde; assert.match(g, /Dikkat: girişe 5 mum önce değdi, stop dar \(%0,8\)/); assert.match(g, /sinyal değil/);
  assert.deepEqual(grupla([{ ...k, id: 'eski' }, { ...k, id: 'taze', degme: null, fiyat: 101 }]).yakin.map((x) => x.id), ['taze', 'eski']);
});
test('stopu görmüş kesişim listeden düşer; değen kartta ilk değme mumu yazılır', async () => {
  const { kurulumlarOf } = await import('../src/scan/setups.js'); let bak = 0, degen = 0;
  for (let s0 = 1; s0 < 3000; s0++) {
    let s = s0 * 7919; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = []; let p = 100; for (let i = 0; i < 220; i++) { const o = p; p *= 1 + (r() - 0.5) * 0.04; m.push({ time: i * S, open: o, high: Math.max(o, p) * 1.004, low: Math.min(o, p) * 0.996, close: p, volume: 1 }); }
    for (const k of kurulumlarOf({ coin: 'X', instId: 'X', tf: '1H', candles: m, live: null }).filter((x) => !x.tur)) {
      const d = k.yon === 'long' ? 1 : -1, son = m.filter((x) => x.time > k.pts.at(-1).time), deg = (f) => son.find((x) => (d === 1 ? x.low <= f : x.high >= f)); bak++;
      assert.equal(deg(k.sig.stop), undefined); assert.equal(k.degme?.t, deg(k.sig.entry)?.time); if (k.degme) degen++;
    }
  }
  assert.ok(bak > 10 && degen > 0, `${bak} ${degen}`);
});
test('RSI sözü fiyat bölgeye gelince değişir: kesişimde, X ve üçgende; "henüz bölgede değil" kalmaz', async () => {
  const { hocaCanli, RSI_ERKEN } = await import('../src/scan/hoca.js'), r = rsiMadde({ uyumsuz: true, onceki: { v: 30 }, simdi: { v: 40 }, kirik: null, cizgi: null, R: [] }, 1, 50, false); assert.ok(r.metin.endsWith(RSI_ERKEN));
  const pts = [0, 10, 12, 14].map((i) => ({ time: i * S, price: i === 10 ? 140 : 112 }));
  for (const h of [{ hal: null, madde: [{ id: 'd', ok: true, sart: true }, r] }, { hal: 'bekle', madde: [{ id: 'yavas', ok: null, bekler: true, metin: '' }, { id: 'c', ok: null, bekler: true }, r] }]) {
    const x = hocaCanli(h, pts, 40 * S).madde.at(-1); assert.doesNotMatch(x.metin, /henüz bölgede değil/); assert.match(x.metin, /yeni geldi/); assert.ok(!x.simdilik && x.ok === null);
  }
  const z = { hal: null, madde: [{ id: 'rsi', ok: true, metin: 'a' }] }; assert.equal(hocaCanli(z, pts, 1), z);
});
test('kayıt satırı: tartışmalı madde eski anlamıyla sayılır, büyük itki ayrı alanda', async () => {
  const { hocaSatiri } = await import('../sunucu/cekirdek.mjs'), x = hocaSatiri({ key: 'k', giris: 1, stop: 2, h1: 3, h2: 4, degme: { t: 1, n: 2 }, hoca: { hal: 'yavas', n: 1, yapi: null, buyuk: { oran: 1.5, sure: 5 * S, yavas: false }, madde: [{ id: 'yavas', ok: null, tartismali: true }, { id: 'itki', ok: true }, { id: 'c', ok: true, sart: true }, { id: 'rsi', ok: false }] } }, 9);
  assert.deepEqual([x.n, x.madde.yavas, x.yavasB, x.buyukOran, x.buyukSaat, x.degme], [2, true, false, 1.5, 5, 2]);
});
test('bildirim: aynı yapının iki dilimi bir kez bildirilir; girişi geçen kurulum "yaklaşıyor" denmez', async () => {
  const { tekBildirim, kurulumBildirimi } = await import('../sunucu/cekirdek.mjs'), pts = [1, 2, 3, 4].map((p) => ({ time: p, price: 100 + p })), k = (key, tf) => ({ key, coin: 'A', tf, yon: 'long', uzak: 1, giris: 100, stop: 97, h1: 110, h2: 115, pts }), K = [k('a1', '1H'), k('a15', '15m'), { ...k('b', '1H'), coin: 'B' }];
  const a = (key, stage = 'zone') => ({ key, stage }), t = () => ({ fibAlerts: { a1: { stages: [] }, a15: { stages: ['zone'] }, b: { stages: [] } } });
  let d = t(); assert.deepEqual(tekBildirim([a('a15'), a('a1'), a('b')], K, d).map((x) => x.key), ['a1', 'b']); assert.equal(d.fibAlerts.a15.sessiz, true);
  assert.deepEqual(tekBildirim([a('a1')], K, t()), []);                                              // eşi bu aşamada bildirilmişti
  assert.deepEqual(tekBildirim([a('a15')], K, { fibAlerts: { a1: { stages: ['new'] }, a15: { stages: ['zone'] } } }).length, 1);
  assert.equal(tekBildirim([a('a1')], K, { fibAlerts: { a1: { stages: [] }, a15: { stages: ['zone'], sessiz: true } } }).length, 1);       // eşinin bildirimi hiç gitmediyse yutulmaz
  assert.equal(tekBildirim([a('a1', 'new')], K, t()).length, 0);                                      // eşi bölgeye girmişken "yaklaşıyor" denmez
  const s = { entry: 100, stop: 97, target: 110, direction: 'long' }; assert.match(kurulumBildirimi({ coin: 'A', tf: '1H', stage: 'new', price: 99, sig: s }).baslik, /giriş geçildi/); assert.match(kurulumBildirimi({ coin: 'A', tf: '1H', stage: 'new', price: 101, sig: s }).baslik, /yaklaşıyor/);
});
test('kart grafiği: çok alçak alanda da çizilir, stop yazısı yalnız orada gizlenir', async () => {
  const { grafik } = await import('../src/ui/sahne/grafik.js'), mum = yol(100, [[30, 110], [20, 104]]).map((m) => [m.time, m.open, m.high, m.low, m.close]), k = { coin: 'A', tf: '1H', yon: 'long', hane: 2, mum, atr: 1, fiyat: 104, giris: 103, stop: 102.2, h1: 110, bolge: [102.8, 103.2] };
  for (const yon of ['long', 'short']) for (const h of [84, 99, 100, 200]) { const g = grafik({ ...k, yon, ...(yon === 'short' ? { stop: 103.8, h1: 98 } : {}) }, { w: 280, h, n: 46, kisa: 1 }); assert.match(g, /^<svg/); assert.doesNotMatch(g, /NaN|undefined/); assert.equal(/>Stop</.test(g), h >= 100); assert.match(g, />Giriş</); }
});
test('kart grafiği: stop yazısı alanın dışına taşmaz', async () => {
  const { grafik } = await import('../src/ui/sahne/grafik.js'), mum = yol(100, [[30, 110], [20, 104]]).map((m) => [m.time, m.open, m.high, m.low, m.close]);
  for (const yon of ['long', 'short']) for (const fark of [0.5, 1, 1.5, 2, 3, 4]) for (const h of [110, 130, 170, 240]) { const d = yon === 'long' ? 1 : -1, g = grafik({ coin: 'A', tf: '1H', yon, hane: 2, mum, atr: 1, fiyat: 104, giris: 104, stop: 104 - d * fark, h1: 104 + d * 7, bolge: [103.8, 104.2] }, { w: 280, h, n: 46, kisa: 1 }), y = +/y="([\d.-]+)"[^>]*>Stop</.exec(g)[1] - 5; assert.ok(y >= 8 && y <= h - 8, `${yon} ${fark} ${h}: ${y}`); }
});

/* Flat okuması (Ders 4): kuralı bozuk 5 parça itki olamaz. ATOM 22–26.12.2026 noktaları. */
const FLAT = (Ap, o = {}) => { const mum = yol(0.884, [[17, 0.982], [23, 0.934], [30, o.B ?? 0.977], [18, o.son ?? 0.942]].map(([n, f]) => [n, f])).map((m) => ({ ...m, high: Math.max(m.open, m.close), low: Math.min(m.open, m.close) })), yer = (p) => mum.findIndex((m) => Math.abs(m.close - p) < 1e-9);
  const pts = [{ i: 0, price: 0.884 }, { i: yer(0.982), price: 0.982 }, { i: yer(0.934), price: 0.934 }, { i: yer(o.B ?? 0.977), price: o.B ?? 0.977 }], say = (a) => (a.price === 0.982 ? { cls: o.cls || 'five_bad', m: 5, tf: '15m', geri: 0.4, pivots: Ap.map((price) => ({ price })) } : { cls: 'five_ok', m: 5, tf: '15m', geri: 0.3, pivots: [{ price: 1 }] });
  return { mum, pts, giris: 0.9184, atr: 0.008, k: 2, say: o.kaba ? null : say }; };
const KISA = [0.982, 0.947, 0.965, 0.946, 0.967, 0.934], KAMA = [0.982, 0.96, 0.97, 0.945, 0.961, 0.934], yapiM = (h) => h.madde.find((m) => m.id === 'yapi');
const cM = (h) => h.madde.find((m) => m.id === 'c');
test('flat: 3. parçası en kısa 5 parça itki sayılmaz, C yerleri yazılır', async () => {
  const { hocaKontrol } = await import('../src/scan/hoca.js'), h = hocaKontrol(FLAT(KISA));
  assert.equal(h.yapi, 'flat'); assert.equal(yapiM(h).ok, true); assert.equal(yapiM(h).eski, false); assert.match(yapiM(h).metin, /en kısası 3\. parça.*flat olabilir.*3 parçada biterse W-X-Y/);
  assert.equal(h.flat.kesin, true); assert.deepEqual(h.flat.c.map(([r, p]) => [r, +p.toFixed(3)]), [[1, 0.929], [1.272, 0.917], [1.38, 0.912]]); assert.equal(+h.sinir.toFixed(3), 0.901);
});
test('flat: yalnız 4 numara taşıyorsa kesin konuşmaz; kama ölçüsü 0,382–0,5; B sığsa zikzak ya da W-X-Y', async () => {
  const { hocaKontrol } = await import('../src/scan/hoca.js'), h = hocaKontrol(FLAT(KAMA)); assert.equal(h.yapi, 'flat'); assert.equal(yapiM(h).ok, null); assert.equal(h.flat.kesin, false); assert.match(yapiM(h).metin, /4\. parça 1'in alanına giriyor: 3'lü de olabilir, kama da/);
  assert.match(yapiM(hocaKontrol(FLAT([0.982, 0.96, 0.975, 0.945, 0.968, 0.934]))).metin, /kama ölçüsü tutmuyor/);
  const orta = hocaKontrol(FLAT(KAMA, { B: 0.97 })); assert.equal(orta.flat, undefined); assert.match(yapiM(orta).metin, /Flat mı zikzak mı/);
  const s = hocaKontrol(FLAT(KAMA, { B: 0.96, son: 0.918 })); assert.equal(s.yapi, null); assert.equal(yapiM(s).ok, null); assert.match(yapiM(s).metin, /Zikzak mı W-X-Y mi/); assert.equal(cM(s).ok, null); assert.equal(cM(s).eski, true);
  const w = hocaKontrol(FLAT(KISA, { B: 0.96 })); assert.equal(w.yapi, 'wxy'); assert.equal(w.flat, undefined); assert.match(yapiM(w).metin, /W-X-Y/);
});
test('flat: C 1,618 katı geçtiyse ne yapı ne son bacak uyuyor sayılır (zikzakta da); temiz 3lü ve ölçülen tanım', async () => {
  const { hocaKontrol, cDegil } = await import('../src/scan/hoca.js');
  for (const o of [{}, { cls: 'three' }, { cls: 'five_ok', B: 0.96 }]) { const a = hocaKontrol(FLAT(KISA, { ...o, son: o.B ? 0.875 : 0.899 })); assert.equal(a.flat, undefined); assert.ok(a.asti > 0.87); assert.equal(yapiM(a).ok, false); assert.match(yapiM(a).metin, /C değil/); assert.equal(cM(a).ok, null); assert.equal(cM(a).eski, true); assert.equal(a.n, a.madde.filter((m) => m.ok === true).length); }
  const u = hocaKontrol(FLAT(KISA.slice(0, 4), { cls: 'three' })); assert.equal(u.yapi, 'flat'); assert.equal(yapiM(u).ok, true); assert.equal('eski' in yapiM(u), false); assert.equal(u.flat.kesin, true); assert.equal(cDegil(u).yapi, null);
  const k = hocaKontrol(FLAT(KISA, { kaba: 1, son: 0.899 })); assert.equal(k.flat, undefined); assert.equal(k.asti, undefined); assert.ok(k.madde.every((m) => !('eski' in m)));
});
test('flat: A net sayılamadıysa ve B derinse okuma verilir, madde net değil kalır', async () => {
  const { hocaKontrol } = await import('../src/scan/hoca.js'), g = FLAT(KISA), h = hocaKontrol({ ...g, say: (a, b) => (a.price === 0.982 ? { cls: null, olasi5: true, tf: '15m', pivots: [] } : g.say(a, b)) });
  assert.equal(h.yapi, null); assert.equal(yapiM(h).ok, null); assert.equal(h.flat.kesin, false); assert.match(yapiM(h).metin, /A 3'lüyse bu flat olur/); assert.equal('eski' in yapiM(h), false);
});
test('flat: C sınırı A net olmasa da kurulur, sığ Bde yalnız A 5liyken; ekran fitile de bakar', async () => {
  const { hocaKontrol } = await import('../src/scan/hoca.js'), { sinirGecti } = await import('../src/ui/sahne/bicim.js'), S_ = (o, cls) => { const g = FLAT(KISA, o); return hocaKontrol({ ...g, say: (a, b) => (a.price === 0.982 ? { cls, tf: '15m', pivots: cls ? KISA.map((price) => ({ price })) : [], geri: 0.1 } : g.say(a, b)) }); };
  for (const [B, cls, var_] of [[0.97, null, 1], [0.97, 'one', 1], [0.97, 'five_ok', 1], [0.977, 'five_ok', 1], [0.96, 'five_ok', 1], [0.96, null, 0], [0.96, 'three', 0]]) assert.equal(!!S_({ B }, cls).sinir, !!var_, `${B} ${cls}`);
  const a = S_({ B: 0.97, son: 0.885 }, null); assert.ok(a.asti); assert.equal(cM(a).ok, null);
  const v = { yon: 'long', fiyat: 0.95, ham: { pts: [0, 0, 0, { time: 5 }] }, mum: [[4, 1, 1, 0.8, 1], [6, 1, 1, 0.92, 1]] }; assert.equal(sinirGecti(v, 0.9), false); assert.equal(sinirGecti(v, 0.93), true); assert.equal(sinirGecti({ ...v, mum: null }, 0.93), false); assert.equal(sinirGecti({ ...v, yon: 'short' }, 0.94), true); assert.equal(sinirGecti(v, undefined), false);
});
test('flat: kayıt satırı eski okumayı da korur', async () => {
  const { hocaSatiri } = await import('../sunucu/cekirdek.mjs'), { hocaKontrol } = await import('../src/scan/hoca.js'), h = hocaKontrol(FLAT(KISA)), r = hocaSatiri({ key: 'A', hoca: h }, 1);
  assert.equal(r.tanim, 4); assert.equal(r.yapi, 'flat'); assert.equal(r.flat, 1); assert.equal(r.madde.yapi, false); assert.equal(r.n, h.n - 1);
});
test('RSI çizgisi yalnız bugün işe yarıyorsa çizilir: yeni kırılmış ya da RSI çizgiye yakın', async () => {
  const { cizilmez } = await import('../src/ui/sahne/rsi.js'), R = new Array(101).fill(50), c = (o) => ({ R: Object.assign([...R], o.R), cizgi: { a: { i: 60, v: 70 }, b: { i: 85, v: 60 }, kirik: null, son: { i: 100, v: 54 }, ...o } });
  assert.equal(cizilmez(c({}), 1, 100), ''); assert.equal(cizilmez(null, 1, 100), ''); assert.equal(cizilmez({ R, cizgi: null }, 1, 100), '');
  assert.match(cizilmez(c({ son: { i: 100, v: 61 } }), 1, 100), /uzak/); assert.equal(cizilmez(c({ son: { i: 100, v: 60 } }), 1, 100), '');
  assert.match(cizilmez(c({ b: { i: 79, v: 60 } }), 1, 100), /^Eski RSI/); assert.match(cizilmez(c({ a: { i: 39, v: 70 } }), 1, 100), /^Eski RSI/);
  assert.equal(cizilmez(c({ kirik: 80 }), 1, 100), ''); assert.match(cizilmez(c({ kirik: 79 }), 1, 100), /^Eski RSI/); assert.match(cizilmez(c({ kirik: 90, R: { 90: 54 } }), 1, 100), /geri döndü/); assert.equal(cizilmez(c({ kirik: 90, R: { 90: 54 } }), -1, 100), '');
});
