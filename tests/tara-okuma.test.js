// Yeni Tara listesi: yapı okuması, coin başına tek sıra, gruplar ve cetvel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { yapiOku, X_ORAN, EN_AZ_UYAN } from '../src/scan/yapi.js';
import { oku, coinler, coinSirasi, baglam, eki, durumu, nedeni, cetvelYeri } from '../src/ui/sahne/okuma.js';
import { grafik } from '../src/ui/sahne/grafik.js';
import { runScan } from '../src/scan/scanner.js';
import { fixtureProvider } from '../src/data/fixture.js';
import { effectiveDetectors, UI_DEFAULTS } from '../src/ui/settings.js';

const e = effectiveDetectors({ ...UI_DEFAULTS, preset: 'all' }), tara = (ids) => runScan({ timeframes: ['1H', '4H'], topN: 12, detectors: ids, detectorOpts: e.detectorOpts }, { provider: fixtureProvider });
const S = (x) => ({ coin: 'BTC', tf: '4H', direction: 'long', price: 100, atr: 1, score: 50, clusters: [], best: { signals: [{ group: 'a' }] }, ...x });

test('yapı: gerçek satırlarda seviyeler doğru tarafta, üst grup şartı tutuyor', async () => {
  const r = (await tara(e.ids)).rows.filter((x) => x.best && x.direction !== 'neutral'); const say = {};
  for (const x of r) { const y = yapiOku(x), d = x.direction === 'long' ? 1 : -1; if (!y) continue; say[y.tur] = (say[y.tur] || 0) + 1;
    assert.ok(d * (y.giris - y.stop) > 0, `${x.coin} ${x.tf} ${y.tur}`); if (y.h1 != null) assert.ok(d * (y.h1 - y.giris) > 0); assert.ok(y.nokta.every((q) => q.t > 0 && q.f > 0));
    if (y.tur === 'uc') { assert.equal(y.guclu, false); assert.ok(y.geri > 0 && y.geri < 1); assert.ok(d * (y.bolge[0] - y.bolge[1]) > 0 && d * (y.bolge[1] - y.stop) > 0); }
    if (y.tur === 'dalga3' && y.guclu) assert.ok(y.say[0] >= EN_AZ_UYAN && y.say[0] > y.say[1]); }
  assert.ok(say.uc > 0 && say.dalga3 > 0, JSON.stringify(say)); assert.deepEqual(X_ORAN, [0.786, 0.886]);
});
test('yapı: Elliott içermeyen aramada da aynı okunur, satıra dokunulmaz', async () => {
  const ids = e.ids.filter((x) => x !== 'elliott'), b = (await tara(ids)).rows.filter((x) => x.best && x.direction !== 'neutral'); let n = 0;
  for (const x of b) { const once = x.signals.length; if (yapiOku(x, { detectorOpts: e.detectorOpts, calisti: false })) n++; assert.equal(x.signals.length, once); assert.equal(yapiOku(x), null); }
  assert.ok(n > 0);
});
test('okuma: kart yapıdan, yapı plandan önce gelir; durum metni tek', async () => {
  const plan = { entry: 99, stop: 97, tp1: 103, tp2: 105, zone: [98.5, 99] }, yapi = { tur: 'uc', guclu: false, giris: 92, stop: 90, h1: null, bolge: [92, 91], geri: 0.4 }, kart = { giris: 95, stop: 93, h1: 99, h2: 104, bolge: [94.8, 95.2] };
  assert.equal(oku(S(), { plan, yapi, kart }).giris, 95); const u = oku(S(), { plan, yapi }); assert.equal(u.giris, 92); assert.equal(u.ust, false); assert.equal(u.yer, 'uzak'); assert.equal(durumu(u), '%8,7');
  const p = oku(S(), { plan }); assert.equal(p.giris, 99); const y = oku(S(), { planYok: 'stop uzak' }); assert.ok(y.bos); assert.equal(nedeni(y), 'Plan yok: stop uzak'); assert.equal(durumu(y), 'plan yok');
  assert.equal(durumu(oku(S(), { yapi, fiyat: 91.5 })), 'bölgede'); assert.equal(durumu(oku(S(), { yapi, fiyat: 90.4 })), 'geçti'); assert.equal(durumu(oku(S(), { yapi, fiyat: 89 })), 'bitti');
  const k = oku(S({ direction: 'short' }), { yapi: { ...yapi, giris: 108, stop: 110, bolge: [108, 109] } }); assert.equal(k.yer, 'uzak'); assert.ok(cetvelYeri(k).sag && cetvelYeri(k).k > 0.8 && cetvelYeri(k).k <= 1); const g = cetvelYeri(oku(S(), { yapi, fiyat: 90.4 })); assert.ok(!g.sag && Math.abs(g.k - 0.2) < 1e-6);
});
test('liste: coin başına tek sıra; yakın önce, biten ve plansız sonda; karşı yön yazılır', () => {
  const g = { tur: 'dalga3', guclu: true, say: [2, 0, 3], giris: 95, stop: 91, h1: 110, bolge: [94, 95] }, uc = { tur: 'uc', giris: 98, stop: 90, h1: null, bolge: [98, 97] };
  const l = [oku(S({ coin: 'A' }), { yapi: g }), oku(S({ coin: 'A', tf: '1H', direction: 'short', score: 90 }), { planYok: 'x' }), oku(S({ coin: 'B' }), { yapi: { ...g, giris: 99.5, stop: 96, bolge: [99, 99.6] } }), oku(S({ coin: 'C' }), { yapi: g, fiyat: 80 }), oku(S({ coin: 'D' }), { planYok: 'x' }), oku(S({ coin: 'E' }), { yapi: uc })];
  const { ust, alt } = coinler(l); assert.deepEqual(ust.map((c) => c.coin), ['B', 'A']); assert.deepEqual(alt.map((c) => c.coin), ['E', 'C', 'D']);
  assert.equal(oku(S(), { yapi: { ...g, stop: 80 } }).ust, false);
  assert.equal(coinSirasi('A', l.filter((o) => o.coin === 'A'), '1H').o.tf, '1H');
  const z = oku(S({ price: 108 }), { yapi: g }); assert.ok(!z.ust && z.kacti && /uzaklaştı/.test(nedeni(z)));
  const ku = oku(S({ direction: 'short' }), { kart: { yon: 'long', giris: 99.8, stop: 99.5, h1: 104, bolge: [99.7, 99.9] }, say: [2, 1, 2] }); assert.equal(ku.yon, 'long'); assert.ok(ku.ust && ku.tersPuan && ku.dar); assert.equal(nedeni(ku), 'Kurulum kartı var · 2/5 uyuyor, 1 uymuyor · dar stop');
  assert.deepEqual(ust[1].karsi, ['1H']); assert.equal(ust[1].hepsi.length, 2);
});
test('bağlam cümlesi: coin sayılır, satır değil; ekler', () => {
  const o = (coin, yon, puan) => ({ coin, yon, puan }); const l = [...'ABCD'].flatMap((c) => [o(c, 'long', 70), o(c, 'short', 61)]).concat(o('E', 'short', 65), o('F', 'long', 40));
  assert.deepEqual(baglam(l), { n: 5, long: 4, short: 1, tek: true }); assert.equal(baglam(l.slice(0, 4)), null);
  assert.deepEqual([30, 4, 1, 10, 20, 26, 0, 40, 100].map(eki), ["'u", "'ü", "'i", "'u", "'si", "'sı", "'ı", "'ı", "'ü"]);
});
test('grafik: dar stopta stop yazısı girişin kendi yanında kalır (long altta, short üstte)', () => {
  const mum = Array.from({ length: 40 }, (_, i) => [i * 36e5, 100, 104, 98, 101]);
  for (const [yon, stop, h1] of [['long', 99.9, 104], ['short', 100.1, 98]]) { const s = grafik({ coin: 'X', tf: '1H', yon, giris: 100, stop, h1, bolge: [99.9, 100.1], mum, hane: 1 }, { w: 390, h: 280, n: 40 }), y = (f) => +s.match(new RegExp(`y="([\\d.]+)" text-anchor="end"[^>]*>${f}<`))[1]; assert.ok(yon === 'long' ? y(stop === 99.9 ? '99,9' : '') > y('100,0') : y('100,1') < y('100,0'), yon); }
});
test('grafik: seviye yazıları her stop genişliğinde çerçevede ve ayrı', () => {
  for (const yon of ['long', 'short']) for (const pay of [0.02, 0.1, 0.3, 0.6, 1, 2, 4]) for (const h of [280, 296, 400]) for (const taban of [100, 96, 104]) {
    const d = yon === 'long' ? 1 : -1, mum = Array.from({ length: 40 }, (_, i) => [i * 36e5, 100, 104, 96, 101]), k = { coin: 'X', tf: '4H', yon, giris: taban, stop: taban - d * pay, h1: taban + d * 3, h2: taban + d * 5, bolge: [taban - 0.1, taban + 0.1], mum, hane: 2 };
    const y = [...grafik(k, { w: 390, h, n: 40 }).matchAll(/<text class="k[^"]*" x="[\d.]+" y="([\d.-]+)" text-anchor="end"/g)].map((m) => +m[1] - 5).sort((a, b) => a - b);
    assert.equal(y.length, 4); assert.ok(y[0] >= 11.9 && y.at(-1) <= h - 20, `${yon} ${pay} ${h} ${taban}: ${y}`); assert.ok(y.every((v, i) => !i || v - y[i - 1] >= 14), `${yon} ${pay} ${h} ${taban}: ${y}`);
  }
});
