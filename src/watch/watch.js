// ★ Takip listesi (klonnist/ew-setup-scanner fikri): taramadaki kurulum dondurulur (giriş / stop / TP1 / TP2, botun buildPlan'ı)
// ve sonraki mumlarla botun trackPlan'ı ile izlenir: bekliyor → girildi → TP1 → tamam | stop | süre doldu | kaçtı.
// Saf fonksiyonlar + tarayıcı deposu (localStorage) + isteğe bağlı ☁ bulut eşitlemesi (özel GitHub deposu, cloud.js). DOM yok.
// 20.11: yeni kayıtlarda canlı botun 3 kademeli çıkışı (erken hedef → TP1 → TP2; WATCH_EARLY). Eski kayıtlar (early alanı yok) eski kuralla.
import { GEVSEK } from '../scan/gevsek.js';
import { buildPlan, trackPlan, CLOSED, PLAN_DEFAULTS, earlyPriceOf, midOk } from '../../bot/plan.js';
import { finalR, planOpenR, earlyR } from '../ui/signals-lib.js';
import { loadCloud, syncDoc } from '../sync/cloud.js';
import { sunucuVar, sunucuyaYaz } from '../sync/server.js';
import { dolumAc } from './dolum.js';
import { asimYaz, sureTamamla } from '../scan/sure.js';

const KEY = 'cta-watch-v1', DEL_KEY = 'cta-watch-del-v1';
/** Özel depodaki takip belgesi (sayfa eşitlemesi + takip bildirimi botu bot/watch/; yalnız Node tarafı içe aktarır). */
export const CLOUD_PATH = 'watch.json';

export const WATCH_LABEL = {
  waiting: 'Bekliyor', active: 'Girildi', tp1: 'TP1 görüldü', done: 'TP2 — tamam', stopped: 'Stop oldu', be: 'Başa baş',
  expired: 'Süre doldu (girişe gelmedi)', missed: 'Kaçtı (girişsiz TP1)', knife: 'Düşen bıçak', timeout: 'Zaman stopu', confirming: 'Teyit bekleniyor',
  early: 'Erken hedef görüldü',
};

/**
 * Erken hedef düzeni: canlı botun EARLY_TP'si ile aynı oranlar (bot/run.mjs, Variables 13.11: pct 1,2 · portion 0,5 · mid 0,25 ·
 * midStop early) — tek yer. Erken hedefte %50 kapat + stop girişe; TP1'de %25 daha + stop erken hedefe; kalan %25 TP2.
 * Bot yalnız 4H'de uygular; takip listesi her TF'de (kural tutmazsa eklenmez, bkz. watchEarlyOf).
 */
export const WATCH_EARLY = Object.freeze({ pct: 1.2, portion: 0.5, mid: 0.25, midStop: 'early' });

/**
 * Plan için erken hedef alanları ({ early, earlyPortion, midPortion, midStop }) ya da {} (eski düzen).
 * Fiyat: bottaki earlyPriceOf (girişten kâr yönünde %pct); price verilirse o (elle kayıt). Kural: erken hedef girişin kâr
 * tarafında ve TP1'den ÖNCE olmalı (canlı 4H geçmişinde 184 erken hedefin hepsi böyle); değilse erken hedef yok.
 * Ara kademe (TP1'de %25) bottaki gibi midOk ile izlenir: TP2 TP1'in ötesinde değilse (tek hedef) erken + TP2 iki kademe.
 */
export function watchEarlyOf(p, price = null) {
  const e = WATCH_EARLY;
  const early = price != null ? price : earlyPriceOf(p, p.entry, { ...e, tfs: [p.tf] });
  if (!Number.isFinite(early) || !(p.d * (early - p.entry) > 0) || !(p.d * (p.tp1 - early) > 0)) return {};
  return { early, earlyPortion: e.portion, midPortion: e.mid, midStop: e.midStop };
}

/**
 * Takip listesinde bekleyen girişin geçerlilik süresi (saat). 4H: 72 (kullanıcı kararı 26.12; 24 saat yalnız 6 mumdu), ötekiler botla
 * aynı 24. Yalnız takip listesi: canlı bot PLAN_DEFAULTS.expireHours kullanır, değişmez. Kayıtta expireHours varsa o geçerli.
 */
export const beklemeSaati = (tf) => (tf === '4H' ? 72 : PLAN_DEFAULTS.expireHours);

/** Taramadaki satırdan takip kaydı; plan kurulamazsa { error }. Eşikler gevşek: kullanıcı ne gördüyse onu dondurur. */
export function makeWatch(row, now = Date.now()) {
  const p = buildPlan(row, GEVSEK);
  if (!p.ok) return { error: p.reason };
  return {
    id: `${p.key}|${now}`, key: p.key, coin: p.coin, instId: p.instId, tf: p.tf, direction: p.direction, d: p.d,
    entry: p.entry, stop: p.stop, tp1: p.tp1, tp2: p.tp2, rr1: p.rr1, rr: p.rr, zone: p.zone, atr: p.atr, score: p.score,
    priceAtAdd: p.price, sentAt: now, addedAt: now, status: p.status, activeAt: p.inZone ? now : null,
    signals: p.signals.slice(0, 6).map((s) => s.name), note: '', updatedAt: now, lastPrice: p.price, expireHours: beklemeSaati(p.tf), ...watchEarlyOf(p),
  };
}

export const WATCH_TAGS = ['kendi', 'arkadaş', 'bot', 'izlenen'];
/**
 * Yazılan fiyat → sayı. "95.000,5" ve "95,000.5": sondaki işaret ondalık. Tek virgül ondalıktır. "95.000" iki anlama gelir (95 ya da
 * doksan beş bin): canlı fiyat biliniyorsa ona yakın olan seçilir, bilinmiyorsa ondalık sayılır.
 */
export function num(v, canli = null) {
  if (typeof v === 'number') return v;
  let t = String(v ?? '').trim().replace(/\s/g, '');
  if (!t) return NaN;
  const n = t.lastIndexOf('.'), k = t.lastIndexOf(','), cok = (c) => t.split(c).length > 2;
  if (n >= 0 && k >= 0) { const bin = n > k ? ',' : '.'; if (cok(bin === ',' ? '.' : ',')) return NaN; t = t.split(bin).join('').replace(',', '.'); }
  else if (cok('.') || cok(',')) { if (!/^\d{1,3}([.,]\d{3})+$/.test(t)) return NaN; t = t.replace(/[.,]/g, ''); }
  else t = t.replace(',', '.');
  const x = +t;
  if (canli > 0 && x > 0 && k < 0 && /^[1-9]\d{0,2}\.\d{3}$/.test(t) && Math.abs(Math.log((x * 1000) / canli)) < Math.abs(Math.log(x / canli))) return Math.round(x * 1000);
  return x;
}
/**
 * Elle takip kaydı (taramada olmayan işlem: arkadaşın, kendi PA işlemin…): giriş/stop/TP verilir, bot kurallarıyla izlenir.
 * tp2 boşsa tp1 (tek hedef). sentAt: kurulumun zamanı (geçmiş olabilir: o andan sonraki mumlar takip edilir).
 * expireHours: limit emrin geçerlilik süresi (boşsa beklemeSaati). early: isteğe bağlı erken hedef fiyatı (giriş ile TP1
 * arasında; boşsa erken hedefsiz, eski düzen; doluysa WATCH_EARLY payları). → kayıt ya da { error }.
 */
export function makeManualWatch(f, now = Date.now()) {
  const coin = String(f.coin || '').trim().toUpperCase().replace(/[-/]?USDT(\.P)?$|-USDT-SWAP$/, '');
  const tf = f.tf || '1H', direction = f.direction === 'short' ? 'short' : 'long', d = direction === 'long' ? 1 : -1;
  const c = f.canli > 0 ? f.canli : null; // canlı fiyat (isteğe bağlı): binlik noktayı çözer, yanlış yazılmış fiyatı yakalar
  const entry = num(f.entry, c), stop = num(f.stop, c), tp1 = num(f.tp1, c), tp2 = f.tp2 === '' || f.tp2 == null ? tp1 : num(f.tp2, c);
  if (!/^[A-Z0-9]{1,15}$/.test(coin)) return { error: 'Coin adı geçersiz (ör. WLD)' };
  if (![entry, stop, tp1, tp2].every((x) => Number.isFinite(x) && x > 0)) return { error: 'Giriş, stop ve TP sayı olmalı' };
  if (c && (entry > c * 5 || entry < c / 5)) return { error: `Giriş (${entry.toLocaleString('tr-TR', { maximumFractionDigits: 8 })}) güncel fiyattan (${c.toLocaleString('tr-TR', { maximumFractionDigits: 8 })}) çok uzak; sayıyı kontrol et` };
  if (d * (entry - stop) <= 0) return { error: `Stop ${direction === 'long' ? 'girişin altında' : 'girişin üstünde'} olmalı` };
  if (d * (tp1 - entry) <= 0 || d * (tp2 - tp1) < 0) return { error: 'Hedefler kâr yönünde ve TP2 ≥ TP1 olmalı' };
  const early = f.early === '' || f.early == null ? null : num(f.early, c);
  const ef = early == null ? {} : watchEarlyOf({ d, entry, tp1, tp2 }, early);
  if (early != null && !ef.early) return { error: 'Erken hedef giriş ile TP1 arasında olmalı' };
  const sentAt = Number.isFinite(f.sentAt) ? Math.min(f.sentAt, now) : now, risk = d * (entry - stop);
  const label = WATCH_TAGS.includes(f.label) ? f.label : 'kendi';
  return {
    id: `${coin}|${tf}|${direction}|elle|${sentAt}|${entry}|${stop}`, key: `${coin}|${tf}|${direction}|elle`, coin, instId: `${coin}-USDT-SWAP`, tf, direction, d,
    entry, stop, tp1, tp2, rr1: +((d * (tp1 - entry)) / risk).toFixed(2), rr: +((d * (tp2 - entry)) / risk).toFixed(2), zone: [entry, entry], atr: risk, score: null,
    priceAtAdd: null, sentAt, addedAt: now, status: 'waiting', activeAt: null, signals: [`elle · ${label}`], label, manual: true,
    expireHours: Number.isFinite(num(f.expireHours)) && num(f.expireHours) > 0 ? num(f.expireHours) : beklemeSaati(tf),
    note: String(f.note || ''), updatedAt: now, lastPrice: null, ...ef,
  };
}

/** Eklendiği mumun kalanı (ilkMum) varsa mum dizisine konur. */
export const ilkMumlu = (item, candles) => (item.ilkMum?.time > item.sentAt ? [...candles.filter((c) => c.time <= item.sentAt), item.ilkMum, ...candles.filter((c) => c.time > item.ilkMum.time)] : candles);
/** 28.12 öncesi hata: dolumdan önceki tepe "erken hedef" yazılabiliyordu. Sırasına bakılmamış (sira yok), dolumla aynı mumda ya da dolumdan önce erken yazılmış açık kayıt baştan hesaplanır. */
export const erkenYanlis = (w) => w.earlyAt != null && w.filledAt != null && (w.earlyAt < w.filledAt || (!w.sira && w.earlyAt === w.filledAt));
export function sahteErken(w) {
  if (w.status !== 'early' || !erkenYanlis(w)) return w;
  const { filledAt, earlyAt, midAt, tp1At, closedAt, closedBar, fillRes, dolumTam, sira, ...k } = w;
  return { ...k, status: 'waiting', activeAt: null };
}
/** Güncelle: alt = dolum mumunun dakikalık mumları (dolum.js; null: gerekli ama alınamadı, undefined: çağıran bilmiyor).
 * candles (kapanmış + canlı) ile durum; değişen olaylar döner. Kapalı kayıtlar değişmez. */
export function updateWatch(item, candles, now = Date.now(), alt) {
  if (CLOSED.has(item.status) || !candles?.length) return { item, events: [] };
  item = sureTamamla(sahteErken(item), now, item.expireHours ?? beklemeSaati(item.tf));
  // trackPlan, kaydın eklendiği mumu atlar (öncesini de içerir). Fi sunucusu o mumun eklendikten SONRAKİ kalanını dakikalık
  // mumlardan kurup kayda yazar (ilkMum); varsa atlanan mumun yerine geçer → 4H kayıtta ilk saatler kör kalmaz.
  candles = ilkMumlu(item, candles); const asim = asimYaz(item, candles); // süre sayacı: fiyat itki ucunu geçtiyse sayım geçersiz
  // Dolum mumunda sıra: girişten ÖNCEKİ tepe / dip hedef sayılmaz (dolum.js)
  const son = candles[candles.length - 1].close, s = dolumAc(item, candles, now, alt); candles = s.mumlar;
  const r = trackPlan(item, candles, now, { expireHours: item.expireHours ?? beklemeSaati(item.tf) });
  const next = { ...item, ...r.patch, status: r.status, lastPrice: son, updatedAt: now, ...(asim ? { sure: asim } : {}) };
  if (next.filledAt != null) next.sira = 1; // dolum mumunda sıraya bakılarak yazıldı (eski kayıtta yok)
  if (s.tam != null && next.filledAt != null) next.dolumTam = s.tam;
  for (const ev of r.events) {
    if (ev === 'active') next.activeAt = r.patch.filledAt ?? now;
    else if (ev === 'tp1') next.tp1At = now;
    else if (ev === 'early') next.earlyAt = r.patch.earlyAt ?? now; // erken hedef mumu (trackPlan yaması)
    else if (ev === 'mid') next.tp1At = r.patch.midAt ?? now; // 3 kademe: TP1'de ara kapanış
    else next.closedAt = r.patch.closedBar ?? now; // geçmiş tarihli kayıtta gerçek kapanış mumu
  }
  if (next.early != null && next.midAt && !next.tp1At) next.tp1At = next.midAt; // TP1 ile TP2 aynı mumda (mid olayı yazılmaz)
  return { item: next, events: r.events };
}

/**
 * Anlık / sonuç R'si. Erkensiz (eski) kayıt: TP1'de yarı + başa baş varsayımı (bot ile aynı). Erken hedefli kayıt: sinyal
 * sayfasının finalR / planOpenR'si (signals-lib; kapanış = pay × erken R + ara pay × R1 + kalan × TP2 R ya da stop seviyesi).
 * Bekleyen ve girişsiz kapananlar null.
 */
export function watchR(w) {
  const risk = w.d * (w.entry - w.stop);
  if (!(risk > 0)) return null;
  const rr1 = (w.d * (w.tp1 - w.entry)) / risk, rr2 = (w.d * (w.tp2 - w.entry)) / risk;
  if (w.early != null) {
    const x = { ...w, rr1, rr: rr2 }; // kesin R'ler (kayıttaki rr1/rr yuvarlanmış)
    if (CLOSED.has(w.status)) return finalR(x);
    const uR = (w.d * (w.lastPrice - w.entry)) / risk;
    if (w.status === 'active') return uR;
    if (w.status === 'early') return planOpenR(x, uR)?.R ?? null;
    return null;
  }
  if (w.status === 'stopped') return w.tp1At ? 0.5 * rr1 : -1;
  if (w.status === 'done') return 0.5 * rr1 + 0.5 * rr2;
  if (w.status === 'active') return (w.d * (w.lastPrice - w.entry)) / risk;
  if (w.status === 'tp1') return 0.5 * rr1 + (0.5 * (w.d * (w.lastPrice - w.entry))) / risk;
  return null;
}

export const isOpen = (w) => !CLOSED.has(w.status);

/** Erken hedefin R'si (giriş/stop'a göre) ya da null (erkensiz kayıt / plan). */
export const watchEarlyR = (w) => (w?.early != null ? earlyR(w) : null);
/** 3 kademe mi (TP1'de ara kapanış uygulanır mı; bottaki midOk). */
export const watchThree = (w) => midOk(w);

/** Kart / ayrıntı durum metni. Erkensiz kayıtta eski metin (TP1 sonrası stop = başa baş). */
export function watchStatusText(w) {
  if (w.early == null) return w.status === 'stopped' && w.tp1At ? 'TP1 sonrası başa baş' : WATCH_LABEL[w.status] || w.status;
  if (w.status === 'early') return w.midAt ? 'TP1 görüldü (erken hedef sonrası)' : WATCH_LABEL.early;
  if (w.status === 'be') return w.midAt && w.midStop === 'early' ? 'TP1 sonrası erken hedefte stop' : 'Erken hedef sonrası başa baş';
  return WATCH_LABEL[w.status] || w.status;
}

/** Olay bildirimi metni. Erkensiz kayıtta eski davranış (olay tp1 değilse kaydın durumu). */
export function watchEventText(ev, w) {
  if (w.early == null) return WATCH_LABEL[ev === 'tp1' ? 'tp1' : w.status] || ev;
  const pct = (x) => `%${Math.round(x * 100)}`;
  if (ev === 'active') return WATCH_LABEL.active;
  if (ev === 'early') return `Erken hedef görüldü (${pct(w.earlyPortion ?? WATCH_EARLY.portion)} kapat, stop girişe)`;
  if (ev === 'mid') return `TP1 görüldü (${pct(w.midPortion ?? WATCH_EARLY.mid)} daha kapat${w.midStop === 'early' ? ', stop erken hedefe' : ''})`;
  return watchStatusText(w);
}

const depodan = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
// Sayfaya verilmiş kayıtlar. Arka plan eşitlemesi depoya başka cihazın kaydını ekleyebilir; sayfa onu görmeden kendi listesini
// kaydederse eksik kayıt "silindi" sayılıp bütün cihazlardan silinirdi. Yalnız görülmüş kayıt silinebilir.
const gorulen = new Set();
const goster = (list) => { for (const w of list) gorulen.add(w.id); return list; };
export function loadWatch() { return goster(depodan()); }
const loadDeleted = () => { try { const a = JSON.parse(localStorage.getItem(DEL_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
/**
 * Önceki ve yeni liste farkı (saf): listeden çıkanlar silinmiş sayılır; içeriği değişip updatedAt'i aynı kalanların
 * (ör. not düzenleme) updatedAt'i now yapılır ki bulut birleştirmesinde kaybolmasın.
 */
export function diffWatch(prev, next, now = Date.now()) {
  const old = new Map(prev.map((w) => [w.id, w])), ids = new Set(next.map((w) => w.id));
  const removed = prev.filter((w) => !ids.has(w.id)).map((w) => w.id);
  const list = next.map((w) => { const o = old.get(w.id); return o && o.updatedAt === w.updatedAt && JSON.stringify(o) !== JSON.stringify(w) ? { ...w, updatedAt: now } : w; });
  return { list, removed };
}
let pushTimer = null, onCloud = null;
/** Bulut durum dinleyicisi (UI): fn(mesaj). */
export function onWatchCloud(fn) { onCloud = fn; }
export function saveWatch(list) {
  const eldeki = depodan(), ids = new Set(list.map((w) => w.id));
  const { list: diffed, removed } = diffWatch(eldeki, [...list, ...eldeki.filter((w) => !ids.has(w.id) && !gorulen.has(w.id))]);
  const del = new Set([...loadDeleted(), ...removed]);
  const out = diffed.filter((w) => !del.has(w.id)); // başka cihazda silinmiş kayıt eski bir listeyle geri yazılmasın
  try {
    localStorage.setItem(KEY, JSON.stringify(out));
    if (removed.length) localStorage.setItem(DEL_KEY, JSON.stringify([...del].slice(-2000)));
  } catch { /* özel pencere vb. */ }
  if (loadCloud() || typeof document !== 'undefined') { clearTimeout(pushTimer); pushTimer = setTimeout(() => esitle().catch((e) => onCloud?.(`☁ eşitlenemedi: ${e.message}`)), 1500); }
  return goster(out);
}
/** Bulutla ve (varsa) Fi sunucusuyla eşitle: listeler birleşir, hepsine yazılır. İkisi de yoksa null. → birleşik liste. */
export async function syncWatchCloud() { const l = await esitle(); return l && goster(l); }
async function esitle() {
  const cfg = loadCloud(), fi = await sunucuVar(); if (!cfg && !fi) return null;
  let merged = { items: depodan(), deleted: loadDeleted() }, cloudErr = null;
  if (cfg) { try { merged = await syncDoc(cfg, CLOUD_PATH, merged); } catch (e) { if (!fi) throw e; cloudErr = e; } }
  if (fi) merged = await sunucuyaYaz('takip', { items: merged.items, deleted: merged.deleted });
  try { localStorage.setItem(KEY, JSON.stringify(merged.items)); localStorage.setItem(DEL_KEY, JSON.stringify(merged.deleted)); } catch { /* */ }
  if (cloudErr) onCloud?.(`☁ eşitlenemedi: ${cloudErr.message}`);
  else onCloud?.(`${cfg ? '☁' : 'Fi sunucusuyla'} eşitlendi ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} · ${merged.items.length} kayıt`);
  return merged.items;
}

/** İçe aktar: JSON dizi; aynı id'liler atlanır. → birleşik liste. */
export function mergeImport(list, text) {
  const arr = JSON.parse(text);
  if (!Array.isArray(arr)) throw new Error('Dosya bir takip listesi değil');
  const ids = new Set(list.map((w) => w.id));
  return [...list, ...arr.filter((w) => w && w.id && w.coin && w.tf && Number.isFinite(w.entry) && !ids.has(w.id))];
}
