import test from 'node:test';
import assert from 'node:assert/strict';
import { tersKanal, yolda, gidisGelis } from '../src/scan/kanal.js';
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

test('Kanal çizimi: büyük kanal ve düzeltmenin kanalı; kayıtla saklanmaz, OpenMarket metnine bütün çizgileriyle girer', async () => {
  const { kanalKatmani, saklanacak } = await import('../src/ui/sahne/cizim.js'), { cizimler } = await import('../src/ui/sahne/omarket.js');
  const c = seri(), H = 3600e3, simdi = 122 * H, P = (i, price) => ({ time: i * H, price });
  const pts = [P(0, 90), P(20, 98.2), P(40, 85.8), P(60, 94.2)];   // tepe 20, dip 40, tepe 60; sonraki dönüşler kanalı doğrular
  const K = kanalKatmani({ mum: c, yon: 'long', tf: '1H', hane: 2, pts, simdi });
  assert.equal(K.ad, 'Kanallar'); assert.deepEqual(K.cizgi.map((x) => x.tur), ['ana', 'ana', 'kesik', 'ic', 'ic']); assert.ok(K.cizgi.every((x) => x.p[1].t === 120 * H));
  assert.match(K.metin[0], /^Büyük kanal alçalıyor: üst çizgisi/); assert.deepEqual(saklanacak([K]), []);
  assert.equal(cizimler({ coin: 'X', tf: '1H', mum: [[120 * H]] }, [K]).filter((x) => x.tool === 'TrendLine').length, 5);
  assert.equal(kanalKatmani({ mum: c, yon: 'long', tf: '1H', pts: null, simdi }).ad, 'Kanal');
  assert.equal(kanalKatmani({ mum: c, yon: 'short', tf: '1H', pts: null, simdi }), null);
  // Fiyat küçük kanaldan çıktıysa küçük kanal çizilmez
  assert.equal(kanalKatmani({ mum: c, yon: 'short', tf: '1H', pts: [P(80, 60), P(100, 70), P(105, 68), P(112, 69)], simdi }), null);
  // Açık mum kanalı bozmaz, yalnız çizgiler ona uzar
  const acik = [...c, { ...c.at(-1), time: 121 * H, close: c.at(-1).close - 1 }];
  assert.equal(kanalKatmani({ mum: acik, yon: 'long', tf: '1H', pts: null, simdi: 121.5 * H }).cizgi[0].p[1].t, 121 * H);
  // Canlı fiyat kanaldan çıktıysa kanal çizilmez
  assert.equal(kanalKatmani({ mum: [...c, { ...c.at(-1), time: 121 * H, close: 120, high: 120 }], yon: 'long', tf: '1H', pts: null, simdi: 121.5 * H }), null);
});
test('Kanal kurulumun sebebi gibi görünmez: paylaşım adı asıl kurulum, OpenMarket metni açıklar, fiyatın yeri söylenir', async () => {
  const { kanalKatmani, kanalYeri } = await import('../src/ui/sahne/cizim.js'), { cizimler, cizMetni } = await import('../src/ui/sahne/omarket.js'), { kurulumAdi } = await import('../src/ui/sahne/kart.js');
  const c = seri(), K = kanalKatmani({ mum: c, yon: 'long', tf: '1H', hane: 2, simdi: 122 * 3600e3 }), [, ust, alt] = K.sinir[0], v = { coin: 'X', tf: '1H', mum: [[120 * 3600e3]] };
  assert.equal(kurulumAdi({ tip: 't' }, [K, { ad: 'Fib kesişimi', grup: 'fib' }]), 'Fib kesişimi'); assert.equal(kurulumAdi({ tip: 's' }, [K]), '');
  const l = cizimler(v, [K]).filter((x) => x.tool === 'TrendLine'); assert.deepEqual(l.map((x) => [x.text || '', x.style.lineStyle, x.style.lineWidth]), [['Büyük kanal', 'solid', 3], ['', 'solid', 3], ['', 'dashed', 2]]);
  assert.match(cizMetni(v, [K], 'Bybit'), /kanal çizgileri yalnız çizim, giriş sebebi değil/);
  assert.equal(kanalYeri(K, (ust + alt) / 2), 'Fiyat şu an kanalın içinde.'); assert.equal(kanalYeri(K, alt - 1), 'Fiyat şu an büyük kanalın alt çizgisinin altında.');
  assert.equal(kanalYeri({ sinir: [['büyük', 10, 5], ['küçük', 8, 7]] }, 9), 'Fiyat şu an küçük kanalın üst çizgisinin üstünde.');
  assert.equal(kanalYeri({ sinir: [['büyük', 10, 5], ['küçük', 8, 7]] }, 11), 'Fiyat şu an iki kanalın da üstünde.');
});
test('Kanal yalnız belirginse çizilir: üç noktadan geçen ama sonradan doğrulanmamış çizgi kanal değildir', async () => {
  const { kanalKatmani } = await import('../src/ui/sahne/cizim.js'), H = 3600e3, c = seri(), P = (i, price) => ({ time: i * H, price });
  const ust = (i) => 100.2 - 0.1 * i, alt = (i) => 89.8 - 0.1 * i, say = (o) => gidisGelis({ mum: c, atr: atr(c), ust, alt, ...o });
  assert.ok(say({}) >= 5); assert.ok(say({ bas: 90 }) < 4); assert.equal(say({ alt: (i) => alt(i) - 5 }), 1);   // alt çizgiye hiç gelinmediyse yalnız üst sayılır
  // Son itkiden beri tek gidiş geliş: üç nokta var, dördüncü dönüş yok
  const K = kanalKatmani({ mum: c, yon: 'short', tf: '1H', hane: 2, pts: [P(60, 94.2), P(80, 81.8), P(100, 90.2), P(110, 84)], simdi: 122 * H });
  assert.equal(K, null);
});
