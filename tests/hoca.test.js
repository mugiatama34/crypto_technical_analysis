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
  assert.equal(madde(b, 'c').ok, null); assert.ok(madde(b, 'c').bekler && madde(b, 'yavas').bekler); assert.ok(!madde(y, 'yavas').bekler); assert.equal(y.of, 5); assert.deepEqual(y.madde.map((x) => x.id), Object.keys(HOCA_AD)); assert.equal(y.n, y.madde.filter((x) => x.ok).length);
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

test('Fi kuralı: log ölçek ve −0,236; varsayılan (bot) değişmez', async () => {
  const { fibClusterOf, FIB_DEFAULTS } = await import('../src/detectors/fibonacci.js'), { FI_KURAL } = await import('../src/scan/setups.js'), { FIB_ALERT_DEFAULTS } = await import('../bot/fibalert.js');
  assert.equal(FIB_DEFAULTS.log, false); assert.equal(FIB_DEFAULTS.tp2Ext, 0.272); assert.equal(FIB_ALERT_DEFAULTS.fib, undefined);
  const p = [100, 150, 128, 141].map((price) => ({ price })), o = { ...FIB_DEFAULTS, clusterRetr: [0.618], clusterExt: [1.272], clusterTolAtr: 2, ...FI_KURAL.fib }, k = fibClusterOf(p, 4, o), L = Math.log(1.5);
  const yakin = (a, b) => assert.ok(Math.abs(a / b - 1) < 1e-6, `${a} ${b}`);
  yakin(k.lr, 150 * Math.exp(-0.618 * L)); yakin(k.le, 141 * (128 / 150) ** 1.272); yakin(k.tp2, 150 * Math.exp(0.236 * L)); yakin(k.stop, 150 * Math.exp(-0.886 * L) - 0.8); assert.equal(k.tp1, 150); assert.equal(k.invalid, 100);
  assert.equal(fibClusterOf([{ price: 0 }, ...p.slice(1)], 3, o), null);
  assert.equal(fibClusterOf(p, 4, { ...o, log: false, tp2Ext: undefined }).tp2, 150 + 0.272 * 50);
});
test('hocanın ABC seviyeleri: 1,272 giriş, 0,886 stop, −0,236 hedef; 1,618 geçilirse yok', async () => {
  const { hocaSeviyeleri, abcBozuldu } = await import('../src/detectors/elliott.js'), P = (price) => ({ price }), z = hocaSeviyeleri([P(150), P(128), P(141), P(117)], P(100), 4), L = Math.log(1.5);
  assert.ok(Math.abs(z.entry - 141 * (128 / 150) ** 1.272) < 1e-9); assert.ok(Math.abs(z.stop - (150 * Math.exp(-0.886 * L) - 0.8)) < 1e-9); assert.equal(z.tp1, 150); assert.ok(Math.abs(z.tp2 - 150 * Math.exp(0.236 * L)) < 1e-9); assert.match(z.note, /aynı yerdeler/);
  assert.equal(hocaSeviyeleri([P(150), P(128), P(141), P(105)], P(100), 3), null); assert.equal(hocaSeviyeleri([P(150), P(128), P(141), P(117)], null, 3), null);
  assert.equal(abcBozuldu([P(150), P(128), P(141), P(117)], P(100)), false); assert.equal(abcBozuldu([P(150), P(128), P(141), P(105)], P(100)), true); assert.equal(abcBozuldu([P(150), P(128), P(141), P(117)], P(100), [{ high: 118, low: 99 }]), true); assert.equal(abcBozuldu([P(150), P(128), P(141), P(105)], P(160)), false);
});
test('kurulum: hoca kontrolü eklenir, çizim seviyeleri girişle aynı yerde; bildirim ve kayıt satırı', async () => {
  const { kurulumlarOf } = await import('../src/scan/setups.js'), { katmanlarOf, kurulumSinyali } = await import('../src/ui/sahne/cizim.js'), { ozetle, hocaSatiri } = await import('../sunucu/cekirdek.mjs'), { grupla } = await import('../src/ui/sahne/bicim.js');
  let bulundu = null;
  for (let s0 = 1; s0 < 400 && !bulundu; s0++) { let s = s0 * 7919; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = []; let p = 100; for (let i = 0; i < 260; i++) { const o = p; p *= 1 + (r() - 0.5) * 0.04; m.push({ time: i * 3600e3, open: o, high: Math.max(o, p) * 1.003, low: Math.min(o, p) * 0.997, close: p, volume: 1 }); } bulundu = kurulumlarOf({ coin: 'X', instId: 'X-USDT-SWAP', tf: '1H', candles: m }).find((x) => !x.tur); }
  const k = bulundu; assert.ok(k); assert.equal(k.hoca.of, 6); assert.equal(k.sig.meta.log, true);
  const [K] = katmanlarOf([kurulumSinyali(k)], { mum: k.mum.map((m) => ({ time: m[0], open: m[1], high: m[2], low: m[3], close: m[4] })), atr: k.atr, hane: 4 }), ana = K.seviye.filter((x) => x.ana).map((x) => x.f);
  assert.equal(ana.length, 2); assert.ok(Math.abs((ana[0] + ana[1]) / 2 / k.sig.entry - 1) < 2e-3);
  const a = { key: k.key, coin: 'X', tf: '1H', stage: 'zone', price: k.fiyat, sig: k.sig }; assert.match(ozetle([a], 3, [k])[0].govde, /Hoca: \d /); assert.doesNotMatch(ozetle([a])[0].govde, /Hoca/);
  assert.deepEqual(Object.keys(hocaSatiri(k, 1).madde), [...Object.keys(HOCA_AD), 'rsi']);
  const g = (id, fiyat, hal) => ({ id, yon: 'long', giris: 100, stop: 90, h1: 120, fiyat, atr: 1, hoca: { hal } }); assert.deepEqual(grupla([g('a', 101, 'hizli'), g('b', 102, 'yavas')]).yakin.map((x) => x.id), ['b', 'a']);
});

test('takibe alınamayan kurulum bildirilmez, "Bugün"de sayılmaz; sonradan alınabilirse sayılır', async () => {
  const { bildirilecekler, bildirilenler } = await import('../sunucu/cekirdek.mjs'), t = { baslangic: 0, fibAlerts: { a: { at: 5, stages: ['new'] }, b: { at: 5, stages: ['new'] } } }, l = [{ key: 'a' }, { key: 'b' }];
  assert.deepEqual(bildirilecekler(l, [{ key: 'a' }], t).map((x) => x.key), ['a']); assert.deepEqual(bildirilenler(t, 10).map((x) => x.key), ['a']);
  bildirilecekler(l, l, t); assert.equal(bildirilenler(t, 10).length, 2);
});

test('canlı fiyat taramadan sonra bölgeye girince: süre belli olur, son bacak sonraki taramaya kalır', async () => {
  const { hocaCanli, hocaSay } = await import('../src/scan/hoca.js'), h = hocaKontrol(kur(3, 3, 116.5, 3, 112)), P = [0, 19, 22, 25].map((i) => ({ time: i * 3600e3, price: 1 }));
  const z = hocaCanli(h, P, 30 * 3600e3); assert.equal(z.hal, 'hizli'); assert.equal(madde(z, 'yavas').ok, false); assert.match(madde(z, 'c').metin, /sonraki taramada/); assert.equal(hocaCanli(h, P, 60 * 3600e3).hal, 'yavas');
  assert.equal(hocaSay(z).reduce((a, b) => a + b), 5); const y = hocaKontrol(kur(10, 8, 116.5, 8, 107.5)); assert.equal(hocaCanli(y, P, 60 * 3600e3), y);
});
test('Tara: hocanın ABC seviyeleri planın kendisidir (ekran ve not aynı sayı); bot sinyali değişmez', async () => {
  const { buildPlan } = await import('../bot/plan.js'), { detect } = await import('../src/detectors/elliott.js'), { makeContext } = await import('../src/scan/context.js');
  let s = 11, n = 0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let q = 0; q < 150; q++) {
    const m = []; let p = 100; for (let i = 0; i < 260; i++) { const o = p; p *= 1 + (r() - 0.5) * 0.02; m.push({ time: i * 3600e3, open: o, high: Math.max(o, p) * 1.002, low: Math.min(o, p) * 0.998, close: p, volume: 1 }); }
    const L = (e) => detect(makeContext({ candles: m, tf: '1H', opts: { elliott: { patterns: ['zigzag', 'flat'], wave3: false, minScore: 50, ...e } } }));
    assert.ok(L({}).every((x) => !x.meta.hocaPlan));
    for (const x of L({ hocaSeviye: true, dropBroken: true }).filter((y) => y.meta.hocaPlan)) { const c = makeContext({ candles: m, tf: '1H' }), pl = buildPlan({ coin: 'X', tf: '1H', price: c.price, atr: c.atrNow, score: 50, direction: x.direction, best: { zone: x.zone, score: 50, groups: ['elliott'], direction: x.direction, signals: [{ detector: 'elliott', ...x }] } }, { minScore: 0, minRR: 0, minRR1: 0, maxDistAtr: 99, maxRiskPct: 99, fibPlan: true }); if (pl.ok) { n++; assert.ok(Math.abs(pl.entry / x.entry - 1) < 1e-5 && Math.abs(pl.stop / x.stop - 1) < 1e-5 && Math.abs(pl.tp2 / x.meta.target2 - 1) < 1e-5); } }
  }
  assert.ok(n > 5, `plan sayısı ${n}`);
});
test('−0,236 ilk bacaktan (P1→A) ölçülür (Ders 1); girişten uzaksa yeri yazılır, ✓ sayılmaz', async () => {
  const { ilkBacak236, hocaKontrol } = await import('../src/scan/hoca.js'), e = Math.exp; assert.ok(Math.abs(Math.log(ilkBacak236({ price: e(1) }, { price: e(0.5) })) - 0.382) < 1e-9); assert.ok(Math.abs(Math.log(ilkBacak236({ price: e(-1) }, { price: e(-0.5) })) + 0.382) < 1e-9);
  const yol = [[0, 100], [30, 130], [45, 120], [60, 127], [75, 113]], mum = []; for (let j = 1; j < yol.length; j++) for (let i = yol[j - 1][0]; i < yol[j][0]; i++) { const p = yol[j - 1][1] + ((yol[j][1] - yol[j - 1][1]) * (i - yol[j - 1][0])) / (yol[j][0] - yol[j - 1][0]); mum.push({ time: i * 36e5, open: p, high: p + 0.1, low: p - 0.1, close: p, volume: 1 }); }
  const m = hocaKontrol({ mum, pts: [[0, 100], [30, 130], [45, 120], [60, 127]].map(([i, price]) => ({ i, price })), giris: 110.5, atr: 1 }).madde.find((x) => x.id === 'destek'); assert.match(m.metin, /İlk bacağın −0,236'sı 118, girişle aynı yerde değil\./);
});
