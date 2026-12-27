// "Stopu uzak" listesi: yalnız stop uzaklığı yüzünden kart olamayan kesişimler. Kart, bildirim ve takip kuralı değişmez.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kurulumlarOf, uzakStoplar, hepsiAlt, ayir, ayniYapi, dersKurulumlari, FI_KURAL } from '../src/scan/setups.js';
import { bildirilecekler } from '../sunucu/cekirdek.mjs';

const S = 3600e3;
/** Köşelerden geçen mumlar; ek: fitil payı (köşeler fitilin ucudur). Önünde yatay bölüm var. */
function mumlar(ham, ek = 0.004) {
  const kose = [ham[0] / (1 - ek), ...ham.slice(1).map(([n, h], i) => [n, h / (i % 2 ? 1 - ek : 1 + ek)])];
  const m = []; let p = kose[0], t = 0; const at = (o, c) => m.push({ time: S * t++, open: o, high: Math.max(o, c) * (1 + ek), low: Math.min(o, c) * (1 - ek), close: c, volume: 1 });
  for (let i = 0; i < 80; i++) { const c = kose[0] * (1 + 0.004 + (i % 2 ? 0.003 : 0)); at(p, c); p = c; }
  for (const [n, h] of kose.slice(1)) { const b = p; for (let i = 1; i <= n; i++) { const c = b + ((h - b) * i) / n; at(p, c); p = c; } }
  return m;
}
// VVV 27.12.2026 benzeri: itki 28,48 → 34,56, A 31,96, B 33,83. Girişe yakın son mum.
const satir = (k) => ({ coin: 'X', instId: 'X-USDT-SWAP', tf: '1H', candles: mumlar(k), live: null });
const genis = satir([28.48, [34, 34.56], [26, 31.96], [24, 33.83], [20, 31]]);
const dar = satir([31.2, [34, 34.56], [26, 33.1], [24, 34.27], [20, 32.64]]);

test('stop %5\'ten uzaksa kart olmaz, ayrı listeye girer; planı ve nedeni dolu', () => {
  const abc = kurulumlarOf(genis).filter((k) => !k.tur), u = uzakStoplar(genis);
  assert.equal(abc.length, 0); assert.ok(u.length >= 1);
  for (const k of u) { assert.ok(k.engel.stopYuzde > 5 && k.engel.sinir === 5); assert.ok(k.giris > k.stop && k.h1 > k.giris && k.rr1 > 0); }
});
test('stop sınırın içindeyse yalnız kart olur', () => {
  assert.ok(kurulumlarOf(dar).some((k) => !k.tur)); assert.equal(uzakStoplar(dar).length, 0); assert.ok(kurulumlarOf(dar).every((k) => !k.engel));
});
test('stopu görmüş kurulum bu listeye de girmez', () => {
  const m = genis.candles.slice(), s = m.at(-1); m[m.length - 1] = { ...s, low: 28.6 }; assert.equal(uzakStoplar({ ...genis, candles: m }).length, 0);
});
test('kartlar ve uzak stop ayrılır: kartlar eskisiyle aynı, stopu uzak olan bildirilmez', async () => {
  for (const s of [genis, dar]) { const a = ayir(await hepsiAlt(s, async () => [], FI_KURAL, 50)); assert.deepEqual(a.kartlar, kurulumlarOf(s)); assert.deepEqual(a.uzakStop, uzakStoplar(s)); }
  const l = ayir(await hepsiAlt(genis, async () => [], FI_KURAL, 50)), u = l.uzakStop[0], t = { fibAlerts: { [u.key]: { stages: ['new'] } } };
  assert.deepEqual(bildirilecekler([{ key: u.key, stage: 'new' }], l.kartlar, t), []); assert.equal(t.fibAlerts[u.key].sessiz, true);
});
test('metin: sınıra yapışık stop iki hane; OpenMarket metni alarm sormaz, nedeni söyler', async () => {
  const { engelMetni } = await import('../src/ui/sahne/bicim.js'), { cizMetni } = await import('../src/ui/sahne/omarket.js');
  assert.equal(engelMetni({ stopYuzde: 5.03, sinir: 5 }), 'Stop %5,03 uzakta; takip kuralı en çok %5'); assert.match(engelMetni({ stopYuzde: 5.248, sinir: 5 }), /%5,2 /);
  const v = { tip: 'k', coin: 'X', tf: '1H', yon: 'long', giris: 100, stop: 94, h1: 110, h2: 115, yer: 'uzak', bolge: [99, 101], hane: 1, mum: [[S, 105, 106, 104, 105]] };
  assert.match(cizMetni(v, [], 'Bybit'), /alarm/); const m = cizMetni({ ...v, engel: { stopYuzde: 6, sinir: 5 } }, [], 'Bybit'); assert.doesNotMatch(m, /alarm/); assert.match(m, /Stop %6,0 uzakta; takip kuralı en çok %5\. Bu yüzden takibe alınmıyor/);
});
test("X'ten giriş ve üçgen: stopu uzak olan ayrı listede, kartlar arasında değil; ölçüm süzgeci aynı", () => {
  const var_ = { x: 0, e: 0 };
  for (let s0 = 1; s0 < 500 && !(var_.x && var_.e); s0++) {
    let s = s0 * 7919; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, m = []; let p = 100;
    for (let i = 0; i < 260; i++) { const o = p; p *= 1 + (r() - 0.5) * 0.12; m.push({ time: i * S, open: o, high: Math.max(o, p) * 1.003, low: Math.min(o, p) * 0.997, close: p, volume: 1 }); }
    const x = { coin: 'X', instId: 'X-USDT-SWAP', tf: '1H', candles: m, live: null }; assert.ok(kurulumlarOf(x).every((k) => !k.engel));
    for (const k of dersKurulumlari(x, FI_KURAL, null, true)) { var_[k.tur]++; assert.ok(k.engel.stopYuzde > 5 && k.rr1 >= 1.7 && k.hoca.madde.length); assert.ok(uzakStoplar(x).some((y) => y.key === k.key) && !kurulumlarOf(x).some((y) => y.key === k.key)); }
  }
  assert.ok(var_.x && var_.e);
});
test('kartı olan yapı ikinci kez listelenmez', () => {
  const k = (o) => ({ coin: 'A', yon: 'long', giris: 100, pts: [1, 2, 3, 4].map((price) => ({ price })), ...o });
  assert.ok(ayniYapi(k(), k({ tur: 'x', giris: 90 }))); assert.ok(ayniYapi(k({ tur: 'e', pts: [{ price: 9 }] }), k({ tur: 'e', giris: 100.2 })));
  assert.ok(!ayniYapi(k(), k({ yon: 'short' }))); assert.ok(!ayniYapi(k({ pts: [{ price: 9 }] }), k()));
});
