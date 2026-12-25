// Bybit v5 açık verisi (USDT vadeli, anahtarsız): okx.js ile aynı arayüz (getCandles / getTopCoins). Fi sunucusundan açılan sayfa ve
// sunucu/servis.mjs bunu kullanır (okx.js setKaynak); GitHub botu ve ölçümler OKX'te kalır.
// Coin adı Bybit'teki gibidir (1000PEPE, SHIB1000), fiyat da öyle. instId biçimi ortak kalır: '<COIN>-USDT-SWAP'.
// Eski (OKX adlı) kayıt PEPE → 1000PEPEUSDT / 1000: çarpanlı sözleşme bulunur, fiyat coin başına çevrilir.
import { splitLive, STABLES } from './okx.js';

const BASE = 'https://api.bybit.com', ARALIK = { '1m': '1', '5m': '5', '15m': '15', '1H': '60', '4H': '240', '1D': 'D' };
const ARA_MS = 25, DENEME = 4;                                  // IP sınırı 600 istek / 5 sn
const bekle = (ms, signal) => new Promise((coz, at) => {
  const iptal = () => { clearTimeout(t); at(Object.assign(new Error('İşlem iptal edildi'), { name: 'AbortError' })); };
  const t = setTimeout(() => { signal?.removeEventListener('abort', iptal); coz(); }, ms);
  if (signal?.aborted) iptal(); else signal?.addEventListener('abort', iptal, { once: true });
});
let sira = 0;
export async function bybitGet(yol, params, { signal, onRetry } = {}) {
  const url = `${BASE}/v5/market/${yol}?${new URLSearchParams({ category: 'linear', ...params })}`;
  for (let i = 0; ; i++) {
    let hata, yeniden = true;
    const at = Math.max(Date.now(), sira); sira = at + ARA_MS;
    await bekle(at - Date.now(), signal);
    try {
      const r = await fetch(url, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
      const j = r.ok ? await r.json() : null;
      if (j?.retCode === 0) return j;
      yeniden = r.ok ? [10000, 10006, 10016, 10018].includes(j?.retCode) : r.status === 429 || r.status >= 500;
      hata = Object.assign(new Error(r.ok ? `Bybit hatası ${j?.retCode}: ${j?.retMsg}` : `Bybit yanıtı HTTP ${r.status}`), { code: j?.retCode ?? null, status: r.status });
    } catch (e) {
      if (signal?.aborted) throw Object.assign(new Error('İşlem iptal edildi'), { name: 'AbortError' });
      hata = new Error(e.name === 'TimeoutError' ? 'Bybit isteği zaman aşımına uğradı' : 'Bybit\'e ulaşılamadı (internet bağlantısı)');
    }
    if (!yeniden || i >= DENEME) throw hata;
    const sure = Math.min(1000 * 2 ** i, 10000) + Math.random() * 300;
    onRetry?.({ path: yol, attempt: i + 1, wait: sure, error: hata });
    await bekle(sure, signal);
  }
}

let sozlesmeler = null, okundu = 0;
/** İşlem gören USDT vadeliler: Map(sembol → { sembol, coin, kripto }). Yeni listelenen coin için 6 saatte bir tazelenir. */
export function getSozlesmeler(opts = {}) {
  if (!sozlesmeler || Date.now() - okundu > 6 * 3600e3) {
    okundu = Date.now();
    const p = sozlesmeler = (async () => {
      const m = new Map();
      for (let cursor = ''; ;) {
        const { result } = await bybitGet('instruments-info', { limit: '1000', ...(cursor ? { cursor } : {}) }, { onRetry: opts.onRetry });
        for (const x of result.list) if (x.quoteCoin === 'USDT' && x.contractType === 'LinearPerpetual' && x.status === 'Trading') m.set(x.symbol, { sembol: x.symbol, hane: (x.priceFilter?.tickSize?.split('.')[1] || '').length, miktar: { adim: +x.lotSizeFilter?.qtyStep || 0, enAz: +x.lotSizeFilter?.minOrderQty || 0, enAzTutar: +x.lotSizeFilter?.minNotionalValue || 0, enCokKaldirac: +x.leverageFilter?.maxLeverage || 0 }, coin: x.symbol.slice(0, -4), kripto: ['', 'innovation'].includes(x.symbolType ?? '') });
        if (!(cursor = result.nextPageCursor)) return m;
      }
    })();
    p.catch(() => { if (sozlesmeler === p) sozlesmeler = null; });
  }
  return sozlesmeler;
}
/** Coin → { sembol, carpan } (fiyat = Bybit fiyatı / carpan); yoksa null. */
export function sembolBul(coin, m) {
  if (m.has(`${coin}USDT`)) return { sembol: `${coin}USDT`, carpan: 1 };
  for (const c of [1000, 10000, 100000, 1000000]) for (const s of [`${c}${coin}USDT`, `${coin}${c}USDT`]) if (m.has(s)) return { sembol: s, carpan: c };
  return null;
}
const coinOf = (instId) => String(instId).replace(/-USDT-SWAP$/, '');

/** Bybit satırı: [başlangıç, a, y, d, k, hacim, ciro]; kapanmışlık sunucu saatinden. */
export function mumCevir(a, ms, simdi, carpan = 1) {
  const time = +a[0];
  return { time, open: +a[1] / carpan, high: +a[2] / carpan, low: +a[3] / carpan, close: +a[4] / carpan, volume: +a[5] * carpan, quoteVol: +a[6], confirmed: time + ms <= simdi };
}
/** Son `count` mum → { candles, live }. */
export async function getCandles(instId, tf, count = 300, opts = {}) {
  const coin = coinOf(instId), out = [];
  let s = { sembol: `${coin}USDT`, carpan: 1 }, end = null;
  while (out.length < count) {
    const limit = Math.min(1000, count - out.length);
    let j;
    try { j = await bybitGet('kline', { symbol: s.sembol, interval: ARALIK[tf.id], limit, ...(end ? { end } : {}) }, opts); } catch (e) {
      if (e.code !== 10001 || out.length || s.carpan !== 1) throw e;
      s = sembolBul(coin, await getSozlesmeler(opts));
      if (!s || s.carpan === 1) throw new Error(`${coin} Bybit'te USDT vadeli olarak bulunamadı`);
      continue;
    }
    const l = j.result.list;
    for (const a of l) out.push(mumCevir(a, tf.ms, j.time, s.carpan));
    if (l.length < limit) break;
    end = +l[l.length - 1][0] - 1;
  }
  return splitLive(out);
}
/** 24 saatlik ciroya göre ilk n kripto (hisse, ETF, emtia, döviz ve sabit coinler hariç). */
export async function getTopCoins(n = 50, opts = {}) {
  const [t, m] = await Promise.all([bybitGet('tickers', {}, opts), getSozlesmeler(opts)]);
  return t.result.list.filter((x) => m.get(x.symbol)?.kripto && !STABLES.has(m.get(x.symbol).coin) && +x.lastPrice > 0 && Number.isFinite(+x.turnover24h))
    .map((x) => ({ instId: `${m.get(x.symbol).coin}-USDT-SWAP`, coin: m.get(x.symbol).coin, last: +x.lastPrice, volUsd: +x.turnover24h, change24h: +x.price24hPcnt || 0 }))
    .sort((a, b) => b.volUsd - a.volUsd).slice(0, n);
}
