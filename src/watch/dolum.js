// Dolum mumunda sıra (saf): limit emirde fiyat girişe öbür taraftan gelir; girişin dolduğu 1H / 4H mumunun tepesi (short'ta dibi) dolumdan
// ÖNCE oluşmuş olabilir. O mum, dakikalık mumlara açılır; hedef ve stop yalnız dolumdan sonra sayılır.
import { TIMEFRAMES } from '../data/okx.js';

const EN_COK = 900; // bir istekte alınacak alt mum sayısı
const deger = (w, c) => (w.d === 1 ? c.low <= w.entry : c.high >= w.entry);
const hedefte = (w, c) => { const h = w.early ?? w.tp1; return w.d === 1 ? c.high >= h : c.low <= h; };

/** Sırasına bakılması gereken mum: { j, bas, son } | null. Dolum mumunda hedefe de değilmiş ve sıra henüz kesinleşmemişse. */
export function dolumMumu(w, candles) {
  const ms = TIMEFRAMES[w.tf]?.ms; if (!ms || w.confirmedAt != null) return null;
  const bekler = w.status === 'waiting'; if (!bekler && (w.filledAt == null || !['active', 'early', 'tp1'].includes(w.status))) return null;
  for (let j = 0; j < candles.length; j++) {
    const c = candles[j]; if (!c || c.time <= w.sentAt) continue;
    const son = Math.floor(c.time / ms) * ms + ms;
    if (bekler ? !deger(w, c) : !(w.filledAt >= c.time && w.filledAt < son)) { if (bekler && hedefte({ ...w, early: null }, c)) return null; continue; } // girişsiz hedef: trackPlan "kaçtı" der
    return hedefte(w, c) ? { j, bas: c.time, son } : null;
  }
  return null;
}
/** İstenecek alt mumlar: { tf, sayi } | null (gerek yok, kesinleşmiş ya da çok eski). */
export function dolumGerek(w, candles, now) {
  const m = dolumMumu(w, candles); if (!m || w.dolumTam === m.bas) return null;
  for (const tf of ['1m', '5m', '15m']) { const ms = TIMEFRAMES[tf].ms, sayi = Math.ceil((now - m.bas) / ms) + 2; if (ms < m.son - m.bas && ms < TIMEFRAMES[w.tf].ms && sayi <= EN_COK) return { tf, sayi, ms }; }
  return null;
}
/**
 * trackPlan'a verilecek mumlar: { mumlar, tam }. alt: alt mumlar · null: gerekliydi, alınamadı → dolum mumundan sonrası bu tur işlenmez
 * (yanlış "erken" ya da "stop" yazılmasın, sonraki turda bakılır) · undefined ya da veri çok eski: hedef yalnız mumun kapanışıyla sayılır (temkinli).
 */
export function dolumAc(w, candles, now, alt) {
  const m = dolumMumu(w, candles); if (!m) return { mumlar: candles, tam: null };
  // Dolmuş kayıtta dolumdan önceki mumlar hiç verilmez: aradan mum çıkınca trackPlan bir öncekini "dolumu içeriyor" sanıp hedefini sayıyordu (28.12)
  const bekler = w.status === 'waiting', once = bekler ? candles.slice(0, m.j) : [], sonra = candles.slice(m.j + 1), c = candles[m.j];
  if (!bekler && w.dolumTam === m.bas) return { mumlar: [...once, ...sonra], tam: null };
  const uc = (x) => (w.d === 1 ? { ...x, high: Math.max(w.entry, x.close) } : { ...x, low: Math.min(w.entry, x.close) }); // dolduğu mumda yalnız kapanış kesin sonradır
  if (alt === undefined || (alt === null && !dolumGerek(w, candles, now))) return { mumlar: [...once, uc(c), ...sonra], tam: null };
  const l = (alt || []).filter((x) => x.time >= m.bas && x.time < m.son), adim = l.length > 1 ? l[1].time - l[0].time : 60e3, f = l.findIndex((x) => deger(w, x));
  if (f < 0 || l[0].time >= m.bas + adim) return { mumlar: once, tam: null }; // eksik ya da henüz işlenmemiş veri: sonraki tur
  const parca = [...(bekler ? l.slice(0, f) : []), uc(l[f]), ...l.slice(f + 1)], tam = now >= m.son + 5000 && l.at(-1).time >= m.son - adim ? m.bas : null;
  // Mum kapanmış ama dakikaların sonu gelmemişse sonraki mumlara geçilmez
  return { mumlar: [...once, ...parca, ...(tam == null && sonra.length ? [] : sonra)], tam };
}
