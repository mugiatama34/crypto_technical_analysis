// Ayrıntı grafiğinin RSI paneli için veri (saf): dersler.js okuması → zamanla yazılmış noktalar ve tek cümle.
import { rsiOku, rsiGenel, rsiMetni } from '../../scan/dersler.js';
import { TIMEFRAMES } from '../../data/okx.js';

/** Taramanın RSI uyumsuzluğu sinyali (aynı yönde; klasik olan önce). Panel ve sinyal çipi aynı şeyi söylesin diye. */
function taramadan(satir, yon) {
  const l = (satir?.signals || []).filter((s) => s.type === 'divergence' && s.direction === yon && s.meta?.inds?.includes('RSI') && s.meta.a && s.meta.b);
  const s = l.find((x) => x.meta.kind === 'regular') || l[0]; if (!s) return null;
  const all = satir.live ? [...satir.candles, satir.live] : satir.candles, z = (p) => ({ t: all[p.i]?.time, f: p.price }); return { gizli: s.meta.kind !== 'regular', a: z(s.meta.a), b: z(s.meta.b) };
}
/**
 * v: görünüm (mum, tf, yon, atr, kapandi); k: noktaları bilinen kurulum ya da kayıt (pts, tur); satir: tarama satırı.
 * Son mum açıksa okumaya girmez, panelde görünür. Biten işlemde kapanıştan sonrası okunmaz (grafik de 12 mum sonra kesilir).
 */
export function rsiGorunumu(v, k = null, satir = null, simdi = Date.now()) {
  let mum = (v.mum || []).map((m) => ({ time: m[0], open: m[1], high: m[2], low: m[3], close: m[4] })), kapali = null;
  if (v.kapandi) { const i = mum.findLastIndex((m) => m.time <= v.kapandi); if (i < 0) return null; kapali = i; mum = mum.slice(0, i + 13); }
  if (mum.length < 45) return null;
  const son = mum.length - 1, d = v.yon === 'short' ? -1 : 1, I = (t) => mum.findLastIndex((m) => m.time <= t); kapali ??= mum[son].time + (TIMEFRAMES[v.tf]?.ms || 0) > simdi ? son - 1 : son;
  let r = null;
  if (k?.pts?.length >= 4) {
    const p = k.pts.map((q) => ({ i: I(q.time), price: q.price })), e = k.tur === 'e', once = p[e ? 4 : 2], donus = p.at(-1).i;
    if (p[0].i >= 0 && donus < kapali) r = { ...rsiOku({ mum, d, once, bas: p[1].i - 3, donus, kapali }), once };
  } else r = rsiGenel({ mum, d, atr: v.atr > 0 ? v.atr : ort(mum), kapali });
  const T = (i) => mum[i].time, R = rsiOku({ mum, d, once: { i: 0, price: 0 }, bas: 0, donus: son - 1, kapali: son }).R, c = r?.cizgi;
  let once = r?.onceki?.i == null ? null : { t: T(r.onceki.i), v: r.onceki.v }, simdiki = r?.simdi?.i == null ? null : { t: T(r.simdi.i), v: r.simdi.v }, fiyat = r?.uyumsuz && r.uc ? [{ t: T(r.once.i), f: r.once.price }, { t: T(r.uc.i), f: r.uc.price }] : null;
  const s = !r?.uyumsuz && taramadan(satir, v.yon), ia = s ? I(s.a.t) : -1, ib = s ? I(s.b.t) : -1;
  if (s && ia >= 0 && ib > ia) {
    const uc = (i) => { let j = null; for (let q = Math.max(0, i - 2); q <= Math.min(son, i + 2); q++) if (R[q] != null && (j == null || d * (R[q] - R[j]) < 0)) j = q; return j; }, a = uc(ia), b = uc(ib);
    if (a != null && b != null) { once = { t: T(a), v: R[a] }; simdiki = { t: T(b), v: R[b] }; fiyat = [s.a, s.b]; r = { ...(r || { cizgi: null, kirik: null, R }), uyumsuz: true, gizli: s.gizli, onceki: once, simdi: simdiki }; }
  }
  return { d, dizi: R.map((x, i) => [T(i), x]), uyumsuz: !!r?.uyumsuz, once, simdi: simdiki, fiyat,
    cizgi: c ? { a: { t: T(c.a.i), v: c.a.v }, b: { t: T(c.b.i), v: c.b.v }, son: { t: T(c.son.i), v: c.son.v }, kirik: c.kirik == null ? null : { t: T(c.kirik), v: r.R[c.kirik] } } : null, metin: r ? rsiMetni(r, d, kapali) : '' };
}
const ort = (m) => m.slice(-14).reduce((s, x) => s + x.high - x.low, 0) / 14;
