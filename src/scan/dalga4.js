// 4. dalga (Ders 1, 3, 5, 8): onaylı 0-1-2-3'ten sonra düzeltme 2→3'ün 0,382'sine gelir. Saf; yalnız gösterim (Fi), bot kullanmaz.
// Şekil şartları ve seviyeler src/ew/wave4.js'ten (kilitli ölçüm kuralı) olduğu gibi gelir; burada yalnız bekleme ve kart eşikleri farklıdır:
// hoca 4'ün yavaş gelmesini ister, 20 mumluk sınır buna yetmez. Tanım: docs/arastirma/on-kayit-dalga4-yavas.md S1 (kartta hızlı geliş elenmez, söylenir; stop sınırı %0,6).
import { W4, wave4Plan, logLevel } from '../ew/wave4.js';
import { legClass } from '../ew/innerCount.js';
import { makeContext } from './context.js';
import { ALT_DILIM } from './altdilim.js';
import { HOCA } from './hoca.js';
import { TIMEFRAMES } from '../data/okx.js';

export const D4 = { beklemeKat: 3, enCokBekleme: 200, enAzStop: 0.6, enAzR: 1.7 }; // bekleme: 2→3'ün süresinin katı ve en çok mum; stop (%) ve hedef 1 (R) alt sınırı
const SEKIL = { ...W4, minStopPct: 0, minRR: 0 };
const boy = (a, b) => Math.abs(Math.log(b.price / a.price));

/** Dört dönüş ([0, 1, 2, 3]: { i, price }) 0-1-2-3 şekline uyuyor mu → seviyeler | null. atr: 3'ün onaylandığı mumdaki. */
export function d4Sinyali(pts, atr) {
  const p = wave4Plan(pts, atr, SEKIL); if (!p) return null;
  return { tur: 'd4', d: p.d, giris: p.entry, yari: logLevel(pts[2].price, pts[3].price, 0.5), stop: p.stop, h1: pts[3].price, h2: p.tp1, invalid: pts[1].price, w3: pts[3].i - pts[2].i, oran: boy(pts[2], pts[3]) / boy(pts[0], pts[1]) };
}
/** 3'ün ucundan sonraki yol → { deg: girişe ilk değen mumun sırası | null } | null (bitti: stop görüldü, 3 uzadı, onaydan önce değdi ya da bekleme doldu). */
export function d4Yolu(mum, P3, s, o = D4) {
  const ote = (m, p) => s.d * ((s.d === 1 ? m.low : m.high) - p) <= 0, sinir = Math.min(o.enCokBekleme, o.beklemeKat * s.w3), son = mum.length - 1; let deg = null;
  for (let i = P3.i + 1; i <= son; i++) {
    const m = mum[i]; if (ote(m, s.stop) || s.d * ((s.d === 1 ? m.high : m.low) - P3.price) > 0) return null;
    if (deg == null && ote(m, s.giris)) { if (i <= P3.at) return null; deg = i; }
  }
  return (deg == null ? son - P3.at >= sinir : deg - P3.at > sinir) ? null : { deg };
}
/**
 * Şu an geçerli 4. dalga adayları, girişe yakın olan önce. Düzeltmenin kendi iç dönüşleri (ABC) 3'ten sonra yeni dönüş üretir; sayım bu yüzden yalnız
 * son dört dönüşte değil, hâlâ geçerli olan her dörtlüde aranır. Aynı 2→3 bir kez. atrler: mum başına ATR; uzak: girişe en çok kaç ATR.
 */
export function d4Adaylari(pivotlar, ks, { mum, atrler, atr, fiyat, uzak }, o = D4) {
  const out = [], var_ = new Set();
  for (const k of ks) {
    const { pivots: P } = pivotlar(k);
    for (let j = P.length - 1; j >= 3; j--) {
      const pts = P.slice(j - 3, j + 1), an = `${pts[2].i}|${pts[3].i}`; if (pts[3].at == null || var_.has(an)) continue;
      const s = d4Sinyali(pts, atrler[pts[3].at]), u = s && (s.d * (fiyat - s.giris)) / atr; if (!s || u > uzak) continue;
      const y = d4Yolu(mum, pts[3], s, o); if (!y || (y.deg != null && u > 1)) continue;   // girişe değip uzaklaşan kurulum bitmiştir (X ve üçgendeki gibi)
      var_.add(an); out.push({ ...s, ...y, pts, k, uzak: Math.abs(u) });
    }
  }
  return out.sort((a, b) => a.uzak - b.uzak);
}

/**
 * 0'ın önünde daha uç bir dönüş var mı: geriye doğru, 1'in ucu aşılana kadar bakılır → { price, time, oran: oradan sayılınca 3. dalganın 1. dalgaya oranı } | null.
 * Yalnız gösterim: kartı ve notu elemez. nokta: [0, 1, 2, 3] ({ price }); bas: bundan önceki mumlara bakılır. 0'a HOCA.tolAtr × ATR'den yakın uç "aynı yer"dir, sayılmaz.
 */
export function oncekiUc(mum, nokta, bas, atr) {
  const [P0, P1, P2, P3] = nokta, d = P1.price > P0.price ? 1 : -1; let en = null;
  for (let i = mum.findLastIndex((m) => m.time < bas); i >= 0; i--) {
    const m = mum[i]; if (d * ((d === 1 ? m.high : m.low) - P1.price) > 0) break;
    const p = d === 1 ? m.low : m.high; if (d * (p - (en?.price ?? P0.price)) < 0) en = { price: p, time: m.time };
  }
  return en && Math.abs(en.price - P0.price) > HOCA.tolAtr * atr ? { ...en, oran: boy(P2, P3) / boy(en, P1) } : null;
}
/** fiyat: sayıyı yazan işlev. */
export const oncekiMetin = (o, fiyat) => `0 hareketin başı olmayabilir: önünde ${fiyat(o.price)} var; oradan sayılırsa 3. dalga 1. dalganın ${yz(o.oran)} katı.`;

const sure = (ms) => { const s = ms / 3600e3; return s >= 72 ? `${Math.round(s / 24)} gün` : s >= 1 ? `${Math.round(s)} saat` : `${Math.round(ms / 60e3)} dk`; };
const yz = (x) => String(+x.toFixed(2)).replace('.', ',');
/** Süre maddesi: düzeltme 3. dalga kadar sürdü mü. geldi: fiyat girişe değdi mi (değdiyse duz değmeye kadar olan süre). */
const yavasMadde = (w3, duz, geldi) => ({ id: 'yavas', ad: 'Düzeltmenin süresi', ok: duz >= w3 ? true : geldi ? false : null, ...(duz >= w3 || geldi ? {} : { bekler: true }),
  metin: `3. dalga ${sure(w3)}, düzeltme ${sure(duz)}. ${duz >= w3 ? (geldi ? 'Yavaş geldi.' : 'Yavaş geliyor.') : geldi ? 'Girişe 3. dalgadan kısa sürede geldi; hoca böyle gelişi almaz.' : `Girişe en erken ${sure(w3 - duz)} sonra gelirse yavaş sayılır.`}` });
/** 2. dalga bilgisi (damgasız, sayıma girmez): 4. dalganın karşılaştırılacağı düzeltme. */
const ikinciMadde = (geri, w2, duz, geldi) => ({ id: 'ikinci', ad: '2. dalga', ok: null, sart: true, bilgi: true, metin: `1. dalganın %${Math.round(geri * 100)} kadarını geri aldı, ${sure(w2)} sürdü. Şimdiki düzeltme ${geldi ? `girişe kadar ${sure(duz)} sürdü` : `şu ana kadar ${sure(duz)}`}.` });
const hane = (l) => Math.max(...l.map((p) => (String(+p.price).split('.')[1] || '').length));
const hali = (w3, duz, geldi) => (duz >= w3 ? 'yavas' : geldi ? 'hizli' : 'bekle');
/** Hoca maddeleri → { madde, hal, ic }. say: alt dilim sayımı (setups.js); yoksa 3. dalganın içi kendi diliminde sayılır. */
export function d4Madde(s, { mum, atr, say = null }) {
  const [, , P2, P3] = s.pts, w3 = mum[P3.i].time - mum[P2.i].time, duz = mum[s.deg ?? mum.length - 1].time - mum[P3.i].time, geldi = s.deg != null;
  const [P0, P1] = s.pts, o = oncekiUc(mum, s.pts, mum[P0.i].time, atr), h = hane([...s.pts, ...(o ? [o] : [])]), f = (p) => p.toLocaleString('tr-TR', { minimumFractionDigits: h, maximumFractionDigits: h });
  const c = say ? say(P2, P3) : legClass(mum, P2, P3, (s.k / 2) * atr), nere = c?.tf ? ` (${c.tf} grafikte)` : '', cls = c?.cls;
  const ic = { id: 'itki', ad: '3. dalga 5 parça', ok: cls === 'five_ok' ? true : cls === 'three' || cls === 'five_bad' ? false : null,
    metin: cls === 'five_ok' ? `3. dalganın içi 5 parça sayılıyor${nere}.` : cls === 'three' ? `3. dalganın içi 3 parça${nere}: itki olmayabilir.` : cls === 'five_bad' ? `3. dalganın içi 5 parça${nere} ama dalga kuralı bozuk.` : cls === 'one' ? `3. dalganın içi tek parça görünüyor${nere}.` : '3. dalganın içi net sayılamadı.' };
  return { madde: [yavasMadde(w3, duz, geldi), ikinciMadde(boy(P1, P2) / boy(P0, P1), mum[P2.i].time - mum[P1.i].time, duz, geldi),
    { id: 'oran', ad: '3. dalganın boyu', ok: true, sart: true, ...(o ? { ok: null, tartismali: true } : {}), metin: `3. dalga 1. dalganın ${yz(s.oran)} katı; en az 1,618 aranır.${o ? ` ${oncekiMetin(o, f)}` : ''}` },
    { id: 'alan', ad: "1'in alanı", ok: true, sart: true, metin: "Giriş ve stop 1. dalganın alanına girmiyor. 4. dalga oraya girerse sayım bozulur; kama olabilir." }, ic], hal: hali(w3, duz, geldi), ic: c?.tf && c.pivots?.length > 2 ? [c.pivots] : [] };
}
/** Taramadan sonra canlı fiyat girişe geldiyse süre maddesi o ana çekilir. k: kart; simdi: fiyatın zamanı. */
export function d4Canli(k, fiyat, simdi) {
  const h = k.hoca; if (h.hal !== 'bekle' || !((k.yon === 'long' ? 1 : -1) * (fiyat - k.giris) <= 0)) return h;
  const w3 = k.pts[3].time - k.pts[2].time, duz = simdi - k.pts[3].time, madde = h.madde.map((m) => (m.id === 'yavas' ? yavasMadde(w3, duz, true) : m.id === 'ikinci' ? ikinciMadde(boy(k.pts[1], k.pts[2]) / boy(k.pts[0], k.pts[1]), k.pts[2].time - k.pts[1].time, duz, true) : m));
  return { ...h, madde, n: madde.filter((m) => !m.sart && m.ok === true).length, hal: hali(w3, duz, true) };
}

/**
 * Fib kartının itkisi (P0→P1) için ikinci sayım: ucu 3. dalga olabilir mi? Sırayla bakılır; hepsinde 3'ün ucu P1'dir ve şekil şartları aynıdır:
 *   önce : itkinin önündeki iki dönüşle 0-1-2-3 (itkinin tamamı 3. dalga)
 *   icinde : itkinin kendisi 0-1-2-3; önce kartın kendi diliminde (kart büyük eşikle bulunduysa küçük eşik içini görür), sonra alt dilimde
 *            (büyük dilim 1-2-3'ü tek itki görür; alt mum yoksa bakılmaz). 0, itkinin başıyla aynı yerde olmalı
 *            (HOCA.tolAtr): itkinin yalnız son parçası 1-2-3 ise itki içinde 5 parça olabilir, ucu 3. dalga denmez
 * → { ic: dilim | null, nokta: [{ time, price }], giris (0,382), yari (0,5), stop, h2, uc: düzeltmenin en ucu, degdi, once?: oncekiUc } | null. 0,5'in ötesine (stopa) geçilmiş ya da
 * 3 uzamışsa okuma bitmiştir. Yalnız not: kartı, sırayı ve puanı değiştirmez.
 */
export function ucuncuMu({ ctx, ks, tf, pts: [P0, P1], alt = null }) {
  const mum = ctx.all, i1 = mum.findIndex((m) => m.time === P1.time); if (i1 < 0) return null;
  const kur = (P, c, ic) => { const s = d4Sinyali(P, c.atr[P[3].at ?? c.last]); return s && { s, ic, nokta: P.map((p) => ({ time: c.all[p.i].time, price: p.price })) }; };
  const bul = () => {
    for (const k of ks) { const { pivots: P } = ctx.pivots(k), j = P.findIndex((p) => p.i === i1); if (j >= 3 && mum[P[j - 1].i].time === P0.time) { const x = kur(P.slice(j - 3, j + 1), ctx, null); if (x) return x; } }
    const icinde = (c, d) => {
      const m = c.all;
      for (const k of ks) { const { pivots: P } = c.pivots(k), j = P.findIndex((p) => m[p.i].time >= P1.time && m[p.i].time < P1.time + TIMEFRAMES[tf].ms && Math.abs(p.price / P1.price - 1) < 1e-6); if (j >= 3 && m[P[j - 3].i].time >= P0.time && Math.abs(P[j - 3].price - P0.price) <= HOCA.tolAtr * ctx.atrNow) { const x = kur(P.slice(j - 3, j + 1), c, d); if (x) return x; } }
      return null;
    };
    const kendi = icinde(ctx, tf); if (kendi) return kendi;
    for (const d of ALT_DILIM[tf] || []) { const m = alt?.[d], x = m?.length > 30 && icinde(makeContext({ candles: m, tf: d }), d); if (x) return x; }
    return null;
  };
  const x = bul(); if (!x) return null; const { s } = x; let uc = null;
  for (let i = i1 + 1; i < mum.length; i++) { const p = s.d === 1 ? mum[i].low : mum[i].high; if (s.d * ((s.d === 1 ? mum[i].high : mum[i].low) - P1.price) > 0) return null; if (uc == null || s.d * (p - uc) < 0) uc = p; }
  if (uc == null || s.d * (uc - s.stop) <= 0) return null;
  const once = oncekiUc(mum, x.nokta, Math.min(x.nokta[0].time, P0.time), ctx.atrNow);
  return { ic: x.ic, nokta: x.nokta, giris: s.giris, yari: s.yari, stop: s.stop, h2: s.h2, uc, degdi: s.d * (uc - s.giris) <= 0, ...(once ? { once } : {}) };
}
