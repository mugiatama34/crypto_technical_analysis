// 4. dalga kurulumu (Elliott hocasının kuralı; ön kayıt docs/arastirma/on-kayit-elliott-hoca.md, K2 — tanım kilitli): onaylı
// 0-1-2-3 → 2→3'ün 0,382'sinden limit, stop 0,5'in 0,2 ATR ötesi, hedef −0,236. Fib'ler log ölçekte. Saf fonksiyonlar.
// Ölçüm (backtest/lab/elliott-hoca.js) ve tarayıcı (src/detectors/wave4.js) AYNI kuralı buradan kullanır.
// SONUÇ: ölçütü GEÇMEDİ (21.12.2026) → yalnız "bakılacak yer"; puanlı taramalara ve bota girmez.
export const W4 = { ks: [2, 3, 4], bufferAtr: 0.2, minStopPct: 1, minRR: 1.7, w3Min: 1.618, k2MaxBars: 20 };
const r8 = (x) => +Number(x).toPrecision(8);

/** Log ölçekte a→b bacağının b'den r kadar geri çekilme seviyesi (r < 0: b'nin ötesi). */
export const logLevel = (a, b, r) => Math.exp(Math.log(b) - r * (Math.log(b) - Math.log(a)));

/** Plan alt sınırları: stop uzaklığı ≥ %1 ve ilk hedefte RR ≥ 1,7. */
export function planOk(p, o = W4) {
  const risk = p.d * (p.entry - p.stop);
  return risk > 0 && (100 * risk) / p.entry >= o.minStopPct && (p.d * (p.tp1 - p.entry)) / risk >= o.minRR;
}

/** 4H'de onaylı 0-1-2-3 → K2 planı ya da null. pts: [P0,P1,P2,P3]; atr: sinyal anı. */
export function wave4Plan(pts, atr, o = W4) {
  const [P0, P1, P2, P3] = pts, d = P1.price > P0.price ? 1 : -1, ln = (p) => Math.log(p.price);
  if (d * (P2.price - P0.price) <= 0 || d * (P3.price - P1.price) <= 0) return null; // 2, 0'ı geçmez; 3, 1'in ucunu geçer
  const w1 = Math.abs(ln(P1) - ln(P0)), w3 = Math.abs(ln(P3) - ln(P2));
  if (!(w3 >= o.w3Min * w1)) return null;
  const entry = logLevel(P2.price, P3.price, 0.382), stop = logLevel(P2.price, P3.price, 0.5) - d * o.bufferAtr * atr;
  if (d * (entry - P1.price) <= 0 || d * (stop - P1.price) <= 0) return null; // 1'in alanı
  const target = logLevel(P2.price, P3.price, -0.236);
  const p = { d, direction: d === 1 ? 'long' : 'short', entry: r8(entry), stop: r8(stop), tp1: r8(target), tp2: r8(target), missTp: P3.price, inZone: false, atr, expireBars: Math.max(1, Math.min(o.k2MaxBars, P3.i - P2.i)), tags: { impBars: P3.i - P2.i, extI: P3.i } };
  return planOk(p, o) ? p : null;
}
