// Yoldaki kanal: işlem yönünün TERSİNE eğimli, fiyatın içinde gidip geldiği paralel kanal (long için alçalan). Üst (long) çizgisi giriş ile hedef
// arasındaysa hedefin önünde durur. Saf; yalnız verilen mumlara bakar (son mum dahil). Tanım: docs/arastirma/on-kayit-kanal-yolda.md (kilitli).
import { zigzag } from '../core/zigzag.js';

export const KANAL = { mum: 200, k: 2, tolAtr: 0.5, enAzMum: 20, onDeg: 3, arkaDeg: 2, enAzGen: 4 };

/**
 * mum: mumlar; atr: mum başına ATR (aynı uzunlukta); d: işlem yönü (1 long, −1 short); son: bakılan mum.
 * → { a, b (ön çizginin iki noktası {i, price}), egim (mum başına), gen (arka çizginin uzaklığı, > 0), on: [i…], arka: [i…], simdi (ön çizginin son mumdaki fiyatı) } | null
 * Ön çizgi: ters yönde eğimli, iki dönüşten geçer, en az `onDeg` dönüş ona 0,5 ATR yakın, hiçbir kapanış onu 0,5 ATR'den fazla aşmamış.
 * Arka çizgi: paraleli; kapanışların %95'ini içeride bırakır, en az `arkaDeg` dönüş ona varmış, uzaklık ≥ `enAzGen` ATR. Birden çoksa: çok değen, sonra uzun olan.
 */
export function tersKanal({ mum, atr, d, son = mum.length - 1 }, o = KANAL) {
  const bas = Math.max(0, son - o.mum + 1), D = mum.slice(bas, son + 1), A = atr.slice(bas, son + 1);
  if (D.length < o.enAzMum * 2 || A.some((x) => !(x > 0))) return null;
  // d = −1 aynalanır: bundan sonrası hep "alçalan kanal, ön çizgi tepelerde"
  const uc = (p) => d * p.price, kap = D.map((m) => d * m.close), n = D.length - 1;
  const { pivots } = zigzag(D, A, o.k), on = pivots.filter((p) => (p.type === 'H') === (d === 1)), ar = pivots.filter((p) => (p.type === 'H') !== (d === 1));
  let en = null;
  for (let x = 0; x < on.length; x++) for (let y = x + 1; y < on.length; y++) {
    const a = on[x], b = on[y]; if (b.i - a.i < o.enAzMum) continue;
    const e = (uc(b) - uc(a)) / (b.i - a.i); if (!(e < 0)) continue;
    const c = (i) => uc(a) + e * (i - a.i);
    let tamam = true; for (let i = a.i; i <= n && tamam; i++) tamam = kap[i] <= c(i) + o.tolAtr * A[i]; if (!tamam) continue;
    const de = on.filter((p) => p.i >= a.i && Math.abs(uc(p) - c(p.i)) <= o.tolAtr * A[p.i]); if (de.length < o.onDeg) continue;
    // Arka çizgi: ön çizgiye uzaklıkların %95'i (tek bir sert fitil kanalı genişletmesin)
    const uz = []; for (let i = a.i; i <= n; i++) uz.push(c(i) - kap[i]); uz.sort((p, q) => p - q);
    const gen = uz[Math.floor(0.95 * (uz.length - 1))]; if (!(gen >= o.enAzGen * A[n])) continue;
    const dd = ar.filter((p) => p.i >= a.i && c(p.i) - uc(p) >= gen - o.tolAtr * A[p.i]); if (dd.length < o.arkaDeg) continue;
    const puan = [de.length + dd.length, n - a.i];
    if (!en || puan[0] > en.puan[0] || (puan[0] === en.puan[0] && puan[1] > en.puan[1]))
      en = { puan, a: { i: a.i + bas, price: a.price }, b: { i: b.i + bas, price: b.price }, egim: d * e, gen, on: de.map((p) => p.i + bas), arka: dd.map((p) => p.i + bas), simdi: d * c(n) };
  }
  if (!en) return null; const { puan, ...s } = en; return s;
}
/** Ön çizgi giriş ile hedef arasında mı (ikisi de hariç). */
export const yolda = (k, d, giris, hedef) => !!k && d * (k.simdi - giris) > 0 && d * (hedef - k.simdi) > 0;
/** Çizilecek kanalda fiyat iki çizgi arasında en az bu kadar kez sırayla dönmüş olmalı. Küçüğün üç noktası kanalı kurar, dördüncüsü doğrular; büyükte ön çizgi zaten üç dönüş ister. Yalnız gösterim eşiği. */
export const EN_AZ_GIDIS = { buyuk: 5, kucuk: 4 };
/** Dönüşler sırayla kaç kez karşı çizgiye geçmiş: üst, alt, üst, alt → 4. Aynı çizgideki art arda dönüşler bir sayılır; çizgiyi fitille aşan dönüş de değmiştir (tersKanal'ın arka çizgisi gibi). ust / alt: mum → çizginin fiyatı. */
export function gidisGelis({ mum, atr, bas = 0, ust, alt }, o = KANAL) {
  const { pivots, tentative } = zigzag(mum, atr, o.k); let n = 0, once = null;
  for (const p of tentative ? [...pivots, tentative] : pivots) {
    if (p.i < bas) continue;
    const y = p.type === 'H' && p.price >= ust(p.i) - o.tolAtr * atr[p.i] ? 'u' : p.type === 'L' && p.price <= alt(p.i) + o.tolAtr * atr[p.i] ? 'a' : null;
    if (y && y !== once) { n++; once = y; }
  }
  return n;
}
