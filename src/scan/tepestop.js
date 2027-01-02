// İkinci stop yeri (saf): itkinin başladığı son tepenin hemen altı (short), long'da son dibin hemen üstü. Yalnız Fib kesişimi kartları.
// Formül ölçülenle aynı (backtest/lab/tepe-stop.mjs; docs/arastirma/on-kayit-tepe-stop.md): iki yerleşim ayırt edilemedi, varsayılan Fi'nin stopu kalır.
// Sunucu, bildirim, bot ve puan bunu kullanmaz: kartın ömrü (listeye girme ve düşme) hep Fi'nin stopuna bağlıdır.
export const TEPE = Object.freeze({ tampon: 0.1, enUzak: 0.05 });
/** P0'ın 0,1 ATR girişe yakın tarafı; Fi'nin stopundan uzak ve girişten en çok %5 değilse null. */
export function tepeStop({ p0, d, giris, stop, atr }, o = TEPE) { const y = p0 + d * o.tampon * atr; return y > 0 && d * (stop - y) > 0 && (d * (giris - y)) / giris <= o.enUzak ? y : null; }
/** Kurulumun ikinci stopu: { stop } · { uzakYuzde } (tek engel %5 sınırı) · null (X, üçgen, stopu uzak kurulum ya da Fi'nin stopundan yakın). */
export function tepeSecenegi(k) {
  const p0 = k.pts?.[0]?.price, s = k.sig, d = k.yon === 'short' ? -1 : 1; if (k.tur || k.engel || k.pts?.length !== 4 || !(k.atr > 0) || ![p0, s?.entry, s?.stop].every(Number.isFinite)) return null;
  const v = { p0, d, giris: s.entry, stop: s.stop, atr: k.atr }, y = tepeStop(v); if (y != null) return { stop: y };
  const u = tepeStop(v, { ...TEPE, enUzak: Infinity }); return u == null ? null : { uzakYuzde: (Math.abs(u - s.entry) / s.entry) * 100 };
}
/** Kurulum, seçilen stopla. Seçenek yoksa ya da yeri 'tepe' değilse aynen döner. Değişen kopyada asil: özgün kurulum, fiStop: Fi'nin stopu, stopYeri: 'tepe'. */
export function stopSec(k, yeri) {
  k = k.asil || k; const y = yeri === 'tepe' ? tepeSecenegi(k)?.stop : null; if (y == null) return k;
  const stop = +y.toPrecision(6), R = (h) => Math.abs(h - k.giris) / Math.abs(k.giris - stop);          // yuvarlama buildPlan ile aynı: ekrandaki sayı takibe alınınca dondurulandır
  return { ...k, asil: k, stopYeri: 'tepe', fiStop: k.stop, stop, sig: { ...k.sig, stop: y }, rr1: +R(k.h1).toFixed(2), rr2: +R(k.h2).toFixed(2) };
}
export const stopAdi = (yeri, yon) => (yeri === 'tepe' ? (yon === 'short' ? 'Son tepe' : 'Son dip') : "Fi'nin stopu");
