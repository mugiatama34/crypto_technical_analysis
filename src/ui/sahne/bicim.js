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
/** Takip sınırını aşan stop: sınıra yapışıksa iki hane ("%5,0 uzakta, en çok %5" çelişmesin). */
export const engelYuzde = (e) => yuzde(e.stopYuzde, e.stopYuzde < e.sinir + 0.05 ? 2 : 1);
export const engelMetni = (e) => `Stop ${engelYuzde(e)} uzakta; takip kuralı en çok ${yuzde(e.sinir, 0)}`;
export const renk = (x) => (!Number.isFinite(x) || Math.abs(x) < 0.05 ? '' : x < 0 ? 'eksi' : 'arti');

const yonu = (y) => (y === 'short' ? -1 : 1);
/** Fiyatın girişe uzaklığı (%). */
export const uzaklik = (k) => Math.abs(k.fiyat / k.giris - 1) * 100;
/**
 * Fiyat nerede: 'stop' (stop geçildi) · 'bozuk' (üçgende E, C'yi geçti; ucgenC. bozuldu: bir kez geçti, geri dönse de öyle kalır) · 'hedef' (hedef 1 geçildi) · 'bolgede' · 'gecti' (giriş geçildi, stopa gidiyor) · 'uzak' (girişe gelmedi).
 * Bölge eşiği bildirim kuralıyla aynı (0,35 ATR). Bütün ekranlar bunu ve konum() metnini kullanır.
 */
export function yer(k, esik = 0.35) {
  const d = yonu(k.yon);
  if (![k.fiyat, k.giris, k.stop].every(Number.isFinite)) return 'uzak';
  if (d * (k.fiyat - (k.fiStop ?? k.stop)) <= 0) return 'stop';   // kartın ömrü Fi'nin stopuna bağlı: sunucu da o görülünce listeden düşürür
  if (k.bozuldu || (Number.isFinite(k.ucgenC) && d * (k.fiyat - k.ucgenC) < 0)) return 'bozuk';
  if (Number.isFinite(k.h1) && d * (k.fiyat - k.h1) >= 0) return 'hedef';
  const [a, b] = k.bolge || [k.giris, k.giris];
  if ((k.fiyat >= Math.min(a, b) && k.fiyat <= Math.max(a, b)) || (k.atr > 0 && Math.abs(k.fiyat - k.giris) / k.atr <= esik)) return 'bolgede';
  return d * (k.fiyat - k.giris) < 0 ? 'gecti' : 'uzak';
}
/** Son tepe stopu seçiliyken fiyat Fi'nin stopunu geçti ama seçili stopa varmadı: kurulum bitti, ekrandaki stop görülmedi. */
export const yalnizFi = (k) => k.fiStop != null && yer(k) === 'stop' && yonu(k.yon) * (k.fiyat - k.stop) > 0;
export const stopUzak = (k) => Math.abs(k.fiyat / k.stop - 1) * 100;
/** Fiyatın yerinin metni: "Girişe %1,5" · "Fiyat bölgede" · "Giriş geçildi, stopa %0,4" · "Stop geçildi" · "Hedef 1 geçildi". */
export function konum(k) {
  if (!Number.isFinite(k.fiyat) || !Number.isFinite(k.giris)) return '–';
  return { stop: yalnizFi(k) ? "Fi'nin stopu geçildi" : 'Stop geçildi', bozuk: 'Üçgen bozuldu', hedef: 'Hedef 1 geçildi', bolgede: 'Fiyat bölgede', gecti: `Giriş geçildi, stopa ${yuzde(stopUzak(k))}`, uzak: `Girişe ${yuzde(uzaklik(k))}` }[yer(k)];
}
export const TAZE_MUM = 3, DAR_STOP = 1;                                // girişe bundan çok mum önce değdiyse eski; stop bundan (%) yakınsa dar
const stopPay = (k) => Math.round((Math.abs(k.giris - k.stop) / k.giris) * 1000) / 10;
export const eskidi = (k) => (k.degme?.n ?? 0) >= TAZE_MUM;
/** İğne farkı (src/scan/igne.js): kurulumun noktası Binance'te başka yerde. → { kisa, bil, uzun } */
export function igneMetni(k) {
  const x = k.igne, f = (p) => sayi(p, k.hane ?? 4), ad = (k.tur === 'd4' ? ['0', '1', '2', '3'].map((x) => `${x} noktası`) : k.tur ? [] : ['İtki başı', 'İtki ucu', 'A', 'B']), n = x.nokta.map((q) => `${ad[q.i] ?? `${q.i + 1}. nokta`}: Bybit ${f(q.bizde)}, Binance ${f(q.onda)}`).join(' · ');
  const son = !x.kural ? '' : x.giris ? ` Binance'e göre giriş ${f(x.giris)}.` : ' Binance\'in noktalarıyla bu kurulum oluşmuyor.';
  return { kisa: `İğne farkı${x.giris ? `: Binance'e göre giriş ${f(x.giris)}` : x.kural ? ": Binance'te kurulum yok" : ''}`, bil: `iğne farkı${x.giris ? `, Binance'e göre giriş ${f(x.giris)}` : ''}`, uzun: `İğne farkı. ${n}.${son} Kartın sayıları Bybit'e göredir.` };
}
/**
 * İşleme girmeden bilinmesi gerekenler: ilk değme eskidi, stop dar, aynı coinde ters yönlü kart. ayni: aynı coinin öteki kartları.
 * → [{ id, kisa (kart), bil (bildirim; saat yazmaz, sunucunun saat dilimi başka), uzun (ayrıntı) }]
 */
export function uyarilar(k, ayni = []) {
  const o = [], p = k.giris > 0 && k.stop > 0 ? stopPay(k) : null, ters = ayni.filter((x) => x.yon !== k.yon);
  if (eskidi(k)) o.push({ id: 'degme', kisa: `Taze değil, ilk değme ${zaman(k.degme.t)}`, bil: `girişe ${k.degme.n} mum önce değdi`, uzun: `Fiyat girişe ilk kez ${zaman(k.degme.t)} mumunda değdi, ${k.degme.n} mum önce: kurulum taze değil. Ölçümler yalnız ilk değmede girişi denedi, sonradan girmeyi değil.` });
  if (p != null && p < DAR_STOP) o.push({ id: 'dar', kisa: `Stop ${yuzde(p)}, dar`, bil: `stop dar (${yuzde(p)})`, uzun: k.tur === 'd4' ? `Stop ${yuzde(p)} uzakta, %1'den yakın; masraf riskin büyük parçası (gidiş dönüş komisyon yaklaşık ${yuzde(komisyon(100) / p * 100, 0)}). Ölçüme %1'den dar stop alınmadı.` : `Stop ${yuzde(p)} uzakta, dar. Kurulum ölçümlerinde %${DAR_STOP}'den dar stop alınmadı; gidiş dönüş komisyon riskin yaklaşık ${yuzde(komisyon(100) / p * 100, 0)} kadarını yer.` });
  if (k.onde?.length && k.giris > 0) { const y = k.yon === 'long' ? 'tepe' : 'dip', f = k.onde.map((p) => sayi(p, k.hane)).join(' ve '), r = Math.abs(k.onde[0] - k.giris) / Math.abs(k.giris - k.stop); o.push({ id: 'onde', kisa: `Hedeften önce ${y}: ${f}`, bil: `hedeften önce ${y} var`, uzun: `Hedef 1'den önce kırılmamış ${y} var: ${f}. ${k.onde.length > 1 ? 'Yakın olanı girişten' : 'Girişten'} ${sayi(r, 1)}R uzakta. Fiyat oradan dönebilir.` }); }
  if (k.igne) o.push({ id: 'igne', ...igneMetni(k) });
  if (ters.length) o.push({ id: 'ters', kisa: `${[...new Set(ters.map((x) => x.tf))].join(', ')}'de ${ters[0].yon === 'long' ? 'Long' : 'Short'} kart var`, bil: `${ters[0].tf}'de ters yönde kart var`, uzun: `${[...new Set(ters.map((x) => x.tf))].join(', ')} grafiğinde ${ters[0].yon === 'long' ? 'Long' : 'Short'} kart var: aynı coin, ters yön. Hangi dilime göre işlem yaptığına girmeden karar ver.` });
  return o;
}
const YAKIN = 5;                                                     // girişe % uzaklık; yalnız gösterim sırası
/**
 * Açılış sırası: takibe alınabilen ve yakın olanlar önce, kalanlar "Uzak, yalnız izle". oncekiYakin: şu an yakın gösterilen kimlikler
 * (sınırdaki kart her fiyatta yer değiştirmesin diye onlara yarım puan pay verilir). → { yakin, uzak, son: 4. dalga kartları, listenin en sonu }
 */
export function grupla(l, oncekiYakin = new Set()) {
  const s = [...l].sort((a, b) => uzaklik(a) - uzaklik(b)), y = (k) => !k.engel && !['stop', 'bozuk', 'hedef'].includes(yer(k)) && uzaklik(k) <= YAKIN + (oncekiYakin.has(k.id) ? 0.5 : 0);
  // Hocanın "hızlı geldi, alma" dediği ve girişine çoktan değmiş kartlar yakınların sonuna iner; kart gizlenmez.
  // X'ten giriş ve üçgen, ölçümde kazandırmadığı için onların da arkasında; 4. dalga uzak kartların da arkasında, yakın olan önce.
  const hizli = (k) => (k.tur ? 2 + +eskidi(k) : +(k.hoca?.hal === 'hizli' || eskidi(k)));
  const d4 = (k) => k.tur === 'd4', oteki = s.filter((k) => !d4(k)), dizili = (l) => l.sort((a, b) => hizli(a) - hizli(b));
  return { yakin: dizili(oteki.filter(y)), uzak: oteki.filter((k) => !y(k)), son: [...dizili(s.filter((k) => d4(k) && y(k))), ...s.filter((k) => d4(k) && !y(k))] };
}
/** Fib dışı kartın kısa tür adı; Fib'de boş. Takip kaydında tür kaydın içindedir. */
export const turAdi = (k) => ({ x: 'X', e: 'Üçgen', d4: '4. dalga' }[k.tur ?? k.ham?.tur] || '');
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
/** Motor notlarındaki noktalı ondalıklar Türkçe yazılır (52.950 → 52,950 · 1642.2 → 1.642,2); zaten Türkçe olana dokunmaz. */
export const notOku = (m) => cevir(m).replace(/(?<![\d.,])\d+\.\d+(?!\d|\.\d|,\d)/g, (x) => sayi(+x, x.split('.')[1].length)).replace(/ ?[A-Z]{2}\/[A-Z]{2} –,?/g, '');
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
/**
 * Dolar riskinden miktar. risk: stopta kaybedilecek $; m: sözleşme { adim, enAz, enAzTutar, enCokKaldirac } (yoksa yuvarlanmaz).
 * Miktar aşağı yuvarlanır, risk aşılmaz. kaldirac: tasfiye stopun ötesinde kalsın diye üst sınır, ⌊100 / (stop% × 1,5)⌋ (botun kuralı).
 * → { adet, tutar, zarar, stopYuzde, kaldirac, teminat, yetersiz: null | en az gereken risk $ } | null
 */
export function boyut(v, risk, m = null) {
  const ara = Math.abs(v.giris - v.stop); if (!(risk > 0) || !(ara > 0) || !(v.giris > 0)) return null;
  const ham = risk / ara, hane = m?.adim ? (String(m.adim).split('.')[1] || '').length : 0;
  const adet = m?.adim ? +(Math.floor(ham / m.adim + 1e-9) * m.adim).toFixed(hane) : +ham.toPrecision(4);
  const enAz = m ? Math.max(m.enAz || 0, m.adim ? Math.ceil((m.enAzTutar || 0) / v.giris / m.adim - 1e-9) * m.adim : 0) : 0;
  const stopYuzde = (ara / v.giris) * 100, kaldirac = Math.max(1, Math.min(20, m?.enCokKaldirac || 20, Math.floor(100 / (stopYuzde * 1.5))));
  const tutar = adet * v.giris;
  return { adet, adetHane: hane, tutar, zarar: adet * ara, stopYuzde, kaldirac, teminat: tutar / kaldirac, yetersiz: adet < enAz || adet <= 0 ? enAz * ara : null };
}
/** Gidiş dönüş komisyon tahmini ($): Bybit vadeli, iki yan da piyasa emri (%0,055 + %0,055). */
export const komisyon = (tutar) => tutar * 0.0011;
/** Miktar planın kademelerine (ör. %50 / %25 / %25) bölünebiliyor mu: her parça en küçük emri karşılamalı. */
export const bolunur = (v, adet, m) => !m || Object.values(paylar(v)).every((p) => (Math.floor((p / 100) * adet / (m.adim || 1e-12) + 1e-9) * (m.adim || 1e-12)) >= Math.max(m.adim || 0, m.enAz || 0) - 1e-12);
/** Plan bütünüyle hedefe giderse kazanç (R): kademelerin paylarıyla. */
export function planR(v) { const p = paylar(v), t = ((p.erken || 0) * (v.erkenR || 0) + (p.h1 || 0) * (v.rr1 || 0) + (p.h2 || 0) * (v.rr2 || 0)) / 100; return t > 0 ? t : null; }
export const dolar = (x, h = 2) => (Number.isFinite(x) ? `${sayi(Math.abs(x), h)} $` : '–');

/**
 * Bugün (yerel gün) takip listesinde ne oldu. gor: kayıt → görünüm (gorunumW). Yeni olan önce.
 * → { olaylar: [{ t, id, coin, tf, yon, ad, R }], kapanan, toplam (kapananların R'si), acik, bekleyen, acikR }
 */
export function bugunOf(watch, gor, simdi = Date.now()) {
  const g = new Date(simdi); g.setHours(0, 0, 0, 0); const bas = +g, olaylar = []; let kapanan = 0, toplam = 0, acik = 0, bekleyen = 0, acikR = 0;
  for (const w of watch) {
    const v = gor(w), e = (t, ad, r) => { if (t >= bas && t <= simdi) olaylar.push({ t, id: w.id, coin: w.coin, tf: w.tf, yon: w.direction, ad, R: r ?? null }); };
    e(w.addedAt, 'Takibe alındı'); e(w.activeAt, 'İşleme girildi'); e(w.earlyAt, 'Erken hedef görüldü'); e(w.tp1At, v.h2 === v.h1 ? 'Hedef görüldü' : 'Hedef 1 görüldü');
    if (v.acik) { if (v.bekliyor) bekleyen++; else { acik++; acikR += v.R || 0; } } else { e(w.closedAt, v.durum, v.R); if (w.closedAt >= bas && w.closedAt <= simdi && v.R != null) { kapanan++; toplam += v.R; } }
  }
  const sira = { 'Takibe alındı': 0, 'İşleme girildi': 1, 'Erken hedef görüldü': 2 };
  return { olaylar: olaylar.sort((a, b) => b.t - a.t || (sira[b.ad] ?? 3) - (sira[a.ad] ?? 3)), kapanan, toplam, acik, bekleyen, acikR };
}
/** Bildirim adresindeki kurulum: aynı anahtar, yoksa onu içine alan birleşik kart, yoksa aynı coin + dilim + yön, o da yoksa undefined. */
export const kurulumBul = (liste, key) => { const a = (x) => { const p = String(x).split('|'); return [...p.slice(0, 3), /^[xe]$/.test(p[3]) ? p[3] : ''].join('|'); }; return liste.find((k) => k.key === key) || liste.find((k) => k.es?.some((e) => e.key === key)) || liste.find((k) => a(k.key) === a(key)); };
/** Canlı fiyat ya da B'den sonraki bir mumun ucu C sınırını geçti mi. */
export function sinirGecti(v, sinir) {
  if (!sinir) return false; const u = v.yon === 'long', gec = (p) => (u ? p < sinir : p > sinir), B = v.ham.pts?.[3]?.time;
  return gec(v.fiyat) || !!B && (v.mum || []).some((m) => m[0] > B && gec(m[u ? 3 : 2]));
}
