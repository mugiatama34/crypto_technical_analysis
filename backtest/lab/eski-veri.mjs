#!/usr/bin/env node
// 2021–2023 Bybit 1H mumları (yavas-buyuk.mjs için; dalga kurallarında hiç kullanılmamış dönem). Yalnız indirir, sonuç hesaplamaz.
//   node backtest/lab/eski-veri.mjs        → backtest/cache/eski/<COIN>.json.gz + run.json
// Evren: bugün işlem gören, 01.01.2023'ten önce listelenmiş bütün kripto USDT vadelileri (hacme bakılmaz).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { bybitGet, getSozlesmeler, mumCevir } from '../../src/data/bybit.js';

export const ESKI = { dir: 'backtest/cache/eski', bas: Date.UTC(2021, 0, 1), son: Date.UTC(2024, 0, 6), listeSon: Date.UTC(2023, 0, 1) };
const H = 3600e3;
export const eskiOku = (coin) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ESKI.dir, `${coin}.json.gz`))).toString()).map(([time, open, high, low, close, volume]) => ({ time, open, high, low, close, volume }));

async function cek(sembol) {
  const out = [];
  for (let t = ESKI.bas; t < ESKI.son; t += 1000 * H) {
    const j = await bybitGet('kline', { symbol: sembol, interval: '60', start: t, end: Math.min(t + 1000 * H, ESKI.son) - 1, limit: 1000 });
    out.push(...j.result.list.map((a) => mumCevir(a, H, j.time)).reverse());
  }
  return out.map((m) => [m.time, m.open, m.high, m.low, m.close, m.volume]);
}
async function main() {
  fs.mkdirSync(ESKI.dir, { recursive: true });
  const m = await getSozlesmeler(), acilis = new Map();
  for (let cursor = ''; ;) { const { result } = await bybitGet('instruments-info', { limit: '1000', ...(cursor ? { cursor } : {}) }); for (const x of result.list) acilis.set(x.symbol, +x.launchTime); if (!(cursor = result.nextPageCursor)) break; }
  const l = [...m.values()].filter((x) => x.kripto && acilis.get(x.sembol) < ESKI.listeSon).sort((a, b) => (a.coin < b.coin ? -1 : 1)), coins = []; let s = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (s < l.length) {
    const x = l[s++], f = path.join(ESKI.dir, `${x.coin}.json.gz`); let c;
    try { c = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString()); } catch { c = await cek(x.sembol); fs.writeFileSync(f, zlib.gzipSync(JSON.stringify(c))); }
    if (c.length >= 1500) coins.push({ coin: x.coin, n: c.length, bas: c[0][0], bosluk: c.reduce((p, q, i) => p + (i && q[0] - c[i - 1][0] !== H ? 1 : 0), 0) });
  } }));
  coins.sort((a, b) => (a.coin < b.coin ? -1 : 1)); fs.writeFileSync(path.join(ESKI.dir, 'run.json'), JSON.stringify({ ...ESKI, coins, at: Date.now() }));
  console.log('coin', coins.length, '/', l.length, 'mum', coins.reduce((p, c) => p + c.n, 0), 'boşluklu', coins.filter((c) => c.bosluk).length, 'ilk', new Date(Math.min(...coins.map((c) => c.bas))).toISOString().slice(0, 10));
}
if (process.argv[1]?.endsWith('eski-veri.mjs')) main().catch((e) => { console.error(e); process.exit(1); });
