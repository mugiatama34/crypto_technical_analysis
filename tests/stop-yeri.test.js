// Stop yeri seçeneği: Fi'nin stopu ya da son tepe / son dip. Formül, %5 sınırı, R ve miktar, kartın ömrü, takibe alma, eski kayıt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tepeStop, tepeSecenegi, stopSec, stopAdi } from '../src/scan/tepestop.js';
import { tepeStop as olculen } from '../backtest/lab/tepe-stop.mjs';
import { kurulumlarOf, uzakStoplar, satirOf } from '../src/scan/setups.js';
import { makeWatch, updateWatch } from '../src/watch/watch.js';
import { mergeDocs } from '../src/sync/cloud.js';
import { belgeBirlestir, seviyeGecildi } from '../sunucu/cekirdek.mjs';
import { yer, konum, boyut, rKat, yalnizFi } from '../src/ui/sahne/bicim.js';
import { oku, cetvelYeri } from '../src/ui/sahne/okuma.js';
import { cizimler } from '../src/ui/sahne/omarket.js';
import { kartSvg } from '../src/ui/sahne/kart.js';
import { stopBlok, stopNot, stopEki } from '../src/ui/sahne/stopyeri.js';
import { icBolum } from '../src/ui/sahne/icice.js';

const S = 3600e3, yak = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
function mumlar(ham, ek = 0.004) {
  const kose = [ham[0] / (1 - ek), ...ham.slice(1).map(([n, h], i) => [n, h / (i % 2 ? 1 - ek : 1 + ek)])], m = []; let p = kose[0], t = 0;
  const at = (o, c) => m.push({ time: S * t++, open: o, high: Math.max(o, c) * (1 + ek), low: Math.min(o, c) * (1 - ek), close: c, volume: 1 });
  for (let i = 0; i < 80; i++) { const c = kose[0] * (1 + 0.004 + (i % 2 ? 0.003 : 0)); at(p, c); p = c; }
  for (const [n, h] of kose.slice(1)) { const b = p; for (let i = 1; i <= n; i++) { const c = b + ((h - b) * i) / n; at(p, c); p = c; } }
  return m;
}
const satir = (candles) => ({ coin: 'X', instId: 'X-USDT-SWAP', tf: '1H', candles, live: null }), ters = (l) => l.map((m) => ({ ...m, open: 1000 / m.open, high: 1000 / m.low, low: 1000 / m.high, close: 1000 / m.close }));
const UZUN = mumlar([31.2, [34, 34.56], [26, 33.1], [24, 34.27], [20, 32.64]]), fib = (c) => kurulumlarOf(satir(c)).find((k) => !k.tur);
const L = fib(UZUN), K = fib(ters(UZUN));

test('formül iki yönde ve ölçülen betikle birebir aynı', () => {
  yak(tepeStop({ p0: 104, d: -1, giris: 100, stop: 103, atr: 1 }), 103.9); yak(tepeStop({ p0: 96, d: 1, giris: 100, stop: 97, atr: 1 }), 96.1);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, n = [0, 0];
  for (let i = 0; i < 4000; i++) { const d = r() < 0.5 ? 1 : -1, x = { p0: 100 - d * r() * 8, d, giris: 100, stop: 100 - d * r() * 6, atr: r() * 3 }, y = tepeStop(x); assert.equal(y, olculen(x)); n[+(y != null)]++; }
  assert.ok(n[0] > 500 && n[1] > 500);
});
test('%5 sınırı: aşınca seçenek yok, nedeni var; Fi\'nin stopundan yakınsa nedensiz yok', () => {
  const k = (p0, stop, ek = {}) => ({ yon: 'short', atr: 1, pts: [{ price: p0 }, {}, {}, {}], sig: { entry: 100, stop }, ...ek });
  yak(tepeSecenegi(k(105.1, 103)).stop, 105); const u = tepeSecenegi(k(105.2, 103)); assert.equal(u.stop, undefined); yak(u.uzakYuzde, 5.1);
  assert.equal(tepeSecenegi(k(103.05, 103)), null); assert.equal(tepeSecenegi(k(104, 103, { tur: 'x' })), null); assert.equal(tepeSecenegi(k(104, 103, { engel: {} })), null); assert.equal(tepeSecenegi({ ...k(104, 103), pts: [{ price: 104 }] }), null);
  assert.match(stopBlok({ yon: 'short', giris: 100, hane: 1, stopSec: u }), /^<p class="rnot">Son tepe stopu seçilemez: girişten %5,1 uzakta, takip kuralı en çok %5\.<\/p>$/);
  for (const g of uzakStoplar(satir(mumlar([28.48, [34, 34.56], [26, 31.96], [24, 33.83], [20, 31]])))) assert.equal(stopSec(g, 'tepe'), g);
});
test('seçilen stop: short\'ta tepenin altı, long\'da dibin üstü; giriş ve hedefler aynı, R küçülür', () => {
  for (const [k, d] of [[L, 1], [K, -1]]) {
    const y = stopSec(k, 'tepe'), p0 = k.pts[0].price; assert.equal(y.yon, d === 1 ? 'long' : 'short'); assert.equal(y.stopYeri, 'tepe'); assert.equal(y.fiStop, k.stop);
    assert.ok(d * (k.stop - y.stop) > 0 && d * (y.stop - p0) > 0); assert.ok(Math.abs(y.stop - (p0 + d * 0.1 * k.atr)) < 1e-4 * p0); assert.equal(y.sig.stop, p0 + d * 0.1 * k.atr);
    assert.deepEqual([y.giris, y.h1, y.h2, y.key], [k.giris, k.h1, k.h2, k.key]); assert.ok(y.rr1 < k.rr1 && y.rr2 < k.rr2); assert.ok(Math.abs(y.rr1 - rKat(y, y.h1)) < 0.006);
  }
});
test('varsayılan ve seçeneksiz kurulum aynen döner; özgün kurulum değişmez, geri dönülür', () => {
  const once = JSON.stringify(L); assert.equal(stopSec(L, 'fi'), L); assert.equal(stopSec(L, undefined), L); const x = { ...L, tur: 'x' }; assert.equal(stopSec(x, 'tepe'), x);
  const y = stopSec(L, 'tepe'); assert.equal(JSON.stringify(L), once); assert.equal(stopSec(y, 'fi'), L); assert.deepEqual(stopSec(y, 'tepe'), y);
});
test('aynı dolar riskinde miktar küçülür, zarar aynı kalır, kaldıraç sınırı büyümez', () => {
  const a = boyut(L, 10), y = stopSec(L, 'tepe'), b = boyut(y, 10); assert.ok(b.adet < a.adet); assert.ok(Math.abs(a.zarar - b.zarar) < 0.01); assert.ok(b.kaldirac <= a.kaldirac);
  assert.ok(Math.abs(b.adet / a.adet - Math.abs(L.giris - L.stop) / Math.abs(y.giris - y.stop)) < 1e-3);
});
test('takibe alınan, ekranda görünen stoptur; kayıt izlenirken Fi\'nin stopunda kapanmaz', () => {
  for (const k of [L, K]) {
    const y = stopSec(k, 'tepe'), w = makeWatch(satirOf(y), 1e9), f = makeWatch(satirOf(k), 1e9), d = w.d; assert.equal(w.stop, y.stop); assert.equal(f.stop, k.stop); assert.deepEqual([w.entry, w.tp1, w.tp2, w.early], [f.entry, f.tp1, f.tp2, f.early]);
    const t0 = Math.ceil(1e9 / S) * S, ara = (w.stop + f.stop) / 2, bar = (i, l, c) => ({ time: t0 + i * S, open: k.giris, high: Math.max(k.giris, l, c), low: Math.min(k.giris, l, c), close: c });
    const c = [bar(0, k.giris - d * 1e-4, k.giris), bar(1, ara, k.giris)], son = t0 + 2 * S;
    assert.equal(updateWatch({ ...f, stopYeri: 'fi' }, c, son).item.status, 'stopped'); const r = updateWatch({ ...w, stopYeri: 'tepe' }, c, son).item; assert.equal(r.status, 'active'); assert.equal(r.stopYeri, 'tepe'); assert.equal(r.stop, w.stop);
    assert.ok(seviyeGecildi([r], r.instId, k.giris, w.stop - d * 1e-3)); assert.ok(!seviyeGecildi([{ ...r, early: null }], r.instId, k.giris - d * 1e-3, ara));
  }
});
test('kayıttaki stopYeri birleştirmede kalır; alansız eski kayıt aynen durur', () => {
  const w = { ...makeWatch(satirOf(stopSec(L, 'tepe')), 1e9), stopYeri: 'tepe' }, eski = makeWatch(satirOf(L), 2e9);
  const m = mergeDocs({ items: [w, eski], deleted: [] }, { items: [{ ...w, updatedAt: w.updatedAt - 1 }], deleted: [] }).items, s = belgeBirlestir({ items: m, deleted: [] }, { items: [w], deleted: [] }).items;
  for (const l of [m, s]) { assert.equal(l.find((x) => x.id === w.id).stopYeri, 'tepe'); assert.deepEqual(l.find((x) => x.id === eski.id), eski); assert.ok(!('stopYeri' in eski)); }
});
test('fiyat iki stopun arasında: kart iki seçimde de biter, metin hangi stop olduğunu söyler', () => {
  for (const k of [L, K]) {
    const y = { ...stopSec(k, 'tepe'), bolge: k.sig.zone }, d = k.yon === 'long' ? 1 : -1, ara = (y.stop + y.fiStop) / 2;
    assert.equal(yer({ ...k, fiyat: ara }), 'stop'); assert.equal(yer({ ...y, fiyat: ara }), 'stop'); assert.ok(yalnizFi({ ...y, fiyat: ara })); assert.equal(konum({ ...y, fiyat: ara }), "Fi'nin stopu geçildi");
    assert.equal(konum({ ...k, fiyat: ara }), 'Stop geçildi'); assert.equal(konum({ ...y, fiyat: y.stop - d * 0.01 }), 'Stop geçildi'); assert.ok(!yalnizFi({ ...y, fiyat: k.giris }));
    for (let i = 0; i <= 60; i++) { const fiyat = k.giris + d * (i - 30) * 0.05; if (d * (fiyat - y.stop) > 0 || d * (fiyat - y.fiStop) <= 0) assert.equal(yer({ ...k, fiyat }), yer({ ...y, fiyat })); }   // kartın hâli seçimle değişmez
    assert.equal(yer({ yon: k.yon, giris: k.giris, h1: k.h1, stop: y.stop, atr: k.atr, fiyat: ara }), 'gecti');   // takip kaydı kendi stopuyla sürer
  }
});
test('seçici, OpenMarket, paylaşım kartı ve Tara aynı stopu yazar', () => {
  const k = stopSec(K, 'tepe'), v = { ...k, tip: 'k', fiyat: k.giris * 0.99, hane: 3, bolge: k.sig.zone, stopSec: { fi: K.stop, tepe: k.stop }, mum: k.mum, ham: k }, tr = (p) => p.toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const h = stopBlok(v); assert.match(h, new RegExp(`data-stopyeri="fi" aria-pressed="false"><span>Fi'nin stopu</span><b>${tr(K.stop)}<`)); assert.match(h, new RegExp(`data-stopyeri="tepe" aria-pressed="true"><span>Son tepenin altı</span><b>${tr(k.stop)}<`));
  const tek = (p) => `%${(Math.abs(p / k.giris - 1) * 100).toFixed(1).replace('.', ',')} uzak</i> <i>Hedef 1 +${(Math.abs(k.h1 - k.giris) / Math.abs(p - k.giris)).toFixed(1).replace('.', ',')}R<`; for (const y of [h, stopBlok({ ...v, stop: K.stop, stopYeri: 'fi' })]) assert.ok(y.includes(tek(K.stop)) && y.includes(tek(k.stop)));   // iki seçim de seçmeden karşılaştırılır
  assert.match(stopBlok({ ...v, yon: 'long' }), /Son dibin üstü/); const n = stopNot(v);
  assert.match(n, /aynı riskle adet ve R küçülür\. Ölçümde iki stop da kazandırmadı, aralarında fark çıkmadı; 15m ölçülmedi\..*bütün Fib kartlarında.*Kurulum bildirimi Fi'nin stopunu, takip bildirimi aldığın stopu yazar\. Fiyat Fi'nin stopunu görünce kart listeden düşer/); assert.doesNotMatch(stopNot({ ...v, stopYeri: 'fi' }), /listeden düşer/); assert.equal(stopNot({ ...v, stopSec: undefined }), ''); assert.doesNotMatch(h + n, /Takipteki/); assert.match(stopBlok(v, { stop: K.stop }), new RegExp(`<p class="tks">Takipteki stop ${tr(K.stop)} olarak kalır</p>`)); assert.equal(stopBlok({ ...v, stopSec: undefined }), '');
  assert.equal(stopEki(v), 'son tepe'); assert.equal(stopEki({ ...v, yon: 'long' }), 'son dip'); assert.equal(stopEki(K), ''); assert.equal(stopAdi('fi', 'long'), "Fi'nin stopu");
  assert.equal(cizimler(v).find((x) => x.tool === 'ShortPosition').anchors.find((a) => a.role === 'stop').price, +k.stop.toFixed(3));
  const svg = kartSvg(v, { seviyeler: [['Stop', v.stop, 'eksi', '', '']] }).svg; assert.ok(svg.includes(tr(k.stop)) && !svg.includes(tr(K.stop)));
  const r = { coin: 'X', tf: '1H', direction: 'short', price: v.fiyat, atr: k.atr, score: 1, best: { signals: [] }, clusters: [] }, o = oku(r, { kart: v }), ara = (k.stop + k.fiStop) / 2; assert.equal(o.stop, k.stop); assert.equal(oku(r, { kart: v, fiyat: ara }).yer, 'stop');
  assert.equal(o.biter, k.fiStop); assert.equal(oku(r, { kart: { ...v, ...K, fiStop: undefined } }).biter, K.stop); const g = (k.giris + k.fiStop) / 2; assert.ok(Math.abs(cetvelYeri({ ...o, yer: 'gecti', fiyat: g }).k - 0.5) < 1e-9);   // Tara'da "biter" Fi'nin stopudur
  assert.match(icBolum({ hane: 3, tf: '4H', ic: [{ key: 'a', tf: '1H', alt: true, ana: 'k', anaTf: '4H', giris: 1, stop: 2, stopAd: "Fi'nin stopu" }] }), /Giriş 1,000 · Fi'nin stopu 2,000/);
});
test('ekran durumu: seçim kartta, plan satırında ve takip kaydında geçerli; açık kayıt değişmez', async () => {
  const depo = new Map(); globalThis.location ??= { search: '', hash: '' }; globalThis.localStorage = { getItem: (a) => depo.get(a) ?? null, setItem: (a, b) => depo.set(a, String(b)), removeItem: (a) => depo.delete(a) };
  const fetch0 = globalThis.fetch; globalThis.fetch = async () => { throw new Error('ağ yok'); };
  try {
    const { D, ayarla, gorunumK, gorunumW, kurulumuTakibeAl, takipte, guncelKurulum, takiptenCikar, takipStop } = await import('../src/ui/sahne/durum.js?v=1'), { uyariL } = await import('../src/ui/sahne/acilis.js?v=1'), simdi = Date.now(), fiyat = (k, p) => D.fiyat.set(k.instId, { p, at: simdi + 1e3 });
    assert.equal(D.ayar.stopYeri, 'fi'); const X = { ...K, tur: 'x', key: 'X|1H|short|x|1|2', coin: 'Y', instId: 'Y-USDT-SWAP', pts: K.pts }; D.kur = { ...D.kur, liste: [K, X], bitti: simdi }; fiyat(K, K.giris * 0.985); fiyat(X, K.giris * 0.985);
    const f = gorunumK(K); assert.equal(f.stop, K.stop); assert.equal(f.stopYeri, undefined); assert.ok(f.stopSec.tepe > f.stopSec.fi); assert.equal(f.ham, K);
    const a = await kurulumuTakibeAl(K.key); assert.equal(a.w.stop, K.stop); assert.equal(a.w.stopYeri, 'fi');
    ayarla({ stopYeri: 'tepe' }); assert.equal(JSON.parse(depo.get('cta-settings-v1')).stopYeri, 'tepe');
    const v = gorunumK(K); assert.equal(v.stop, f.stopSec.tepe); assert.equal(v.ham.sig.stop, v.fib.stop); assert.ok(v.rr1 < f.rr1 && v.erkenR < f.erkenR); assert.equal(gorunumK(v.ham).stop, v.stop);
    assert.equal(takipStop(f), null); assert.equal(takipStop(v), K.stop); assert.match(uyariL(v)[0], /^Takipteki stop \d/); assert.ok(!uyariL(f).some((x) => /Takipteki/.test(x)));
    const w1 = gorunumW(D.watch[0]); assert.equal(w1.stop, K.stop); assert.equal(w1.stopYeri, 'fi'); assert.equal(takipte(v).id, a.w.id); assert.equal(guncelKurulum(D.watch[0]).id, K.key);   // dondurulmuş kayıt ve eşleşme aynı
    takiptenCikar(a.w.id); assert.ok(!('d4' in a.w)); D.kur.liste[0] = { ...K, d4: { ic: null, nokta: [] } }; const b = await kurulumuTakibeAl(K.key); assert.deepEqual(b.w.d4, { ic: null, nokta: [] }); D.kur.liste[0] = K; assert.equal(b.w.stop, v.stop); assert.equal(b.w.stopYeri, 'tepe'); assert.ok(!('fiStop' in b.w) && !('asil' in b.w)); assert.equal(gorunumW(D.watch[0]).stopYeri, 'tepe');
    const x = gorunumK(X); assert.equal(x.stop, K.stop); assert.equal(x.stopSec, undefined); const c = await kurulumuTakibeAl(X.key); assert.ok(!('stopYeri' in c.w)); assert.equal(gorunumW(c.w).stopYeri, undefined);
    takiptenCikar(b.w.id); fiyat(K, (v.stop + K.stop) / 2); assert.equal(gorunumK(K).yer, 'stop'); assert.match((await kurulumuTakibeAl(K.key)).error, /Fi'nin stopunu geçti/);
    D.fiyat.set(b.w.instId, { p: (v.stop + K.stop) / 2, at: simdi + 2e3 }); assert.equal(gorunumW(b.w).yer, 'gecti');
  } finally { globalThis.fetch = fetch0; }
});
test('açık duran kart yeni taramayla yenilenir: son tepe %5\'i aşınca karttaki stop ve etiket kaydedilecek olana döner', async () => {
  globalThis.location ??= { search: '', hash: '' }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { ucler } = await import('../src/ui/sahne/acilis.js?v=1'), { rKat: r } = await import('../src/ui/sahne/bicim.js'), h = (k) => ucler({ ...k, hane: 3, rr1: r(k, k.h1) });
  const uzak = { ...K, pts: K.pts.map((p, i) => (i ? p : { ...p, price: K.giris * 1.06 + 0.1 * K.atr })) }, tr = (p) => p.toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  assert.match(h(stopSec(K, 'tepe')), /Stop · son tepe/); assert.ok(h(stopSec(K, 'tepe')).includes(tr(stopSec(K, 'tepe').stop))); assert.doesNotMatch(h(stopSec(uzak, 'tepe')), /son tepe/); assert.ok(h(stopSec(uzak, 'tepe')).includes(tr(K.stop)));
  const { readFileSync } = await import('node:fs'); assert.match(readFileSync(new URL('../src/ui/sahne/acilis.js', import.meta.url), 'utf8'), /kartlar\.forEach\(\(c, i\) => \{[^]*?\$\('\.uc', c\.e\)\.innerHTML = ucler\(k\)/);
});
