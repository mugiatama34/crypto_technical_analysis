// Fi ekranlarının saf işlevleri (src/ui/sahne): biçim, dolan kart, fiyatın yeri, açılış hâli, Tara süzgeci.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sayi, haneOf, imzali, R, yuzde, yer, doluluk, cevir, kurulumHali, zaman, uzaklik, konum, grupla, donusSirasi, rKat, adBoy, adKisa, hataMetni, neden, paylar, kurulumBul } from '../src/ui/sahne/bicim.js';
import { suzSirala } from '../src/ui/sahne/suzgec.js';
import { grafik } from '../src/ui/sahne/grafik.js';

test('biçim: borsa hanesi, yoksa fiyatın büyüklüğü; işaret ve sıfır', () => {
  assert.equal(haneOf(3, 0.001), 3); assert.equal(haneOf(0, 50000), 0); assert.equal(haneOf(null, 50000), 2); assert.equal(haneOf(undefined, 5), 4);
  assert.equal(sayi(5.733203, 3), '5,733'); assert.equal(sayi(null, 2), '–');
  assert.equal(R(-1), '−1,0R'); assert.equal(R(2.151), '+2,2R'); assert.equal(R(-0.04), '0,0R'); assert.equal(R(null), '–');
  assert.equal(imzali(-3.21, 1, '%'), '−%3,2'); assert.equal(yuzde(10.8), '%10,8');
});
test('dolan kart: stop 0, son hedef 1, doğrusal, dışı kırpılır; short ayna', () => {
  const l = { yon: 'long', giris: 100, stop: 90, h1: 110, h2: 130 }, s = { yon: 'short', giris: 100, stop: 110, h1: 90, h2: 70 };
  assert.equal(doluluk(l, 90), 0); assert.equal(doluluk(l, 130), 1); assert.equal(doluluk(l, 100), 0.25); assert.equal(doluluk(l, 80), 0); assert.equal(doluluk(l, 200), 1);
  assert.equal(doluluk(s, 100), 0.25); assert.equal(doluluk(s, 60), 1); assert.equal(doluluk(s, 115), 0);
  assert.equal(doluluk(l, null), null); assert.equal(doluluk({ ...l, h1: 130 }, 110), 0.5);
  // Erken hedefli kayıt: dolgu ilk stopa göre kalır, erken çentik giriş ile hedef 1 arasında
  const e = doluluk(l, 101.2); assert.ok(e > doluluk(l, 100) && e < doluluk(l, 110));
});
test('fiyatın yeri: bölgede, stop ya da hedef geçildi', () => {
  const k = { yon: 'long', giris: 100, stop: 90, h1: 120, bolge: [99, 100], atr: 2 };
  assert.equal(yer({ ...k, fiyat: 105 }), 'uzak'); assert.equal(yer({ ...k, fiyat: 100.6 }), 'bolgede'); assert.equal(yer({ ...k, fiyat: 99.5 }), 'bolgede');
  assert.equal(yer({ ...k, fiyat: 90 }), 'stop'); assert.equal(yer({ ...k, fiyat: 121 }), 'hedef'); assert.equal(yer({ ...k, fiyat: null }), 'uzak');
  assert.equal(yer({ yon: 'short', giris: 100, stop: 110, h1: 80, atr: 1, fiyat: 111 }), 'stop'); assert.equal(uzaklik({ fiyat: 90, giris: 100 }).toFixed(1), '10.0');
});
test('açılış hâli: "yok" yalnız biten taramada; bilinmeyen ayrı', () => {
  const t = 1e12, d = { acik: true, tfs: ['1H', '4H'], coin: 50, bitti: t - 60e3, hata: null, liste: [] }, h = (y) => kurulumHali({ ...d, ...y }, t);
  assert.equal(h({}), 'bos'); assert.equal(h({ liste: [1] }), 'liste'); assert.equal(h({ acik: false }), 'kapali'); assert.equal(h({ bitti: null }), 'ilk');
  assert.equal(h({ hata: 'Bybit yanıtı HTTP 500' }), 'hata'); assert.equal(h({ hata: 3 }), 'bos'); assert.equal(h({ hata: 100 }), 'hata');
  assert.equal(h({ hata: 20 }), 'bos'); assert.equal(h({ hata: 21 }), 'eksik'); assert.equal(h({ hata: 21, liste: [1] }), 'liste');
  assert.equal(h({ ag: true }), 'ag'); assert.equal(h({ bitti: t - 3 * 3600e3 }), 'eski'); assert.equal(h({ yukleniyor: true }), 'yukleniyor');
  assert.equal(h({ ayarAt: t - 5e3 }), 'ilk'); assert.equal(h({ ag: true, liste: [1] }), 'liste');
});
test('metin: TP kısaltması Hedef olur', () => {
  assert.equal(cevir('TP1 görüldü'), 'Hedef 1 görüldü'); assert.equal(cevir('Giriş, stop ve TP sayı olmalı'), 'Giriş, stop ve hedef sayı olmalı');
  assert.equal(cevir('fiyat H1 (itki ucu) ötesinde'), 'fiyat Hedef 1 ötesinde'); assert.equal(cevir('risk %10.8 > %5'), 'Stop %10,8 uzakta; takip kuralı en çok %5'); assert.equal(cevir(null), '');
  assert.match(zaman(Date.now()), /^\d\d:\d\d$/); assert.equal(zaman(0), '–');
});
test('Tara süzgeci: puan, yön, check list, arama ve sıra', () => {
  const r = (coin, tf, direction, score, ad = 'FVG', ek = {}) => ({ coin, tf, direction, score, best: { score, signals: [{ name: ad, strength: 1 }] }, signals: [], ...ek });
  const l = [r('BTC', '1H', 'long', 40), r('ETH', '4H', 'short', 70, 'Fib kesişimi'), r('SOL', '1H', 'long', 55), r('XRP', '1H', 'long', 10), { coin: 'ADA', error: 'yok' }], s = { minScore: 30, minCheck: 0, dirFilter: 'all', sortBy: 'score' };
  const ad = (y, q, k) => suzSirala(l, { ...s, ...y }, q, k).map((x) => x.coin).join();
  assert.equal(ad({}), 'ETH,SOL,BTC'); assert.equal(ad({ dirFilter: 'long' }), 'SOL,BTC'); assert.equal(ad({ minScore: 0, sortBy: 'symbol' }), 'BTC,ETH,SOL,XRP');
  assert.equal(ad({}, ' fib '), 'ETH'); assert.equal(ad({ minCheck: 5 }, '', (x) => (x.coin === 'SOL' ? { n: 6, of: 8 } : x.coin === 'BTC' ? { n: 4, of: 8 } : undefined)), 'SOL');
});
test('grafik: mum yoksa söyler, coin adı kaçışlı, NaN üretmez', () => {
  const mum = Array.from({ length: 60 }, (_, i) => [i * 3600e3, 100, 101 + (i % 3), 99, 100.5]), k = { coin: '<b>', tf: '1H', yon: 'long', hane: 2, giris: 99, stop: 95, h1: 104, h2: 108, bolge: [98.8, 99], mum };
  assert.match(grafik({ ...k, mum: null }, { w: 390, h: 300, n: 50 }), /yükleniyor/);
  for (const y of [{}, { girdi: 40 * 3600e3 }, { girdi: 20 * 3600e3, kapandi: 45 * 3600e3 }, { h2: 104 }, { giris: undefined, stop: undefined, h1: undefined }]) for (const kisa of [0, 1]) { const h = grafik({ ...k, ...y }, { w: 390, h: 300, n: 50, kisa }); assert.doesNotMatch(h, /NaN|undefined|<b>/); }
});

test('konum: giriş geçilip stopa gidince "girişe" denmez; bütün ekranlar aynı metni alır', () => {
  const l = { yon: 'long', giris: 100, stop: 90, h1: 120, atr: 2 }, s = { yon: 'short', giris: 100, stop: 110, h1: 80, atr: 2 };
  assert.equal(yer({ ...l, fiyat: 96 }), 'gecti'); assert.equal(yer({ ...s, fiyat: 104 }), 'gecti'); assert.equal(yer({ ...s, fiyat: 96 }), 'uzak');
  assert.equal(konum({ ...l, fiyat: 95 }), 'Giriş geçildi, stopa %5,6'); assert.equal(konum({ ...l, fiyat: 105 }), 'Girişe %5,0');
  assert.equal(konum({ ...l, fiyat: 99.5 }), 'Fiyat bölgede'); assert.equal(konum({ ...l, fiyat: 89 }), 'Stop geçildi'); assert.equal(konum({ ...s, fiyat: 79 }), 'Hedef 1 geçildi'); assert.equal(konum({ ...l, fiyat: null }), '–');
});
test('açılış sırası: alınabilen ve yakın önce; engelli, uzak ve stopu geçen sonda', () => {
  const k = (id, fiyat, ek) => ({ id, yon: 'long', giris: 100, stop: 90, h1: 150, atr: 1, fiyat, ...ek });
  const g = grupla([k('uzak', 108), k('engel', 100, { engel: {} }), k('iki', 103), k('bir', 101), k('stop', 89)]);
  assert.deepEqual(g.yakin.map((x) => x.id), ['bir', 'iki']); assert.deepEqual(g.uzak.map((x) => x.id), ['engel', 'uzak', 'stop']);
  assert.equal(grupla([k('a', 105.3)]).yakin.length, 0); assert.equal(grupla([k('a', 105.3)], new Set(['a'])).yakin.length, 1); // sınırda gidip gelmez
});
test('geri dönüş: aynı kart; listeden düştüyse en yakın sıra', () => {
  const l = ['a', 'b', 'c', 'd']; assert.equal(donusSirasi(l, 'c', 0), 2); assert.equal(donusSirasi(l, 'x', 2), 2); assert.equal(donusSirasi(['a', 'b'], 'x', 3), 1); assert.equal(donusSirasi(l, null, 0), 0); assert.equal(donusSirasi([], 'a', 2), 0);
});
test('bildirim adresi: aynı anahtar, yoksa aynı coin, dilim ve yön', () => {
  const l = [{ key: 'BTC|1H|long|1|2' }, { key: 'BTC|1H|short|1|2' }, { key: 'BTC|1H|short|3|4' }];
  assert.equal(kurulumBul(l, 'BTC|1H|short|3|4'), l[2]); assert.equal(kurulumBul(l, 'BTC|1H|short|8|9'), l[1]); assert.equal(kurulumBul(l, 'BTC|4H|short|1|2'), undefined);
});
test('R yuvarlanmamış seviyeden, çıkış payları plandan, uzun ad ve hata metni', () => {
  assert.equal(R(rKat({ yon: 'short', giris: 100, stop: 110 }, 78.49)), '+2,2R');
  const v = { giris: 1, h1: 2, h2: 3 }; assert.deepEqual(paylar(v), { h1: 50, h2: 50 }); assert.deepEqual(paylar({ ...v, erken: 1.5, pay: 0.5, uc: 0.25 }), { erken: 50, h1: 25, h2: 25 });
  assert.deepEqual(paylar({ ...v, erken: 1.5, pay: 0.5, uc: null }), { erken: 50, h2: 50 }); assert.deepEqual(paylar({ ...v, h2: 2 }), { h1: 100 }); assert.deepEqual(paylar({ ...v, engel: {} }), {});
  assert.equal(adBoy('BTC'), ''); assert.equal(adBoy('1000PEPE'), 'u1'); assert.equal(adBoy('1000000BABYDOGE'), 'u2'); assert.equal(adKisa('1000000BABYDOGE'), '1M BABYDOGE'); assert.equal(adKisa('1000PEPE'), '1000PEPE');
  assert.equal(hataMetni('fetch failed'), 'Borsaya ulaşılamadı'); assert.doesNotMatch(hataMetni('Cannot read properties of undefined'), /Cannot/); assert.equal(neden('hedefe uzaklık < TP1'), 'Hedefe uzaklık < Hedef 1');
});
