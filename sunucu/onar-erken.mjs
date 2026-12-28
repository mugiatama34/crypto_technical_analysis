#!/usr/bin/env node
// Tek seferlik onarım (28.12): dolumdan önceki tepe yüzünden yazılmış sahte "erken hedef" kayıtlarını gerçek mumlarla baştan hesaplar.
//   FI_DEPO=/var/lib/fi node sunucu/onar-erken.mjs [--yaz]     --yaz yoksa yalnız gösterir; --yaz ile servis DURMUŞ olmalı. Yedek: takip.json.onar, defter.json.onar
import { readFileSync, writeFileSync, renameSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { TIMEFRAMES } from '../src/data/okx.js';
import { getCandles } from '../src/data/bybit.js';
import { updateWatch, isOpen } from '../src/watch/watch.js?v=12';
import { dolumMumlari, groupKey } from '../src/watch/refresh.js?v=1';
import { milestonesOf } from '../bot/watch/notify.js';

const D = process.env.FI_DEPO, yaz = process.argv.includes('--yaz'), oku = (a, yok) => { try { return JSON.parse(readFileSync(join(D, a), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return yok; throw e; } };
const belge = oku('takip.json', { items: [], deleted: [] }), defter = oku('defter.json', {}), now = Date.now();
const al = async (id, tf, n) => { const r = await getCandles(id, TIMEFRAMES[tf], n); return r.live ? [...r.candles, r.live] : r.candles; };
let n = 0;
for (const [i, w] of belge.items.entries()) {
  if (w.sira || w.earlyAt == null || w.earlyAt !== w.filledAt) continue;
  const { filledAt, earlyAt, midAt, tp1At, closedAt, closedBar, fillRes, dolumTam, ...k } = w, bos = { ...k, status: 'waiting', activeAt: null };
  try {
    const cs = await al(w.instId, w.tf, Math.min(1400, Math.ceil((now - w.sentAt) / TIMEFRAMES[w.tf].ms) + 5)), alt = await dolumMumlari([bos], groupKey(w), cs, now, al);
    if (alt.get(w.id) === null) throw new Error('dakikalık mum yok');
    const { item } = updateWatch(bos, cs, now, alt.get(w.id)), ayni = item.status === w.status && item.earlyAt != null;
    console.log(`${w.coin} ${w.tf} ${w.direction}: ${w.status} → ${item.status}${item.earlyAt ? ' (erken gerçek)' : ' (erken yoktu)'}`);
    if (item.status === 'waiting') continue;                                     // Bybit mumunda dolum görünmüyor: elle bakılır
    belge.items[i] = { ...item, updatedAt: now }; if (!ayni) n++;
    if (isOpen(item) && defter[w.id]) defter[w.id] = Object.keys(milestonesOf(item)); // gerçekleşmemiş olay ileride bildirilebilsin
  } catch (e) { console.log(`${w.coin} ${w.tf}: atlandı (${e.message})`); }
}
console.log(`değişen ${n}`);
if (yaz && n) for (const [a, v] of [['defter.json', defter], ['takip.json', belge]]) { const y = join(D, a); try { copyFileSync(y, `${y}.onar`); } catch (e) { if (e.code !== 'ENOENT') throw e; } writeFileSync(`${y}.tmp`, JSON.stringify(v), { mode: 0o600 }); renameSync(`${y}.tmp`, y); }
