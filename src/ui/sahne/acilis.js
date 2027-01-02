// Açılış: kaydırdıkça büyüyen kurulum kartları. Kurulum yoksa takipteki işlemler, o da yoksa neden (kapalı / sürüyor / hata / yok).
import { D, gorunumK, gorunumW, takiptekiler, takipte, kurulumuTakibeAl, kurulumYukle, mumlar, coindeki, takipStop } from './durum.js?v=1';
import { sayi, R, yuzde, uzaklik, stopUzak, renk, kurulumHali, eskiMi, zaman, grupla, donusSirasi, adBoy, adKisa, hataMetni, uyarilar, engelMetni, yalnizFi, turAdi } from './bicim.js?v=1';
import { grafik } from './grafik.js?v=1';
import { bugunSatir, bugunYenile } from './bugun.js?v=1';
import { sureBlok } from './sure.js?v=1';
import { uzakStopSatir, uzakStopIds } from './uzakstop.js?v=1';
import { stopEki } from './stopyeri.js?v=1';
import { icRozet } from './icice.js?v=1';
import { esc } from '../format.js';
import { hocaSay, gelisAdi } from '../../scan/hoca.js';
import { donusAdi } from '../../scan/donus.js';
import { $, $$, S, fi, yon, haber } from './ortak.js?v=1';

const PAY = 70, AR = 34, SR_KISA = 490;                                                       // küçük kartın görünen payı
let odakId = null, odakSira = 0, odakTip = '', altta = false;                         // geri dönünce aynı kart; listeden düştüyse en yakın sıra
const yerMetni = (k) => ({ bolgede: '<span class="hap">Bölgede</span>', stop: 'stop geçildi', bozuk: 'üçgen bozuldu', hedef: 'hedef 1 geçildi', gecti: `giriş geçildi<br>stopa <b>${yuzde(stopUzak(k))}</b>` }[k.yer] || `girişe <b>${yuzde(uzaklik(k))}</b>`);
const sag = (k) => (k.tip === 't' && k.R != null ? `<b class="${renk(k.R)}">${R(k.R)}</b>` : yerMetni(k));
const anMetni = (k) => (k.tip === 't' ? esc(k.durum.replace(/ \(.*\)/, '')) : `${icRozet(k)}${eskiMi(k.fiyatAt, Date.now(), 120e3) ? 'son fiyat ' : ''}${zaman(k.fiyatAt)}`);
export const nedenAlinamaz = (k) => (k.engel && k.yer !== 'bozuk' ? engelMetni(k.engel) : k.yer === 'stop' ? (yalnizFi(k) ? "Fiyat Fi'nin stopunu geçti, kurulum bitti" : 'Fiyat stop seviyesini geçti') : k.yer === 'bozuk' ? 'Fiyat C\'yi geçti, üçgen bozuldu' : k.yer === 'hedef' ? 'Fiyat hedef 1\'i geçti' : '');
/** Takibe al / Takipte / Takibe alınamaz. Nedeni nedenHtml yazar. */
export function takipDugmesi(k) {
  const w = takipte(k); if (w) return `<a class="dugme mor" href="#ayrinti/t/${encodeURIComponent(w.id)}">Takipte ${S.ileri}</a>`;
  return nedenAlinamaz(k) ? '<button type="button" class="dugme" disabled data-yok>Takibe alınamaz</button>' : `<button type="button" class="dugme bir" data-al="${esc(k.id)}">Takibe al</button>`;
}
export const nedenHtml = (k) => { const n = takipte(k) ? '' : nedenAlinamaz(k); return n ? `<p class="neden">${n}</p>` : ''; };
export async function takibeAlDokun(b, isle) {
  if (b.disabled) return { error: 'sürüyor' }; b.disabled = true; b.textContent = 'Ekleniyor';
  let r; try { r = await isle(); } catch (e) { r = { error: hataMetni(e.message) }; }
  if (r.error) { b.disabled = false; b.textContent = 'Takibe al'; haber(`Takibe alınamadı. ${r.error}`); } else haber(r.w ? `${r.w.coin} takibe alındı${D.bildirim && D.bildirim !== 'acik' ? '. Bildirim kapalı: Diğer, Bildirimler' : r.w.sure && D.bildirim ? ', süre dolunca haber gelecek' : ''}` : 'Zaten takipte');
  return r;
}
/** Kartta tek satır: kaç ders maddesi uyuyor, uymuyor, belli değil; geliş hızı ya da tür (4. dalganınki başlıkta yazar). */
export const hocaOzet = (k) => { if (!k.hoca) return ''; const [a, b, c] = hocaSay(k.hoca); return `<span>Hoca: ${a + b ? '' : 'henüz belli değil'}${[a && `${a} uyuyor`, b && `${b} uymuyor`].filter(Boolean).join(', ')}${c && a + b ? `<i>, ${c} belirsiz</i>` : ''}</span><b class="${k.tur ? 'tur' : k.hoca.hal === 'yavas' && k.hoca.buyuk && !k.hoca.buyuk.yavas ? 'hizli' : k.hoca.hal}">${k.tur === 'd4' ? '' : k.tur ? k.hoca.yapi : gelisAdi(k.hoca)}</b>`; };
/** Fiyat bölgeye geldiyse dönüş teyidi satırı. */
const donusVar = (k) => !!k.donus && !['yok', 'veri'].includes(k.donus.hal), donusSatir = (k) => (donusVar(k) ? `<p class="hk"><span>Dönüş teyidi</span><b class="${k.donus.hal === 'kirildi' ? 'hizli' : ''}">${donusAdi(k.donus)}</b></p>` : '');
/** Düğmelerin altındaki satır: neden alınamaz, yoksa dikkat edilecekler. */
export const uyariL = (k) => { if (k.tip !== 'k') return []; const s = takipStop(k); return [...(s != null ? [`Takipteki stop ${sayi(s, k.hane)}`] : []), ...uyarilar(k, coindeki(k)).map((x) => x.kisa)]; };
const altSatir = (k) => { if (k.tip !== 'k') return ''; const n = nedenHtml(k), u = n ? [] : uyariL(k); return n || (u.length ? `<p class="neden dik">${u.map((x) => `<span>${esc(x)}</span>`).join('')}</p>` : ''); };
/** Alt satırların kaç satır tutacağı (14 px yazıda harf ≈ 7,2 px). */
const satirSay = (l, W) => { let n = 1, x = 0; for (const m of l) { const g = m.length * 7.2; if (x && x + 14 + g > W - 28) { n++; x = g; } else x += (x ? 14 : 0) + g; } return n; };
const BOY = (B, k, W) => { const n = altSatir(k); return Math.max(n ? 84 : 120, B - (k.hoca ? 24 : 0) - (donusVar(k) ? 24 : 0) - (k.sure ? (B < SR_KISA ? 34 : 58) : 0) - 62 - 46 - 18 - 58 - 50 - 16 - (n ? 10 + 19 * (nedenHtml(k) ? 1 : satirSay(uyariL(k), W)) : 0)); };
const kucuk = (k, W, B) => grafik(k, { w: W, h: BOY(B, k, W), n: 46, kisa: 1 });
/** Kartın üç seviyesi. Ekran açıkken gelen yeni taramada da yenilenir: kartta yazan stop, takibe alınacak olandır. */
export const ucler = (k) => `<div><dt>Giriş</dt><dd>${sayi(k.giris, k.hane)}</dd></div><div><dt>Stop${stopEki(k) && ` · ${stopEki(k)}`}</dt><dd class="eksi">${sayi(k.stop, k.hane)}</dd></div><div><dt>Hedef · ${R(k.rr1)}</dt><dd class="arti">${sayi(k.h1, k.hane)}</dd></div>`;
/** Başlığın sol yanı. Fib dışı kartta ikinci satırda tür; açık 4. dalga kartında ölçüm sonucu da yazar. */
export const kartAd = (k) => { const a = `<b class="${adBoy(adKisa(k.coin))}">${esc(adKisa(k.coin))}</b><small>${k.tf}</small>${yon(k.yon)}`, t = turAdi(k); return t ? `<span class="ad turlu"><span>${a}</span><small>${t}${t === '4. dalga' ? '<i>, ölçümde geçmedi</i>' : ''}</small></span>` : `<span class="ad">${a}</span>`; };
function kart(k, i, W, B) {
  const t = k.tip === 't';
  return `<article class="kart ${k.yer === 'bolgede' ? 'iceride' : ''}" data-id="${esc(k.id)}" style="height:${B}px" aria-label="${esc(k.coin)} ${k.tf}${turAdi(k) && ` ${turAdi(k)}`}"><button type="button" class="kbas" data-i="${i}">${kartAd(k)}<span class="uz">${sag(k)}</span></button>
  <div class="kic"><div class="fiy"><span data-f>${sayi(k.fiyat, k.hane)}</span><small data-an>${anMetni(k)}</small></div>${k.hoca ? `<p class="hk" data-hk>${hocaOzet(k)}</p>` : ''}<div data-dn>${donusSatir(k)}</div><div data-sr>${sureBlok(k)}</div><div class="gk">${kucuk(k, W, B)}</div>
  <dl class="uc">${ucler(k)}</dl>
  <div class="${t ? 'tekli' : 'ikili'}"><a class="dugme" href="#ayrinti/${k.tip}/${encodeURIComponent(k.id)}">Ayrıntı</a>${t ? '' : `<div class="alt">${takipDugmesi(k)}</div>`}</div><div class="nd">${altSatir(k)}</div></div></article>`;
}

const cevrim = () => navigator.onLine === false;
/** Kurulum listesi boşken ne söylenecek: [başlık, açıklama, düğme HTML] */
export function bosMetin(hal, k) {
  const top = (k.coin || 0) * (k.tfs?.length || 1), son = k.bitti ? `Son tarama ${zaman(k.bitti)}.` : '', yeniden = '<button type="button" class="dugme" data-yeniden>Yeniden dene</button>', tara = '<a class="dugme" href="#tara">Kendin tara</a>';
  return {
    yukleniyor: ['Kurulumlar alınıyor', k.ilerleme?.[1] ? `${k.ilerleme[0]} / ${k.ilerleme[1]} grafik` : 'Sunucudan okunuyor', `<div class="cizgi genis"><i style="transform:scaleX(${k.ilerleme?.[1] ? k.ilerleme[0] / k.ilerleme[1] : 0.06})"></i></div>`],
    ilk: ['İlk tarama sürüyor', 'Sonuç gelince burada kendiliğinden görünür.', ''],
    kapali: ['Kurulum taraması kapalı', 'Yeni kurulumlar ayarı kapalı, o yüzden aranmıyor.', '<a class="dugme" href="#bildirim">Ayarı aç</a>'],
    hata: ['Tarama tamamlanamadı', `Kurulum olup olmadığı bilinmiyor. ${son} ${typeof k.hata === 'string' ? hataMetni(k.hata) : `${k.hata} grafik okunamadı`}.`, yeniden],
    eksik: ['Tarama eksik', `${top} grafikten ${k.hata} tanesi okunamadı. Kurulum olup olmadığı bilinmiyor. ${son}`, yeniden],
    eski: ['Liste güncel değil', `${son} Şu an kurulum olup olmadığı bilinmiyor.`, yeniden],
    ag: [cevrim() ? 'İnternet bağlantısı yok' : 'Sunucuya ulaşılamadı', 'Kurulum olup olmadığı bilinmiyor.', yeniden],
    bos: ['Yakında kurulum yok', `${k.coin ? `${k.coin} coin tarandı (${(k.tfs || []).join(', ')}), ${zaman(k.bitti)}.` : son}${typeof k.hata === 'number' ? ` ${k.hata} grafik okunamadı.` : ''}`, tara],
  }[hal];
}

/** Açılışta yalnız takibe alınabilen kurulumlar: stop ya da hedef 1'i geçen kart düşer (takiptekiler Takip ekranında durur). */
const alinabilir = () => D.kur.liste.map(gorunumK).filter((k) => !nedenAlinamaz(k));
const listeHali = () => kurulumHali({ ...D.kur, liste: alinabilir() });
export function acilis(git) {
  const hal = listeHali(), K = hal === 'liste' ? alinabilir() : [], T = hal === 'yukleniyor' ? [] : takiptekiler(), N = K.length || T.length, tip = K.length ? 'k' : 't';
  // Sıra ekran açılınca kurulur; fiyat oynadıkça kartlar yer değiştirmez, yalnız bölüm (yakın / uzak) değişirse yeniden dizilir.
  let yakinlar = new Set(), dizi = [], uzakN = 0;
  const ham = () => (tip === 'k' ? alinabilir() : takiptekiler().map(gorunumW)), kok = $('#uyg');
  const diz = () => { const l = ham(); if (tip === 't') return l; const g = grupla(l, yakinlar); yakinlar = new Set(g.yakin.map((k) => k.id)); uzakN = g.uzak.length; return [...g.yakin, ...g.uzak, ...g.son]; };
  const degisti = (l) => { if (l.length !== dizi.length || l.some((k) => !dizi.includes(k.id))) return true; if (tip === 't') return false; const y = grupla(l, yakinlar).yakin; return y.length !== yakinlar.size || y.some((k) => !yakinlar.has(k.id)); };
  const yeniden = (e) => { const b = e.target.closest('[data-yeniden]'); if (b) { b.disabled = true; b.textContent = 'Deneniyor'; kurulumYukle(); } };
  const [bas, acik, dug] = K.length ? [] : bosMetin(hal, D.kur);
  if (!N) {
    kok.innerHTML = `<main class="bos">${fi(72)}<h1 tabindex="-1">${bas}</h1><p class="kucuk" role="status">${esc(acik)}</p>${dug}<div data-bugun-yer>${bugunSatir()}</div><div data-us>${uzakStopSatir()}</div></main>`; kok.firstChild.addEventListener('click', yeniden);
    return { ids: uzakStopIds, guncelle: (tur) => { if (tur === 'ilerleme') { const [, a] = bosMetin(listeHali(), D.kur), p = $('.bos p'), c = $('.cizgi i'), il = D.kur.ilerleme; if (p) p.textContent = a; if (c && il?.[1]) c.style.transform = `scaleX(${il[0] / il[1]})`; } else if (tur === 'kurulum' || (tur === 'takip' && takiptekiler().length)) git(); else { bugunYenile(); const u = $('[data-us]'), h = uzakStopSatir(); if (u && u.innerHTML !== h && u.dataset.h !== h) { u.innerHTML = h; u.dataset.h = h; } } } };
  }
  const onceki = { id: odakTip === tip ? odakId : null, sira: odakTip === tip ? odakSira : 0 };
  let L = diz(); dizi = L.map((k) => k.id); const F = tip === 'k' ? yakinlar.size : N, Un = tip === 'k' ? uzakN : 0, DS = F + Un;   // F: ilk "uzak", DS: ilk 4. dalga kartının sırası
  // Veri kopuk, eski ya da eksikse bu her başlıkta yazar; yakında kart yokken "kurulum yok" diye kesin konuşulmaz.
  const UZAK = 'Uzak, yalnız izle', D4L = '4. dalga kartları';
  const uyari = () => { const k = D.kur, top = (k.coin || 0) * (k.tfs?.length || 1); return k.ag ? ['Liste güncel değil', `Yenilenemedi, liste ${zaman(k.bitti)} taramasından`] : eskiMi(k.bitti) ? ['Liste güncel değil', `Son tarama ${zaman(k.bitti)}`] : typeof k.hata === 'number' && k.hata > 0 ? [k.hata > top * 0.2 ? 'Tarama eksik' : '', `${k.hata} grafik okunamadı`] : typeof k.hata === 'string' && k.hata ? ['Liste güncel değil', `Son tarama ${zaman(k.bitti)}`] : null; };
  const basMetni = (o) => {
    if (tip === 't') return [bas, acik];
    const u = uyari();
    if (o >= DS) return [(!DS && u?.[0]) || D4L, u?.[1] || `${DS ? '' : 'Başka kurulum yok. '}Ölçümde geçmedi`];
    if (!F) return [u?.[0] || 'Şu an yakında kurulum yok', u ? u[1] : `${Un} uzak kurulum var, yalnız izle`];
    return o >= F ? [UZAK, u?.[1] || 'Fiyat girişten uzak'] : ['Kurulumlar', u?.[1] || 'Bakılacak yerler, sinyal değil'];
  };
  const basYaz = (o) => { const [a, b] = basMetni(o), h = $('[data-bas]'); if (h.dataset.v === a + b) return; h.dataset.v = a + b; h.firstElementChild.textContent = a; $('[data-alt]').textContent = b; };
  kok.innerHTML = `<main class="akis"><div class="duraklar"></div><div class="tutucu"><header class="bas"><h1 tabindex="-1" data-bas><b></b><small data-alt></small></h1><span class="say"></span>${tip === 't' && hal !== 'bos' ? dug : ''}</header><div data-bugun-yer>${bugunSatir()}</div><div class="yigin"></div></div></main>`;
  kok.firstChild.addEventListener('click', yeniden);
  const akis = $('.akis'), tut = $('.tutucu'), yig = $('.yigin'), say = $('.say'), sakin = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let us = uzakStopSatir(), ekY = 0;                                          // en alttaki "Stopu uzak" satırı; kısa ekranda sığmazsa son kart ekY kadar yukarı kayar
  let B = 0, A = 0, W = 0, kartlar = [], odak = -1, bekler = 0, sonKay = 0, parmak = false, hazir = false;
  const kur = () => {
    const gz = getComputedStyle($('#gez')); W = yig.clientWidth - 26;
    const alan = yig.clientHeight - (parseFloat(gz.height) + parseFloat(gz.bottom)) - 6;
    const gerek = us ? (N === 1 ? 108 : 58) : 0;
    B = Math.round(Math.max(L.some((k) => k.sure) ? 444 : 410, Math.min(620, alan - Math.max((N > 2 ? 2 : 1) * PAY + 2 + (F > 0 && F < N ? AR : 0), gerek)))); ekY = us ? Math.ceil(Math.max(0, B + gerek - alan)) : 0; A = Math.round(Math.min(460, B * 0.8)); // A: bir karttan ötekine kaydırma yolu
    yig.classList.toggle('kisa', B < SR_KISA);                                 // kısa ekranda süre sayacı tek satır
    akis.style.height = `${tut.clientHeight + (N - 1) * A + ekY}px`; yig.style.clipPath = ekY ? 'inset(-18px 0 -400px)' : '';
    $('.duraklar').innerHTML = L.map((_, i) => `<i class="durak" style="top:${i * A}px"></i>`).join('') + (ekY ? `<i class="durak" style="top:${(N - 1) * A + ekY}px"></i>` : '');
    yig.innerHTML = L.map((k, i) => kart(k, i, W, B)).join('') + (F > 0 && F < N ? `<p class="ara-bas" aria-hidden="true">${Un ? UZAK : D4L}</p>` : '') + (N === 1 ? `<a class="altnot" style="top:${B + 8 + (us ? 50 : 0)}px" href="#${tip === 'k' ? 'takip' : 'tara'}"><span>${tip === 'k' && F ? 'Başka yaklaşan yok' : ''}</span>${tip === 'k' ? (takiptekiler().length ? `<b>Takipte ${takiptekiler().length} açık işlem ${S.ileri}</b>` : '') : `<b>Kendin tara ${S.ileri}</b>`}</a>` : '') + (us ? `<div class="usy" data-us>${us}</div>` : '');
    kartlar = $$('.kart').map((e) => ({ e, ad: $('.ad', e), ic: $('.kic', e), v: null })); odak = -1; ciz();
  };
  // Uzak bölümünün başlığı ilk uzak kartın üstünde durur; o kart öne gelince başlık yukarıdaki ekran başlığına geçer.
  const ara = (i, p) => (F > 0 && i >= F ? AR * Math.max(0, Math.min(1, F - p)) : 0);
  const ciz = () => {
    bekler = 0; const kal = Math.max(0, Math.min(ekY, scrollY - (N - 1) * A)); let p = Math.max(0, Math.min(N - 1, scrollY / A)); if (sakin) p = Math.round(p);
    if (hazir) altta = kal > ekY / 2;
    kartlar.forEach((c, i) => {
      const d = i - p, y = (d <= 0 ? Math.max(d, -2) * 7 : Math.min(d, 1) * (B + 6) + Math.max(0, d - 1) * PAY) + ara(i, p) - kal, s = d <= 0 ? 1 + Math.max(d, -2) * 0.035 : 1 - 0.055 * Math.min(d, 1), gor = d > -2.5 && y < innerHeight;
      if (gor !== c.v) { c.e.style.visibility = gor ? '' : 'hidden'; c.v = gor; } if (!gor) return;
      const b = d <= 0 ? 1 : Math.max(0, Math.min(1, (1 - d - 0.12) / 0.6)), q = Math.max(0, 1 - Math.abs(d));
      c.e.style.transform = `translate3d(0,${y.toFixed(2)}px,0) scale(${s.toFixed(4)})`; c.ic.style.opacity = b.toFixed(3); c.ic.style.transform = `scale(${(0.93 + 0.07 * b).toFixed(4)})`; c.ad.style.transform = `scale(${(1 + 0.18 * (d <= 0 ? 1 : q)).toFixed(4)})`;
    });
    const u = $('.usy'); if (u) u.style.transform = `translate3d(0,${(B + 10 + Math.max(0, N - 1 - p) * PAY + (F < N ? ara(N, p) : 0) - kal).toFixed(1)}px,0)`;
    const an = ekY && $('.altnot'); if (an) an.style.transform = `translateY(${-kal}px)`;
    const ab = $('.ara-bas'); if (ab) { const d = F - p, v = Math.max(0, Math.min(1, d)); ab.style.opacity = v.toFixed(3); ab.style.transform = `translate3d(0,${((B + 6) * v + Math.max(0, d - 1) * PAY + 8).toFixed(1)}px,0)`; }
    const o = Math.round(p); basYaz(o); if (o !== odak) { odak = o; if (hazir) { odakId = L[o]?.id; odakSira = o; odakTip = tip; } kartlar.forEach((c, i) => { c.ic.inert = i !== o; c.e.toggleAttribute('data-odak', i === o); }); say.innerHTML = N > 1 ? `${o + 1}<i> / ${N}</i>` : ''; }
  };
  const kay = () => { sonKay = performance.now(); bekler ||= requestAnimationFrame(ciz); }; let en = innerWidth, ty = tut.clientHeight;
  const yenidenKur = () => { const o = Math.max(0, odak); hazir = false; kur(); scrollTo(0, o * A + (altta ? ekY : 0)); hazir = true; odak = -1; ciz(); };
  const boy = () => { if (innerWidth !== en || Math.abs(tut.clientHeight - ty) > 1) { en = innerWidth; ty = tut.clientHeight; yenidenKur(); } };
  const dok = async (e) => {
    const al = e.target.closest('[data-al]'); if (al) { const id = al.dataset.al, r = await takibeAlDokun(al, () => kurulumuTakibeAl(id)), c = al.closest('.alt'); if (!r.error && c) { c.innerHTML = takipDugmesi(gorunumK(D.kur.liste.find((k) => k.key === id) || L.find((k) => k.id === id).ham)); $('a', c)?.focus({ preventScroll: true }); } return; }
    const b = e.target.closest('.kbas'); if (!b) return; const i = +b.dataset.i;
    if (i === odak) location.hash = `ayrinti/${tip}/${encodeURIComponent(L[i].id)}`; else scrollTo({ top: i * A, behavior: sakin ? 'auto' : 'smooth' });
  };
  const odakla = (e) => { if (ekY && e.target.closest('.usy') && e.target.matches(':focus-visible')) { scrollTo({ top: (N - 1) * A + ekY }); return; } const b = e.target.closest('.kbas'); if (b?.matches(':focus-visible') && +b.dataset.i !== odak) scrollTo({ top: b.dataset.i * A }); }; // klavyeyle gezerken odaklanan küçük kart öne gelir
  const basla = () => { parmak = true; }, bitir = () => { parmak = false; sonKay = performance.now(); };
  // Kart içeriği yerinde yenilenir; kaydırma sürerken beklenir ki parmağın altında bir şey kaymasın.
  let zam = 0;
  const yenile = () => {
    clearTimeout(zam); if (parmak || performance.now() - sonKay < 500) { zam = setTimeout(yenile, 600); return; }
    const y = ham(); if (degisti(y) || (tip === 't' && listeHali() === 'liste')) { git(); return; }
    const m = new Map(y.map((k) => [k.id, k])); L = dizi.map((id) => m.get(id)); const uh = uzakStopSatir(), uv = !!uh !== !!us, uy = uh !== us; us = uh; if (bugunYenile() || uv) yenidenKur(); else if (uy) $('.usy').innerHTML = uh; basYaz(Math.max(0, odak));
    kartlar.forEach((c, i) => {
      const k = L[i]; $('.uz', c.e).innerHTML = sag(k); c.e.classList.toggle('iceride', k.yer === 'bolgede'); $('[data-f]', c.e).textContent = sayi(k.fiyat, k.hane); $('.uc', c.e).innerHTML = ucler(k); $('[data-an]', c.e).innerHTML = anMetni(k); const hk = $('[data-hk]', c.e); if (hk) hk.innerHTML = hocaOzet(k); $('[data-dn]', c.e).innerHTML = donusSatir(k); $('[data-sr]', c.e).innerHTML = sureBlok(k);
      const g = $('.gk', c.e); const bh = String(BOY(B, k, W)); if (Math.abs(i - odak) <= 1 || g.dataset.h !== bh || !g.querySelector('svg')) { g.innerHTML = kucuk(k, W, B); g.dataset.h = bh; }
      const a = $('.alt', c.e); if (a && !a.querySelector('[data-al]:disabled')) { const h = takipDugmesi(k); if (a.dataset.h !== h) { a.innerHTML = h; a.dataset.h = h; } $('.nd', c.e).innerHTML = altSatir(k); }
    });
  };
  kur(); document.documentElement.classList.add('akan');
  addEventListener('scroll', kay, { passive: true }); addEventListener('resize', boy); addEventListener('touchstart', basla, { passive: true }); addEventListener('touchend', bitir, { passive: true }); addEventListener('touchcancel', bitir, { passive: true });
  yig.addEventListener('click', dok); yig.addEventListener('focusin', odakla);
  const don = donusSirasi(dizi, onceki.id, onceki.sira) * A + (altta ? ekY : 0), koy = () => scrollTo(0, don);
  koy(); hazir = true; odak = -1; ciz();
  requestAnimationFrame(() => { if (!parmak && Math.abs(scrollY - don) > 1 && akis.isConnected) { koy(); ciz(); } });   // iOS eski kaydırmayı geri koyabiliyor
  if (tip === 't') Promise.allSettled(L.filter((k) => !k.mum).map((k) => mumlar(k.instId, k.tf))).then(yenile);
  return {
    ids: () => [...L.map((k) => k.instId), ...uzakStopIds()],
    guncelle: (tur) => { if (['kurulum', 'fiyat', 'takip', 'hane'].includes(tur)) yenile(); },
    birak: () => { clearTimeout(zam); document.documentElement.classList.remove('akan'); removeEventListener('scroll', kay); removeEventListener('resize', boy); removeEventListener('touchstart', basla); removeEventListener('touchend', bitir); removeEventListener('touchcancel', bitir); cancelAnimationFrame(bekler); },
  };
}
