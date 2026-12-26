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

// ---- çizim katmanları, dolar riski, bugün
import { katmanOf, katmanlarOf, kurulumSinyali, sayimHali, talimat } from '../src/ui/sahne/cizim.js';
import { boyut, planR, bugunOf } from '../src/ui/sahne/bicim.js';
import { makeContext } from '../src/scan/context.js';
import { runDetectors } from '../src/scan/registry.js';
import { fixtureProvider } from '../src/data/fixture.js';
import { bildirilenler } from '../sunucu/cekirdek.mjs';

test('çizim: her katmanın noktası gerçek mum zamanında ve o mumun tepe ya da dibinde', async () => {
  let elliott = 0, fib = 0;
  for (const coin of ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'ADA', 'LINK', 'SUI']) {
    const { candles, live } = await fixtureProvider.candles(`${coin}-USDT-SWAP`, '1H', 400), ctx = makeContext({ candles, live, tf: '1H', symbol: coin }), mum = live ? [...candles, live] : candles, z = new Map(mum.map((c) => [c.time, c]));
    const kat = katmanlarOf(runDetectors(ctx), { mum, atr: ctx.atrNow, hane: 3 });
    for (const K of kat) {
      assert.ok(!/undefined|NaN/.test(K.ad + K.metin.join() + K.nokta.map((q) => q.ad) + K.seviye.map((q) => q.ad)), K.ad);
      assert.ok(K.uclar.every(Number.isFinite) && K.seviye.every((s) => Number.isFinite(s.f)), K.id);
      if (K.grup === 'elliott') { elliott++; for (const q of K.nokta) { const c = z.get(q.t); assert.ok(c && (Math.abs(c.high - q.f) < 1e-9 || Math.abs(c.low - q.f) < 1e-9), `${coin} ${K.ad} ${q.ad}`); } }
      if (K.grup === 'fib') { fib++; assert.ok(K.cizgi.length, `${K.id} bacağı çizilir`); }
      for (const d of talimat(K, mum).draw) if (d.points) assert.ok(d.points.every((p) => p.i >= 0 && p.i < mum.length));
    }
  }
  assert.ok(elliott > 0 && fib > 0);
});
test('çizim: kurulumun 0,618 ve 1,272 çizgileri girişte buluşur', () => {
  // itki 100 → 200, A 150, B 189,3…: 0,618 → 138,2; B − 1,272 × 50 = 138,2
  const pts = [[0, 100], [1, 200], [2, 150], [3, 201.8 - 0]].map(([time, price]) => ({ time, price })); pts[3].price = 138.2 + 1.272 * 50;
  const K = katmanOf(kurulumSinyali({ pts, sig: { id: 'fib|cluster|x', name: 'Fib kesişimi 0,618×1,272', group: 'fib', entry: 138.2, meta: {} } }), { mum: [0, 1, 2, 3, 4].map((time) => ({ time, high: 210, low: 90 })), atr: 5, hane: 1 });
  const ana = K.seviye.filter((s) => s.ana).map((s) => +s.f.toFixed(6));
  assert.deepEqual(ana, [138.2, 138.2]);
});
test('iç sayım: 5-3-5 yalnız sayı tutuyorsa uyuyor; görünmeyen bacak yanlış sayılmaz', () => {
  assert.equal(sayimHali({ cls: 'five_ok', m: 5 }, 5).hal, 'uyuyor');
  assert.equal(sayimHali({ cls: 'three', m: 3 }, 5).hal, 'uymuyor');
  assert.equal(sayimHali({ cls: 'five_bad', m: 5 }, 5).hal, 'uymuyor');
  assert.equal(sayimHali({ cls: 'one', m: 1 }, 5).hal, 'belirsiz');
  assert.equal(sayimHali(null, 3).hal, 'belirsiz');
});
test('dolar riski: miktar aşağı yuvarlanır, risk aşılmaz, en küçük emir ve kaldıraç sınırı', () => {
  const v = { giris: 0.922, stop: 0.892, h1: 0.982, h2: 0.982, rr1: 2, rr2: 2 }, b = boyut(v, 1, { adim: 0.1, enAz: 0.1, enAzTutar: 5, enCokKaldirac: 50 });
  assert.equal(b.adet, 33.3); assert.ok(b.zarar <= 1); assert.equal(b.kaldirac, 20); assert.equal(b.yetersiz, null);
  assert.ok(Math.abs(planR(v) - 2) < 1e-9);
  assert.ok(boyut({ giris: 100000, stop: 95000 }, 1, { adim: 0.001, enAz: 0.001, enAzTutar: 5 }).yetersiz >= 5);
  assert.equal(boyut({ giris: 100, stop: 90 }, 1).kaldirac, 6);
  assert.equal(boyut(v, 0), null);
});
test('bugün: yalnız bugünün olayları, kapananların R toplamı', () => {
  const s = new Date(2026, 11, 25, 18).getTime(), sa = 3600e3, W = (id, o) => ({ id, coin: 'X', tf: '1H', direction: 'long', ...o });
  const l = [W('a', { addedAt: s - 30 * sa, activeAt: s - 5 * sa, closedAt: s - sa, R: -1 }), W('b', { addedAt: s - 60 * sa, closedAt: s - 40 * sa, R: 2 }), W('c', { addedAt: s - 2 * sa, activeAt: s - sa, R: 0.5, acik: true }), W('d', { addedAt: s - sa, acik: true, bekliyor: true })];
  const b = bugunOf(l, (w) => ({ ...w, durum: 'Stop', h1: 1, h2: 2 }), s);
  assert.deepEqual([b.kapanan, b.toplam, b.acik, b.acikR, b.bekleyen], [1, -1, 1, 0.5, 1]);
  assert.equal(b.olaylar.length, 5); assert.ok(b.olaylar.every((o) => o.id !== 'b'));
  assert.deepEqual(bildirilenler({ baslangic: 10, fibAlerts: { x: { at: 10, stages: ['new'] }, y: { at: 20, stages: ['new', 'zone'] } } }, 30), [{ key: 'y', at: 20, bolge: true }]);
});

import { brokenAt } from '../src/detectors/elliott.js';
import { effectiveDetectors, UI_DEFAULTS } from '../src/ui/settings.js';
const P = (...l) => l.map((price, i) => ({ i, price })), M = (high, low) => [{ high, low }];
test('bozulmuş sayım: seviye kalıba göre okunur, sağlam sayım elenmez', () => {
  // 25.12.2026 ETH 1H zigzag: C, önceki itkinin başını (1589,49) geçmiş
  assert.equal(brokenAt(P(1445.33, 1584.35, 1481.39, 1625), 1589.49, [], true), 1625);
  assert.equal(brokenAt(P(0.1098, 0.1181, 0.1121, 0.1216), 0.1221, M(0.122, 0.12), true), null);
  assert.equal(brokenAt(P(0.1098, 0.1181, 0.1121, 0.1216), 0.1221, M(0.123, 0.12), true), 0.123);
  // dalga 4 bekleyen diagonal: seviye son noktanın altında; altına inmeden bozulmaz
  assert.equal(brokenAt(P(100, 120, 110, 130), 110, M(131, 112)), null);
  assert.equal(brokenAt(P(100, 120, 110, 130), 110, M(131, 109)), 109);
  // tamamlanmış kalıp: seviye son noktanın kendisi, ancak ötesine uzarsa
  assert.equal(brokenAt(P(100, 120, 110, 130), 130, M(129, 90)), null);
  assert.equal(brokenAt(P(100, 120, 110, 130), 130, M(131, 120)), 131);
  assert.equal(brokenAt(P(100, 120, 110), null, M(1, 1)), null);
});
test('bozulmuş sayım yalnız tarayıcı arayüzünde elenir', () => { for (const preset of ['custom', 'ict', 'elliott']) assert.equal(effectiveDetectors({ ...UI_DEFAULTS, preset }).detectorOpts.elliott.dropBroken, true); });
import { bolunur } from '../src/ui/sahne/bicim.js';
test('miktar: kademelere bölünemeyen küçük miktar söylenir', () => {
  const v = { giris: 1600, stop: 1625, h1: 1557, h2: 1481, erken: 1580, pay: 0.5, uc: 0.25 }, m = { adim: 0.01, enAz: 0.01 };
  assert.equal(bolunur(v, 0.03, m), false); assert.equal(bolunur(v, 0.04, m), true); assert.equal(bolunur(v, 0.03, null), true);
});
import { notOku } from '../src/ui/sahne/bicim.js';
test('motor notu: noktalı ondalık Türkçe yazılır, Türkçe sayı bozulmaz', () => {
  assert.equal(notOku('aralığı 52.950–62.480'), 'aralığı 52,950–62,480');
  assert.equal(notOku('PRZ 1642.2–1664.0, 0.48×ATR.'), 'PRZ 1.642,2–1.664,0, 0,48×ATR.');
  assert.equal(notOku('Giriş 1.575,1, fark 0,12'), 'Giriş 1.575,1, fark 0,12');
  assert.equal(notOku('AB=CD: AB/XA –, BC/AB 0.642; D'), 'AB=CD: BC/AB 0,642; D');
});
import { omAdres, claudeAdres, cizimler, cizilen, cizMetni } from '../src/ui/sahne/omarket.js';
test('OpenMarket: bağlantı borsaya göre; çizim noktaları kartınkiyle aynı, pozisyon doğru tarafta', () => {
  assert.equal(omAdres('ATOM', '4H', 'Bybit'), 'https://openmarket.xyz/chart/?symbol=BYBIT:ATOMUSDT&interval=4h');
  assert.equal(omAdres('BTC', '15m', 'OKX'), 'https://openmarket.xyz/chart/?symbol=OKEX_SWAP:BTC-USDT-SWAP&interval=15m');
  const n = (ad, t, f) => ({ ad, t, f }), H = 3600e3, v = { coin: 'ATOM', tf: '1H', yon: 'long', giris: 0.922, stop: 0.892, h1: 0.96, h2: 0.982, bolge: [0.9145, 0.93], mum: [[100 * H, 1, 1, 1, 1]] };
  const K = { nokta: [n('İtki başı', 10 * H, 0.884), n('İtki ucu', 30 * H, 0.982), n('A', 50 * H, 0.934), n('B', 80 * H, 0.977)], cizgi: [], seviye: [] };
  const l = cizimler(v, [K]);
  assert.deepEqual(l.map((x) => x.tool), ['FibonacciRetracement', 'FibonacciTrend', 'ElliottCorrection', 'Rectangle', 'LongPosition', 'HorizontalRay']);
  assert.deepEqual(l[0].anchors, [{ role: 'from', time: 10 * H, price: 0.884 }, { role: 'to', time: 30 * H, price: 0.982 }]);
  assert.ok(l[1].style.fibLevels.some((x) => x.value === 1.272 && x.enabled), '1,272 çizgisi açık');
  const c = l[2].anchors.at(-1); assert.ok(c.role === 'c' && c.price === 0.922 && c.time > 80 * H);
  for (const x of l) for (const q of x.anchors) assert.ok(Number.isFinite(q.time) && Number.isFinite(q.price));
  assert.ok(l[4].anchors[1].time - l[4].anchors[0].time >= 2 * H);
  assert.deepEqual(cizimler({ ...v, stop: 1.1 }, []), [], 'ters plan pozisyon kutusu olmaz');
  assert.equal(cizMetni({ ...v, giris: null }, [], 'Bybit'), '');
  const m = cizMetni(v, [K], 'Bybit'); assert.ok(m.includes('BYBIT:ATOMUSDT, 1h') && m.includes('Emir girme') && m.includes('alarm') && !cizMetni({ ...v, yer: 'stop' }, [K], 'Bybit').includes('alarm') && claudeAdres(m).length < 9000);
  const U = { nokta: ['0', 'A', 'B', 'C', 'D', 'E?'].map((a, i) => n(a, (10 + i * 10) * H, 1 + i / 100)), cizgi: [], seviye: [] };
  assert.deepEqual(cizimler(v, [U])[0].anchors.map((x) => x.role), ['p0', 'a', 'b', 'c', 'd', 'e']);
});
test('OpenMarket: gerçek tarama çizimlerinde her aracın nokta sayısı ve rolü OpenMarket\'inkiyle aynı', async () => {
  const ROL = { FibonacciRetracement: 'from,to', FibonacciTrend: 'start,pivot,retracement', ElliottCorrection: 'p0,a,b,c', ElliottImpulse: 'p0,p1,p2,p3,p4,p5', ElliottTriangle: 'p0,a,b,c,d,e', ElliottDoubleCombo: 'p0,w,x,y', Path: 'point,point,point,point', TrendLine: 'start,end', Text: 'point', HorizontalLine: 'point', HorizontalRay: 'point', Rectangle: 'from,to', LongPosition: 'entry,target,stop', ShortPosition: 'entry,target,stop' }, YAZI = ['Text', 'HorizontalLine', 'HorizontalRay'], gorulen = new Set();
  for (const coin of ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE']) {
    const { candles, live } = await fixtureProvider.candles(`${coin}-USDT-SWAP`, '1H', 400), ctx = makeContext({ candles, live, tf: '1H', symbol: coin }), mum = live ? [...candles, live] : candles;
    for (const K of katmanlarOf(runDetectors(ctx), { mum, atr: ctx.atrNow })) { assert.ok(cizilen({ coin, tf: '1H', mum: [[mum.at(-1).time]] }, [K]).length, `${K.ad} metne girer`); for (const x of cizimler({ coin, tf: '1H', mum: [[mum.at(-1).time]] }, [K])) {
      gorulen.add(x.tool); assert.equal(x.anchors.map((q) => q.role).join(), ROL[x.tool], x.tool); assert.ok(!x.text || YAZI.includes(x.tool));
      for (const q of x.anchors) assert.ok(Number.isInteger(q.time) && q.time > 1e11 && Number.isFinite(q.price), `${K.ad} ${x.tool}`);
    } }
  }
  assert.ok(gorulen.size >= 4 && [...gorulen].some((x) => x.startsWith('Elliott')), [...gorulen].join());
});
