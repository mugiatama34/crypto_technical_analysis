// Fi sunucusunun saf mantığı (ağ yok): canlı fiyatın seviye geçişi, takip adımı, bildirim metinleri, ayar ve belge temizliği.
import { stepDoc } from '../bot/watch/notify.js';
import { mergeDocs } from '../src/sync/cloud.js';
import { isOpen } from '../src/watch/watch.js?v=12';
import { hocaSay, gelisAdi } from '../src/scan/hoca.js';
import { uyarilar } from '../src/ui/sahne/bicim.js';
import { kurulumSirala } from '../src/scan/setups.js';
import { TIMEFRAMES } from '../src/data/okx.js';
import { sureAdimi } from './sure.mjs';
import { icZincir } from '../src/scan/icice.js';

export const AYAR0 = Object.freeze({ takip: true, tarama: true, tfs: ['1H', '4H'], coinler: [] });
/** coinler: kişinin kendi listesi; hacim sırasına bakılmadan taranır (en çok 40). */
export function ayarTemizle(v, eski = AYAR0) {
  const tfs = Array.isArray(v?.tfs) ? ['15m', '1H', '4H'].filter((t) => v.tfs.includes(t)) : eski.tfs;
  return { takip: typeof v?.takip === 'boolean' ? v.takip : eski.takip, tarama: typeof v?.tarama === 'boolean' ? v.tarama : eski.tarama, tfs: tfs.length ? tfs : eski.tfs,
    coinler: Array.isArray(v?.coinler) ? [...new Set(v.coinler.filter((c) => typeof c === 'string' && /^[A-Z0-9]{1,20}$/.test(c)))].slice(0, 40) : eski.coinler || [] };
}
/** Taranacaklar: hacim sırasındaki ilk n + kişinin listesinden Bybit'te olanlar. */
export const taranacaklar = (sirali, n, ek = []) => sirali.filter((c, i) => i < n || ek.includes(c.coin));

const kayitGecerli = (w) => w && typeof w.id === 'string' && w.id.length < 200 && /^[A-Z0-9]{1,20}$/.test(w.coin || '') && w.instId === `${w.coin}-USDT-SWAP`
  && !!TIMEFRAMES[w.tf] && ['long', 'short'].includes(w.direction) && [w.entry, w.stop, w.tp1, w.sentAt].every(Number.isFinite);
/** Telefondan gelen takip belgesi sunucudakiyle birleşir (id başına yeni olan kazanır, silinen düşer). meta sunucuda ayrı tutulur. */
export function belgeBirlestir(gelen, eldeki) {
  const items = (Array.isArray(gelen?.items) ? gelen.items : []).filter(kayitGecerli);
  const deleted = (Array.isArray(gelen?.deleted) ? gelen.deleted : []).filter((x) => typeof x === 'string');
  const m = mergeDocs({ items, deleted }, { items: eldeki?.items || [], deleted: eldeki?.deleted || [] });
  return { items: m.items.slice(0, 1000), deleted: m.deleted };
}

/** Son iki fiyat arasında kayıtlardan birinin seviyesine değildi mi? */
export function seviyeGecildi(kayitlar, instId, once, simdi) {
  if (!(once > 0) || !(simdi > 0) || once === simdi) return false;
  const lo = Math.min(once, simdi), hi = Math.max(once, simdi);
  return kayitlar.some((w) => w.instId === instId && isOpen(w) && [w.entry, w.stop, w.early, w.tp1, w.tp2].some((p) => Number.isFinite(p) && p >= lo && p <= hi));
}

/** Kaydın eklendiği mumun kalanı için gereken alt mumlar: { tf, bas, son } ya da null (gerekmiyor / tamamlandı / çok eski). */
export function ilkMumGerek(w, now) {
  const ms = TIMEFRAMES[w.tf]?.ms;
  if (!ms || !isOpen(w) || w.ilkMum?.tam || w.sentAt > now) return null;
  const son = Math.floor(w.sentAt / ms) * ms + ms;
  return now > son + ms ? null : { tf: ms <= 4 * 3600e3 ? '1m' : '5m', bas: w.sentAt, son };
}
/** Alt mumlardan kalan mum: yalnız eklendikten sonra başlayanlar (en çok bir alt mum kör kalır). */
export function ilkMumYap(w, alt, now) {
  const g = ilkMumGerek(w, now), l = g ? alt.filter((c) => c.time > g.bas && c.time < g.son) : [];
  if (!l.length) return null;
  return { time: w.sentAt + 1, open: l[0].open, high: Math.max(...l.map((c) => c.high)), low: Math.min(...l.map((c) => c.low)), close: l.at(-1).close, volume: 0, ...(now > g.son + 5000 ? { tam: true } : {}) };
}

export function ilkEkle(w, altMumlar, now) {
  const m = altMumlar.has(w.id) && ilkMumYap(w, altMumlar.get(w.id), now);
  return !m || JSON.stringify(m) === JSON.stringify(w.ilkMum) ? w : { ...w, ilkMum: m, updatedAt: (w.updatedAt || 0) + 1 };
}
/** dolum: grup başına dolumMumlari sonuçlarının birleşimi. Botun takip adımı (bot/watch/notify.js) + sunucunun ayrı defteri → { belge, defter, notlar, degisti }. */
export function takipAdimi(belge, defter, mumlar, now, altMumlar = new Map(), dolum = new Map()) {
  let ek = false;
  belge = { ...belge, items: belge.items.map((w) => {
    const y = ilkEkle(w, altMumlar, now); if (y !== w) ek = true; return y;
  }) };
  const r = stepDoc({ ...belge, meta: { watchNotify: { sent: defter } } }, mumlar, now, { alt: dolum }), s = sureAdimi(r.doc.items, r.doc.meta.watchNotify.sent, mumlar, now);   // s: düzeltme süresi dolanlar
  const ayni = JSON.stringify(s.defter) === JSON.stringify(defter);
  return { belge: { items: r.doc.items, deleted: r.doc.deleted }, defter: s.defter, notlar: [...r.notes, ...s.notlar], degisti: r.changed || !ayni || ek };
}

export const fiyat = (p) => {
  if (!Number.isFinite(p)) return '–';
  const d = p >= 1000 ? 1 : p >= 100 ? 2 : p >= 1 ? 4 : Math.min(8, Math.ceil(-Math.log10(p)) + 3);
  return p.toLocaleString('tr-TR', { maximumFractionDigits: d });
};
const yon = (d) => (d === 'long' ? 'Long' : 'Short');
export function takipBildirimi(n, w) {
  return { baslik: `${n.coin} ${n.tf} ${yon(n.direction)}`, govde: `${n.texts.join(' · ').replace(/\bTP(?=[12]\b)/g, 'Hedef ')}${w ? `\nGiriş ${fiyat(w.entry)} · Stop ${fiyat(w.stop)} · Hedef 1 ${fiyat(w.tp1)}` : ''}`, etiket: `takip-${n.id}-${n.keys.join('-')}`, adres: 'index.html#takip' };
}
export function kurulumBildirimi(a, k = null, ayni = []) {
  const hoca = k?.hoca, u = k ? uyarilar(k, ayni) : [], s = a.sig, gecti = a.stage !== 'zone' && (s.direction === 'long' ? a.price < s.entry : a.price > s.entry), uzak = (Math.abs(a.price - s.entry) / s.entry) * 100;
  return {
    baslik: `${a.coin} ${a.tf} ${yon(s.direction)}: ${a.stage === 'zone' ? 'fiyat bölgede' : gecti ? 'giriş geçildi' : 'bölgeye yaklaşıyor'}`,
    govde: `Bölge ${fiyat(s.entry)}${a.stage === 'zone' ? '' : ` (%${uzak.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} uzakta)`} · Stop ${fiyat(s.stop)} · Hedef ${fiyat(s.target)}${hoca ? `\nHoca: ${hocaSay(hoca).map((n, i) => n && `${n} ${['uyuyor', 'uymuyor', 'belirsiz'][i]}`).filter(Boolean).join(', ')}; ${gelisAdi(hoca).toLocaleLowerCase('tr-TR')}` : ''}${u.length ? `\nDikkat: ${u.map((x) => x.bil).join(', ')}` : ''}${k?.ic?.length ? `\nİç içe: ${icZincir(k)}, aynı yönde` : ''}\nFib kesişimi, bakılacak yer; sinyal değil.`,
    etiket: `kurulum-${a.key}`, adres: `index.html#ayrinti/k/${encodeURIComponent(a.key)}`,
  };
}
/** Son 24 saatte bildirilen kurulumlar (uygulamadaki "Bugün" listesi): [{ key, at, bolge }]. İlk turda sessizce işaretlenenler girmez. */
export function bildirilenler(tarama, now, saat = 24) {
  return Object.entries(tarama?.fibAlerts || {}).filter(([, v]) => v?.at > (tarama.baslangic || 0) && !v.sessiz && now - v.at <= saat * 3600e3).map(([key, v]) => ({ key, at: v.at, bolge: !!v.stages?.includes('zone') }));
}
/** Hoca kontrolü kaydının bir satırı. n ve madde.* eski anlamda (tartışmalı = uyuyor; yapı ve son bacakta `eski`). tanim 4 (26.12): A'nın kuralı bozuk 5'lisi 3'lü sayılabilir → yapi yeni okuma, flat = 1 kesin / 0 kama da olabilir / null. tanim 3 (26.12): yavasB = büyük itkiye göre de yavaş mı, degme = girişe ilk değeli kaç mum. tanim 2 (25.12 gece): RSI maddesi eklendi, dalgaların içi alt dilimde sayılıyor (alt: çekilebildi mi). Alansız satırlar eski tanım. */
export const hocaSatiri = (k, at) => ({ key: k.key, ...(k.tur ? { tur: k.tur } : {}), tanim: 4, alt: !!k.hoca.alt, at, giris: k.giris, stop: k.stop, h1: k.h1, h2: k.h2, hal: k.hoca.hal, n: k.hoca.madde.filter((m) => !m.sart && eskiOk(m) === true).length, yapi: k.hoca.yapi, ...(k.tur ? {} : { flat: k.hoca.flat ? +k.hoca.flat.kesin : null }), degme: k.degme?.n ?? null, ...(k.tur ? {} : { yavasB: k.hoca.buyuk ? k.hoca.buyuk.yavas : k.hoca.hal === 'yavas', buyukOran: k.hoca.buyuk?.oran ?? null, buyukSaat: k.hoca.buyuk ? +(k.hoca.buyuk.sure / 3600e3).toFixed(1) : null }),
  madde: Object.fromEntries(k.hoca.madde.filter((m) => !m.bilgi).map((m) => [m.id, eskiOk(m)])) });
const eskiOk = (m) => (m.tartismali ? true : 'eski' in m ? m.eski : m.ok);
/** Listede kartı olmayan (takibe alınamayan) kurulum bildirilmez ve "Bugün"de sayılmaz; sonradan alınabilir olursa sonraki aşamada bildirilir. */
export function bildirilecekler(alarmlar, kurulumlar, tarama) {
  const var_ = new Set(kurulumlar.map((k) => k.key));
  return alarmlar.filter((a) => { const v = tarama?.fibAlerts?.[a.key], y = var_.has(a.key); if (v) { if (y) delete v.sessiz; else v.sessiz = true; } return y; });
}
/** Aynı yapının iki dilimdeki kartı ekranda tek karttır, bildirimi de bir kez gider: aynı turdakilerden kalan kartınki, eşi bu aşamada zaten bildirildiyse hiçbiri. */
export function tekBildirim(alarmlar, kurulumlar, tarama) {
  const gr = kurulumSirala(kurulumlar).filter((k) => k.es).map((k) => [k.key, ...k.es.map((e) => e.key)]);
  return alarmlar.filter((a) => {
    const g = gr.find((x) => x.includes(a.key)); if (!g) return true;
    const ilk = g.find((x) => alarmlar.some((b) => b.key === x)), esi = g.some((x) => { const e = tarama?.fibAlerts?.[x]; return x !== a.key && !alarmlar.some((b) => b.key === x) && !e?.sessiz && e?.stages?.some((s) => s === a.stage || s === 'zone'); });
    if (ilk === a.key && !esi) return true; if (tarama?.fibAlerts?.[a.key]) tarama.fibAlerts[a.key].sessiz = true; return false;
  });
}
/** Bir turda en çok `n` ayrı bildirim; fazlası tek özet. */
export function ozetle(alarmlar, n = 3, kurulumlar = []) {
  const B = (a) => { const k = kurulumlar.find((x) => x.key === a.key); return kurulumBildirimi(a, k, k ? kurulumlar.filter((x) => x.coin === k.coin && x.yon !== k.yon) : []); };
  if (alarmlar.length <= n) return alarmlar.map(B);
  const kalan = alarmlar.slice(n - 1);
  return [...alarmlar.slice(0, n - 1).map(B), { baslik: `${kalan.length} kurulum daha`, govde: kalan.map((a) => `${a.coin} ${a.tf} ${yon(a.sig.direction)}`).join(', '), etiket: `kurulum-ozet-${kalan[0].key}`, adres: 'index.html' }];
}
