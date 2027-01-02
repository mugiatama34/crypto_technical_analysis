// Kartların dönüş noktalarını Binance vadeli mumlarıyla karşılaştırır (src/scan/igne.js). Yalnız açık piyasa verisi; anahtar yok, kişisel bilgi gitmez.
// Hata, yavaşlık ya da Binance'te olmayan coin taramayı bozmaz: o kartta uyarı çıkmaz.
import { igneFarki } from '../src/scan/igne.js';
import { TIMEFRAMES } from '../src/data/okx.js';

const ARALIK = { '15m': '15m', '1H': '1h', '4H': '4h' };
export async function binanceMum(k, al = fetch) {
  const ms = TIMEFRAMES[k.tf].ms, a = k.pts[0].time - ms, b = k.pts.at(-1).time + 2 * ms, n = Math.ceil((b - a) / ms) + 1; if (n > 1500) return null;
  const r = await al(`https://fapi.binance.com/fapi/v1/klines?symbol=${encodeURIComponent(k.coin)}USDT&interval=${ARALIK[k.tf]}&startTime=${a}&limit=${n}`, { signal: AbortSignal.timeout(4000) });
  if (r.status === 400) return []; if (!r.ok) throw new Error(`Binance ${r.status}`);              // 400: bu adla sözleşme yok
  return (await r.json()).map((x) => ({ time: x[0], high: +x[2], low: +x[3] }));
}
const imza = (k) => `${k.key}|${k.pts.map((p) => `${p.time}:${p.price}`)}`;
/** bak: yeni kartların mumlarını çeker (en çok sure ms bekletir, kalan arkada biter). ekle: bilinen farkı karta k.igne olarak yazar. */
export function igneBakici({ al = fetch, simdi = Date.now, enCok = 30 } = {}) {
  const bellek = new Map();
  return {
    async bak(kartlar, sure = 4000) {
      const l = kartlar.filter((k) => ARALIK[k.tf] && k.pts?.length >= 4), acik = new Set(l.map(imza)); for (const i of bellek.keys()) if (!acik.has(i)) bellek.delete(i);
      const isler = l.filter((k) => !bellek.get(imza(k))?.tam).slice(0, enCok);
      const isci = async () => { for (let k; (k = isler.shift());) try { const m = await binanceMum(k, al); bellek.set(imza(k), { f: m?.length ? igneFarki(k, m) : null, tam: simdi() > k.pts.at(-1).time + 2 * TIMEFRAMES[k.tf].ms }); } catch { /* sonraki taramada */ } };
      let z; await Promise.race([Promise.all([isci(), isci(), isci(), isci()]), new Promise((c) => { z = setTimeout(c, sure); })]); clearTimeout(z);
    },
    ekle: (kartlar) => kartlar.map((k) => { const f = k.pts && bellek.get(imza(k))?.f; return f ? { ...k, igne: f } : k; }),
  };
}
