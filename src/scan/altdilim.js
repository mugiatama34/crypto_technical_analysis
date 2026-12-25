// Dalganın içini alt zaman diliminde sayar (saf). 4H bacağı 1H'de, net çıkmazsa 15m'de; 1H bacağı 15m'de, net çıkmazsa 5m'de.
// Kendi diliminde sabit eşikli sayım (src/ew/innerCount.js) çoğu bacağı "tek parça" ya da "çok parçalı" bırakıyordu. Burada eşik bacağın
// boyuna göre taranır ve en geniş aralıkta değişmeyen parça sayısı alınır: gözle bakan birinin gördüğü en belirgin bölünme.
// Yalnız BİLGİ: kurulum üretmez, elemez; ölçülmedi. Aynı kurallar (3. dalga en kısa değil, 4 1'e girmez) classifyPivots'tan gelir.
import { legClass } from '../ew/innerCount.js';
import { TIMEFRAMES } from '../data/okx.js';

export const ALT_DILIM = { '1D': ['4H', '1H'], '4H': ['1H', '15m'], '1H': ['15m', '5m'], '15m': ['5m', '1m'], '5m': ['1m'] };
export const ALT = { ust: 0.6, altSinir: 0.05, adim: 0.94, enAzMum: 12, enAz3: 0.25, enAz5: 0.25, kat: 4, duz: 0.2, enCokMum: 3000 };

/**
 * Bacağın iç sayımı. a, b: { i, price }. → { cls, m, pivots, geri, olasi5? } | null (net değil).
 * 2. ve 4. dalga boyca farklı olabilir; o zaman geniş bir eşik aralığında yalnız büyüğü görünür ve yapı 3 parça sanılır. Bu yüzden:
 *   kurallı 5'li belirgin bir aralıkta varsa ve 3'lü ondan çok daha geniş değilse → 5; 3'lü çok daha genişse → net değil (olasi5);
 *   hiçbir eşikte kurallı 5'li yoksa ve 3'lü geniş aralıkta duruyorsa → 3.
 * geri: en büyük iç geri çekilmenin bacağa oranı; %20'nin altındaysa ve sayı net değilse bacak dümdüz: 'one'.
 */
export function belirginSayim(mum, a, b, o = ALT) {
  const boy = Math.abs(b.price - a.price); if (!(boy > 0) || b.i - a.i + 1 < o.enAzMum) return null;
  const say = new Map(); let n = 0, geri = o.altSinir;
  for (let f = o.ust; f >= o.altSinir; f *= o.adim) {
    const c = legClass(mum, a, b, f * boy); if (!c || c.m === 1) continue; if (!n++) geri = f;
    const l = say.get(c.cls) || []; l.push(c); say.set(c.cls, l); if (c.m > 7) break;
  }
  geri = +geri.toFixed(2); const tek = { cls: 'one', m: 1, pivots: [a, b], geri }; if (!n) return tek;
  const g = (k) => (say.get(k)?.length || 0) * -Math.log(o.adim), al = (k, ek) => { const l = say.get(k), c = l[l.length >> 1]; return { cls: c.cls, m: c.m, pivots: c.pivots, geri, ...ek }; };
  const g3 = g('three'), g5 = g('five_ok'), gb = g('five_bad');
  if (g5 >= o.enAz5) return g3 <= o.kat * g5 ? al('five_ok') : { ...al('five_ok'), cls: null, olasi5: true };
  if (geri < o.duz) return tek;
  if (g5 > 0) return { ...al('five_ok'), cls: null, olasi5: true };
  if (g3 >= o.enAz3 && g3 >= gb) return al('three');
  return gb >= o.enAz3 ? al('five_bad') : null;
}
/** Üst dilimdeki dönüşün (mum başlangıç zamanı, fiyat) alt dilimdeki mumu. tepe: true / false. */
function yerBul(mum, t, ustMs, tepe) {
  let en = null; for (let i = 0; i < mum.length; i++) { const m = mum[i]; if (m.time < t) continue; if (m.time >= t + ustMs) break; const p = tepe ? m.high : m.low; if (!en || (tepe ? p > en.price : p < en.price)) en = { i, price: p }; }
  return en;
}
/**
 * a, b: { time, price } (üst dilimde dönüşler); alt: { '15m': mumlar, '5m': mumlar }; tf: üst dilim.
 * → { cls, m, pivots: [{ time, price }], tf } | null. Sırayla bakılır, ilk net çıkan dilim yazılır. Hiçbiri net değilse ama 5'li sayım da
 * mümkünse cls null, olasi5 true döner.
 */
export function altSayim(alt, tf, a, b) {
  const ustMs = TIMEFRAMES[tf]?.ms, up = b.price > a.price; let olasi = null;
  for (const d of ALT_DILIM[tf] || []) {
    const mum = alt?.[d]; if (!mum?.length || mum[0].time > a.time) continue;
    const x = yerBul(mum, a.time, ustMs, !up), y = yerBul(mum, b.time, ustMs, up); if (!x || !y || y.i <= x.i) continue;
    const c = belirginSayim(mum, x, y); if (!c) continue;
    if (c.cls) return { cls: c.cls, m: c.m, tf: d, geri: c.geri, pivots: c.pivots.map((p) => ({ time: mum[p.i].time, price: p.price })) };
    olasi ||= { cls: null, olasi5: true, tf: d, pivots: [] };
  }
  return olasi;
}
/** bas zamanından bugüne gereken mum sayısı; çok uzunsa null (o dilime bakılmaz). */
export const altMumSayisi = (d, bas, simdi = Date.now()) => { const n = Math.ceil((simdi - bas) / TIMEFRAMES[d].ms) + 6; return n > ALT.enCokMum ? null : Math.max(60, n); };
/** Alt dilimleri çeker. cek(dilim, sayı) → mumlar (canlı dahil). Çekilemeyen dilim atlanır. */
export async function altCek(tf, bas, cek, simdi = Date.now()) {
  const alt = {};
  await Promise.all((ALT_DILIM[tf] || []).map(async (d) => { const n = altMumSayisi(d, bas, simdi); if (n) try { alt[d] = await cek(d, n); } catch { /* o dilim yok sayılır */ } }));
  return alt;
}
