// Fi uygulamasının durumu ve veri işleri (DOM çizmez): kurulum listesi, canlı fiyat, takip kaydı, tarama, check list.
// Kurallar mevcut modüllerden gelir (watch.js, refresh.js, plan.js, checklist.js, scanner.js); burada yeni izleme kuralı yoktur.
// Değişince yay(tür) çağrılır: 'kurulum' · 'fiyat' · 'takip' · 'bulut' · 'tara' · 'ilerleme' · 'kontrol' · 'hane' · 'olay'.
import { runScan, okxProvider, barsFor } from '../../scan/scanner.js';
import { checklistOf, pathObstacles, pathOverlay } from '../../scan/checklist.js?v=12';
import { structureOverlay } from '../../detectors/structure.js';
import { makeContext } from '../../scan/context.js';
import { runDetectors } from '../../scan/registry.js';
import { UP_TF } from '../../scan/regime.js';
import { buildPlan } from '../../../bot/plan.js';
import { clustersOf } from '../../../bot/fibalert.js';
import { scenarioSignal } from '../../scan/scenario.js';
import { satirOf, hepsiAlt, kurulumSirala, ayir, ayniYapi, FI_KURAL } from '../../scan/setups.js';
import { stopSec, tepeSecenegi } from '../../scan/tepestop.js';
import { d4Canli } from '../../scan/dalga4.js';
import { icIceBagla, icCanli, gizliTarayici } from '../../scan/icice.js';
import { GEVSEK } from '../../scan/gevsek.js';
import { yapiOku } from '../../scan/yapi.js';
import { oku } from './okuma.js?v=1';
import { hocaSay, hocaCanli, cDegil } from '../../scan/hoca.js';
import { donusOku, donusCanli } from '../../scan/donus.js';
import { altCek } from '../../scan/altdilim.js';
import { sureEkle } from '../../scan/sure.js';
import { kartSuresi, kayitSuresi } from './sure.js?v=1';
import { makeWatch, makeManualWatch, watchR, isOpen, loadWatch, saveWatch, mergeImport, syncWatchCloud, onWatchCloud, watchEarlyOf, watchEarlyR, watchThree, watchStatusText } from '../../watch/watch.js?v=12';
import { watchGroups, applyWatchCandles, watchEventLine, dolumMumlari } from '../../watch/refresh.js?v=1';
import { TIMEFRAMES, setKaynak, getCandles } from '../../data/okx.js';
import { kaynakSec, sunucuVar } from '../../sync/server.js';
import { fixtureProvider } from '../../data/fixture.js';
import { loadSettings, saveSettings, effectiveDetectors } from '../settings.js';
import { fillChance } from '../../scan/fillchance.js?v=1';
import { katmanlarOf, kurulumSinyali } from './cizim.js?v=1';
import { sayi, haneOf, yer, yalnizFi, konum, uzaklik, kurulumBul, rKat, cevir, neden, hataMetni, sinirGecti } from './bicim.js?v=1';

export const FIXTURE = new URLSearchParams(location.search).get('fixture') === '1';
const saglayici = FIXTURE ? fixtureProvider : okxProvider;

export const D = {
  borsa: 'OKX', sunucu: false,
  ayar: loadSettings(),
  kur: { yukleniyor: true, liste: [], uzakStop: [], tfs: ['1H', '4H'] },
  fiyat: new Map(),                                                  // instId → { p, at }
  watch: loadWatch(), esit: '',                                      // esit: son eşitleme mesajı
  cache: new Map(),
  tara: { satirlar: [], suruyor: false, ilerleme: null, iptal: null, ozet: null, hata: '' },
};
const dinleyen = new Set();
export const dinle = (f) => { dinleyen.add(f); return () => dinleyen.delete(f); };
export const yay = (tur, veri) => { for (const f of [...dinleyen]) f(tur, veri); };
export const ayarla = (y) => { D.ayar = { ...D.ayar, ...y }; saveSettings(D.ayar); };

// ------------------------------------------------------------------ kaynak ve fiyat hanesi
let bybit = null, sozlesme = null, kaynakHazir = null;
export function kaynagiSec() {
  return (kaynakHazir = kaynakSec(setKaynak).then(async (b) => {
    D.borsa = b; D.sunucu = b === 'Bybit';
    if (D.sunucu) { bybit = await import('../../data/bybit.js'); bybit.getSozlesmeler().then((m) => { sozlesme = m; yay('hane'); }).catch(() => {}); }
    return b;
  }));
}
export const haneBul = (coin, ref, h) => haneOf(Number.isInteger(h) ? h : sozlesme?.get(`${coin}USDT`)?.hane, ref);
/** Bybit sözleşmesinin miktar adımı ve alt sınırları; bilinmiyorsa null. */
export const sozlesmeOf = (coin) => sozlesme?.get(`${coin}USDT`)?.miktar || null;

/** Alt dilim mumları (dalganın içini saymak için), canlı mum dahil. */
export const altMum = async (instId, d, n) => {
  const a = `${instId}|${d}`, v = altBellek.get(a); if (v && v.n >= n && Date.now() - v.at < TIMEFRAMES[d].ms / 2) return v.m;
  const r = await saglayici.candles(instId, d, n), m = r.live ? [...r.candles, r.live] : r.candles; if (altBellek.size > 7) altBellek.delete(altBellek.keys().next().value); altBellek.set(a, { m, n, at: Date.now() }); return m;
};
const altBellek = new Map();                                         // taramanın mum önbelleğinden ayrı, en çok 8 seri
/** Mumlar: tarama önbelleği tazeyse ondan. yas: kabul edilen en büyük yaş (ms). */
export async function mumlar(instId, tf, { sayi, yas = TIMEFRAMES[tf].ms / 4, bas = Infinity } = {}) {
  const key = `${instId}|${tf}`, now = Date.now();
  let v = D.cache.get(key);
  if (!v || now - v.at > yas || (v.candles[0]?.time ?? Infinity) > bas) {
    const r = await saglayici.candles(instId, tf, sayi || barsFor(tf)); v = { candles: r.candles, live: r.live, at: Date.now() }; D.cache.set(key, v);
  }
  return v;
}
const hepsi = (v) => (v.live ? [...v.candles, v.live] : v.candles);
const kisaMum = (v, n = 400) => hepsi(v).slice(-n).map((m) => [m.time, m.open, m.high, m.low, m.close]);

// ------------------------------------------------------------------ canlı fiyat
let fiyatSurer = null;
/** Verilen coinlerin son fiyatı. Bybit: tek istek; OKX: coin başına son dakikalık mum. */
export function fiyatTazele(ids) {
  const l = [...new Set(ids)].filter(Boolean);
  if (!l.length || FIXTURE) return Promise.resolve();
  return (fiyatSurer ||= (async () => {
    await kaynakHazir;
    if (bybit) {
      const m = await bybit.getSozlesmeler(), s = l.map((id) => [id, bybit.sembolBul(id.replace(/-USDT-SWAP$/, ''), m)]).filter((x) => x[1]);
      const cevap = s.length > 4 ? [await bybit.bybitGet('tickers', {})] : await Promise.all(s.map(([, x]) => bybit.bybitGet('tickers', { symbol: x.sembol })));
      const son = new Map(cevap.flatMap((c) => c.result.list).map((x) => [x.symbol, +x.lastPrice])), at = Date.now();
      for (const [id, x] of s) if (son.get(x.sembol) > 0) D.fiyat.set(id, { p: son.get(x.sembol) / x.carpan, at });
    } else {
      await Promise.all(l.slice(0, 12).map(async (id) => { const r = await getCandles(id, TIMEFRAMES['1m'], 2), c = r.live || r.candles.at(-1); if (c) D.fiyat.set(id, { p: c.close, at: Date.now() }); }));
    }
  })().catch((e) => console.warn('Fiyat:', e.message)).finally(() => { fiyatSurer = null; yay('fiyat'); seviyeGecildi(); }));
}
const canli = (instId, p, at) => { const c = D.fiyat.get(instId); return c && c.at >= (at || 0) ? { fiyat: c.p, fiyatAt: c.at } : { fiyat: p, fiyatAt: at }; };

// ------------------------------------------------------------------ açılış kurulumları
let kurSurer = null;
/** Bildirim ayarı değişti: eldeki liste eski ayarın; sunucu hemen yeniden tarar. */
export const ayarDegisti = () => { D.kur = { ...D.kur, bitti: null, liste: [], uzakStop: [], ayarAt: Date.now() }; setTimeout(kurulumYukle, 400); };
const SAKLI = 'fi-kurulum-v1';
export function kurulumYukle() { return (kurSurer ||= kurulumKos().catch((e) => { D.kur = { ...D.kur, yukleniyor: false, hata: e.message }; }).finally(() => { kurSurer = null; yay('kurulum'); })); }
async function kurulumKos() {
  if (!FIXTURE && D.kur.kaynak !== 'istemci') {
    let r, j = null;
    try { r = await fetch('api/kurulumlar', { cache: 'no-store', signal: AbortSignal.timeout(12000) }); if (r.ok) j = await r.json(); } catch { D.kur = { ...D.kur, yukleniyor: false, ag: true }; return; }
    if (Array.isArray(j?.kurulumlar)) {
      D.kur = { kaynak: 'sunucu', acik: j.acik, tfs: j.tfs || [], coin: j.coin, bitti: j.bitti, hata: j.hata, liste: j.kurulumlar, uzakStop: j.uzakStop || [], bildirilen: j.bildirilen || [], ayarAt: D.kur.ayarAt };
      if (!D.sunucu) kaynagiSec();                                   // açılışta sunucuya ulaşılamamıştı
      return;
    }
    if (r.status !== 404 && r.status !== 405) { D.kur = { ...D.kur, yukleniyor: false, ag: true }; return; }
  }
  await istemciTara();
}
/** Sunucu yoksa (GitHub Pages) aynı kural bu cihazda çalışır; sonuç 10 dakika saklanır. */
async function istemciTara() {
  if (D.kur.bitti && Date.now() - D.kur.bitti < 14 * 60e3) return;
  if (!FIXTURE && !D.kur.bitti) { try { const s = JSON.parse(sessionStorage.getItem(SAKLI)); if (s && Date.now() - s.bitti < 10 * 60e3) { D.kur = { kaynak: 'istemci', acik: true, ...s }; return; } } catch { /* yok */ } }
  const tfs = ['1H', '4H'], once = D.kur.liste;
  D.kur = { ...D.kur, kaynak: 'istemci', acik: true, tfs, yukleniyor: !D.kur.bitti, ag: false, ilerleme: [0, 0] }; yay('kurulum');
  await kaynakHazir;
  let coinler;
  try { coinler = await saglayici.topCoins(50); } catch (e) { D.kur = { ...D.kur, yukleniyor: false, ilerleme: null, hata: e.message, liste: once }; return; }
  const isler = coinler.flatMap((c) => tfs.map((tf) => [c, tf])), top = isler.length, l = [];
  let n = 0, hata = 0, ilk = '';
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let j; (j = isler.shift());) {
      const [c, tf] = j;
      try { const v = await mumlar(c.instId, tf); l.push(...await hepsiAlt({ coin: c.coin, instId: c.instId, tf, candles: v.candles, live: v.live }, (d, n) => altMum(c.instId, d, n))); } catch (e) { hata++; ilk ||= e.message; }
      D.kur.ilerleme = [++n, top]; yay('ilerleme');
    }
  }));
  const { kartlar, uzakStop } = ayir(l), s = { tfs, coin: coinler.length, bitti: Date.now(), hata: hata >= top ? ilk || 'ulaşılamadı' : hata || null, liste: icIceBagla(kurulumSirala(kartlar)), uzakStop: kurulumSirala(uzakStop) };
  const sakla = (x) => { if (!FIXTURE && hata < top) try { sessionStorage.setItem(SAKLI, JSON.stringify(x)); } catch { /* sığmadı */ } };
  D.kur = { kaynak: 'istemci', acik: true, ...s }; sakla(s);
  // 1D ve 15m yalnız iç içe bağ için, liste göründükten sonra
  gizliT.ara(s.liste, tfs, 20000).then((g) => { const liste = icIceBagla(s.liste, g); if (D.kur.bitti !== s.bitti || !g.length) return; D.kur = { ...D.kur, liste }; sakla({ ...s, liste }); yay('kurulum'); }).catch((e) => console.warn('İç içe', e));
}
const gizliT = gizliTarayici((instId, tf, n) => saglayici.candles(instId, tf, n));

// ------------------------------------------------------------------ görünümler (ekranın kullandığı ortak biçim)
const erkenOf = (p) => { const e = p.early != null ? p : watchEarlyOf(p); if (e.early == null) return {}; const x = { ...p, ...e }; return { erken: e.early, erkenR: watchEarlyR(x), pay: e.earlyPortion, uc: watchThree(x) ? e.midPortion : null }; };
const bozulan = new Set();   // canlı fiyatla C'yi geçtiği görülen üçgenler: fiyat dönse de sonraki taramaya kadar bozuk kalır
/** Kurulum, bu cihazda seçili stop yeriyle; v.ham da seçili stoplu kurulumdur, aşağıdaki her şey (plan, kontrol listesi, takip) ondan okur. */
export function gorunumK(k) {
  k = stopSec(k, D.ayar.stopYeri);
  const t = tepeSecenegi(k.asil || k), v = { tip: 'k', id: k.key, coin: k.coin, tf: k.tf, instId: k.instId, yon: k.yon, hane: haneBul(k.coin, k.giris, k.hane), ...canli(k.instId, k.fiyat, D.kur.bitti), atr: k.atr, giris: k.giris, stop: k.stop, h1: k.h1, h2: k.h2, bolge: k.sig.zone, mum: k.mum, pts: k.pts, engel: k.engel, not: k.sig.note, puan: k.puan, hoca: k.hoca, tur: k.tur, igne: k.igne, ...(k.tur === 'e' ? { ucgenC: k.sig.invalidation } : {}), degme: k.degme, es: k.es, ham: k, ...(k.fiStop != null ? { stopYeri: k.stopYeri, fiStop: k.fiStop } : {}), ...(t ? { stopSec: t.stop ? { fi: k.fiStop ?? k.stop, tepe: +t.stop.toPrecision(6) } : t } : {}) };
  if (!k.engel) Object.assign(v, erkenOf({ d: k.yon === 'long' ? 1 : -1, tf: k.tf, entry: k.giris, stop: k.stop, tp1: k.h1, tp2: k.h2 }));
  // Son mum hâlâ açıksa fiyatla birlikte yürür
  const s = v.mum?.at(-1), ms = TIMEFRAMES[k.tf]?.ms;
  if (s && v.fiyatAt > (D.kur.bitti || 0) && v.fiyatAt < s[0] + ms) v.mum = [...v.mum.slice(0, -1), [s[0], s[1], Math.max(s[2], v.fiyat), Math.min(s[3], v.fiyat), v.fiyat]];
  const iz = `${k.key}|${D.kur.bitti}`; v.fib = k.sig; if (bozulan.has(iz)) v.bozuldu = true; bitir(v); if (v.yer === 'bozuk') bozulan.add(iz);
  if (['bolgede', 'gecti', 'stop'].includes(v.yer)) v.hoca = hocaCanli(k.hoca, k.pts, v.fiyatAt || Date.now());
  if (k.tur === 'd4') v.hoca = d4Canli(k, v.fiyat, v.fiyatAt || Date.now());
  if (v.yer === 'bozuk' && k.hoca?.madde) { const madde = k.hoca.madde.map((m) => (m.id === 'rsi' ? { id: m.id, ad: m.ad, ok: null, metin: 'Üçgen bozuldu; RSI artık bu giriş için onay sayılmaz.' } : m)); v.hoca = { ...k.hoca, madde, n: madde.filter((m) => !m.sart && m.ok === true).length }; }
  if (sinirGecti(v, v.hoca?.sinir)) v.hoca = cDegil(v.hoca);
  v.sure = kartSuresi(k, v);
  if (k.ic) v.ic = icCanli(k, v.fiyat).map(icStop);
  if (k.donus && !['stop', 'bozuk'].includes(v.yer)) v.donus = donusCanli(k.donus, v.fiyat, ['bolgede', 'gecti'].includes(v.yer));
  return v;
}
/** İç içe bağdaki öteki kurulumun stopu kendi kartındakiyle aynı yazılır; kartı olmayanınki Fi'nin stopudur. */
const icStop = (x) => {
  if (D.ayar.stopYeri !== 'tepe') return x; const k = x.kart && D.kur.liste.find((y) => y.key === x.key); if (!k) return { ...x, stopAd: "Fi'nin stopu" };
  const s = stopSec(k, 'tepe'); return s.stopYeri ? { ...x, stop: s.stop, stopAd: `Stop (${k.yon === 'short' ? 'son tepe' : 'son dip'})` } : x;
};
/** R'ler yuvarlanmamış seviyelerden; fiyatın yeri tek işlevden. */
const bitir = (v) => { if (v.giris != null) { v.rr1 = rKat(v, v.h1); v.rr2 = rKat(v, v.h2); } v.yer = yer(v); return v; };
export function gorunumW(w) {
  const acik = isOpen(w), c = acik ? canli(w.instId, w.lastPrice, w.updatedAt) : { fiyat: w.lastPrice, fiyatAt: w.updatedAt }, m = D.cache.get(`${w.instId}|${w.tf}`);
  const v = bitir({ tip: 't', id: w.id, coin: w.coin, tf: w.tf, instId: w.instId, yon: w.direction, hane: haneBul(w.coin, w.entry), ...c, atr: w.manual ? 0 : w.atr, giris: w.entry, stop: w.stop, ...(w.stopYeri ? { stopYeri: w.stopYeri } : {}), h1: w.tp1, h2: w.tp2, ...(w.early != null ? erkenOf(w) : {}),
    bolge: w.zone, mum: m && kisaMum(m), girdi: w.activeAt, kapandi: acik ? null : w.closedAt, acik, bekliyor: w.status === 'waiting' || w.status === 'confirming', R: watchR({ ...w, lastPrice: c.fiyat }), durum: cevir(watchStatusText(w)).replace(' — tamam', ' görüldü').replace(/^Bekliyor$/, 'Giriş bekliyor'), ham: w });
  v.sure = kayitSuresi(w, v); return v;
}
export function gorunumR(r) {
  const p = planOf(r), v = { tip: 's', id: `${r.coin}|${r.tf}`, coin: r.coin, tf: r.tf, instId: r.instId, yon: r.direction, hane: haneBul(r.coin, r.price), ...canli(r.instId, r.price, D.tara.ozet?.at), atr: r.atr, bolge: r.best?.zone, mum: kisaMum(D.cache.get(`${r.instId}|${r.tf}`) || r), puan: r.score, ham: r };
  if (p) Object.assign(v, { giris: p.entry, stop: p.stop, h1: p.tp1, h2: p.tp2, bolge: p.zone, onde: p.onde ?? null, ...erkenOf(p), fib: r.best.signals.find((s) => /^fib\|cluster/.test(s.id) && Math.abs(s.stop / p.stop - 1) < 1e-4), dolma: p.inZone ? null : fillChance(p.d, v.fiyat, p.entry, p.tp1) });
  else v.planYok = planNeden(r);
  return bitir(v);
}
const yapilar = new WeakMap();
/** Tara satırının okuması: aynı coin ve dilimde alınabilir kurulum kartı varsa (puan ters yönde olsa da) onun yönü ve sayıları, yoksa hocanın yapısı, yoksa plan. */
export function okuR(r) {
  if (!yapilar.has(r)) { const t = effectiveDetectors({ ...D.ayar, preset: 'all', detectors: null, weights: {} }).detectorOpts, e = D.tara.dedektor; yapilar.set(r, yapiOku(r, { detectorOpts: t, calisti: !!e?.ids.includes('elliott') && JSON.stringify(e.detectorOpts) === JSON.stringify(t) })); }   // hazır arama ne olursa olsun yapı aynı ayarla okunur
  const l = D.kur.liste.filter((k) => k.coin === r.coin && k.tf === r.tf && !k.engel).map(gorunumK), kart = l.find((k) => k.yon === r.direction) || l.find((k) => !['stop', 'bozuk', 'hedef'].includes(k.yer)) || null, p = planOf(r);
  return { ...oku(r, { plan: p, planYok: p ? '' : planNeden(r), kart, yapi: yapilar.get(r), say: kart?.hoca?.madde ? hocaSay(kart.hoca) : null, fiyat: canli(r.instId, r.price, D.tara.ozet?.at).fiyat }), hane: haneBul(r.coin, r.price) };
}
/** Taramayı değiştiren ayarların izi: farklıysa eldeki liste eski ayarın. */
export const ayarIzi = (s) => JSON.stringify([s.preset, s.detectors, s.weights, s.timeframes, String(s.universe), s.universe === 'manual' ? s.manualCoins : '', s.ew]);
/** Tara satırının konumu: ayrıntıyla aynı fiyat ve aynı işlev. */
export const konumR = (r) => { const p = planOf(r); return p ? konum({ yon: r.direction, giris: p.entry, stop: p.stop, h1: p.tp1, bolge: p.zone, atr: r.atr, ...canli(r.instId, r.price, D.tara.ozet?.at) }) : 'Plan yok'; };
/** Aynı coinin açılışta görünen öteki kurulum kartları. */
export const coindeki = (v) => D.kur.liste.filter((k) => k.coin === v.coin && k.key !== v.id).map(gorunumK).filter((k) => !k.engel && !['stop', 'bozuk', 'hedef'].includes(k.yer));
/** Stopu takip sınırından uzak olduğu için kart olmayan kurulumlar, girişe yakın olan önce. Stopu ya da hedef 1'i geçen ve bu arada kart olan düşer. */
export const uzakStoplar = () => (D.kur.uzakStop || []).filter((k) => !D.kur.liste.some((x) => x.key === k.key || ayniYapi(x, k))).map(gorunumK).filter((v) => !['stop', 'bozuk', 'hedef'].includes(v.yer)).sort((a, b) => uzaklik(a) - uzaklik(b));
/** Kurulum anahtarı → kayıt: önce kartlar, sonra stopu uzak olanlar, en son aynı coin, dilim ve yöndeki kart. */
export const kurulumOf = (id) => [...D.kur.liste, ...(D.kur.uzakStop || [])].find((k) => k.key === id) || kurulumBul(D.kur.liste, id);
export const takiptekiler = () => D.watch.filter(isOpen);
/** Bu kurulum zaten takipte mi: aynı coin, dilim, yön ve (yarım ATR içinde) aynı giriş. Elle eklenen işlemler sayılmaz. */
export const takipte = (v) => D.watch.find((w) => ayniIs(w, v));
/** Takipteki kaydın stopu ekranda seçili olandan farklıysa o stop, değilse null. */
export const takipStop = (v) => { const w = v.tip === 'k' && takipte(v); return w && sayi(w.stop, v.hane) !== sayi(v.stop, v.hane) ? w.stop : null; };
/** Listedeki geçerli 4. dalga kartlarından aynı yönde olanların sayısı. */
export const ayniYonD4 = (v) => D.kur.liste.filter((k) => k.tur === 'd4' && k.yon === v.yon && !k.engel).map(gorunumK).filter((k) => !['stop', 'bozuk', 'hedef'].includes(k.yer)).length;
const ayniIs = (w, v) => { const g = v.giris ?? planOf(v)?.entry; return !w.manual && w.coin === v.coin && (w.tf === v.tf || v.es?.some((e) => e.tf === w.tf)) && w.direction === (v.yon ?? v.direction) && isOpen(w) && (g == null || Math.abs(w.entry - g) <= 0.5 * (v.atr || w.atr)); };
/** Girilmiş açık takip kaydının dönüş teyidi: kart listeden düşse de girişten beri alt dilimde sayılır. Yalnız gösterim; kayda yazılmaz. */
export async function takipDonusu(w) {
  if (w.manual || !isOpen(w) || !w.activeAt || !(w.atr > 0) || !TIMEFRAMES[w.tf]) return null;
  const ms = TIMEFRAMES[w.tf].ms, bas = Math.floor(w.activeAt / ms) * ms;
  return donusOku({ alt: await altCek(w.tf, bas, (d, n) => altMum(w.instId, d, n)), tf: w.tf, bas, d: w.direction === 'long' ? 1 : -1, atr: w.atr });
}
/** Girişi bekleyen takip kaydının listedeki güncel kurulumu: okuması girene kadar değişir. */
export const guncelKurulum = (w) => { const k = ['waiting', 'confirming'].includes(w.status) && D.kur.liste.find((x) => (x.tur || '') === (w.tur || '') && ayniIs(w, x)); return k ? gorunumK(k) : null; };
export { isOpen };

/** Kurulumun mumlu satırı (gelişmiş grafik, check list, paylaşım): çizimli sinyal aynı mumlardan yeniden kurulur. */
export async function kurulumSatiri(k) {
  const v = await mumlar(k.instId, k.tf), r = { ...satirOf(k), candles: v.candles, live: v.live };
  let s = null; try { s = clustersOf({ coin: k.coin, tf: k.tf, candles: v.candles, live: v.live }, FI_KURAL).find((c) => c.key === k.key)?.sig; } catch { /* çizimsiz kalır */ }
  if (s) r.best = { ...r.best, signals: [{ ...s, ...k.sig, meta: s.meta, draw: s.draw }] };
  return r;
}

// ------------------------------------------------------------------ plan, check list, grafik katmanları (app.js ile aynı)
const planlar = new WeakMap();
const planKur = (r) => { try { return buildPlan(r, GEVSEK); } catch { return { ok: false, reason: 'plan kurulamadı' }; } };
export function planOf(r) { if (!planlar.has(r)) { const p = planKur(r); planlar.set(r, p.ok ? p : null); } return planlar.get(r); }
export const planNeden = (r) => neden(planKur(r).reason || '');

export async function kontrolListesi(r) {
  const plan = planKur(r);
  if (!plan.ok) return { error: neden(plan.reason) };
  const olsun = (p) => p.catch(() => null), up = UP_TF[r.tf];
  if (!r.candles) { const v = await mumlar(r.instId, r.tf); r = { ...r, candles: v.candles, live: v.live }; }
  const [btc, ustV] = await Promise.all([olsun(mumlar('BTC-USDT-SWAP', '1D', { sayi: 120 })), up ? olsun(mumlar(r.instId, up, { sayi: up === '1D' ? 120 : barsFor(up) })) : null]);
  let smc = [];
  try { smc = runDetectors(makeContext({ candles: r.candles, live: r.live, tf: r.tf, symbol: r.coin, opts: {} }), ['fvg', 'orderblock', 'liquidity']); } catch { smc = []; }
  const c = checklistOf({ plan, candles: r.live ? [...r.candles, r.live] : r.candles, btcDaily: btc?.candles || null, upCandles: ustV?.candles || null, smc, coin: r.coin });
  // Fiyat girişi geçtiyse "bölge bekleniyor" denmez: limit emri o anda dolar
  const l = c.items.find((x) => x.id === 'limit'), [lo, hi] = plan.zone; if (l?.ok && (plan.d === 1 ? plan.price < lo : plan.price > hi)) { Object.assign(l, { ok: false, detail: 'fiyat girişi geçti; limit emri hemen dolar' }); c.n = c.items.filter((x) => x.ok === true).length; }
  return c;
}
export function katmanlar(sigs, r, s = D.ayar) {
  const m = () => makeContext({ candles: r.candles, live: r.live, tf: r.tf, symbol: r.coin, opts: {} }), son = r.candles.length - (r.live ? 0 : 1);
  let out = sigs;
  if (s.showStructure) try { out = [...out, structureOverlay(m())]; } catch { /* çizilemedi */ }
  const plan = r.best ? planKur(r) : null;
  if (plan?.ok && s.showScenario !== false) try { out = [...out, scenarioSignal(plan, son, r.price)]; } catch { /* yok */ }
  if (plan?.ok && s.showPath !== false) try { const po = pathObstacles(plan, runDetectors(m(), ['fvg', 'orderblock', 'liquidity'])); if (po.items.length) out = [...out, pathOverlay(po, son)]; } catch { /* yok */ }
  // Çizim metinleri ekrandaki adlarla: TP1 / H1 → Hedef 1
  const c = (x) => (x ? cevir(x) : x), yaz = (d) => ({ ...d, ...(d.label ? { label: c(d.label) } : {}), ...(d.text ? { text: c(d.text) } : {}), ...(d.points ? { points: d.points.map((q) => (q.label ? { ...q, label: c(q.label) } : q)) } : {}) });
  return out.map((x) => (x?.draw ? { ...x, draw: x.draw.map(yaz) } : x));
}

// ------------------------------------------------------------------ takip
let depoVar = true; try { localStorage.setItem('fi-dene', '1'); localStorage.removeItem('fi-dene'); } catch { depoVar = false; }
const taban = () => (depoVar ? loadWatch() : D.watch);
const yerel = new Map();                                             // id → { w | null, at }: eşitleme sürerken yapılan değişiklik kaybolmasın
/** Her değişiklik depodaki güncel listeden başlar: başka cihazdan yeni gelen kayıt "silindi" sayılmasın. */
export function takipDegistir(f) {
  const once = taban(), sonra = f(once), eski = new Map(once.map((w) => [w.id, w])), yeni = new Set(sonra.map((w) => w.id)), at = Date.now();
  D.watch = saveWatch(sonra);
  for (const w of D.watch) if (eski.get(w.id) !== w) yerel.set(w.id, { w, at });
  for (const id of eski.keys()) if (!yeni.has(id)) yerel.set(id, { w: null, at });
  yay('takip');
}
function uzlastir() {
  if (!depoVar) return;
  const l = loadWatch(), m = new Map(l.map((w) => [w.id, w])); let fark = false;
  for (const [id, { w, at }] of yerel) {
    if (Date.now() - at > 30e3) { yerel.delete(id); continue; }
    const v = m.get(id);
    if (!w ? v : !v || (v.updatedAt || 0) < (w.updatedAt || 0)) { fark = true; if (w) m.set(id, w); else m.delete(id); }
  }
  D.watch = fark ? saveWatch([...m.values()].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))) : l;
}
onWatchCloud((m) => { D.esit = m; uzlastir(); yay('takip'); yay('bulut', m); });
export async function takipEsitle() {
  try { await syncWatchCloud(); } catch (e) { D.esit = `Eşitlenemedi: ${e.message}`; yay('bulut', D.esit); yay('takip'); }
}
export const esitHata = () => /eşitlenemedi/i.test(D.esit);

async function mumlaGuncelle(key, cs) {
  const now = Date.now(), alt = await dolumMumlari(taban(), key, cs, now, async (id, tf, n) => { const r = await saglayici.candles(id, tf, n); return r.live ? [...r.candles, r.live] : r.candles; });
  const once = new Map(taban().map((w) => [w.id, w])), r = applyWatchCandles(taban(), key, cs, now, alt);
  takipDegistir(() => r.list);
  return r.events.map(({ id, ev, item }) => cevir(watchEventLine(once.get(id), ev, item)));
}
/** Aynı kaydın olayları tek satırda: "ETH 1H LONG: Girildi, Hedef 1 görüldü". */
function olayBildir(l) { const m = new Map(); for (const x of l) { const i = x.indexOf(': '), a = x.slice(0, i); m.set(a, [...(m.get(a) || []), x.slice(i + 2).replace(/ \(.*\)/, '')]); } yay('olay', [...m].map(([a, y]) => `${a}: ${y.at(-1)}`).join(' · ')); }
let takipSurer = null;
/** Açık kayıtları mumlarla günceller (refresh.js). taze: önbelleğe bakma. */
export function takipYenile(taze = false) { return (takipSurer ||= takipKos(taze).finally(() => { takipSurer = null; })); }
async function takipKos(taze) {
  const olay = []; let hata = 0;
  await kaynakHazir;
  for (const { key, instId, tf, since, need } of watchGroups(taban().filter(isOpen), Date.now())) {
    try { const v = await mumlar(instId, tf, { sayi: need, bas: since, ...(taze ? { yas: 15e3 } : {}) }); olay.push(...await mumlaGuncelle(key, hepsi(v))); } catch { hata++; }
  }
  if (olay.length) {
    olayBildir(olay);
    // Sunucu varsa haber zaten telefona gider; yoksa (Pages) sayfa bildirimi, yalnız izin önceden verildiyse
    try { if (!D.sunucu && 'Notification' in window && Notification.permission === 'granted') new Notification('Fi: takip listesi', { body: olay.join(' · ') }); } catch { /* iPhone desteklemez */ }
  }
  return { hata };
}
let sonGecis = 0;
/** Canlı fiyat bir seviyeyi geçtiyse mumlara hemen bakılır; durumu yine kural değiştirir. */
function seviyeGecildi() {
  if (Date.now() - sonGecis < 45e3) return;
  const gecti = takiptekiler().some((w) => {
    const p = D.fiyat.get(w.instId)?.p; if (!(p > 0)) return false;
    if (w.status === 'waiting') return w.d * (p - w.entry) <= 0 || w.d * (p - w.tp1) >= 0;
    return w.d * (p - w.stop) <= 0 || w.d * (p - w.tp2) >= 0 || (w.early != null && w.status === 'active' && w.d * (p - w.early) >= 0) || (!w.tp1At && w.d * (p - w.tp1) >= 0);
  });
  if (gecti) { sonGecis = Date.now(); takipYenile(true); }
}
/** Kurulum ya da tarama satırı → takip kaydı (app.js addWatch ile aynı alanlar). → { w } | { var } | { error } */
export async function takibeAl(satir, cizim = [], hoca = null, k = null) {
  const var_ = takipte(satir); if (var_) return { var: var_ };
  const w = makeWatch(satir); if (w.error) return { error: neden(w.error) };
  if (k) { w.pts = k.pts; if (k.tur) w.tur = k.tur; else w.stopYeri = k.stopYeri || 'fi'; if (k.d4) w.d4 = k.d4; if (k.igne) w.igne = k.igne; Object.assign(w, sureEkle(w, k, w.addedAt)); }              // RSI paneli kurulumdaki noktalarla okumaya devam etsin
  if (hoca) w.hoca = hoca;                                          // eklendiği andaki hoca kontrolü
  if (cizim.length) w.cizim = cizim;                                // kaydın ayrıntısında çizimler kalsın
  takipDegistir((l) => [w, ...l]);
  kontrolListesi(satir).then((c) => { if (!c.error) takipDegistir((l) => l.map((x) => (x.id === w.id ? { ...x, checklist: { n: c.n, of: c.of, items: c.items.map((y) => ({ id: y.id, ok: y.ok })) } } : x))); }).catch(() => {});
  return { w };
}
export const kurulumuTakibeAl = async (id) => {
  const k = D.kur.liste.find((x) => x.key === id); if (!k) return { error: 'kurulum artık listede yok' };
  if (Date.now() - (D.fiyat.get(k.instId)?.at || 0) > 30e3) await Promise.race([fiyatTazele([k.instId]), new Promise((r) => setTimeout(r, 2500))]);
  const v = gorunumK(k); if (v.yer === 'stop') return { error: yalnizFi(v) ? "Fiyat Fi'nin stopunu geçti, kurulum bitti" : 'Fiyat stopun ötesinde' };
  const mum = k.mum.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  return takibeAl(satirOf({ ...v.ham, fiyat: v.fiyat }), k.pts?.length >= 4 ? katmanlarOf([kurulumSinyali(k)], { mum, atr: k.atr, hane: haneBul(k.coin, k.giris, k.hane) }) : [], v.hoca, v.ham);
};
export const takiptenCikar = (id) => takipDegistir((l) => l.filter((w) => w.id !== id));
export const kapananlariSil = () => takipDegistir((l) => l.filter(isOpen));
export const notYaz = (id, note) => takipDegistir((l) => l.map((w) => (w.id === id && (w.note || '') !== note ? { ...w, note } : w)));
const coinAdi = (c) => String(c || '').trim().toUpperCase().replace(/[-/]?USDT(\.P)?$|-USDT-SWAP$/, '');
/** Elle ekleme için canlı fiyat. → { coin, fiyat } | { coin, yok: true } (borsada yok) | { coin, hata: true } (okunamadı) */
export async function coinFiyati(ham) {
  const coin = coinAdi(ham), id = `${coin}-USDT-SWAP`;
  if (!/^[A-Z0-9]{1,20}$/.test(coin)) return { coin, yok: true };
  try {
    await kaynakHazir;
    if (bybit) {
      const x = bybit.sembolBul(coin, await bybit.getSozlesmeler()); if (!x) return { coin, yok: true };
      const p = +(await bybit.bybitGet('tickers', { symbol: x.sembol })).result.list[0]?.lastPrice / x.carpan;
      if (!(p > 0)) return { coin, hata: true };
      D.fiyat.set(id, { p, at: Date.now() }); return { coin, fiyat: p };
    }
    const r = await saglayici.candles(id, FIXTURE ? '1H' : '1m', 2), c = r.live || r.candles.at(-1);
    return c ? { coin, fiyat: c.close } : { coin, yok: true };
  } catch (e) { return +e.code === 51001 || /51001|doesn't exist|does not exist/i.test(e.message) ? { coin, yok: true } : { coin, hata: true }; }
}
/** Formdaki sayıların kaydedilecek hâli (makeManualWatch; canli = canlı fiyat). Kaydetmez. → { w } | { error } */
export function elleOku(f) { const w = makeManualWatch(f); return w.error ? { error: neden(w.error) } : { w }; }
const ayniIslem = (a, b) => ['coin', 'tf', 'direction', 'entry', 'stop', 'tp1', 'tp2'].every((x) => a[x] === b[x]);
export function elleEkle(f) {
  let { w, error } = elleOku(f); if (error) return { error };
  if (D.watch.some((x) => isOpen(x) && ayniIslem(x, w))) return { error: 'Aynı seviyelerle bu işlem zaten listede' };
  // Kimlik hedefleri içermez: aynı dakikada yalnız hedefi farklı ikinci kayıt 1 ms sonrasına yazılır.
  while (D.watch.some((x) => x.id === w.id)) w = { ...w, sentAt: w.sentAt + 1, id: w.id.replace(`|${w.sentAt}|`, `|${w.sentAt + 1}|`) };
  takipDegistir((l) => [w, ...l]); takipYenile(); return { w };
}
export const iceAktar = (metin) => { const once = D.watch.length; takipDegistir((l) => mergeImport(l, metin)); return D.watch.length - once; };
/** Ayrıntı açılınca: taze mum, açık kayıtsa kaydı da aynı mumla güncelle. */
export async function ayrintiMumu(v) {
  if (v.tip === 't' && v.acik) await takipYenile(); // geçmiş tarihli kayıt için yeterli uzunlukta mum
  const m = await mumlar(v.instId, v.tf, { yas: 60e3, sayi: v.tip === 't' ? Math.max(barsFor(v.tf), D.cache.get(`${v.instId}|${v.tf}`)?.candles.length || 0) : undefined });
  if (v.tip === 't' && v.acik) { const o = await mumlaGuncelle(`${v.instId}|${v.tf}`, hepsi(m)); if (o.length) olayBildir(o); }
  return m;
}
export const mumDizi = kisaMum;

// ------------------------------------------------------------------ tarama
const kontrol = new WeakMap(); let kontrolSurer = false;             // satır → { n, of, known } | { error }
export const kontrolOzeti = (r) => kontrol.get(r);
export const kontrolYaz = (r, c) => kontrol.set(r, !c || c.error ? { error: true } : { n: c.n, of: c.of, known: c.known });
export const kontrolIlerleme = () => { const l = D.tara.satirlar.filter((r) => !r.error && r.best); return [l.filter((r) => kontrol.has(r)).length, l.length]; };
export async function kontrolHepsi() {
  if (kontrolSurer) return;
  const l = D.tara.satirlar, is = l.filter((r) => !r.error && r.best && !kontrol.has(r)); if (!is.length) return;
  kontrolSurer = true; let i = 0, n = 0;
  const isci = async () => { while (i < is.length && D.tara.satirlar === l) { const r = is[i++]; let c; try { c = await kontrolListesi(r); } catch { c = { error: true }; } if (D.tara.satirlar !== l) return; kontrolYaz(r, c); if (++n % 10 === 0) yay('kontrol'); } };
  try { await Promise.all([isci(), isci(), isci(), isci()]); } finally { kontrolSurer = false; }
  if (D.tara.satirlar === l) yay('kontrol'); else kontrolHepsi();
}
export async function tara() {
  const T = D.tara; if (T.suruyor) return;
  const s = D.ayar, { ids, weights, detectorOpts } = effectiveDetectors(s), elle = s.universe === 'manual' ? s.manualCoins.split(/[\s,;]+/).filter(Boolean) : null;
  if (elle && !elle.length) { T.hata = 'Coin listesi boş. En az bir coin yaz (ör. BTC, ETH).'; yay('tara'); return; }
  const satirlar = [], t0 = Date.now(); let yeniden = 0;
  Object.assign(T, { suruyor: true, iptal: new AbortController(), satirlar, hata: '', ilerleme: [0, 0, ''], ozet: null, ayarAn: ayarIzi(s), dedektor: { ids, detectorOpts } }); yay('tara');
  try {
    await kaynakHazir;
    const r = await runScan({ timeframes: s.timeframes, topN: elle ? 0 : +s.universe, manualCoins: elle, detectors: ids, weights, detectorOpts }, {
      signal: T.iptal.signal, cache: D.cache, provider: FIXTURE ? fixtureProvider : undefined, onRetry: () => { yeniden++; },
      onProgress: ({ done, total, symbol, tf }) => { T.ilerleme = [done, total, symbol ? `${symbol} ${tf}` : '']; yay('ilerleme'); },
      onResult: (x) => { satirlar.push(x); if (satirlar.length % 10 === 0) yay('tara-satir'); },
    });
    const h = r.rows.filter((x) => x.error);
    T.satirlar = r.rows; if (r.errors.length) console.warn('Detektör hataları', r.errors);
    T.ozet = { at: r.at || Date.now(), coin: r.coins.length, tfs: r.tfs, sn: Math.round((Date.now() - t0) / 1000), sinyal: r.rows.reduce((n, x) => n + x.signals.length, 0), hata: h.length, neden: h[0]?.error || '', yeniden };
    if (h.length && h.length === r.rows.length) T.hata = `Hiç veri alınamadı. ${hataMetni(h[0].error)}`;
  } catch (e) {
    T.ozet = { at: Date.now(), iptal: e.name === 'AbortError', coin: new Set(satirlar.map((x) => x.coin)).size, tfs: s.timeframes, sn: Math.round((Date.now() - t0) / 1000), hata: satirlar.filter((x) => x.error).length, neden: '' };
    if (e.name !== 'AbortError') { T.hata = `Tarama durdu. ${hataMetni(e.message)}`; console.warn(e); }
  } finally { T.suruyor = false; T.iptal = null; T.ilerleme = null; yay('tara'); if (D.ayar.minCheck > 0) kontrolHepsi(); }
}
export const taramayiDurdur = () => D.tara.iptal?.abort();
export { sunucuVar };
