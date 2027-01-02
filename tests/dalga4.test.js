// 4. dalga: kart türü (tur 'd4') ve Fib kartındaki "bu itki 3. dalga olabilir" notu. DOGE kesiti gerçek veridir (Bybit, 31.12.2026 – 01.01.2027).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { d4Sinyali, d4Yolu, d4Adaylari, d4Madde, d4Canli, ucuncuMu, oncekiUc, D4 } from '../src/scan/dalga4.js';
import { W4, wave4Plan } from '../src/ew/wave4.js';
import { kurulumlarOf, kurulumlarAlt, kurulumSirala, uzakStoplar, FI_KURAL } from '../src/scan/setups.js';
import { ayniItki } from '../src/scan/icice.js';
import { sureKart, sureKaydi, sureEkle } from '../src/scan/sure.js';
import { fibAlerts } from '../bot/fibalert.js';
import { bildirilecekler, hocaSatiri } from '../sunucu/cekirdek.mjs';
import { grupla, uyarilar, turAdi } from '../src/ui/sahne/bicim.js';
import { katmanOf, kurulumSinyali } from '../src/ui/sahne/cizim.js';
import { d4Bolum, d4Katmani } from '../src/ui/sahne/dalga4.js';
import { rsiGorunumu } from '../src/ui/sahne/rsi.js';
import { kurulumAdi, otekiAd } from '../src/ui/sahne/kart.js';
import { makeContext } from '../src/scan/context.js';
import { cizimler } from '../src/ui/sahne/omarket.js';
import { grafik } from '../src/ui/sahne/grafik.js';
import { sureBlok, kartSuresi } from '../src/ui/sahne/sure.js';
import { hocaSay } from '../src/scan/hoca.js';
import { mergeDocs } from '../src/sync/cloud.js';
import { belgeBirlestir } from '../sunucu/cekirdek.mjs';

const H = 36e5, M15 = 9e5, MS = { '15m': M15, '1H': H };
const ham = JSON.parse(readFileSync(new URL('./fixtures/doge-dalga4.json', import.meta.url))), DOGE = Object.fromEntries(['15m', '1H'].map((tf) => [tf, ham[tf].map(([time, open, high, low, close]) => ({ time, open, high, low, close, volume: 1 }))]));
/** T anında bilinen mumlar: kapanmışlar ve 15m'den kurulan açık mum. */
const satir = (tf, T) => { const b = Math.floor(T / MS[tf]) * MS[tf], ic = DOGE['15m'].filter((m) => m.time >= b && m.time + M15 <= T); return { coin: 'DOGE', instId: 'DOGE-USDT-SWAP', tf, candles: DOGE[tf].filter((m) => m.time + MS[tf] <= T), live: ic.length ? { time: b, open: ic[0].open, high: Math.max(...ic.map((m) => m.high)), low: Math.min(...ic.map((m) => m.low)), close: ic.at(-1).close, volume: 1 } : null }; };
const z = (s) => Date.parse(`${s}+01:00`), d4 = (tf, T) => kurulumlarOf(satir(tf, T)).find((k) => k.tur === 'd4'), altli = (T) => kurulumlarOf(satir('1H', T), FI_KURAL, { '15m': DOGE['15m'].filter((m) => m.time + M15 <= T) });

// 0 = 100, 1 = 106, 2 = 102, 3 = 122; 2→3 20 mum
const P = [{ i: 0, price: 100 }, { i: 6, price: 106 }, { i: 10, price: 102 }, { i: 30, price: 122, at: 32 }], ters = (l) => l.map((p) => ({ ...p, price: 1e4 / p.price })), yerine = (j, price) => P.map((p, i) => (i === j ? { ...p, price } : p));
const duz = (n, p = 120, son = {}) => Array.from({ length: n }, (_, i) => ({ time: i * H, open: p, high: p + 0.5, low: p - 0.5, close: p, volume: 1, ...(son[i] || {}) }));

test('şekil: seviyeler kilitli kuralla aynı; iki yön; 2, 3, boy ve 1\'in alanı', () => {
  const s = d4Sinyali(P, 1), k = wave4Plan(P, 1); assert.deepEqual([s.d, s.giris, s.stop, s.h2, s.h1, s.w3], [1, k.entry, k.stop, k.tp1, 122, 20]); assert.ok(s.giris > s.yari && s.yari > s.stop && s.stop > 106);
  const t = d4Sinyali(ters(P), 0.8); assert.equal(t.d, -1); assert.ok(t.giris < t.yari && t.yari < t.stop && t.h2 < t.h1); assert.ok(Math.abs(t.giris * s.giris / 1e4 - 1) < 1e-6);
  for (const x of [yerine(2, 99.9), yerine(3, 105.9), yerine(3, 110), yerine(1, 112)]) for (const y of [x, ters(x)]) assert.equal(d4Sinyali(y, 1), null);   // 2, 0'ı geçti · 3, 1'i geçmedi · 3 kısa · giriş 1'in alanında
  assert.deepEqual([W4.k2MaxBars, W4.minStopPct], [20, 1]);                // kilitli kural değişmedi
});
test('bekleme: 3 × (2→3), en çok 200 mum; stop, uzayan 3 ve onaydan önceki değme bitirir', () => {
  const s = d4Sinyali(P, 1), y = (n, son, p = P[3], q = s) => d4Yolu(duz(n, 120, son), p, q); // onay 32. mumda, son bekleme mumu 32 + 60
  assert.deepEqual(y(32 + 60), { deg: null }); assert.equal(y(32 + 61), null); assert.deepEqual(y(100, { 92: { low: s.giris } }), { deg: 92 }); assert.equal(y(100, { 93: { low: s.giris } }), null);
  const uzun = { ...s, w3: 90 }; assert.deepEqual(y(32 + 200, {}, P[3], uzun), { deg: null }); assert.equal(y(32 + 201, {}, P[3], uzun), null); assert.equal(D4.enCokBekleme, 200);
  assert.equal(y(60, { 40: { low: s.stop } }), null); assert.equal(y(60, { 40: { high: 122.01 } }), null); assert.deepEqual(y(60, { 40: { high: 122 } }), { deg: null }); assert.equal(y(60, { 32: { low: s.giris } }), null); assert.deepEqual(y(60, { 33: { low: s.giris } }), { deg: 33 });
});
test('aday: 3\'ten sonraki iç dönüşler sayımı düşürmez; değip uzaklaşan ve uzak olan gelmez; aynı 2→3 bir kez', () => {
  const ek = [{ i: 40, price: 117, at: 42 }, { i: 48, price: 120.5, at: 50 }], ver = (fiyat, mum = duz(60), o = {}) => d4Adaylari(() => ({ pivots: [...P, ...ek] }), [2, 3], { mum, atrler: new Array(60).fill(1), atr: 1, fiyat, uzak: 8, ...o });
  const l = ver(120); assert.equal(l.length, 1); assert.deepEqual(l[0].pts.map((p) => p.price), [100, 106, 102, 122]);
  assert.equal(ver(120, duz(60), { uzak: 4 }).length, 0); const deg = duz(60, 120, { 55: { low: l[0].giris } }); assert.equal(ver(120, deg).length, 0); assert.equal(ver(l[0].giris + 0.9, deg).length, 1); assert.equal(ver(l[0].giris - 1, deg).length, 1);
  assert.equal(d4Adaylari(() => ({ pivots: P.map(({ at, ...p }) => p) }), [2], { mum: duz(60), atrler: new Array(60).fill(1), atr: 1, fiyat: 120, uzak: 8 }).length, 0);   // onaysız 3
});
test('hoca maddeleri: yavaş, hızlı, bekliyor; canlı fiyat girişe gelince süre belli olur', () => {
  const s = { ...d4Sinyali(P, 1), pts: P, k: 2 }, m = (n, deg) => d4Madde({ ...s, deg }, { mum: duz(n), atr: 1 }), y = (x) => x.madde.find((q) => q.id === 'yavas');
  assert.deepEqual([m(45, null).hal, y(m(45, null)).ok, y(m(45, null)).bekler], ['bekle', null, true]); assert.equal(m(51, null).hal, 'yavas'); assert.deepEqual([m(60, 49).hal, y(m(60, 49)).ok], ['hizli', false]); assert.deepEqual([m(60, 50).hal, y(m(60, 50)).ok], ['yavas', true]);
  assert.deepEqual(m(45, null).madde.filter((q) => q.sart).map((q) => q.id), ['ikinci', 'oran', 'alan']); assert.match(m(45, null).madde.find((q) => q.id === 'oran').metin, /3,07 katı; en az 1,618 aranır\.$/);
  const i2 = (x) => x.madde.find((q) => q.id === 'ikinci'); assert.equal(i2(m(45, null)).metin, '1. dalganın %66 kadarını geri aldı, 4 saat sürdü. Şimdiki düzeltme şu ana kadar 14 saat.'); assert.match(i2(m(60, 49)).metin, /girişe kadar 19 saat sürdü\.$/); assert.ok(i2(m(45, null)).bilgi && i2(m(45, null)).ok === null);   // damgasız, sayıma girmez
  const say = (cls) => d4Madde({ ...s, deg: null }, { mum: duz(45), atr: 1, say: () => cls && { cls, tf: '15m', pivots: [1, 2, 3] } }); assert.deepEqual(['five_ok', 'three', 'five_bad', 'one', null].map((c) => say(c).madde.find((q) => q.id === 'itki').ok), [true, false, false, null, null]); assert.equal(say('five_ok').ic.length, 1); assert.match(say('three').madde.find((q) => q.id === 'itki').metin, /3 parça \(15m grafikte\): itki olmayabilir\./);
  const k = { yon: 'long', giris: s.giris, pts: P.map((p) => ({ time: p.i * H, price: p.price })), hoca: { ...m(45, null), n: 0 } }; assert.equal(d4Canli(k, s.giris + 0.1, 45 * H), k.hoca);
  assert.deepEqual([d4Canli(k, s.giris, 49 * H).hal, d4Canli(k, s.giris - 0.1, 50 * H).hal, d4Canli(k, s.giris, 50 * H).n], ['hizli', 'yavas', 1]); assert.match(d4Canli(k, s.giris, 49 * H).madde.find((q) => q.id === 'ikinci').metin, /%66 .*4 saat.*girişe kadar 19 saat/);
});

test('DOGE: 4. dalga kartı girişe değmeden çıkar, 12:00 ve 14:30\'da da vardır; seviyeler zamanla oynamaz', () => {
  const ilk = d4('15m', z('2027-01-01T11:00')); assert.ok(ilk); assert.deepEqual([ilk.yon, ilk.degme, ilk.hoca.hal, ilk.puan], ['short', null, 'yavas', 0]); assert.deepEqual(ilk.pts.map((p) => p.price), [0.04832, 0.04768, 0.04818, 0.04573]);
  assert.ok(Math.abs(ilk.giris - 0.04665) < 1e-5 && Math.abs(ilk.stop - 0.04698) < 1e-5 && ilk.h1 === 0.04573 && Math.abs(ilk.h2 - 0.04517) < 1e-5 && ilk.rr1 > 1.7);
  for (const t of ['12:00', '12:30', '14:30', '14:45']) { const k = d4('15m', z(`2027-01-01T${t}`)); assert.equal(k?.key, ilk.key, t); assert.equal(k.degme.t, z('2027-01-01T11:15')); }
  // Geleceğe bakmaz: 3 onaylanmadan kart yoktur; aynı kartın giriş ve stopu sonraki mumlarla değişmez
  const gor = new Map(); for (let T = z('2026-12-31T20:00'); T <= z('2027-01-01T18:30'); T += M15) for (const k of kurulumlarOf(satir('15m', T)).filter((x) => x.tur === 'd4')) { const e = gor.get(k.key); if (e) assert.deepEqual([k.giris, k.stop, k.h1, k.h2], e); else { assert.ok(T > k.pts[3].time + M15); gor.set(k.key, [k.giris, k.stop, k.h1, k.h2]); } }
  assert.ok(gor.has(ilk.key));
});
test('DOGE: 1H Fib kartında "4. dalga da olabilir" notu ve kapalı çizim; alt dilim yoksa not yok; okuma bitince kalkar', () => {
  const T = z('2027-01-01T16:00'), k = altli(T).find((x) => !x.tur); assert.ok(k && k.yon === 'short'); assert.equal(k.d4.ic, '15m'); assert.equal(k.d4.nokta[3].price, k.pts[1].price); assert.deepEqual([k.d4.degdi, k.d4.uc], [true, 0.04685]);
  assert.equal(kurulumlarOf(satir('1H', T)).find((x) => !x.tur).d4, undefined);
  const v = { tip: 'k', yon: k.yon, fiyat: k.fiyat, hane: 5, mum: k.mum, ham: k }, h = d4Bolum(v); assert.match(h, /15m grafiğinde 1-2-3.*girip döndü, en uç 0,04685.*<dt>4\. dalga aralığı<\/dt><dd>0,04665 – 0,04694<.*<dt>1'in ucu, üstünde sayım bozulur<\/dt><dd>0,04768<.*<dt>3'ün ucu, altında 0,618 girişi beklenmez<\/dt><dd>0,04573<.*0,04698 geçilince.*sonradan belli/s);
  assert.match(h, /Ölçümde bu sayım dönüş yerini ayırt etmedi, 0,382'den giriş de kazandırmadı \(15m ölçülmedi\)\./); assert.doesNotMatch(h, /0 hareketin başı/);
  assert.match(d4Bolum({ ...v, fiyat: 0.0468 }), /şu an 4\. dalga aralığında/); assert.match(d4Bolum({ ...v, ham: { ...k, d4: { ...k.d4, degdi: false } } }), /henüz gelmedi/);
  for (const x of [{ ...v, fiyat: 0.0472 }, { ...v, fiyat: 0.0457 }, { ...v, tip: 't' }, { ...v, tip: 't', bekliyor: false }, { ...v, ham: {} }]) { assert.equal(d4Bolum(x), ''); assert.deepEqual(d4Katmani(x), []); }
  const [K] = d4Katmani(v); assert.equal(K.kume, 'cizim'); assert.deepEqual(K.nokta.map((q) => [q.ad, q.ust]), [['0', true], ['1', false], ['2', true], ['3', false]]); assert.ok(K.kutu[0].lo < K.kutu[0].hi && K.seviye[0].f < 0.04573); assert.ok(cizimler({ ...v, tf: '1H' }, [K]).some((c) => c.tool === 'Path'));
});

test('sızma yok: bildirim çıkmaz, hoca kaydı kendi türüyle ayrılır, kart listenin sonundadır', () => {
  const T = z('2027-01-01T12:00'), k = d4('15m', T), s = satir('15m', T), tarama = { fibAlerts: {} }; assert.ok(k.bolgede);
  const a = fibAlerts([s], tarama, T, { tfs: ['15m'], max: 1e9, fib: FI_KURAL.fib }); assert.ok(a.every((x) => x.key !== k.key)); assert.ok(bildirilecekler(a, [k], tarama).length === 0 && !tarama.fibAlerts[k.key]);
  const r = hocaSatiri(k, T); assert.deepEqual([r.tur, r.hal, r.yapi, 'flat' in r, 'yavasB' in r], ['d4', 'yavas', '4. dalga', false, false]); assert.equal(r.n, 1); assert.deepEqual(Object.keys(r.madde), ['yavas', 'oran', 'alan', 'itki']);
  const f = { ...k, id: 'f', tur: undefined, giris: k.fiyat * 1.03, stop: k.fiyat * 1.06, h1: k.fiyat * 0.9, hoca: { hal: 'yavas' }, degme: null, bolge: null }; const sira = (l) => { const g = grupla(l); return [...g.yakin, ...g.uzak, ...g.son].map((x) => x.id); }, D = { ...k, id: 'd' };
  assert.deepEqual(sira([D, f]), ['f', 'd']); assert.deepEqual(sira([{ ...D, id: 'd2', fiyat: k.fiyat * 0.9, h1: k.fiyat * 0.5 }, D, { ...f, id: 'e', tur: 'e' }, { ...f, id: 'x', tur: 'x', giris: k.fiyat * 1.02 }, { ...f, id: 'u', fiyat: k.fiyat * 0.93, h1: 0.01 }, f]), ['f', 'x', 'e', 'u', 'd', 'd2']);   // X, üçgen ve uzak kartlardan da sonra
  assert.equal(grupla([D, f]).yakin.length, 1); assert.deepEqual(['d4', 'x', 'e', undefined].map((tur) => turAdi({ tur })), ['4. dalga', 'X', 'Üçgen', '']); assert.equal(turAdi({ ham: { tur: 'd4' } }), '4. dalga');
  assert.ok(uzakStoplar(s).every((x) => x.key !== k.key));
});
test('aynı yapı iki dilimde tek kart; iç içe bağda itki 2→3\'tür; alt dilim mumlarını uzatmaz', async () => {
  const k = d4('15m', z('2027-01-01T12:00')), b = { ...k, key: 'DOGE|1H|short|d4|x', tf: '1H', uzak: k.uzak / 2, pts: [{ time: 1, price: 0.0484 }, ...k.pts.slice(1)] }, l = kurulumSirala([k, b]); assert.deepEqual(l.map((x) => [x.tf, x.es.map((e) => [e.tf, e.tur])]), [['1H', [['15m', 'd4']]]]);
  assert.equal(ayniItki({ tf: '1H', atr: k.atr * 2, pts: k.pts.slice(2) }, k), true); assert.equal(ayniItki({ tf: '1H', atr: k.atr * 2, pts: k.pts }, { ...k, tur: undefined, pts: k.pts.slice(2) }), false);
  const sayilar = async (liste) => { const n = []; await kurulumlarAlt({ tf: '1H' }, async (d, x) => { n.push(x); return [{ time: 0 }]; }, FI_KURAL, 1000, () => liste); return Math.min(...n); }, S = Date.now(), fib = { pts: [{ time: S - 50 * H }] }, eski = { tur: 'd4', pts: [500, 400, 300, 200].map((x) => ({ time: S - x * H })) };
  assert.ok(Math.abs(await sayilar([fib, eski]) - await sayilar([fib])) <= 1);   // gerçek saat: iki çağrı arasında mum değişebilir assert.ok(await sayilar([eski]) > 1200 && await sayilar([eski]) < 1230);
});
test('süre sayacı 3. dalgaya göre, RSI genel okumadan, çizim ve ad; dar stop uyarısı', () => {
  const T = z('2027-01-01T12:00'), k = d4('15m', T), s = sureKart(k); assert.deepEqual([s.p0, s.p1, s.uc, s.d], [k.pts[2].time, k.pts[3].time, 0.04573, -1]); assert.equal(sureKart({ tur: 'x', pts: k.pts }), null); assert.deepEqual(sureKaydi({ tur: 'd4', pts: k.pts }), s);
  const w = { tur: 'd4', status: 'waiting', expireHours: 24 }; assert.equal(sureEkle(w, k, k.pts[3].time + H).sure.p0, s.p0);
  const g = { tf: '15m', yon: 'short', atr: k.atr, mum: k.mum }, a = rsiGorunumu(g, k, null, T), b = rsiGorunumu(g, null, null, T); assert.deepEqual(a, b);
  const K = katmanOf(kurulumSinyali(k), { mum: k.mum.map(([time, , high, low]) => ({ time, high, low })), atr: k.atr, hane: 5 }); assert.deepEqual(K.nokta.map((q) => q.ad), ['0', '1', '2', '3', '4?']); assert.ok(K.seviye.some((q) => q.ad === '0,382' && q.ana && Math.abs(q.f / k.giris - 1) < 1e-5) && K.seviye.some((q) => q.ad === '−0,236'));
  assert.equal(kurulumAdi({ tip: 'k', tur: 'd4', hoca: k.hoca }), '4. dalga'); const u = uyarilar({ ...k, hane: 5 }).find((x) => x.id === 'dar'); assert.match(u.uzun, /%1'den yakın; masraf riskin büyük parçası.*Ölçüme %1'den dar stop alınmadı\.$/); assert.ok(Math.abs(k.giris - k.stop) / k.giris >= D4.enAzStop / 100);
});
test('not: içteki 1-2-3 itkinin başından başlamıyorsa (5 parçanın sonu olabilir) çıkmaz', () => {
  const T = z('2027-01-01T16:00'), s = satir('1H', T), k = altli(T).find((x) => !x.tur), ctx = makeContext({ candles: s.candles, live: s.live, tf: '1H' }), bak = (fark) => ucuncuMu({ ctx, ks: FI_KURAL.ks, tf: '1H', pts: [{ ...k.pts[0], price: k.d4.nokta[0].price + fark * ctx.atrNow }, k.pts[1]], alt: { '15m': DOGE['15m'].filter((m) => m.time + M15 <= T) } });
  assert.equal(bak(0.4)?.ic, '15m'); assert.equal(bak(0.6), null); assert.equal(bak(1.5), null);
});
test('aynı coindeki öteki kartın türü adında yazar', () => {
  const fib = { yon: 'short' }, d = { yon: 'short', tur: 'd4', hoca: { yapi: '4. dalga' } };
  assert.deepEqual([otekiAd(fib, d), otekiAd(d, fib), otekiAd(fib, fib), otekiAd(d, { ...d, yon: 'long' })], ['Short 4. dalga kartı', 'Short Fib kartı', 'Short kart', 'Long 4. dalga kartı']);
});

test('not: Hoca kontrolünün itki maddesiyle çelişmez', () => {
  const k = altli(z('2027-01-01T16:00')).find((x) => !x.tur), bak = (metin, d4 = k.d4) => d4Bolum({ tip: 'k', yon: k.yon, fiyat: k.fiyat, hane: 5, ham: { ...k, d4 }, hoca: { madde: [{ id: 'itki', metin }] } });
  assert.match(bak('İtkinin içi 3 parça (15m grafikte): bu hareket itki değil, düzeltme olabilir.'), /"3 parça" bu 1-2-3'tür/); assert.match(bak('İtkinin içi 3 parça.', { ...k.d4, ic: null }), /Bu itki 3\. dalga olabilir.*3\. dalgada 5 beklenir, bu sayım zayıf/s);
  assert.match(bak('İtkinin içi dümdüz (15m grafikte): en büyük geri çekilme %12, içi ayırt edilmiyor.'), /içini ayırt edemedi; 1-2-3 yalnız dönüş noktalarından/); assert.doesNotMatch(bak('İtkinin içi 5 parça sayılıyor.'), /Hoca kontrolü/);
});
test('0\'ın önünde daha uç dönüş: yalnız söylenir; 1\'in ucu aşılınca durulur, yakın uç aynı yer sayılır', () => {
  const on = [[108, 104], [105, 97], [104, 101], [103, 100.4]].map(([high, low]) => ({ high, low })), mum = (l) => [...l, ...duz(33, 120).slice(0, 33)].map((m, i) => ({ open: 103, close: 103, ...m, time: i * H })), pts = (n) => P.map((p) => ({ ...p, i: p.i + n, at: p.at && p.at + n }));
  const M = mum(on), p = pts(4), o = oncekiUc(M, p, M[4].time, 1); assert.deepEqual([o.price, o.time], [97, H]); assert.ok(Math.abs(o.oran - Math.log(122 / 102) / Math.log(106 / 97)) < 1e-9);
  assert.equal(oncekiUc(mum([{ high: 105, low: 90 }, { high: 106.1, low: 90 }, ...on.slice(2)]), p, M[4].time, 1), null);   // 90'dan sonra 1'in ucu aşılmış
  assert.equal(oncekiUc(mum([...on.slice(0, 1), { high: 104, low: 99.5 }, ...on.slice(2)]), p, M[4].time, 1), null); assert.ok(oncekiUc(mum([...on.slice(0, 1), { high: 104, low: 99.49 }, ...on.slice(2)]), p, M[4].time, 1));   // 0,5 ATR: aynı yer
  const T = mum(on).map((m) => ({ ...m, high: 1e4 / m.low, low: 1e4 / m.high })), t = oncekiUc(T, ters(p), T[4].time, 1); assert.ok(Math.abs(t.price - 1e4 / 97) < 1e-9 && Math.abs(t.oran - o.oran) < 1e-9);
  const s = { ...d4Sinyali(P, 1), pts: p, k: 2, deg: null }, h = d4Madde(s, { mum: M, atr: 1 }), q = h.madde.find((x) => x.id === 'oran'); assert.deepEqual([q.ok, q.tartismali, q.sart], [null, true, true]);
  assert.match(q.metin, /3,07 katı; en az 1,618 aranır\. 0 hareketin başı olmayabilir: önünde 97 var; oradan sayılırsa 3\. dalga 1\. dalganın 2,02 katı\.$/); assert.equal(hocaSay(h)[2], hocaSay(d4Madde(s, { mum: mum(on.map(() => ({ high: 103, low: 101 }))), atr: 1 }))[2] + 1);
  const k = altli(z('2027-01-01T16:00')).find((x) => !x.tur), n = { tip: 'k', yon: 'short', fiyat: k.fiyat, hane: 5, ham: { ...k, d4: { ...k.d4, once: { price: 0.0499, oran: 1.234 } } } }; assert.match(d4Bolum(n), /0 hareketin başı olmayabilir: önünde 0,04990 var; oradan sayılırsa 3\. dalga 1\. dalganın 1,23 katı\./); assert.ok(!k.d4.once);
  for (let T = z('2026-12-31T20:00'); T <= z('2027-01-01T18:30'); T += M15) for (const x of kurulumlarOf(satir('15m', T)).filter((y) => y.tur === 'd4' && y.pts[0].price === 0.04832)) assert.equal(x.hoca.madde.find((m) => m.id === 'oran').ok, true);   // DOGE 15m: önündeki 0,04836 aynı yer
});
test('ikinci sayım önce kartın kendi diliminde, sonra alt dilimde aranır', () => {
  const T = z('2027-01-01T16:00'), s = satir('15m', T), c = makeContext({ candles: s.candles, live: s.live, tf: '15m' }), k = d4('15m', z('2027-01-01T14:30')), bak = (pts, ks = FI_KURAL.ks) => ucuncuMu({ ctx: c, ks, tf: '15m', pts });
  const x = bak([k.pts[0], k.pts[3]]); assert.equal(x.ic, '15m'); assert.deepEqual(x.nokta.map((p) => p.price), k.pts.map((p) => p.price)); assert.equal(bak([k.pts[2], k.pts[3]]).ic, null);   // itkinin tamamı 0→3: içi · 2→3: önündeki dönüşlerle
  assert.ok(bak([{ ...k.pts[0], price: k.pts[0].price + 0.4 * c.atrNow }, k.pts[3]])); assert.equal(bak([{ ...k.pts[0], price: k.pts[0].price + 0.6 * c.atrNow }, k.pts[3]]), null);   // aynı 0 toleransı
});
test('takip: girişi bekleyen kayıtta not ve çizim görünür, mumlarla yürür; girilince, bitince ve eski kayıtta yok; birleştirmede kalır', () => {
  const k = altli(z('2027-01-01T16:00')).find((x) => !x.tur), w = { id: 'a', coin: 'DOGE', instId: 'DOGE-USDT-SWAP', tf: '1H', direction: 'short', entry: 1, stop: 2, tp1: 0.5, sentAt: 1, updatedAt: 5, d4: { ...k.d4, uc: 0.0466, degdi: false } }, v = { tip: 't', bekliyor: true, yon: 'short', fiyat: 0.0462, hane: 5, mum: k.mum, ham: w };
  assert.match(d4Bolum(v), /girip döndü, en uç 0,04685/); assert.equal(d4Katmani(v).length, 1); assert.match(d4Bolum({ ...v, mum: undefined }), /henüz gelmedi/);
  const son = k.mum.at(-1), ek = (h, l) => [...k.mum, [son[0] + H, son[4], h, l, son[4]]]; for (const x of [{ ...v, bekliyor: false }, { ...v, ham: { ...w, d4: undefined } }, { ...v, mum: ek(0.047, 0.046) }, { ...v, mum: ek(0.0465, 0.0457) }]) { assert.equal(d4Bolum(x), ''); assert.deepEqual(d4Katmani(x), []); }
  const e = { ...w, updatedAt: 1, d4: undefined }; for (const l of [mergeDocs({ items: [e] }, { items: [w] }).items, belgeBirlestir({ items: [w] }, { items: [e] }).items]) assert.deepEqual(l[0].d4, w.d4);
});
test('çizim: 0\'ın solunda 0→3 süresi kadar mum; bandın iki kenarı ad ve fiyatla; −0,236 hedef yazısından uzak', () => {
  const F = altli(z('2027-01-01T16:00')).find((x) => !x.tur), v = { ...F, tip: 'k', hane: 5, ham: F }, [N] = d4Katmani(v), k = d4('15m', z('2027-01-01T12:00')), K = katmanOf(kurulumSinyali(k), { mum: k.mum.map(([time, , high, low]) => ({ time, high, low })), atr: k.atr, hane: 5 });
  for (const [q, p] of [[N, F.d4.nokta], [K, k.pts]]) { assert.equal(p[0].time - q.bas, p[3].time - p[0].time); const s = Object.fromEntries(q.seviye.map((x) => [x.ad, x])); assert.ok(s['0,382'].fiyat && s['0,5'].fiyat && s['0,382'].alt && !s['0,5'].alt && s['−0,236'].sol); }
  const mum = DOGE['1H'].filter((m) => m.time <= z('2027-01-01T16:00')).map((m) => [m.time, m.open, m.high, m.low, m.close]), g = grafik({ ...v, mum }, { w: 390, h: 300, n: 66, kat: [N] }), yer = (ad) => { const m = new RegExp(`<text class="cad" x="([\\d.]+)" y="([\\d.]+)"[^>]*>${ad}`).exec(g); return m && [+m[1], +m[2]]; };
  const a = yer('0,5 · 0,04694'), b = yer('0,382 · 0,04665'), c = yer('−0,236 · 0,04517'); assert.ok(a && b && c && b[1] - a[1] >= 15); assert.ok(c[0] + 17 * 7.6 < 390 - 104 - 40, `${c}`);   // sağdaki Hedef 2 yazısından uzak
  const n = (g.match(/<g class="[ae]"><path/g) || []).length, i0 = mum.findLastIndex((m) => m[0] <= F.d4.nokta[0].time), i3 = mum.findLastIndex((m) => m[0] <= F.d4.nokta[3].time); assert.ok(n - (mum.length - i0) >= i3 - i0);
});
test('süre metni 4. dalgada "3. dalga" der; takip satırı ve kart başlığı türü yazar; aynı yönde çok kart sayılır', async () => {
  const k = d4('15m', z('2027-01-01T12:00')), s = kartSuresi(k, { fiyat: k.fiyat, hoca: { hal: 'yavas' } }, z('2027-01-01T12:00')); assert.match(sureBlok({ tur: 'd4', sure: s }), /Düzeltme 3\. dalga kadar sürdü/); assert.match(sureBlok({ tip: 't', ham: { tur: 'd4' }, sure: s }, { uzun: true }), /Düzeltme 3\. dalga kadar sürdü, dolma anı/); assert.match(sureBlok({ tur: 'd4', sure: { ...s, asim: true } }), /3\. dalganın ucunu geçti, 3\. dalga uzadı/);
  const depo = new Map(); globalThis.location ??= { search: '', hash: '' }; globalThis.localStorage = { getItem: (a) => depo.get(a) ?? null, setItem: (a, b) => depo.set(a, String(b)), removeItem: (a) => depo.delete(a) };
  const { D, ayniYonD4, gorunumK } = await import('../src/ui/sahne/durum.js?v=1'), { kartAd, hocaOzet } = await import('../src/ui/sahne/acilis.js?v=1'), { dol } = await import('../src/ui/sahne/takip.js?v=1');
  D.kur = { ...D.kur, bitti: Date.now(), liste: [1, 2, 3, 4].map((i) => ({ ...k, key: `D${i}`, instId: `D${i}` })).concat({ ...k, key: 'L', yon: 'long', giris: 1, stop: 0.9, h1: 2, fiyat: 1.1 }, { ...k, key: 'S', instId: 'S', fiyat: k.stop * 1.01 }, { ...k, key: 'F', tur: undefined, pts: [] }) }; assert.equal(ayniYonD4(gorunumK(D.kur.liste[0])), 4);   // ters yön, stopu geçen ve Fib sayılmaz
  assert.match(kartAd(k), /class="ad turlu".*<small>4\. dalga<i>, ölçümde geçmedi<\/i><\/small>/); assert.match(kartAd({ ...k, tur: 'x' }), /<small>X<\/small>/); assert.doesNotMatch(kartAd({ ...k, tur: undefined, ham: {} }), /turlu|dalga/); assert.doesNotMatch(hocaOzet(k), /4\. dalga/);
  const w = (ek, ham) => dol({ id: 'i', coin: 'DOGE', tf: '1H', yon: 'short', hane: 5, giris: 0.047, stop: 0.048, h1: 0.045, h2: 0.044, fiyat: 0.046, bekliyor: true, durum: 'Giriş bekliyor', yer: 'uzak', ...ek, ham: { status: 'waiting', ...ham } });
  assert.match(w({}, { tur: 'd4' }), /4\. dalga<\/span>.*giriş 0,04700<\/span> <span>stop 0,04800<\/span>/s); assert.match(w({ stopYeri: 'tepe' }), /stop 0,04800, son tepe</); assert.match(w({ stopYeri: 'tepe', yon: 'long' }), /, son dip</); assert.doesNotMatch(w({ stopYeri: 'fi' }), /son tepe|4\. dalga/);
});
