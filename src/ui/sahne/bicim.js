// Fi ekranlarının saf işlevleri (DOM yok, tests/sahne.test.js): sayı ve metin biçimi, kartın dolgusu, kurulumun yeri, açılış hâli.
import { decimals } from '../format.js';

export const sayi = (p, h) => (Number.isFinite(p) ? p.toLocaleString('tr-TR', { minimumFractionDigits: h, maximumFractionDigits: h }) : '–');
/** Fiyat hanesi: borsanın fiyat adımı biliniyorsa o, yoksa fiyatın büyüklüğünden. */
export const haneOf = (h, ref) => (Number.isInteger(h) && h >= 0 ? h : decimals(ref));
/** İşaretli sayı (gerçek eksi işareti). Yuvarlayınca sıfır olan değer işaretsiz. */
export function imzali(x, h = 1, on = '') {
  if (!Number.isFinite(x)) return '–';
  const k = 10 ** h, y = (Math.sign(x) * Math.round(Math.abs(x) * k + 1e-9)) / k;
  return `${y < 0 ? '−' : y > 0 ? '+' : ''}${on}${sayi(Math.abs(y), h)}`;
}
/** R her yerde bir haneyle; değer yuvarlanmamış seviyelerden gelir (rKat). */
export const R = (x) => (Number.isFinite(x) ? `${imzali(x, 1)}R` : '–');
export const rKat = (k, p) => ((k.yon === 'short' ? -1 : 1) * (p - k.giris)) / Math.abs(k.giris - k.stop);
export const yuzde = (x, h = 1) => (Number.isFinite(x) ? `%${sayi(Math.abs(x), h)}` : '–');
export const renk = (x) => (!Number.isFinite(x) || Math.abs(x) < 0.05 ? '' : x < 0 ? 'eksi' : 'arti');

const yonu = (y) => (y === 'short' ? -1 : 1);
/** Fiyatın girişe uzaklığı (%). */
export const uzaklik = (k) => Math.abs(k.fiyat / k.giris - 1) * 100;
/**
 * Fiyat nerede: 'stop' (stop geçildi) · 'hedef' (hedef 1 geçildi) · 'bolgede' · 'gecti' (giriş geçildi, stopa gidiyor) · 'uzak' (girişe gelmedi).
 * Bölge eşiği bildirim kuralıyla aynı (0,35 ATR). Bütün ekranlar bunu ve konum() metnini kullanır.
 */
export function yer(k, esik = 0.35) {
  const d = yonu(k.yon);
  if (![k.fiyat, k.giris, k.stop].every(Number.isFinite)) return 'uzak';
  if (d * (k.fiyat - k.stop) <= 0) return 'stop';
  if (Number.isFinite(k.h1) && d * (k.fiyat - k.h1) >= 0) return 'hedef';
  const [a, b] = k.bolge || [k.giris, k.giris];
  if ((k.fiyat >= Math.min(a, b) && k.fiyat <= Math.max(a, b)) || (k.atr > 0 && Math.abs(k.fiyat - k.giris) / k.atr <= esik)) return 'bolgede';
  return d * (k.fiyat - k.giris) < 0 ? 'gecti' : 'uzak';
}
export const stopUzak = (k) => Math.abs(k.fiyat / k.stop - 1) * 100;
/** Fiyatın yerinin metni: "Girişe %1,5" · "Fiyat bölgede" · "Giriş geçildi, stopa %0,4" · "Stop geçildi" · "Hedef 1 geçildi". */
export function konum(k) {
  if (!Number.isFinite(k.fiyat) || !Number.isFinite(k.giris)) return '–';
  return { stop: 'Stop geçildi', hedef: 'Hedef 1 geçildi', bolgede: 'Fiyat bölgede', gecti: `Giriş geçildi, stopa ${yuzde(stopUzak(k))}`, uzak: `Girişe ${yuzde(uzaklik(k))}` }[yer(k)];
}
const YAKIN = 5;                                                     // girişe % uzaklık; yalnız gösterim sırası
/**
 * Açılış sırası: takibe alınabilen ve yakın olanlar önce, kalanlar "Uzak, yalnız izle". oncekiYakin: şu an yakın gösterilen kimlikler
 * (sınırdaki kart her fiyatta yer değiştirmesin diye onlara yarım puan pay verilir). → { yakin, uzak }
 */
export function grupla(l, oncekiYakin = new Set()) {
  const s = [...l].sort((a, b) => uzaklik(a) - uzaklik(b)), y = (k) => !k.engel && !['stop', 'hedef'].includes(yer(k)) && uzaklik(k) <= YAKIN + (oncekiYakin.has(k.id) ? 0.5 : 0);
  return { yakin: s.filter(y), uzak: s.filter((k) => !y(k)) };
}
/** Geri dönünce hangi kart: aynı kimlik; listeden düştüyse en yakın sıra. */
export const donusSirasi = (kimlikler, id, sira) => { const i = kimlikler.indexOf(id); return i >= 0 ? i : Math.max(0, Math.min(sira || 0, kimlikler.length - 1)); };
/** Kart ve listede uzun borsa çarpanı kısalır: 1000000BABYDOGE → 1M BABYDOGE. Ayrıntıda tam ad durur. */
export const adKisa = (c) => c.replace(/^1000000(?=[A-Z])/, '1M ');
/** Uzun coin adı (1000000BABYDOGE) için yazı küçültme sınıfı. */
export const adBoy = (c) => (c.length > 11 ? 'u2' : c.length > 7 ? 'u1' : '');
/** Dolan kart: ilk stop = 0, son hedef = 1, arası doğrusal; dışı kırpılır. Fiyat ya da seviye yoksa null. */
export function doluluk(k, p = k.fiyat) {
  const d = yonu(k.yon), son = k.h2 ?? k.h1, boy = d * (son - k.stop);
  return Number.isFinite(p) && boy > 0 ? Math.max(0, Math.min(1, (d * (p - k.stop)) / boy)) : null;
}
/** Motor metinlerindeki TP kısaltmaları ekranda "Hedef" olur. */
export const cevir = (m) => String(m ?? '').replace(/H([12]) \(itki ucu\)/g, 'Hedef $1').replace(/\bTP([12])\b/g, 'Hedef $1').replace(/\bTP\b/g, 'hedef').replace(/%(\d+)\.(\d)/g, '%$1,$2').replace(/^H([12])$/, 'Hedef $1').replace(/^risk (%[\d,]+) > (%[\d,]+)$/, 'Stop $1 uzakta; takip kuralı en çok $2');
const buyuk = (m) => m.charAt(0).toLocaleUpperCase('tr-TR') + m.slice(1);
/** Plan / kayıt nedeni: Hedef sözcükleri ve büyük harfle başlama. */
export const neden = (m) => buyuk(cevir(m));
/** Ağ ve sistem hatası: İngilizce teknik metin ekrana çıkmaz. */
export function hataMetni(m, kime = 'Borsaya') {
  const s = String(m ?? '');
  if (/fetch|network|load failed|econn|enotfound|eai_again|socket|terminated|ulaşılamadı/i.test(s)) return `${kime} ulaşılamadı`;
  if (/time.?out|zaman aşımı|aborted/i.test(s)) return 'Yanıt zamanında gelmedi';
  return /^(Bybit|OKX) (yanıtı|hatası)|[çğışöüÇĞİŞÖÜ]/.test(s) ? s : 'Beklenmeyen bir hata oldu';
}

const ESKI = 35 * 60e3;                                              // sunucu 15 dakikada bir tarar
/**
 * Açılış ekranının hâli. "Kurulum yok" yalnız tarama gerçekten bitip hiçbir şey bulmadıysa söylenir.
 * Grafiklerin %20'sinden çoğu okunamadıysa 'eksik'.
 * → 'liste' | 'yukleniyor' | 'ag' | 'kapali' | 'ilk' | 'hata' | 'eksik' | 'eski' | 'bos'
 */
export function kurulumHali(d, simdi = Date.now()) {
  if (d.liste?.length) return 'liste';
  if (d.ag) return 'ag';
  if (d.yukleniyor) return 'yukleniyor';
  if (d.acik === false) return 'kapali';
  if (typeof d.hata === 'string' && d.hata) return 'hata';
  if (!d.bitti || (d.ayarAt > d.bitti && simdi - d.ayarAt < 120e3)) return 'ilk';   // ayar değişti, yeni tarama sürüyor
  if (typeof d.hata === 'number' && d.hata > 0) { const top = (d.coin || 0) * (d.tfs?.length || 1); if (d.hata >= top) return 'hata'; if (d.hata > top * 0.2) return 'eksik'; }
  return simdi - d.bitti > ESKI ? 'eski' : 'bos';
}
export const eskiMi = (t, simdi = Date.now(), ms = ESKI) => !!t && simdi - t > ms;
/** "14:32" · bugün değilse "24 Ara 14:32". */
export function zaman(t, simdi = Date.now()) {
  if (!t) return '–';
  const x = new Date(t), s = x.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return x.toDateString() === new Date(simdi).toDateString() ? s : `${x.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} ${s}`;
}

/** Çıkış payları (%), seviye adına göre: plan ya da kayıt ne diyorsa. pay: erken hedefte kapanan, uc: hedef 1'de kapanan (yoksa null). */
export function paylar(v) {
  const y = (x) => Math.round(x * 100);
  if (v.engel || v.giris == null) return {};
  if (v.h2 === v.h1) return v.erken ? { erken: y(v.pay), h1: y(1 - v.pay) } : { h1: 100 };
  return v.erken ? { erken: y(v.pay), ...(v.uc ? { h1: y(v.uc) } : {}), h2: y(1 - v.pay - (v.uc || 0)) } : { h1: 50, h2: 50 };
}
/** Bildirim adresindeki kurulum: aynı anahtar, yoksa aynı coin + dilim + yön, o da yoksa undefined. */
export const kurulumBul = (liste, key) => { const a = (x) => String(x).split('|').slice(0, 3).join('|'); return liste.find((k) => k.key === key) || liste.find((k) => a(k.key) === a(key)); };
