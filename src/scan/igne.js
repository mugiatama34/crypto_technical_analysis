// İğne farkı: kurulumun dönüş noktaları ikinci borsada (Binance vadeli) da aynı yerde mi? Tek borsadaki bir iğne Fib'in ucunu, dolayısıyla girişi kaydırır
// (WLD 15m, 01.01.2027: 3'ün dibi Bybit 0,2063 · Binance 0,2098 → 4. dalga girişi 0,2183 · 0,2206). Saf; yalnız uyarı: kartı, girişi, puanı, botu değiştirmez.
import { fibClusterOf, FIB_DEFAULTS } from '../detectors/fibonacci.js';
import { d4Sinyali } from './dalga4.js';
import { HOCA } from './hoca.js';
import { TIMEFRAMES } from '../data/okx.js';

/** Noktanın öteki borsadaki ucu: aynı mum ve iki komşusu içinde. tepe: true / false. → fiyat | null */
export function ucBul(mum, t, ms, tepe) {
  const l = mum.filter((m) => Math.abs(m.time - t) <= ms); if (!l.some((m) => m.time === t)) return null;
  return tepe ? Math.max(...l.map((m) => m.high)) : Math.min(...l.map((m) => m.low));
}
/** Aynı kuralın öteki noktalarla girişi (yalnız Fib kesişimi ve 4. dalga); şekil tutmuyorsa null. */
function girisOf(k, pts) {
  if (k.tur === 'd4') return d4Sinyali(pts.map((p, i) => ({ ...p, i })), k.atr)?.giris ?? null;
  return k.tur ? null : fibClusterOf(pts, k.atr, { ...FIB_DEFAULTS, clusterRetr: [0.618], clusterExt: [1.272], bRetr: [0.382, 1.0], log: true, tp2Ext: 0.236 })?.mid ?? null;
}
/**
 * k: kart; mum: aynı dilimde Binance mumları. Hiçbir nokta "aynı yer" payından (HOCA.tolAtr, 0,5 ATR) çok ayrılmıyorsa null; veri yetmezse de null.
 * → { nokta: [{ i, bizde, onda }], giris: öteki borsanın noktalarıyla giriş | null, kural: giriş hesaplanabilen tür mü }
 */
export function igneFarki(k, mum) {
  const ms = TIMEFRAMES[k.tf]?.ms, P = k.pts; if (!ms || !(k.atr > 0) || !(P?.length >= 4) || !mum?.length) return null;
  const onda = P.map((p, i) => ucBul(mum, p.time, ms, p.price > P[i ? i - 1 : 1].price)); if (onda.some((x) => !(x > 0))) return null;
  // Coin adı aynı, sözleşme başka (ör. 1000'lik) ise karşılaştırılmaz
  if (onda.some((x, i) => Math.abs(x / P[i].price - 1) > 0.2)) return null;
  const nokta = P.map((p, i) => ({ i, bizde: p.price, onda: onda[i] })).filter((x) => Math.abs(x.onda - x.bizde) > HOCA.tolAtr * k.atr); if (!nokta.length) return null;
  return { nokta, giris: girisOf(k, P.map((p, i) => ({ ...p, price: onda[i] }))), kural: !k.tur || k.tur === 'd4' };
}
