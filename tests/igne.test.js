import test from 'node:test';
import assert from 'node:assert/strict';
import { igneFarki, ucBul } from '../src/scan/igne.js';
import { igneBakici } from '../sunucu/igne.mjs';
import { uyarilar } from '../src/ui/sahne/bicim.js';
import { kurulumBildirimi } from '../sunucu/cekirdek.mjs';

const Q = 9e5, T = Q * 1000, F = [0.2421, 0.2332, 0.2393, 0.2063];
const K = (x = {}) => ({ key: 'WLD|15m|short|d4|1|2', tur: 'd4', coin: 'WLD', tf: '15m', yon: 'short', atr: 0.0014, hane: 4, giris: 0.218332, stop: 0.2228, h1: 0.2063, fiyat: 0.215, pts: F.map((price, i) => ({ time: T + i * 10 * Q, price })), ...x });
/** Noktalar arası düz yol; yalnız noktaların mumunda uç tam fiyattır. */
const mum = (f) => Array.from({ length: 34 }, (_, i) => { const j = Math.min(Math.max((i - 1) / 10, 0), 3), a = Math.floor(j), b = Math.min(a + 1, 3), x = f[a] + (f[b] - f[a]) * (j - a); return { time: T + (i - 1) * Q, high: x, low: x }; });
test('WLD: tek borsadaki iğne bulunur ve öteki borsanın girişi hesaplanır', () => {
  const f = igneFarki(K(), mum([0.2423, 0.2332, 0.2394, 0.2098])); assert.deepEqual(f.nokta, [{ i: 3, bizde: 0.2063, onda: 0.2098 }]); assert.ok(Math.abs(f.giris - 0.2206) < 0.0002);
  assert.equal(igneFarki(K(), mum(F)), null); assert.equal(igneFarki(K(), mum([0.2421, 0.2332, 0.2393, 0.2069])), null);      // pay içinde
  assert.equal(igneFarki(K(), []), null); assert.equal(igneFarki(K(), mum(F).slice(0, 20)), null); assert.equal(igneFarki(K(), mum(F.map((x) => x * 1000)).map((m) => ({ ...m, high: m.high * 1000, low: m.low * 1000 }))), null);
  assert.equal(ucBul([{ time: 0, high: 5, low: 1 }, { time: Q, high: 7, low: 2 }], 0, Q, true), 7);
});
test('Fib kesişimi: girişi yeniden hesaplar ya da kurulumun oluşmadığını söyler; X\'te yalnız nokta', () => {
  const e = Math.exp, P = [0, 1, 0.55, 0.8].map((x) => 100 * e(x / 10)), b = Math.log(P[3] / 100) * 10, hedef = 0.382, A = (b - hedef) / 1.272, p = [P[0], P[1], 100 * e((1 - A) / 10), P[3]];
  const k = K({ tur: undefined, yon: 'long', atr: 0.3, pts: p.map((price, i) => ({ time: T + i * 10 * Q, price })) }), m = mum;
  assert.equal(igneFarki(k, m([p[0] - 3, p[1], p[2], p[3]])).giris, null); assert.deepEqual([igneFarki({ ...k, tur: 'x' }, m([p[0] - 3, p[1], p[2], p[3]])).kural, igneFarki(k, m([p[0] - 3, p[1], p[2], p[3]])).kural], [false, true]);
});
test('sunucu: kart başına bir istek, hata ve olmayan coin sessiz, yavaş borsa taramayı bekletmez', async () => {
  let n = 0; const m = mum([0.2421, 0.2332, 0.2393, 0.2098]).map((x) => [x.time, 0, x.high, x.low]), al = async (u) => { n++; assert.match(u, /symbol=WLDUSDT&interval=15m/); return { ok: true, status: 200, json: async () => m }; }, b = igneBakici({ al });
  await b.bak([K()]); await b.bak([K()]); assert.equal(n, 1); assert.equal(b.ekle([K()])[0].igne.nokta.length, 1); assert.equal(b.ekle([K({ pts: K().pts.map((p) => ({ ...p, price: p.price * 1.01 })) })])[0].igne, undefined);
  for (const r of [async () => { throw new Error('ağ'); }, async () => ({ ok: false, status: 400 }), async () => ({ ok: false, status: 451 })]) { const y = igneBakici({ al: r }); await y.bak([K()]); assert.equal(y.ekle([K()])[0].igne, undefined); }
  const t0 = Date.now(), y = igneBakici({ al: () => new Promise(() => {}) }); await y.bak([K()], 50); assert.ok(Date.now() - t0 < 1000);
});
test('uyarı kartta, ayrıntıda ve bildirimde; fark yoksa hiçbir şey', () => {
  const k = K({ igne: { nokta: [{ i: 3, bizde: 0.2063, onda: 0.2098 }], giris: 0.22065, kural: true } }), u = uyarilar(k).find((x) => x.id === 'igne'); assert.match(u.kisa, /^İğne farkı: Binance'e göre giriş 0,2207$|0,2206$/); assert.match(u.uzun, /3 noktası: Bybit 0,2063, Binance 0,2098\. Binance'e göre giriş 0,220[67]\./);
  assert.match(uyarilar({ ...k, igne: { ...k.igne, giris: null } }).find((x) => x.id === 'igne').uzun, /kurulum oluşmuyor/); assert.equal(uyarilar(K()).some((x) => x.id === 'igne'), false);
  const a = { key: k.key, coin: 'WLD', tf: '15m', stage: 'zone', price: 0.218, sig: { direction: 'short', entry: 0.2183, stop: 0.2228, target: 0.2063 } }; assert.match(kurulumBildirimi(a, k).govde, /iğne farkı, Binance'e göre giriş/);
});
