// Tara ekranının okuması (saf, tests/tara-okuma.test.js): satır → beklenen yer, biten yer, uzaklık; satırlar → coin başına tek sıra, iki grup.
// Kaynak sırası: Kurulum kartı → hocanın yapısı (src/scan/yapi.js) → planın sayıları. Puan sıralamaya girmez.
import { yer, uzaklik, yuzde, DAR_STOP } from './bicim.js?v=1';
import { PLAN_DEFAULTS } from '../../../bot/plan.js';

const BITEN = ['stop', 'hedef', 'bozuk'];
export const EN_COK_RISK = PLAN_DEFAULTS.maxRiskPct;                    // planla aynı sınır (%)
export const YAPI_AD = { kart: 'Kurulum kartı var', dalga3: '3. dalga bekleniyor', abc: 'ABC bitmiş görünüyor', uc: 'Üç nokta', yok: '' };
/** "2/5 uyuyor, 1 uymuyor": kalanlar henüz belli değil. */
export const sayMetni = (say) => (say ? `${say[0]}/${say[0] + say[1] + say[2]} uyuyor${say[1] ? `, ${say[1]} uymuyor` : ''}` : '');
/** Beklenen yerden bu kadar (%) uzaktaki ya da hedefe yarı yolu geçmiş (biten ABC) yapı üst gruba girmez. */
export const COK_UZAK = 10;

/** r: tarama satırı; plan: buildPlan sonucu ya da null; kart: aynı coin, dilim ve yöndeki kurulum görünümü ya da null; yapi: yapiOku sonucu; fiyat: canlı fiyat. */
export function oku(r, { plan = null, planYok = '', kart = null, yapi = null, fiyat = r.price, say = null } = {}) {
  const k = kart ? { tur: 'kart', guclu: true, giris: kart.giris, stop: kart.stop, ...(kart.fiStop != null ? { fiStop: kart.fiStop } : {}), h1: kart.h1, h2: kart.h2, bolge: kart.bolge, say, kart, nokta: kart.ham?.pts?.length === 4 ? kart.ham.pts.map((q, i) => ({ t: q.time, f: q.price, ad: kart.tur ? '' : ['0', '1', 'A', 'B'][i] })) : null } : yapi
    || (plan ? { tur: 'yok', giris: plan.entry, stop: plan.stop, h1: plan.tp1, h2: plan.tp2, bolge: plan.zone } : { tur: 'yok' });
  const o = { ...k, r, coin: r.coin, tf: r.tf, yon: kart?.yon || r.direction, tersPuan: !!kart && kart.yon !== r.direction, atr: r.atr, fiyat, plan, planYok, ust: !!k.guclu, sinyal: r.best.signals.length, cesit: new Set(r.best.signals.map((s) => s.group)).size, puan: r.score, karsi: r.clusters.find((c) => c.direction !== r.direction)?.score ?? 0 };
  if (![o.giris, o.stop].every(Number.isFinite)) return { ...o, bos: true, yer: 'yok', uz: Infinity };
  o.biter = o.fiStop ?? o.stop;   // okumanın bittiği yer: son tepe stopu seçiliyken de Fi'nin stopu
  o.risk = Math.abs(o.giris - o.stop) / o.giris * 100; o.genis = o.risk > EN_COK_RISK; o.dar = o.risk < DAR_STOP; if (o.genis) o.ust = false;   // stopu takip kuralını aşan yapı üst gruba girmez
  o.yer = kart?.yer === 'bozuk' ? 'bozuk' : yer(o); o.bitti = BITEN.includes(o.yer); o.uz = o.yer === 'uzak' ? uzaklik(o) : 0;
  o.kacti = o.ust && o.yer === 'uzak' && (o.uz > COK_UZAK || (o.tur === 'abc' && (o.fiyat - o.giris) / (o.h1 - o.giris) > 0.5)); if (o.kacti) o.ust = false;
  return o;
}
/** Kısa durum: listede ve sayfada aynı. */
export const durumu = (o) => ({ yok: 'plan yok', stop: 'bitti', hedef: 'hedef geçildi', bozuk: 'bozuldu', bolgede: 'bölgede', gecti: 'geçti', uzak: yuzde(o.uz) }[o.yer]);
/** Satırın son satırı: neden burada. */
export function nedeni(o) {
  if (o.bos) return `Plan yok: ${o.planYok}`;
  const ek = o.dar ? ' · dar stop' : '';
  if (o.kacti) return `${o.tur === 'dalga3' ? '3. dalga' : YAPI_AD[o.tur]}, fiyat çok uzaklaştı`;
  if (o.genis && o.tur !== 'uc') return `${{ dalga3: '3. dalga', yok: 'Bölge' }[o.tur] || YAPI_AD[o.tur]}, stop ${yuzde(o.risk)} uzakta`;
  if (o.tur === 'dalga3') return `${o.ust ? '3. dalga' : 'Zayıf 3. dalga'} · ${sayMetni(o.say)}${ek}`;
  if (o.tur === 'kart') return `${YAPI_AD.kart}${o.say ? ` · ${sayMetni(o.say)}` : ''}${ek}`;
  if (o.tur === 'abc') return YAPI_AD.abc + ek;
  return `${o.tur === 'uc' ? 'Üç nokta · ' : ''}${o.sinyal} sinyal, ${o.cesit} tür${ek}`;
}
const SIRA_TUR = ['kart', 'abc', 'dalga3'], fark = (o) => (o.say ? o.say[0] - o.say[1] : 0), DILIM = ['1D', '4H', '1H', '15m', '5m'];
/** Coinin sırasını temsil eden okuma: biten ve plansız en sonda; güçlü yapı, sonra üç nokta, sonra puan. */
const once = (a, b) => (!!a.bos - !!b.bos) || (!!a.bitti - !!b.bitti) || ((a.yer === 'gecti') - (b.yer === 'gecti')) || (b.ust - a.ust) || (a.ust ? SIRA_TUR.indexOf(a.tur) - SIRA_TUR.indexOf(b.tur) || fark(b) - fark(a) || a.uz - b.uz : (b.tur === 'uc') - (a.tur === 'uc') || b.puan - a.puan);
/** Coinin sırası; tf verilirse o dilim temsil eder (canlı fiyatta sıra ve dilim sabit kalır). */
export function coinSirasi(coin, h, tf = null) {
  const o = h.find((x) => x.tf === tf) || [...h].sort(once)[0], hepsi = [...h].sort((a, b) => DILIM.indexOf(a.tf) - DILIM.indexOf(b.tf));
  return { coin, o, hepsi, karsi: hepsi.filter((x) => x.yon !== o.yon).map((x) => x.tf) };
}
/** okumalar → { ust, alt }: coin başına { coin, o, hepsi, karsi: [dilim] }; grup içinde yakın olan önce, biten ve plansız sonda. */
export function coinler(okumalar) {
  const m = new Map(); for (const o of okumalar) (m.get(o.coin) || m.set(o.coin, []).get(o.coin)).push(o);
  const l = [...m].map(([coin, h]) => coinSirasi(coin, h));
  const son = (c) => (c.o.bos ? 3 : c.o.bitti ? 2 : c.o.yer === 'gecti' ? 1 : 0), sirala = (x) => x.sort((a, b) => son(a) - son(b) || a.o.uz - b.o.uz || a.coin.localeCompare(b.coin));
  const ust = (c) => c.o.ust && !c.o.bitti; return { ust: sirala(l.filter(ust)), alt: sirala(l.filter((c) => !ust(c))) };
}
/** Yüksek puanlı coinlerin yönü: { n, long, short, tek } (tek: en az dörtte üçü aynı yönde) | null (5'ten az coin). */
export function baglam(okumalar, esik = 60) {
  const m = new Map(); for (const o of okumalar) if (o.puan >= esik && !(m.get(o.coin)?.puan >= o.puan)) m.set(o.coin, o);
  const n = m.size, long = [...m.values()].filter((o) => (o.r?.direction || o.yon) === 'long').length; return n < 5 ? null : { n, long, short: n - long, tek: Math.max(long, n - long) / n >= 0.75 };
}
/** Sayıya gelen iyelik eki: 30'u, 4'ü. */
export const eki = (n) => { const b = n % 10; return n === 0 ? "'ı" : b ? ['', "'i", "'si", "'ü", "'ü", "'i", "'sı", "'si", "'i", "'u"][b] : { 1: "'u", 2: "'si", 3: "'u", 4: "'ı", 5: "'si", 6: "'ı", 7: "'i", 8: "'i", 9: "'ı" }[Math.floor(n / 10) % 10] || "'ü"; };
/** Cetvelde noktanın yeri: { sag, k }. Sağda k: beklenen yerden uzaklık (karekök ölçek, %10'da 1); solda k: biten yere kalan pay (1 = beklenen yer). */
export const cetvelYeri = (o) => (o.yer === 'uzak' ? { sag: true, k: Math.sqrt(Math.min(o.uz, 10) / 10) } : { sag: false, k: o.yer === 'gecti' ? Math.max(0.08, 1 - Math.abs(o.fiyat - o.giris) / Math.abs((o.biter ?? o.stop) - o.giris)) : 1 });
