// Hocanın derslerinden üç kural (saf; Fi, Tara ve ölçüm aynı kodu kullanır; bot kullanmaz). Tanımlar docs/arastirma/on-kayit-ders-kurulumlari.md
// ile kilitli. Oranlar log ölçekte.
//   RSI    (ders 3): son dipte RSI uyumsuzluğu ve RSI'ın kendi trend çizgisinin fiyattan önce kırılması.
//   X      (ders 6): W'nin 0,786–0,886 geri çekilmesi × X'in içindeki A'nın 1,272 uzantısı; stop W'nin başı, hedef W'nin −0,236'sı.
//   üçgen E (ders 5): C ve D 0,618 ile doğrulanınca E'yi D + 0,618 × C'de bekle; stop C'nin ötesi, hedef 0 noktası ve itkinin −0,236'sı.
import { rsi } from '../data/indicators.js';
import { zigzag } from '../core/zigzag.js';
import { fibClusterOf, FIB_DEFAULTS } from '../detectors/fibonacci.js';
import { legClass } from '../ew/innerCount.js';
import { RSI_ERKEN } from './hoca.js';

export const DERS = {
  rsiEsik: 8,          // RSI dönüşü sayılması için en az puan
  rsiTaze: 20,         // gösterimde: bundan eski RSI kırılması "Uyuyor" saydırmaz (ölçümde bu sınır yoktu)
  rsiFark: 1,          // uyumsuzluk / kırılma için en az RSI farkı
  x: { ...FIB_DEFAULTS, clusterRetr: [0.786, 0.886], clusterExt: [1.272], bRetr: [0.382, 1.0], log: true, tp2Ext: 0.236 },
  ucgen: [0.5, 0.786], // C / A ve D / B bu aralıktaysa "0,618 tuttu"
  minItkiAtr: 3, payAtr: 0.2,
};
const r8 = (x) => +Number(x).toPrecision(8);

/** RSI'da trend çizgisi. d = 1: düşen tepeler çizgisi (yukarı kırılırsa long lehine); d = −1: yükselen dipler. → { a, b, kirik } | null */
export function rsiCizgisi(R, d, bas, son, o = DERS) {
  const i0 = Math.max(bas, R.findIndex((x) => x != null)); if (i0 < 0 || son - i0 < 6) return null;
  const { pivots } = zigzag(R.slice(i0, son + 1).map((x) => ({ high: x, low: x })), new Array(son + 1 - i0).fill(1), o.rsiEsik);
  const uc = pivots.filter((p) => p.type === (d === 1 ? 'H' : 'L')).map((p) => ({ i: p.i + i0, v: p.price }));
  for (let q = uc.length - 1; q > 0; q--) {
    const b = uc[q], a = uc[q - 1]; if (!(d * (a.v - b.v) > 0)) continue;
    const L = (j) => a.v + ((b.v - a.v) * (j - a.i)) / (b.i - a.i);
    let kirik = null; for (let j = b.i + 1; j <= son; j++) if (d * (R[j] - L(j)) > o.rsiFark) { kirik = j; break; }
    return { a, b, kirik, son: { i: son, v: L(son) } };
  }
  return null;
}
/**
 * Kurulumda RSI: son dip (long) önceki dibi geçerken RSI geçmedi mi, RSI çizgisi kırıldı mı? Yalnız kapanmış mumlar (hoca: mum kapanışını bekle).
 * once: karşılaştırılan dip { i, price }; bas: çizginin aranacağı ilk mum; kapali: son kapanmış mumun sırası; ucFiyat: henüz kapanmamış uç.
 */
export function rsiOku({ mum, d, once, bas, donus, kapali = mum.length - 1, ucFiyat = null }, o = DERS) {
  const R = rsi(mum.slice(0, kapali + 1).map((m) => m.close), 14), E = (a, b) => { let v = null, i = null; for (let j = Math.max(0, a); j <= Math.min(kapali, b); j++) if (R[j] != null && (v == null || d * (R[j] - v) < 0)) { v = R[j]; i = j; } return { v, i }; };
  let uc = ucFiyat, ucI = null; for (let j = donus + 1; j <= kapali; j++) { const p = d === 1 ? mum[j].low : mum[j].high; if (uc == null || d * (p - uc) < 0) { uc = p; ucI = j; } }
  const x = E(once.i - 2, once.i + 2), y = E(donus + 1, kapali), cizgi = rsiCizgisi(R, d, Math.max(0, bas), kapali, o);
  const uyumsuz = x.v != null && y.v != null && uc != null && d * (once.price - uc) > 0 && d * (y.v - x.v) >= o.rsiFark;
  return { R, uc: ucI == null ? null : { i: ucI, price: uc }, uyumsuz, onceki: x, simdi: y, cizgi, kirik: cizgi?.kirik ?? null, ok: uyumsuz || cizgi?.kirik != null };
}

/** X'ten giriş. pts: [P0, P1, A, B] = W'nin başı ve sonu, X'in içindeki A ve B. W'nin içi 3 parça olmalı (itki değil). */
export function xSinyali(pts, { mum, atr, k }, o = DERS) {
  const w = legClass(mum, pts[0], pts[1], (k / 2) * atr)?.cls; if (w !== 'three' && w !== 'five_bad') return null;
  const c = fibClusterOf(pts, atr, o.x); if (!c) return null;
  const stop = r8(pts[0].price - c.d * o.payAtr * atr); if (!(c.d * (c.mid - stop) > 0)) return null;
  return { tur: 'x', d: c.d, giris: c.mid, stop, h1: c.tp1, h2: c.tp2, invalid: pts[0].price, lr: c.lr, le: c.le, retr: c.retr, ext: c.ext, bRet: c.bRet, w };
}
/** Üçgenin E'si. pts: [önceki itkinin başı, 0, A, B, C, D]. */
export function ucgenSinyali(pts, { mum, atr, k }, o = DERS) {
  const [T, O, A, B, C, D] = pts, d = O.price > T.price ? 1 : -1, ln = (p) => Math.log(p.price), boy = (a, b) => Math.abs(ln(b) - ln(a));
  if (Math.abs(O.price - T.price) < o.minItkiAtr * atr || d * (A.price - T.price) <= 0) return null; // düzeltme itkiyi bütünüyle geri almamalı
  if (d * (O.price - B.price) < 0 || d * (C.price - A.price) <= 0 || d * (B.price - D.price) <= 0) return null; // bacaklar içeride kalır
  const c = boy(B, C) / boy(O, A), e = boy(C, D) / boy(A, B), ic = (x) => x >= o.ucgen[0] && x <= o.ucgen[1]; if (!ic(c) || !ic(e)) return null;
  const bacak = [[O, A], [A, B], [B, C], [C, D]].map(([a, b]) => legClass(mum, a, b, (k / 2) * atr)?.cls ?? null); if (bacak.includes('five_ok')) return null; // itkisel bacak varsa üçgen değil
  const giris = r8(Math.exp(ln(D) - d * 0.618 * boy(B, C))), stop = r8(C.price - d * o.payAtr * atr); if (!(d * (giris - C.price) > 0) || !(d * (O.price - giris) > 0)) return null;
  return { tur: 'e', d, giris, stop, h1: O.price, h2: r8(Math.exp(ln(O) + d * 0.236 * boy(T, O))), invalid: C.price, c: +c.toFixed(3), dd: +e.toFixed(3), bacak };
}
/** Pivotlardan o anki X ve E adayları (onaylı ve oluşan son dönüşle), yakın olan önce. pivotlar: k → { pivots, tentative }. */
export function dersAdaylari(pivotlar, ks, { mum, atr, fiyat, uzak = 8 }, o = DERS) {
  const out = [];
  for (const k of ks) {
    const { pivots, tentative } = pivotlar(k), P = tentative ? [pivots, [...pivots, tentative]] : [pivots];
    for (const l of P) for (const [n, f] of [[4, xSinyali], [6, ucgenSinyali]]) {
      if (l.length < n) continue; const pts = l.slice(-n), s = f(pts, { mum, atr, k }, o);
      if (!s) continue; const u = (s.d * (fiyat - s.giris)) / atr; if (u < -0.5 || u > uzak) continue;
      // Stopu görmüş ya da girişe değip uzaklaşmış kurulum bitmiştir
      const degdi = (p) => mum.slice(pts.at(-1).i + 1).some((m) => (s.d === 1 ? m.low <= p : m.high >= p)); if (degdi(s.stop) || (u > 1 && degdi(s.giris))) continue;
      // E, C'yi geçemez (Ders 5): D'den sonra C'nin ötesini gören üçgen, stop görülmese de bozulmuştur
      if (s.tur === 'e' && mum.slice(pts.at(-1).i + 1).some((m) => s.d * ((s.d === 1 ? m.low : m.high) - s.invalid) < 0)) continue;
      out.push({ ...s, pts, k, uzak: Math.abs(u) });
    }
  }
  return out.sort((a, b) => a.uzak - b.uzak);
}

/** Yapısı bilinmeyen grafikte (Tara, Takip) aynı okuma: son iki dip (long) ve aralarındaki dönüş. */
export function rsiGenel({ mum, d, atr, k = 2, kapali = mum.length - 1 }, o = DERS) {
  if (!(atr > 0) || kapali < 40) return null;
  const { pivots, tentative } = zigzag(mum.slice(0, kapali + 1), new Array(kapali + 1).fill(atr), k), P = tentative ? [...pivots, tentative] : pivots;
  let j = P.length - 1; while (j >= 0 && P[j].type !== (d === 1 ? 'L' : 'H')) j--;
  if (j < 2 || kapali - P[j].i > 30) return null;
  const a = P[j - 2], h = P[j - 1]; let bas = a.i; if (j >= 3) bas = P[j - 3].i;
  return { ...rsiOku({ mum, d, once: a, bas: bas - 3, donus: h.i, kapali }, o), once: { i: a.i, price: a.price } };
}
const s0 = (x) => Math.round(x);
/** Okumanın tek cümlesi. */
export function rsiMetni(r, d, son) {
  if (!r) return 'RSI için yeterli dönüş yok.';
  const uc = d === 1 ? 'dip' : 'tepe', u = r.gizli ? `Gizli RSI uyumsuzluğu: fiyat daha ${d === 1 ? 'yüksek dip' : 'alçak tepe'} yaparken RSI tersini yaptı (${s0(r.onceki.v)} → ${s0(r.simdi.v)}).` : r.uyumsuz ? `RSI uyumsuz: fiyat yeni ${uc} yaptı, RSI yapmadı (${s0(r.onceki.v)} → ${s0(r.simdi.v)}).` : `${d === 1 ? 'Long' : 'Short'} yönünde RSI uyumsuzluğu yok.`, n = r.kirik == null ? 0 : son - r.kirik;
  return `${u} ${r.kirik != null ? `RSI çizgisi ${d === 1 ? 'yukarı' : 'aşağı'} kırıldı${n > 0 ? `, ${n} mum önce${n > DERS.rsiTaze ? '; eskidi' : ''}` : ''}${n > 0 && d * (r.R[son] - r.R[r.kirik]) < -3 ? '; RSI sonra geri döndü' : ''}.` : r.cizgi ? 'RSI çizgisi henüz kırılmadı.' : 'Çizilecek RSI çizgisi yok.'}`;
}
/** Hoca kontrolünün RSI maddesi. geldi: fiyat bölgeye geldi mi (gelmediyse "uymuyor" denmez, beklenir; uyum da "şimdilik"tir, sayılmaz). */
export function rsiMadde(r, d, son, geldi) {
  const ok = !!r && (r.uyumsuz || (r.kirik != null && son - r.kirik <= DERS.rsiTaze));
  return { id: 'rsi', ad: 'RSI', ok: !geldi ? null : ok ? true : r ? false : null, ...(geldi ? {} : ok ? { simdilik: true } : { bekler: true }), metin: `${rsiMetni(r, d, son)}${ok && !geldi ? RSI_ERKEN : ''}` };
}
