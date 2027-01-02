// Süre kuralı sayacı, takip kaydındaki süre bilgisi ve sunucunun "süre doldu" bildirimi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sureYap, sureKaydi, sureOku, asimBul, sureEkle, sureTamamla, sureVakti, sureYazi, sureOrani, sureKalan, SURE_ESKI } from '../src/scan/sure.js';
import { hocaCanli, hocaKontrol } from '../src/scan/hoca.js';
import { updateWatch } from '../src/watch/watch.js';
import { mergeDocs } from '../src/sync/cloud.js';
import { takipAdimi, belgeBirlestir, takipBildirimi } from '../sunucu/cekirdek.mjs';
import { kartSuresi, kayitSuresi, sureBlok } from '../src/ui/sahne/sure.js';
import { sureMetni } from '../sunucu/sure.mjs';

const H = 3600e3, T0 = 1_700_000_000_000 - (1_700_000_000_000 % (4 * H)), P1 = T0 - 10 * H;
// İtki 32 saat (90 → 110), ucu eklemeden 10 saat önce: dolma anı T0 + 22 saat
const PTS = [{ time: P1 - 32 * H, price: 90 }, { time: P1, price: 110 }, { time: P1 + 3 * H, price: 102 }, { time: P1 + 6 * H, price: 107 }], DOLMA = P1 + 32 * H;
const kayit = (x = {}) => ({ id: 'BTC|1H|1', coin: 'BTC', instId: 'BTC-USDT-SWAP', tf: '1H', direction: 'long', d: 1, status: 'waiting', entry: 97, stop: 92, tp1: 110, tp2: 116, atr: 1, zone: [96.7, 97.3], sentAt: T0, addedAt: T0, updatedAt: T0, expireHours: 72, sure: sureYap(PTS), ...x });
const mum = (i, o, h, l, c) => ({ time: T0 + i * H, open: o, high: h, low: l, close: c, volume: 1 });
const duz = (n, p = 100) => Array.from({ length: n }, (_, i) => mum(i + 1, p, p + 0.5, p - 0.5, p));
const M = (cs) => new Map([['BTC-USDT-SWAP|1H', cs]]), adim = (w, defter, cs, now) => takipAdimi({ items: [w], deleted: [] }, defter, M(cs), now), sure = (r) => r.notlar.filter((n) => n.keys.includes('sure'));

test('süre: sayaç, tam dolma anı ve hoca tanımıyla aynı an', () => {
  const s = sureYap(PTS), a = sureOku(s, P1 + 14 * H);
  assert.deepEqual([a.itki, a.dolma, a.gecen, a.kalan, a.doldu], [32 * H, DOLMA, 14 * H, 18 * H, false]); assert.equal(a.oran, 14 / 32);
  assert.equal(sureOku(s, DOLMA - 1).doldu, false); assert.equal(sureOku(s, DOLMA).doldu, true); assert.equal(sureOku(s, DOLMA + 99 * H).oran, 1);
  const h = { madde: [{ id: 'yavas', ok: null, bekler: true, metin: '' }, { id: 'c', ok: null, bekler: true, metin: '' }], hal: 'bekle' };
  for (const t of [DOLMA - 1, DOLMA, DOLMA + 1]) assert.equal(hocaCanli(h, PTS, t).hal === 'yavas', sureOku(s, t).doldu);
  // hocaKontrol: son mumun açılışı dolma anına ilk vardığında "yavas" olur (fiyat bölgeye gelmeden)
  const yol = Array.from({ length: 80 }, (_, i) => ({ time: i * H, open: 100, high: 100.5, low: 99.5, close: 100, volume: 1 })), pts = [{ i: 10, price: 90 }, { i: 30, price: 110 }, { i: 33, price: 102 }, { i: 36, price: 107 }], z = sureYap(pts.map((p) => ({ time: p.i * H, price: p.price })));
  for (const son of [48, 49, 50, 51]) assert.equal(hocaKontrol({ mum: yol, pts, giris: 90, atr: 1, son }).hal === 'yavas', sureOku(z, son * H).doldu, String(son));
});
test('süre: büyük itkinin dolma anı; X, üçgen, eksik ve bozuk veri', () => {
  const b = sureOku(sureYap(PTS, { t: P1 - 80 * H }), DOLMA); assert.equal(b.doldu, true); assert.equal(b.buyuk.doldu, false); assert.equal(b.buyuk.dolma, P1 + 80 * H);
  assert.equal(sureYap(PTS, { t: PTS[0].time }).buyuk, undefined); assert.equal(sureYap(PTS.slice(0, 3)), null); assert.equal(sureYap(null), null); assert.equal(sureYap([PTS[1], PTS[0], PTS[2], PTS[3]]), null);
  assert.equal(sureKaydi({}), null); assert.equal(sureKaydi({ sure: { p0: 'x' } }), null); assert.equal(sureKaydi({ tur: 'x', pts: PTS }), null); assert.deepEqual(sureKaydi({ pts: PTS }), sureYap(PTS));
  assert.deepEqual(sureEkle(kayit(), { tur: 'e', pts: PTS }, T0), {}); assert.equal(kartSuresi({ tur: 'x', pts: PTS }, {}), null);
});
test('süre: itki ucu aşımı iki yönde; eşit fiyat aşım değil, P1 mumu sayılmaz, kayda kalıcı yazılır', () => {
  const s = sureYap(PTS), k = sureYap(PTS.map((p) => ({ ...p, price: 200 - p.price })));
  assert.equal(asimBul(s, [{ time: P1, high: 111, low: 100 }, { time: P1 + H, high: 110, low: 100 }]), null); assert.equal(asimBul(s, [{ time: P1 + H, high: 110.01, low: 100 }]), P1 + H);
  assert.equal(k.d, -1); assert.equal(asimBul(k, [{ time: P1 + H, high: 100, low: 90 }]), null); assert.equal(asimBul(k, [{ time: P1 + H, high: 100, low: 89.9 }]), P1 + H);
  // işlem açıkken aşım, sonra geri dönüş: kapanmayan kayıtta da geçersiz kalır
  const w = updateWatch(kayit({ status: 'active', activeAt: T0, filledAt: T0, tp1: 112 }), [mum(1, 100, 111, 99, 100)], T0 + 2 * H).item; assert.equal(w.status, 'active'); assert.equal(w.sure.asim, T0 + H);
  assert.equal(sureVakti(w, duz(3), DOLMA), null);
});
test('süre: bekleyen giriş süre dolmadan bitecekse yalnız o kayıtta uzar', () => {
  const w = { status: 'waiting', expireHours: 24 }, k = (saat) => ({ pts: PTS.map((p, i) => (i ? p : { ...p, time: P1 - saat * H })) });
  assert.equal(sureEkle(w, k(32), T0).expireHours, undefined);                                   // 22 saat kaldı, 24 yeter
  assert.equal(sureEkle(w, k(33.5), T0).expireHours, 48); assert.equal(sureEkle(w, k(34), T0).expireHours, 48); assert.equal(sureEkle(w, k(60), T0).expireHours, 74);  // sınıra yapışık (23,5) · tam (24) · 50 saat
  assert.equal(sureEkle({ ...w, status: 'active' }, k(60), T0).expireHours, undefined); assert.ok(sureEkle({ ...w, status: 'active' }, k(60), T0).sure);
  // Uzamayan kayıt süresi dolmadan kapanır ve haber gitmez; uzayan açık kalır ve haber gider
  const e = sureEkle(w, k(60), T0), D = P1 + 60 * H, cs = duz(50);
  const eski = adim(kayit({ expireHours: 24, sure: e.sure }), { 'BTC|1H|1': [] }, cs, D); assert.equal(eski.belge.items[0].status, 'expired'); assert.equal(sure(eski).length, 0);
  const yeni = adim(kayit({ expireHours: 24, ...e }), { 'BTC|1H|1': [] }, cs, D); assert.equal(yeni.belge.items[0].status, 'waiting'); assert.equal(sure(yeni).length, 1);
});
test('süre bildirimi: tam dolma anında bir kez, yeniden başlatmada yinelenmez', () => {
  const cs = duz(22), a = adim(kayit(), {}, cs, DOLMA - 1); assert.equal(a.notlar.length, 0);
  const b = adim(a.belge.items[0], a.defter, cs, DOLMA); assert.equal(sure(b).length, 1); assert.ok(b.degisti);
  const m = takipBildirimi(b.notlar[0], b.belge.items[0]); assert.equal(m.baslik, 'BTC 1H Long'); assert.match(m.govde, /^Düzeltme süresi doldu: 32 saat süren itki kadar sürdü\. Girişe %3,1 var\.\n/); assert.equal(m.etiket, 'takip-BTC|1H|1-sure'); assert.match(sureMetni({ ...b.belge.items[0], tur: 'd4' }, sureOku(sureYap(PTS), P1 + 32 * H), 100), /süren 3\. dalga kadar sürdü/);
  assert.doesNotMatch(m.govde, /\bal\b|\bsat\b|long aç|gir\b/i);
  // yeniden başlatma: defter ve belge diskten okunur; stepDoc taşı budamaz
  const [belge, defter] = JSON.parse(JSON.stringify([b.belge, b.defter])); assert.ok(defter['BTC|1H|1'].includes('sure'));
  let r = { belge, defter }; for (const t of [1, 60e3, H]) { r = takipAdimi(r.belge, r.defter, M(cs), DOLMA + t); assert.equal(sure(r).length, 0); assert.ok(r.defter['BTC|1H|1'].includes('sure')); }
  const g = takipAdimi(r.belge, r.defter, M([...cs, mum(24, 100, 100, 96.5, 98)]), DOLMA + 3 * H); assert.deepEqual(g.notlar.map((n) => n.keys), [['active']]); assert.ok(g.defter['BTC|1H|1'].includes('sure'));
});
test('süre bildirimi: gitmediği durumlar', () => {
  const cs = duz(22), yok = (w, now = DOLMA, m = cs) => assert.equal(sure(adim(kayit(w), {}, m, now)).length, 0, JSON.stringify(w));
  for (const status of ['done', 'stopped', 'expired', 'missed', 'timeout', 'be', 'knife']) yok({ status });
  yok({ addedAt: DOLMA, sentAt: DOLMA }); yok({ addedAt: DOLMA + H, sentAt: DOLMA + H }, DOLMA + 2 * H);          // eklendiğinde zaten dolmuş
  yok({ status: 'active', activeAt: T0, filledAt: T0, tp1: 112 }, DOLMA, [...duz(20), mum(21, 100, 110.5, 99.5, 100)]);        // P1 aşıldı
  yok({ sure: undefined }); yok({ sure: { p0: null } }); yok({}, DOLMA + SURE_ESKI + 1);
  const r = takipAdimi({ items: [kayit()], deleted: [] }, {}, new Map(), DOLMA); assert.equal(r.notlar.length, 0); assert.equal(sure(takipAdimi(r.belge, r.defter, M(cs), DOLMA + 60e3)).length, 1);   // mum alınamadı → sonraki turda
});
test('süre bildirimi: metin fiyatın yerini ve büyük itkiyi söyler', () => {
  const g = (w, cs = duz(22)) => sure(adim(kayit(w), { 'BTC|1H|1': ['active'] }, cs, DOLMA))[0].texts[0];
  assert.match(g({ status: 'active', activeAt: T0 + H, filledAt: T0 + H }), /İşleme süre dolmadan girildi, işlem açık\.$/);
  assert.match(g({ sure: sureYap(PTS, { t: P1 - 80 * H }) }), /Büyük itkiye göre süre 2 gün sonra dolar\.$/);
  assert.match(g({}, duz(22, 97.7).map((m) => ({ ...m, low: 97.2, close: 97.2 }))), /Fiyat bölgede, giriş dolmadı\./);
});
test('süre: birleştirmede kaybolmaz, eski kayıt bozulmaz', () => {
  const w = kayit({ sure: { ...sureYap(PTS), asim: 5 }, expireHours: 91 }), y = belgeBirlestir({ items: [w] }, { items: [kayit({ updatedAt: T0 - 1, sure: undefined })] }).items[0];
  assert.deepEqual(y.sure, w.sure); assert.equal(y.expireHours, 91); assert.deepEqual(mergeDocs({ items: [kayit({ updatedAt: 1 })] }, { items: [w] }).items[0].sure, w.sure);
  const e = kayit({ sure: undefined }); delete e.sure; const r = updateWatch(e, duz(3), T0 + 4 * H).item; assert.ok(!('sure' in r)); assert.equal(r.status, 'waiting'); assert.equal(kayitSuresi(e, { acik: true, fiyat: 100 }), null); assert.equal(sureBlok({}), '');
});
test('süre: ekran metni', () => {
  assert.equal(sureOrani(sureOku(sureYap(PTS), P1 + 31.9 * H)), '31 / 32 saat'); assert.equal(sureOrani({ itki: 108 * H, gecen: 50 * H }), '2 / 4,5 gün'); assert.equal(sureOrani({ itki: 45 * 60e3, gecen: 60e3 }), '1 / 45 dk');
  assert.equal(sureYazi(18 * H, Math.ceil), '18 saat'); assert.equal(sureYazi(30e3, Math.ceil), '1 dk'); assert.equal(sureYazi(80 * H), '3,3 gün'); assert.equal(sureKalan({ itki: 104 * H, kalan: 65 * H }), '2,8 gün'); assert.equal(sureKalan({ itki: 104 * H, kalan: 20 * H }), '20 saat'); assert.equal(sureKalan({ itki: 32 * H, kalan: 30 * H }), '30 saat');
  const v = (x = {}) => ({ sure: { ...kartSuresi({ pts: PTS }, { fiyat: 100, hoca: { hal: 'bekle' } }, P1 + 14 * H), ...x } });
  assert.match(sureBlok(v()), /Düzeltme 14 \/ 32 saat.*18 saat kaldı.*width: 43\.8%.*Dolma anı/); assert.match(sureBlok(v({ erken: 'bolge' })), /Fiyat bölgeye süre dolmadan geldi/); assert.match(sureBlok(v({ doldu: true })), /class="sr doldu".*Süre tamam/);
  for (const uzun of [false, true]) for (const [erken, m] of [['bolge', /Süre sonradan doldu, fiyat erken gelmişti/], ['giris', /Süre sonradan doldu, işleme erken girilmişti/]]) { const h = sureBlok(v({ doldu: true, erken }), { uzun }); assert.match(h, m); assert.doesNotMatch(h, /Süre tamam|kadar sürdü|süre dolmadan| doldu">/); }   // tek cümle, yeşil değil
  assert.equal(kartSuresi({ pts: PTS }, { fiyat: 100, hoca: { hal: 'hizli' } }).erken, 'bolge'); assert.match(sureBlok({ sure: kartSuresi({ pts: PTS }, { fiyat: 111 }) }), /sayımı geçersiz/);
  assert.equal(kayitSuresi(kayit({ status: 'active', activeAt: T0 }), { acik: true, fiyat: 100 }, T0).erken, 'giris'); assert.equal(kayitSuresi(kayit(), { acik: true, fiyat: 97.2, yer: 'bolgede' }, T0).erken, 'bolge'); assert.equal(kayitSuresi(kayit(), { acik: false }), null);
});
test('süre: noktası saklı eski açık kayıt tamamlanır, beklemesi süreye yeter ve haber gider', () => {
  const pts = PTS.map((p, i) => (i ? p : { ...p, time: P1 - 60 * H })), e = kayit({ expireHours: 24, pts }); delete e.sure;
  const y = sureTamamla(e, T0, 24), D = P1 + 60 * H; assert.ok(y.sure); assert.ok(e.sentAt + y.expireHours * H > D + 20 * H); assert.equal(sureTamamla(y, T0, 24), y);
  assert.equal(sureTamamla({ ...e, tur: 'x' }, T0, 24).sure, undefined); assert.equal(sureTamamla({ ...e, status: 'active' }, T0, 24).expireHours, 24); assert.equal(sureTamamla({ ...e, pts: undefined }, T0, 24).sure, undefined);
  const r = adim(e, { 'BTC|1H|1': [] }, duz(5), T0 + 6 * H); const s = adim(r.belge.items[0], { 'BTC|1H|1': [] }, duz(50), D); assert.equal(s.belge.items[0].status, 'waiting'); assert.equal(sure(s).length, 1);
});
