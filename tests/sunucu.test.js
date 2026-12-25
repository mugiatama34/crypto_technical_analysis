// Fi sunucusu: Web Push şifreleme (RFC 8291 örneği), VAPID imzası, takip adımı ve seviye geçişi.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createPublicKey, verify } from 'node:crypto';
import { sifrele, vapidUret, vapidBaslik, abonelikTemizle, yolla } from '../sunucu/push.mjs';
import { ayarTemizle, taranacaklar, ilkMumGerek, belgeBirlestir, seviyeGecildi, takipAdimi, ozetle, fiyat } from '../sunucu/cekirdek.mjs';

const KEYS = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };

test('push: RFC 8291 bölüm 5 örneği bayt bayt aynı', () => {
  const c = sifrele('When I grow up, I want to be a watermelon', KEYS, { tuz: 'DGv6ra1nlYgDCS1FRnbzlw', ozel: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' });
  assert.equal(c.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('push: VAPID imzası açık anahtarla doğrulanır, hedef yalnız kök adres', () => {
  const v = vapidUret(), h = vapidBaslik('https://web.push.apple.com/abc', v, 'https://ornek.com', 1e12);
  const [, t, k] = /^vapid t=(\S+), k=(\S+)$/.exec(h), [a, b, c] = t.split('.');
  assert.equal(k, v.acik); assert.equal(Buffer.from(k, 'base64url').length, 65);
  assert.deepEqual(JSON.parse(Buffer.from(b, 'base64url')), { aud: 'https://web.push.apple.com', exp: 1e9 + 43200, sub: 'https://ornek.com' });
  const { d, ...acik } = v.ozel;
  assert.ok(d && verify('sha256', Buffer.from(`${a}.${b}`), { key: createPublicKey({ key: acik, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(c, 'base64url')));
});
test('push: yalnız bilinen servis adresleri; 410 ölü sayılır', async () => {
  assert.ok(abonelikTemizle({ endpoint: 'https://web.push.apple.com/x', keys: KEYS }));
  for (const e of ['http://web.push.apple.com/x', 'https://push.apple.com.kotu.com/x', 'https://127.0.0.1/x', 'https://web.push.apple.com:8443/x']) assert.equal(abonelikTemizle({ endpoint: e, keys: KEYS }), null);
  assert.equal(abonelikTemizle(null), null);
  const r = await yolla({ endpoint: 'https://web.push.apple.com/x', keys: KEYS }, { baslik: 'a' }, { vapid: vapidUret(), iletisim: 'https://o.com', fetchImpl: async () => ({ ok: false, status: 410 }) });
  assert.deepEqual(r, { ok: false, durum: 410, olu: true });
});

const H = 3600e3, T0 = 1_700_000_000_000 - (1_700_000_000_000 % H);
const kayit = (x = {}) => ({ id: 'BTC|1H|1', coin: 'BTC', instId: 'BTC-USDT-SWAP', tf: '1H', direction: 'long', d: 1, status: 'waiting', entry: 100, stop: 95, tp1: 110, tp2: 120, sentAt: T0, addedAt: T0, updatedAt: T0, ...x });
const mum = (i, o, h, l, c) => ({ time: T0 + i * H, open: o, high: h, low: l, close: c, volume: 1 });

test('takip: giriş dolunca tek bildirim, ikinci adımda yineleme yok', () => {
  const belge = { items: [kayit()], deleted: [] }, once = new Map([['BTC-USDT-SWAP|1H', [mum(1, 104, 105, 103, 104)]]]);
  const a = takipAdimi(belge, {}, once, T0 + 1.5 * H);
  assert.equal(a.notlar.length, 0);
  const cs = new Map([['BTC-USDT-SWAP|1H', [mum(1, 104, 105, 103, 104), mum(2, 104, 104, 99, 101)]]]);
  const b = takipAdimi(a.belge, a.defter, cs, T0 + 2.5 * H);
  assert.equal(b.notlar.length, 1); assert.ok(b.notlar[0].keys.includes('active')); assert.ok(b.degisti);
  assert.equal(takipAdimi(b.belge, b.defter, cs, T0 + 2.6 * H).notlar.length, 0);
});
test('takip: seviye geçişi iki yönde, kapalı kayıt ve başka coin sayılmaz', () => {
  const l = [kayit()];
  assert.ok(seviyeGecildi(l, 'BTC-USDT-SWAP', 101, 100)); assert.ok(seviyeGecildi(l, 'BTC-USDT-SWAP', 109, 111));
  assert.ok(!seviyeGecildi(l, 'BTC-USDT-SWAP', 101, 102)); assert.ok(!seviyeGecildi(l, 'ETH-USDT-SWAP', 101, 99));
  assert.ok(!seviyeGecildi(l, 'BTC-USDT-SWAP', undefined, 99)); assert.ok(!seviyeGecildi([kayit({ status: 'done' })], 'BTC-USDT-SWAP', 101, 99));
});
test('belge: bozuk kayıt elenir, silinen geri gelmez, meta taşınmaz', () => {
  const r = belgeBirlestir({ items: [kayit({ id: 'yeni' }), { id: 'x' }, kayit({ id: 'k', tf: '<b>' })], deleted: ['eski'], meta: { watchNotify: {} } }, { items: [kayit({ id: 'eski' })], deleted: [] });
  assert.deepEqual(r.items.map((x) => x.id), ['yeni']); assert.deepEqual(Object.keys(r), ['items', 'deleted']);
});
test('kendi coin listesi: hacim sırası dışında da taranır, ayar ekranı listeyi silmez', () => {
  const a = ayarTemizle({ coinler: ['ATOM', 'ATOM', 'x"y', 5, 'BTC'] });
  assert.deepEqual(a.coinler, ['ATOM', 'BTC']);
  assert.deepEqual(ayarTemizle({ takip: false, tarama: true, tfs: ['1H'] }, a).coinler, ['ATOM', 'BTC']);
  assert.deepEqual(ayarTemizle({ coinler: [] }, a).coinler, []);
  const l = ['BTC', 'ETH', 'XRP', 'ATOM'].map((coin) => ({ coin }));
  assert.deepEqual(taranacaklar(l, 2, [...a.coinler, 'YOK']).map((c) => c.coin), ['BTC', 'ETH', 'ATOM']);
  assert.equal(taranacaklar(l, 2).length, 2);
});
test('ayar ve özet', () => {
  assert.deepEqual(ayarTemizle({ tfs: ['4H', '1D'], takip: 'x' }), { takip: true, tarama: true, tfs: ['4H'], coinler: [] });
  assert.deepEqual(ayarTemizle({ tfs: [] }).tfs, ['1H', '4H']);
  const a = (i) => ({ coin: `C${i}`, tf: '1H', stage: 'new', key: `k${i}`, price: 101, sig: { direction: 'long', entry: 100, stop: 95, target: 110 } });
  assert.equal(ozetle([1, 2, 3].map(a)).length, 3);
  const o = ozetle([1, 2, 3, 4, 5].map(a)); assert.equal(o.length, 3); assert.equal(o[2].baslik, '3 kurulum daha');
  assert.equal(fiyat(46395.3), '46.395,3'); assert.equal(fiyat(0.0001234), '0,0001234');
});

test('takip: eklendiği mumun içinde dolan giriş hemen bildirilir, eklenmeden önceki dokunuş sayılmaz', () => {
  const w = kayit({ tf: '4H', sentAt: T0 + 10 * 60e3 }), M = 60e3, now = T0 + 30 * M; // T0 4H sınırında olmasa da olur
  const bas = Math.floor(w.sentAt / (4 * H)) * 4 * H, buyuk = [{ time: bas, open: 104, high: 105, low: 98, close: 104, volume: 1 }];
  const alt = (...x) => new Map([[w.id, x.map(([dk, l]) => ({ time: T0 + dk * M, open: 104, high: 105, low: l, close: 104, volume: 1 }))]]);
  const cs = new Map([['BTC-USDT-SWAP|4H', buyuk]]), belge = { items: [w], deleted: [] };
  const a = takipAdimi(belge, { [w.id]: [] }, cs, now, alt([5, 98], [12, 103]));       // 98'e eklenmeden önce indi
  assert.equal(a.notlar.length, 0); assert.equal(a.belge.items[0].status, 'waiting');
  const b = takipAdimi(a.belge, a.defter, cs, now + 5 * M, alt([5, 98], [12, 103], [31, 99.5]));
  assert.equal(b.notlar.length, 1); assert.equal(b.belge.items[0].status, 'active');
  const c = takipAdimi(b.belge, b.defter, cs, now + 6 * M, alt([5, 98], [12, 103], [31, 99.5], [35, 103]));
  assert.equal(c.notlar.length, 0); assert.equal(c.belge.items[0].status, 'active');
  assert.equal(ilkMumGerek(w, bas + 9 * H), null); // eski kayıt: geriye dönük kurulmaz
});
test('sw.js: bildirim hep gösterilir, dokununca yalnız bilinen sayfa açılır', async () => {
  const d = {}, gor = [], acilan = [];
  const self = { addEventListener: (t, f) => { d[t] = f; }, skipWaiting() {}, clients: { claim() {}, matchAll: async () => [], openWindow: async (u) => acilan.push(u) }, registration: { scope: 'https://x.com/g/', showNotification: async (...a) => gor.push(a) } };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self, URL });
  const cal = async (t, e) => { let p; d[t]({ ...e, waitUntil: (x) => { p = x; } }); await p; };
  await cal('push', { data: { json: () => ({ baslik: 'BTC', govde: 'g', etiket: 'e', adres: 'coin.html#BTC' }) } });
  await cal('push', { data: { json: () => { throw new Error('bozuk'); } } });
  assert.equal(gor[0][0], 'BTC'); assert.equal(gor[0][1].data.adres, 'coin.html#BTC'); assert.equal(gor[1][0], 'Fi');
  for (const adres of ['coin.html#BTC', 'https://kotu.com/', undefined, 'index.html#ayrinti/k/INJ%7C4H%7Cshort%7C1%7C2', 'index.html#x"><script>']) await cal('notificationclick', { notification: { close() {}, data: { adres } } });
  assert.deepEqual(acilan, ['https://x.com/g/coin.html#BTC', 'https://x.com/g/index.html', 'https://x.com/g/index.html', 'https://x.com/g/index.html#ayrinti/k/INJ%7C4H%7Cshort%7C1%7C2', 'https://x.com/g/index.html']);
});

test('bybit: çarpanlı sözleşme, mum çevirisi, kripto süzgeci ve sayfalama', async () => {
  const { getCandles, getTopCoins, sembolBul, mumCevir } = await import('../src/data/bybit.js');
  const { TIMEFRAMES, STABLES } = await import('../src/data/okx.js');
  const m = new Map(['BTCUSDT', '1000PEPEUSDT', 'SHIB1000USDT'].map((s) => [s, {}]));
  assert.deepEqual(sembolBul('BTC', m), { sembol: 'BTCUSDT', carpan: 1 }); assert.deepEqual(sembolBul('PEPE', m), { sembol: '1000PEPEUSDT', carpan: 1000 });
  assert.deepEqual(sembolBul('1000PEPE', m), { sembol: '1000PEPEUSDT', carpan: 1 }); assert.equal(sembolBul('SHIB', m).sembol, 'SHIB1000USDT'); assert.equal(sembolBul('YOK', m), null);
  assert.equal(mumCevir(['0', '1', '2', '0.5', '1.5', '10', '15'], H, H).confirmed, true); assert.equal(mumCevir(['1', '1', '2', '0.5', '1.5', '10', '15'], H, H).confirmed, false);
  const asil = globalThis.fetch, son = 1500 * H, istek = [];
  globalThis.fetch = async (u) => {
    const q = new URL(u), p = q.searchParams; istek.push(q);
    const yan = (result, x = {}) => ({ ok: true, status: 200, json: async () => ({ retCode: 0, result, time: son + 1000, ...x }) });
    if (q.pathname.endsWith('instruments-info')) return yan({ list: [['BTCUSDT', ''], ['1000PEPEUSDT', ''], ['NVDAUSDT', 'stock'], ['USDCUSDT', ''], ['HOMEUSDT', 'innovation']].map(([symbol, symbolType]) => ({ symbol, symbolType, quoteCoin: 'USDT', contractType: 'LinearPerpetual', status: 'Trading' })) });
    if (q.pathname.endsWith('tickers')) return yan({ list: [['HOMEUSDT', 5], ['NVDAUSDT', 99], ['USDCUSDT', 98], ['BTCUSDT', 50]].map(([symbol, c]) => ({ symbol, lastPrice: '1', turnover24h: String(c), price24hPcnt: '0.1' })) });
    if (p.get('symbol') === 'PEPEUSDT') return { ok: true, status: 200, json: async () => ({ retCode: 10001, retMsg: 'symbol invalid' }) };
    const e = Math.min(son, Math.floor(+(p.get('end') || son) / H) * H);
    return yan({ list: Array.from({ length: +p.get('limit') }, (_, i) => [String(e - i * H), '1000', '2000', '500', '1500', '1', '1']) });
  };
  try {
    assert.deepEqual((await getTopCoins(5)).map((c) => c.coin), ['BTC', 'HOME']); assert.ok(STABLES.has('USDC'));
    const r = await getCandles('BTC-USDT-SWAP', TIMEFRAMES['1H'], 1200);
    assert.equal(r.candles.length, 1199); assert.equal(r.live.time, son); // açık mum ayrılır
    assert.ok(r.candles.every((c, i) => !i || c.time - r.candles[i - 1].time === H)); // iki sayfa arasında boşluk ya da tekrar yok
    const x = await getCandles('PEPE-USDT-SWAP', TIMEFRAMES['1H'], 3);
    assert.equal(x.live.close, 1.5); assert.equal(istek.at(-1).searchParams.get('symbol'), '1000PEPEUSDT');
  } finally { globalThis.fetch = asil; }
});

test('açılış kurulumları: sıralama, tekrar süzme ve takibe alınan kayıt ekrandakiyle aynı', async () => {
  const { kurulumSirala, satirOf } = await import('../src/scan/setups.js');
  const { makeWatch } = await import('../src/watch/watch.js?v=12');
  const l = kurulumSirala([{ coin: 'A', tf: '1H', yon: 'long', uzak: 2 }, { coin: 'A', tf: '1H', yon: 'long', uzak: 1 }, { coin: 'A', tf: '1H', yon: 'short', uzak: 3 }, { coin: 'B', tf: '4H', yon: 'long', uzak: 0.1 }]);
  assert.deepEqual(l.map((k) => k.uzak), [0.1, 1, 3]);
  const k = { coin: 'INJ', instId: 'INJ-USDT-SWAP', tf: '1H', yon: 'long', fiyat: 103, atr: 1, puan: 9, sig: { id: 'fib|cluster|x', name: 'Fib', group: 'fib', detector: 'fibonacci', strength: 0.5, status: 'forming', direction: 'long', entry: 100, stop: 98, target: 105, zone: [99.9, 100.1], invalidation: 97, meta: { target2: 108 } } };
  const w = makeWatch(satirOf(JSON.parse(JSON.stringify(k))), 1000);
  assert.deepEqual([w.error, w.entry, w.stop, w.tp1, w.tp2, w.status], [undefined, 100, 98, 105, 108, 'waiting']);
  // stop %5'ten uzaksa takip kaydı kurulamaz (ekran bunu `engel` ile yazar)
  assert.match(makeWatch(satirOf({ ...k, sig: { ...k.sig, stop: 90 } })).error, /^risk %/);
});

test('takip: sayfanın görmediği kayıt (başka cihazdan eşitlenen) silinmiş sayılmaz; görülen silinir', async () => {
  const d = new Map(); globalThis.localStorage = { getItem: (k) => d.get(k) ?? null, setItem: (k, v) => d.set(k, String(v)) };
  try {
    const { loadWatch, saveWatch } = await import('../src/watch/watch.js?v=12&t=gorulen');
    const w = (id) => ({ id, coin: 'X', updatedAt: 1 });
    let ekran = saveWatch([w('a'), ...loadWatch()]);
    d.set('cta-watch-v1', JSON.stringify([...loadWatchHam(d), w('uzak')]));       // arka plan eşitlemesi yazdı
    ekran = saveWatch(ekran.map((x) => ({ ...x, note: 'n' })));
    assert.deepEqual(ekran.map((x) => x.id), ['a', 'uzak']); assert.equal(d.get('cta-watch-del-v1'), undefined);
    ekran = saveWatch(ekran.filter((x) => x.id !== 'uzak'));
    assert.deepEqual(ekran.map((x) => x.id), ['a']); assert.deepEqual(JSON.parse(d.get('cta-watch-del-v1')), ['uzak']);
  } finally { delete globalThis.localStorage; }
});
const loadWatchHam = (d) => JSON.parse(d.get('cta-watch-v1'));

test('elle fiyat: Türkçe binlik, ondalık, canlı fiyatla çözüm ve uzak fiyat uyarısı', async () => {
  const { num, makeManualWatch } = await import('../src/watch/watch.js?v=12');
  for (const [v, c, x] of [['95.000', 49500, 95000], ['95.000', null, 95], ['49.526,40', null, 49526.4], ['49,526.40', null, 49526.4], ['1.234.567', null, 1234567], ['0,3153', 0.31, 0.3153], ['0.028', 0.027, 0.028], ['1.466', 1.47, 1.466], ['1.234', 1200, 1234], ['5.7332', 5.2, 5.7332]]) assert.equal(num(v, c), x, `${v} @ ${c}`);
  for (const v of ['', 'abc', '1.2.3', '1,2,3']) assert.ok(Number.isNaN(num(v)), v);
  const f = { coin: 'BTC', tf: '1H', direction: 'short', entry: '95.000', stop: '97.000', tp1: '90.000', canli: 49500 }, w = makeManualWatch(f);
  assert.deepEqual([w.entry, w.stop, w.tp1], [95000, 97000, 90000]);
  assert.match(makeManualWatch({ ...f, entry: '95', stop: '97', tp1: '90' }).error, /çok uzak/);
  assert.notEqual(makeManualWatch(f, 1).id, makeManualWatch({ ...f, stop: '98.000' }, 1).id);
});
