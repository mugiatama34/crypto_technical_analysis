// HW_ALERT: arkadaşın Elliott dalga botunun (Hasanwavebot, 4H) giriş kurulumlarını GİRİŞTEN ÖNCE bildirir.
// Algılama src/scan/hasanwave.js'te (birebir port); burada SAF durum eşitleme + mesaj biçimi. Ağ ve dosya
// bot/run.mjs'te. Bizim sinyal kaydına (history.json), demoya, ajanlara, momentum'a, plan / backtest motoruna karışmaz.
//
// Tekrar önleme kuralı (README): ön kurulum kimliği = coin + yön + p0 + p1 zamanı (dalga-2 adayı uzasa da sabit).
//  · "⏳ hazır": kimlik ilk görüldüğünde bir kez.
//  · "🔄 güncellendi": aday uç uzadı (yeni dip / tepe) VE tetik, son bildirilen tetikten son bildirilen
//    (tetik − stop) mesafesinin ≥ 1/3'ü kadar kaydı; kimlik başına en fazla 2 kez. Küçük kaymalar sessiz.
//  · "▶ tetiklendi": arkadaşın tam süzgecinden (detect_wave3_setup + iç yapı + üst TF + giriş TP/SL arasında + stop %0,5–30)
//    geçen her yeni p0/p1/p2 kurulumu bir kez (önceden uyarı olmasa da; mesajda belirtilir).
//  · İlk çalıştırma (dosya yok): mevcut kurulumlar yalnız kaydedilir, mesaj gitmez.
import { fp, pctFrom } from './telegram.js';

export const HW_STATE_VERSION = 1;
export const HW_UPDATE_FRACTION = 1 / 3;
export const HW_MAX_UPDATES = 2;
const PRE_TTL_MS = 3 * 24 * 3600e3; // görülmeyen ön kurulum kaydı 3 gün sonra silinir
const TRIG_TTL_MS = 30 * 24 * 3600e3;
const LOG_MAX = 500;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const side = (d) => (d === 'BUY' ? '🟢 LONG' : '🔴 SHORT');
const rr = (entry, stop, tp) => { const risk = Math.abs(entry - stop); return risk > 0 && Number.isFinite(tp) ? Math.abs(tp - entry) / risk : null; };
const fmtR = (x) => (x == null ? '–' : `${x.toFixed(2)}R`);
const pct1 = (x) => `%${x.toFixed(1)}`;
const devTxt = (devs) => devs.map((d) => d.dev).join(', ');
/** Fiyata en yakın tetik (en küçük dev → en yakın onay). */
export const nearestTrigger = (g) => g.devs.reduce((a, b) => (Math.abs(b.trigger - g.price) < Math.abs(a.trigger - g.price) ? b : a)).trigger;

const TP_NAMES = ['1.272', '1.618', '2.0'];
const tpLine = (entry, sl, tps) => '🏁 TP ' + tps.map((t, i) => (Number.isFinite(t) ? `${TP_NAMES[i]} <code>${fp(t)}</code> (${fmtR(rr(entry, sl, t))})` : `${TP_NAMES[i]} geçersiz`)).join(' · ');
const FOOT = 'Kâğıt / bildirim, işlem değil. Arkadaşın öğrenen ajanı dev\'i rastgele seçtiği için her uyarı onun işlemi olmayabilir; bu kurulum ailesi (EW / zigzag) bizde ölçüldü, sıkı ölçütü geçmedi.';
const MGMT = 'Onların yönetimi: 1R\'de başabaş, 1,5R\'de %50 kısmi, sonra iz süren stop.';

export function formatHwReady(g, { update = false } = {}) {
  const t = nearestTrigger(g);
  const trig = g.devs.map((d) => `dev ${d.dev} → <code>${fp(d.trigger)}</code> (${pctFrom(g.price, d.trigger)} uzakta)`).join(' · ');
  return [
    `<b>${update ? '🔄 HW kurulum güncellendi' : '⏳ HW kurulum hazır'}</b> — <b>${esc(g.coin)}</b> ${side(g.direction)} (4H · Elliott dalga-3, Hasanwavebot mantığı)`,
    `Dalga: p0 <code>${fp(g.p0.price)}</code> → p1 <code>${fp(g.p1.price)}</code> → dalga-2 adayı <code>${fp(g.p2.price)}</code> (geri çekilme ${pct1(g.retracePct)})`,
    `▶ Tetik (4H zigzag adayı onaylar): ${trig}; şu an <code>${fp(g.price)}</code>`,
    `🛑 Stop <code>${fp(g.sl)}</code> (tetikten ${pctFrom(t, g.sl)})`,
    tpLine(t, g.sl, g.tps) + ' — R tetik fiyatından',
    `Fiyat tetiği geçerse arkadaşın botu (o dev'i seçtiyse) piyasadan girer. ${MGMT}`,
    FOOT,
  ].join('\n');
}

export function formatHwTrigger(s, { warned = false } = {}) {
  return [
    `<b>▶ HW tetiklendi</b> — <b>${esc(s.coin)}</b> ${side(s.direction)} (4H · dev ${devTxt(s.devs)})`,
    `Dalga-2 ${s.direction === 'SELL' ? 'tepesi' : 'dibi'} onaylandı: p0 <code>${fp(s.p0.price)}</code> → p1 <code>${fp(s.p1.price)}</code> → p2 <code>${fp(s.p2.price)}</code> (geri çekilme ${pct1(s.retracePct)})`,
    `📍 Şu an <code>${fp(s.entry)}</code> (arkadaşın botu bu dev'i seçtiyse bu turda bu fiyattan girer)`,
    `🛑 Stop <code>${fp(s.sl)}</code> (${pctFrom(s.entry, s.sl)})`,
    tpLine(s.entry, s.sl, s.tps),
    `${warned ? 'Önceden ⏳ uyarısı gitmişti.' : 'Önceden ⏳ uyarısı yoktu.'} ${MGMT}`,
    FOOT,
  ].join('\n');
}

const emptyState = (now) => ({ version: HW_STATE_VERSION, startedAt: now, pre: {}, trig: {}, log: [] });
const logOf = (type, x, now, extra = {}) => ({ at: now, type, coin: x.coin, direction: x.direction, devs: x.devs.map((d) => d.dev), p0: x.p0.price, p1: x.p1.price, p2: x.p2.price, p2Time: x.p2.time, sl: x.sl, tps: x.tps, ...extra });

/**
 * Bu turun tarama sonuçlarını durumla eşitler. results: [{ pre: [...], setups: [...] }] (scanHasanWave çıktıları).
 * @returns {{ next, messages: {type, text, key}[], firstRun: boolean, skipped: number }}
 */
export function syncHw(prev, results, { now = Date.now(), max = 8 } = {}) {
  const firstRun = !prev || prev.version !== HW_STATE_VERSION;
  const next = firstRun ? emptyState(now) : JSON.parse(JSON.stringify(prev));
  const messages = [];
  let skipped = 0;
  const room = () => firstRun || messages.length < max;
  for (const r of results) {
    const triggered = new Set((r.setups || []).map((s) => s.key));
    for (const g of r.pre || []) {
      // Aynı p0/p1/p2 başka bir dev'de zaten tetiklendiyse "hazır" gönderilmez (tetik mesajı yeterli)
      if (triggered.has(g.candKey) || next.trig[g.candKey]) { if (next.pre[g.key]) next.pre[g.key].lastSeen = now; continue; }
      const t = nearestTrigger(g);
      const cur = next.pre[g.key];
      if (!cur) {
        if (!room()) { skipped++; continue; }
        next.pre[g.key] = { coin: g.coin, direction: g.direction, candKey: g.candKey, trigger: t, sl: g.sl, updates: 0, sentAt: now, lastSeen: now, silent: firstRun };
        if (!firstRun) { messages.push({ type: 'ready', key: g.key, text: formatHwReady(g) }); next.log.push(logOf('ready', g, now, { trigger: t, price: g.price })); }
        continue;
      }
      cur.lastSeen = now;
      if (cur.candKey === g.candKey) continue;
      const moved = Math.abs(t - cur.trigger) >= HW_UPDATE_FRACTION * Math.abs(cur.trigger - cur.sl);
      if (moved && cur.updates < HW_MAX_UPDATES && room()) {
        if (!firstRun) { messages.push({ type: 'update', key: g.key, text: formatHwReady(g, { update: true }) }); next.log.push(logOf('update', g, now, { trigger: t, price: g.price })); }
        Object.assign(cur, { candKey: g.candKey, trigger: t, sl: g.sl, updates: cur.updates + 1 });
      } else if (!moved) cur.candKey = g.candKey; // küçük kayma: sessizce izle (tetik referansı aynı kalır)
    }
    for (const s of r.setups || []) {
      if (next.trig[s.key]) { next.trig[s.key].lastSeen = now; continue; }
      if (!room()) { skipped++; continue; }
      const p = next.pre[s.preKey];
      const warned = !!p && !p.silent && p.candKey === s.key;
      next.trig[s.key] = { coin: s.coin, direction: s.direction, at: now, lastSeen: now, entry: s.entry, sl: s.sl, tps: s.tps, devs: s.devs.map((d) => d.dev), warned, silent: firstRun };
      if (!firstRun) { messages.push({ type: 'trigger', key: s.key, text: formatHwTrigger(s, { warned }) }); next.log.push(logOf('trigger', s, now, { entry: s.entry, warned })); }
    }
  }
  for (const [k, v] of Object.entries(next.pre)) if (now - v.lastSeen > PRE_TTL_MS) delete next.pre[k];
  for (const [k, v] of Object.entries(next.trig)) if (now - v.lastSeen > TRIG_TTL_MS) delete next.trig[k];
  next.log = next.log.slice(-LOG_MAX);
  next.updatedAt = now;
  return { next, messages, firstRun, skipped };
}
