// Sentetik borsa: A coininde 4H Fib kesişimi (long) ve onun girişinin yakınından başlayan 15m Fib kesişimi. Bütün dilimler aynı 15m yoldan toplanır.
// FI_BORSA=1 ile (node --import) ağın yerine geçer: Bybit yanıtları buradan, saat sabit, push istekleri sayılıp konsola yazılır.
export const MS = { '15m': 9e5, '1H': 36e5, '4H': 144e5, '1D': 864e5 }, SON = Date.UTC(2026, 11, 1);
const salinim = Array.from({ length: 40 }, (_, i) => [80, i % 2 ? 105 : 108]);
const YOL = [...salinim, [120, 100], [480, 115], [160, 109], [128, 112.93], [176, 105.7], [32, 107.6], [12, 106.88], [10, 107.33], [14, 106.51]];
function mumlar15() {
  const b = []; let p = 106;
  for (const [n, h] of YOL) { const a = p; for (let j = 1; j <= n; j++) { const c = a + ((h - a) * j) / n; b.push([p, Math.max(p, c) + 0.04, Math.min(p, c) - 0.04, c]); p = c; } }
  return b.map(([open, high, low, close], i) => ({ time: SON - (b.length - i) * 9e5, open, high, low, close, volume: 1 }));
}
export function mumlar(tf) {
  const g = new Map();
  for (const c of mumlar15()) { const t = Math.floor(c.time / MS[tf]) * MS[tf], x = g.get(t); if (!x) g.set(t, { ...c, time: t }); else { x.high = Math.max(x.high, c.high); x.low = Math.min(x.low, c.low); x.close = c.close; } }
  return [...g.values()];
}
if (process.env.FI_BORSA) {
  const asil = Date.now, kay = SON + 30e3 - asil(), TF = { 15: '15m', 60: '1H', 240: '4H', D: '1D' }, bozuk = process.env.FI_BOZUK; Date.now = () => asil() + kay;
  globalThis.fetch = async (u) => {
    u = new URL(u); if (u.hostname === 'fapi.binance.com') return new Response('', { status: 451 }); if (u.hostname !== 'api.bybit.com') { console.log('PUSH'); return new Response('', { status: 201 }); }
    const yol = u.pathname.split('/').pop(), q = u.searchParams, ok = (result) => new Response(JSON.stringify({ retCode: 0, result, time: Date.now() }));
    if (yol === 'instruments-info') return ok({ list: [{ symbol: 'AUSDT', quoteCoin: 'USDT', contractType: 'LinearPerpetual', status: 'Trading', symbolType: '', priceFilter: { tickSize: '0.01' } }] });
    if (yol === 'tickers') return ok({ list: [{ symbol: 'AUSDT', lastPrice: '106.51', turnover24h: '1', price24hPcnt: '0' }] });
    const tf = TF[q.get('interval')]; console.log('MUM', tf || q.get('interval'));
    if (!tf || (bozuk || '').split(',').includes(tf)) return new Response(JSON.stringify({ retCode: 10002, retMsg: 'yok' }));
    return ok({ list: mumlar(tf).slice(-q.get('limit')).reverse().map((m) => [m.time, m.open, m.high, m.low, m.close, 1, 1].map(String)) });
  };
  globalThis.WebSocket = class { addEventListener() {} close() {} };
}
