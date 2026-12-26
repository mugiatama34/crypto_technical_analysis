// ATR tabanlı ZigZag: fiyat son uç noktadan ters yönde (k × ATR) kadar döndüğünde o uç bir pivot olur.
// Saf fonksiyon; mumlar eskiden yeniye { high, low } dizisi.

/** ATR dizisindeki null (ısınma) değerlerini ilk geçerli değerle doldurur. */
export function fillAtr(atrArr) {
  const first = atrArr.find((x) => x != null && x > 0) ?? 0;
  return atrArr.map((x) => (x != null && x > 0 ? x : first));
}

/**
 * Geç onay düzeltmesi (26.12.2026, VARSAYILAN KAPALI; ölçüldü: kartlarda −0,007R, botta fark yok →
 * açma kararı kullanıcıda, docs/arastirma/on-kayit-zigzag-uc.md). ATR küçülürken bir dönüş, ucundan
 * birkaç mum sonra onaylanabilir. Kapalıyken karşı uç onay mumundan aranır ve aradaki daha uç mum atlanır; açıkken uçtan sonraki
 * ilk mumdan aranır (pivotsAsOf'taki geçici uçla aynı kural). Sabit ATR'de iki hesap aynıdır.
 */
let ucDuzelt = false;
export const zigzagUcDuzelt = (ac) => { ucDuzelt = !!ac; };
const enUc = (c, a, b, tepe) => { let e = null; for (let i = a; i <= b; i++) { const p = tepe ? c[i].high : c[i].low; if (!e || (tepe ? p > e.price : p < e.price)) e = { i, price: p }; } return e; };

/**
 * @param candles  {high, low}[]
 * @param atrArr   her mum için ATR (fillAtr ile doldurulmuş)
 * @param k        dönüş eşiği çarpanı (k × ATR)
 * @param range    { from, to, start: { i, type: 'H'|'L' } } — aralık ve zorunlu başlangıç pivotu (isteğe bağlı)
 * @returns {{ pivots: {i:number, price:number, type:'H'|'L'}[], tentative: {i, price, type}|null }}
 *   pivots: onaylanmış dönüş noktaları (at: onaylandığı mum indeksi); tentative: henüz onaylanmamış son uç
 */
export function zigzag(candles, atrArr, k, range = {}) {
  const duz = range.ucDuzelt ?? ucDuzelt;   // çağıran kendi için açabilir (Tara'nın hedef uçları); genel ayar kapalı
  const from = range.from ?? 0;
  const to = Math.min(range.to ?? candles.length - 1, candles.length - 1);
  const pivots = [];
  let dir = 0; // 1: yükselişte (tepe aranıyor), -1: düşüşte (dip aranıyor)
  let ext = null; // { i, price }

  let hiI = from, loI = from;
  if (range.start) {
    const s = range.start;
    pivots.push({ i: s.i, price: s.type === 'H' ? candles[s.i].high : candles[s.i].low, type: s.type });
    dir = s.type === 'H' ? -1 : 1;
    ext = null;
  }

  for (let i = from; i <= to; i++) {
    const c = candles[i];
    const thr = k * atrArr[i];
    if (dir === 0) {
      if (c.high > candles[hiI].high) hiI = i;
      if (c.low < candles[loI].low) loI = i;
      if (candles[hiI].high - candles[loI].low >= thr && hiI !== loI) {
        if (loI < hiI) {
          pivots.push({ i: loI, price: candles[loI].low, type: 'L', at: i });
          dir = 1; ext = { i: hiI, price: candles[hiI].high };
        } else {
          pivots.push({ i: hiI, price: candles[hiI].high, type: 'H', at: i });
          dir = -1; ext = { i: loI, price: candles[loI].low };
        }
      }
      continue;
    }
    if (range.start && i === range.start.i) continue;
    if (dir === 1) {
      if (!ext || c.high > ext.price) ext = { i, price: c.high };
      else if (ext.price - c.low >= thr) {
        pivots.push({ i: ext.i, price: ext.price, type: 'H', at: i });
        dir = -1; ext = duz ? enUc(candles, ext.i + 1, i, false) : { i, price: c.low };
      }
    } else {
      if (!ext || c.low < ext.price) ext = { i, price: c.low };
      else if (c.high - ext.price >= thr) {
        pivots.push({ i: ext.i, price: ext.price, type: 'L', at: i });
        dir = 1; ext = duz ? enUc(candles, ext.i + 1, i, true) : { i, price: c.high };
      }
    }
  }
  const tentative = ext ? { ...ext, type: dir === 1 ? 'H' : 'L' } : null;
  return { pivots, tentative };
}

/**
 * Tüm seri üzerinde bir kez hesaplanmış ZigZag'ın i anındaki görünümü (geleceğe bakmaz): at ≤ i olan onaylı pivotlar ve
 * i anındaki geçici uç (son onaylı pivottan sonraki, i'ye kadarki en uç fiyat). candles: aynı seri.
 */
export function pivotsAsOf(zz, candles, i) {
  const piv = [];
  for (const p of zz.pivots) { if (p.at != null && p.at <= i) piv.push(p); else if (p.at == null && p.i <= i) piv.push(p); else break; }
  const last = piv[piv.length - 1];
  if (!last) return { pivots: piv, tentative: null };
  const wantHigh = last.type === 'L';
  let ext = null;
  for (let j = last.i + 1; j <= i; j++) {
    const v = wantHigh ? candles[j].high : candles[j].low;
    if (!ext || (wantHigh ? v > ext.price : v < ext.price)) ext = { i: j, price: v };
  }
  return { pivots: piv, tentative: ext ? { ...ext, type: wantHigh ? 'H' : 'L' } : null };
}
