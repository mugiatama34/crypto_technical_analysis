// Tara: yakınlık listesi (coin başına bir sıra), dokununca coin sayfası; hazır aramalar ve süzgeçler başlıktaki simgede. Ayarlar klasik görünümle ortak (settings.js).
import { D, ayarla, ayarIzi, tara as taramaBaslat, taramayiDurdur, okuR, mumDizi, kontrolOzeti, kontrolIlerleme, kontrolHepsi } from './durum.js?v=1';
import { sayi, yuzde, zaman, adKisa } from './bicim.js?v=1';
import { coinler, coinSirasi, baglam, eki, durumu, nedeni, cetvelYeri } from './okuma.js?v=1';
import { grafik } from './grafik.js?v=1';
import { suzSirala } from './suzgec.js?v=1';
import { esc } from '../format.js';
import { donusAdi } from '../../scan/donus.js';
import { DETECTORS } from '../../scan/registry.js';
import { PRESETS, PRESET_MAP } from '../../scan/presets.js';
import { TF_ORDER } from '../../data/okx.js';
import { effectiveDetectors } from '../settings.js';
import { renderSettingsPanel, EW_UI_DEFAULTS } from '../settingsPanel.js';
import { $, $$, S, yon, haber, satir, yaprakAc, yaprakKapat } from './ortak.js?v=1';

const ILK = { ust: 6, alt: 8 }; let ara = '', aramaAcik = false; const acik = new Set();
const EVREN = { 50: 'Hacim ilk 50', 100: 'Hacim ilk 100', 200: 'Hacim ilk 200', manual: 'Elle liste' }, YON = { all: 'Hepsi', long: 'Long', short: 'Short' };
const IK = { suz: '<path d="M4 7h16M7 12h10M10 17h4"/>', yen: '<path d="M19.5 12a7.5 7.5 0 1 1-2.200-5.300L20 9.400M20 4.500v5h-5"/>', dur: '<rect x="7" y="7" width="10" height="10" rx="2"/>' };
const ik = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const evrenAd = () => (D.ayar.universe === 'manual' ? `${D.ayar.manualCoins.split(/[\s,;]+/).filter(Boolean).length} coin, elle` : EVREN[D.ayar.universe] || EVREN[50]);
// Yön süzgeci okumanın yönüne bakar: kurulum kartı puanın ters yönünde olabilir.
const okumalar = () => suzSirala(D.tara.satirlar, { ...D.ayar, dirFilter: 'all' }, ara.trim().replace(/usdt(p)?$/i, ''), kontrolOzeti).map(okuR).filter((o) => D.ayar.dirFilter === 'all' || o.yon === D.ayar.dirFilter);
const okYon = (y) => yon(y).replace(/>(Long|Short)</, (_, a) => ` aria-label="${a}" role="img"><`);
const f = (p, o) => sayi(p, o.hane);

const iz = (o) => { if (o.bos) return ''; const { sag, k } = cetvelYeri(o), x = sag ? `calc(var(--o) + (96% - var(--o)) * ${k.toFixed(3)})` : `calc(var(--o) * ${k.toFixed(3)})`, ic = o.yer === 'bolgede';
  return `<span class="iz" aria-hidden="true"><i></i><i class="r"></i>${o.yer === 'uzak' ? `<em class="gid" style="width:calc((96% - var(--o)) * ${k.toFixed(3)})"></em>` : ''}<em class="st"></em><em class="bl"></em>${o.bitti ? '' : `<em class="no ${ic ? 'icte' : ''}" style="left:${x}"></em>`}</span>`; };
const izAlt = (o) => (o.bos ? '' : `<span class="al ${Math.max(f(o.biter, o).length, f(o.giris, o).length) > 8 ? 'uzun' : ''}"><span class="bi">${f(o.biter, o)}</span><span class="be">${f(o.giris, o)}</span><span class="uz ${o.yer === 'bolgede' ? 'ic' : ''}">${durumu(o)}</span></span>`);
const YAD = { long: 'Long', short: 'Short' }, boy = (a) => (a.length > 9 ? 'u3' : a.length > 6 ? 'u2' : '');
const sesli = (c) => { const o = c.o; return `${c.coin}, ${o.tf} ${YAD[o.yon]}. ${o.bos ? '' : `Beklenen yer ${f(o.giris, o)}, biter ${f(o.biter, o)}, fiyat ${o.yer === 'uzak' ? `${durumu(o)} uzakta` : durumu(o)}. `}${nedeni(o)}.${c.karsi.length ? ` ${c.karsi.join(', ')} ters yönde.` : ''}`; };
const sira = (c) => { const o = c.o, ters = o.yon === 'long' ? 'short' : 'long';
  return `<button type="button" class="sir" data-ac-coin="${esc(c.coin)}" data-tf="${o.tf}" aria-label="${esc(sesli(c))}"><span class="adk"><b class="${boy(adKisa(c.coin))}">${esc(adKisa(c.coin))}</b><small>${o.tf} ${okYon(o.yon)}</small>${c.karsi.length ? `<small>${c.karsi.join(', ')} ${okYon(ters)}</small>` : ''}</span><span class="izk">${iz(o)}${izAlt(o)}<span class="ned ${o.ust ? 'u' : ''}">${esc(nedeni(o))}</span></span></button>`; };
const sayac = (l) => { const ic = l.filter((c) => c.o.yer === 'bolgede').length; return ic ? `${ic} / ${l.length} bölgede` : `${l.length} coin`; };
let gruplar = { ust: [], alt: [] };                                     // ekrandaki sıra: canlı fiyatta değişmez
const grup = (ad, l, id, bos) => { const n = acik.has(id) ? l.length : ILK[id];
  return `<div class="gb"><h2>${ad}</h2><small data-sayac="${id}">${sayac(l)}</small></div>${l.length ? l.slice(0, n).map(sira).join('') : `<p class="metin alt0">${bos}</p>`}${l.length > n ? `<button type="button" class="daha" data-hepsi="${id}">${l.length - n} coin daha${S.ileri}</button>` : ''}`; };
const baglamHtml = (l) => { const b = D.ayar.dirFilter === 'all' && !ara && baglam(l); return b ? `<p class="baglam">Puanı 60 ve üstü ${b.n} coinin <b>${b.long}${eki(b.long)} long</b>, ${b.short}${eki(b.short)} short.${b.tek ? ' Çoğu aynı yönde: birkaçına birden girmek tek bahis sayılır.' : ''}</p>` : ''; };
const suzHtml = () => { const s = D.ayar, l = [s.dirFilter !== 'all' && ['dirFilter', `Yalnız ${YAD[s.dirFilter]}`], s.minCheck > 0 && ['minCheck', `Liste en az ${s.minCheck}`]].filter(Boolean); return l.length ? `<div class="suzgec">${l.map(([k, a]) => `<button type="button" data-temiz="${k}" aria-label="${a} süzgecini kaldır">${a}${S.kapat}</button>`).join('')}</div>` : ''; };
function listeHtml() {
  const T = D.tara, mc = D.ayar.minCheck, [n, top] = kontrolIlerleme(), surer = mc > 0 && n < top, tek = ara.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/USDT(P)?$/, '');
  const coin = tek ? satir(`${esc(tek)} coin analizi`, 'Bütün dilimler, ayrı sayfada', `href="coin.html#${encodeURIComponent(tek)}"`) : '';
  if (T.hata && !T.satirlar.some((r) => !r.error)) return `${coin}<p class="metin hataM" role="alert">${esc(T.hata)}</p>`;
  if (!T.satirlar.length) return `${coin}${T.suruyor ? '' : '<p class="metin">Tarama bitince coinler beklenen yere yakınlığına göre sıralanır.</p>'}`;
  const l = okumalar();
  if (!l.length) return `${coin}${suzHtml()}<p class="metin">${surer ? `Kontrol listesi hesaplanıyor, ${n} / ${top}` : T.suruyor ? 'Taranıyor, henüz süzgece uyan yok.' : mc > 0 ? `Kontrol listesinde en az ${mc} maddesi tamam olan sonuç yok.` : ara ? 'Sonuçlarda bulunamadı.' : 'Süzgece uyan sonuç yok. En az puanı düşür ya da yönü "Hepsi" yap.'}</p>`;
  const g = gruplar = coinler(l);
  return `${coin}${T.hata ? `<p class="metin hataM" role="alert">${esc(T.hata)}</p>` : ''}${suzHtml()}${baglamHtml(l)}<div class="eks0" aria-hidden="true"><span></span><span class="al"><span>biter</span><span>beklenen yer</span><span class="fy"><i></i>fiyat</span></span></div>${grup('Hocanın yapısı var', g.ust, 'ust', 'Bu süzgeçle derslerdeki yapılara uyan yakın coin yok.')}${g.alt.length ? grup('Yalnız bölge çakışması', g.alt, 'alt', '') : ''}`;
}
const ozet = () => { const T = D.tara, o = T.ozet; return T.suruyor ? 'Taranıyor' : !o ? '' : `${o.iptal ? 'Durdu · ' : ''}${o.coin} coin · ${zaman(o.at)}${o.iptal ? '' : ` · ${o.tfs.join(', ')}`}${o.hata ? ` · ${o.hata} okunamadı` : ''}`; };

// ---- coin sayfası: grafik, okuma cümlesi, hoca maddeleri; Tara'nın kendi planı ayrı satırda
const inis = (o) => (o.yon === 'long' ? 'inerse' : 'çıkarsa'), kir = (o) => (o.yon === 'long' ? 'altına inerse' : 'üstüne çıkarsa');
function cumle(o) {
  const G = `<b>${f(o.giris, o)}</b>`, B = `<b class="eksi">${f(o.stop, o)}</b>`, iki = `<b>${f(o.bolge?.[0], o)}–${f(o.bolge?.[1], o)}</b>`;
  if (o.bos) return `<b>Plan yok.</b> ${esc(o.planYok)}`;
  const bas = { kart: 'Kurulumlar ekranında kartı var.', dalga3: o.guclu ? '3. dalga bekleniyor.' : 'Zayıf 3. dalga adayı.', abc: 'ABC düzeltmesi bitmiş görünüyor.', uc: 'Üç nokta var, henüz ayırt edilemez.', yok: 'Derslerdeki yapılardan biri görünmüyor, yalnız bölge çakışması var.' }[o.tur];
  const ek = o.kacti ? ' Fiyat bu yerden çok uzaklaştı.' : o.genis ? ` Stop ${yuzde(o.risk)} uzakta, takip kuralı en çok %5.` : !o.bitti && o.dar ? ` Stop ${yuzde(o.risk)} uzakta, dar.` : '';
  if (o.bitti) return `<b>${bas}</b> ${{ stop: o.fiStop != null ? `Fiyat Fi'nin stopunu (${f(o.fiStop, o)}) geçti: bu okuma bitti.` : `Fiyat ${B} seviyesini geçti: bu okuma bitti.`, hedef: `Fiyat ${f(o.h1, o)} hedefini geçti.`, bozuk: 'Üçgen bozuldu.' }[o.yer]}`;
  const son = o.fiStop != null ? `Stop ${B}, ${o.yon === 'short' ? 'son tepeye' : 'son dibe'} göre; kart Fi'nin stopunda (${f(o.fiStop, o)}) biter.` : `${B} ${kir(o)} biter.`;
  if (o.tur === 'uc') return `<b>${bas}</b> ${o.yer === 'bolgede' ? `Fiyat bakılacak aralıkta: ${iki}.` : o.yer === 'gecti' ? `Fiyat ${iki} aralığını geçti.` : `Fiyat ${iki} arasına ${inis(o)} bakılır.`} ${son}`;
  return `<b>${bas}</b> ${o.yer === 'bolgede' ? `Fiyat beklenen yerde: ${G}.` : o.yer === 'gecti' ? `Fiyat ${G} girişini geçti.` : `Fiyat ${G} seviyesine ${inis(o)} bakılır.`} ${son}${ek}`;
}
const oran = (x) => sayi(x, 2);
const SAYIM = (a) => (/WXY/.test(a) ? 'çift zigzag' : /zigzag/i.test(a) ? 'zigzag' : /flat/i.test(a) ? 'yatay düzeltme (flat)' : /üçgen/i.test(a) ? 'üçgen' : /diagonal/i.test(a) ? 'kama' : 'itki');
function aciklama(o) {
  if (o.tur === 'uc') return `<p class="metin alt0">Tarama buna “${SAYIM(o.sistem)}” dedi. Üç noktayla (0, 1, 2) zigzag, W-X-Y ve itki aynı görünür; bu yüzden Kurulumlar ekranında yok. 1'den 2'ye geri çekilme ${oran(o.geri)} oldu, aranan 0,79–0,89${o.geldi ? '; o aralığa bir kez girdi' : ''}.</p>`;
  const h = o.tur === 'kart' ? o.kart.hoca : o.hoca; if (!h?.madde) return '';
  return `<ul class="mad" aria-label="Hoca kontrolü">${h.madde.filter((m) => !m.sart).map((m) => `<li><span>${esc(m.ad)}</span><b class="${m.ok === true ? '' : m.ok === false ? 'eksi' : 'sol'}">${m.ok === true ? 'Uyuyor' : m.ok === false ? 'Uymuyor' : m.bekler ? 'Bekliyor' : 'Net değil'}</b></li>`).join('')}${o.tur === 'kart' && o.kart.donus && o.kart.donus.hal !== 'veri' ? `<li><span>Dönüş teyidi</span><b class="${o.kart.donus.hal === 'kirildi' ? 'dk' : 'sol'}">${donusAdi(o.kart.donus)}</b></li>` : ''}</ul>${o.tur === 'dalga3' ? '<p class="metin alt0">Dalgaların içi yalnız bu grafikte sayıldı; Kurulum kartları alt dilime de bakar.</p>' : ''}`;
}
const cizimi = (o) => { const l = []; if (o.nokta?.every((q) => q.t)) l.push({ id: 'yapi', ad: 'Dalga noktaları', renk: '#fff', bas: o.nokta[0].t, kutu: [], seviye: [], cizgi: [{ tur: 'kesik', p: o.nokta }], nokta: o.nokta.map((q, i, a) => ({ ...q, ust: i ? q.f > a[i - 1].f : q.f > a[1].f })), uclar: o.nokta.map((q) => q.f) });
  if (!o.bos && o.h1 == null) for (const [ad, p, renk] of [['Beklenen', o.giris, '#c9b8ff'], ['Biter', o.stop, '#ff8291']]) l.push({ id: ad, ad, renk, bas: Infinity, kutu: [], seviye: [{ f: p, ad, ana: true }], cizgi: [], nokta: [], uclar: [p] });
  return l; };
function coinAc(coin, tf = null) {
  const c = () => { const h = okumalar().filter((o) => o.coin === coin); return h.length ? coinSirasi(coin, h, tf) : null; }; let v = c(); if (!v) return; tf = v.o.tf;
  const govde = (o, w) => { const m = { ...o, h1: o.h1 ?? undefined, mum: mumDizi(o.r) }, p = o.plan, ayri = o.tur !== 'yok';
    return `<p class="cdur">${yon(o.yon)} <span>${o.yer === 'uzak' ? `${durumu(o)} uzakta` : durumu(o)}</span><b>${f(o.fiyat, o)}</b></p><div class="gk">${grafik(m, { w, h: 280, n: 60, kat: cizimi(o), adli: true })}</div><p class="okuma">${cumle(o)}</p>${aciklama(o)}
    <div class="sat durgun sar"><span>Neden listede<small>Aynı bölgede ${o.sinyal} sinyal, ${o.cesit} tür. ${o.tersPuan ? `Ama bu sinyaller ters yönde (${YAD[o.r.direction]}); kurulum kartı ${YAD[o.yon]}.` : `Puan 100 üzerinden ${o.puan}${o.karsi ? `, ters yönün puanı ${o.karsi}` : ''}.`} Ölçümde yüksek puan kazandırmadı.</small></span></div>${ayri ? `<div class="sat durgun sar"><span>Tara ayrıntısındaki plan başka<small>${p ? 'O plan sinyallerin üst üste geldiği yerden hesaplanır, ders okumasına bakmaz. Girişi ve stopu bu sayfadakinden farklıdır.' : `Sinyallerden plan çıkmadı: ${esc(o.planYok)}`}</small></span></div>` : ''}
    <div class="tekli">${o.tur === 'kart' ? `<a class="dugme bir" href="#ayrinti/k/${encodeURIComponent(o.kart.id)}">Kurulum kartını aç</a>` : ''}<a class="dugme ${o.tur === 'kart' ? '' : 'bir'}" href="#ayrinti/s/${encodeURIComponent(`${o.coin}|${o.tf}`)}">Tara ayrıntısını aç</a></div>`; };
  yaprakAc(adKisa(coin), `<div class="cips dil" role="group" aria-label="Zaman dilimi"></div><div class="cg"></div>`, { sinif: 'coin', kapan: () => { sayfaYaz = null; }, kur: (k) => {
    const yaz = () => { v = c() || v; const o = v.hepsi.find((x) => x.tf === tf) || v.o, d = $('.dil', k), html = v.hepsi.map((x) => `<button type="button" data-dil="${x.tf}" aria-pressed="${x.tf === o.tf}">${x.tf} ${okYon(x.yon)}</button>`).join(''); if (d.dataset.h !== html) { d.innerHTML = html; d.dataset.h = html; } const g = $('.cg', k), od = [...g.querySelectorAll('a')].indexOf(document.activeElement); g.innerHTML = govde(o, k.clientWidth || 390); if (od >= 0) $$('a', g)[od]?.focus({ preventScroll: true }); };
    k.addEventListener('click', (e) => { const b = e.target.closest('[data-dil]'); if (!b) return; tf = b.dataset.dil; yaz(); $(`[data-dil="${tf}"]`, k)?.focus({ preventScroll: true }); }); yaz(); sayfaYaz = yaz;
  } });
}
let sayfaYaz = null;

export function tara() {
  const s = D.ayar, kok = $('#uyg'), p = PRESET_MAP[s.preset], T = D.tara;
  kok.innerHTML = `<main class="sayfa tara"><header class="bas"><div><h1 tabindex="-1">Tara</h1><small id="ozet"></small></div><button type="button" class="sim" data-is="ara" aria-label="Coin ara" aria-expanded="false">${S.tara}</button><button type="button" class="sim" data-ac="suz" aria-label="Süz ve ayarla">${ik(IK.suz)}</button><button type="button" class="sim" data-is="tara"></button></header>
  <form class="ara" data-sonuc hidden>${S.tara}<input type="search" placeholder="Coin ara, ör. SOL" aria-label="Coin ara" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(ara)}"></form>
  <div id="ilerle" hidden><div class="cizgi"><i></i></div><small></small></div>
  <section class="blok" id="ilkAyar" hidden><button type="button" class="sat" data-ac="preset"><span>${esc(p?.name || 'Özel')}<small>Neyi arasın</small></span><span>${S.ileri}</span></button><button type="button" class="sat" data-ac="suz"><span>${s.timeframes.join(', ')} · ${evrenAd()}<small>Yön ${YON[s.dirFilter].toLowerCase()} · en az ${s.minScore} puan${s.minCheck ? ` · liste en az ${s.minCheck}` : ''}</small></span><span>${S.ileri}</span></button><button type="button" class="dugme bir" data-is="tara">Tara</button></section>
  <button type="button" class="yenile" data-is="tara" hidden>Ayarlar değişti, yeniden tara${S.ileri}</button><div id="sonuclar"></div></main>`;
  const liste = () => { $('#sonuclar').innerHTML = listeHtml(); };
  const ilerle = () => { const i = T.ilerleme, b = $('.bas [data-is=tara]'), ilk = !T.suruyor && !T.satirlar.some((r) => !r.error); b.innerHTML = ik(T.suruyor ? IK.dur : IK.yen); b.setAttribute('aria-label', T.suruyor ? 'Taramayı durdur' : 'Yeniden tara'); b.hidden = ilk; $('.bas [data-ac=suz]').hidden = ilk; $('#ilkAyar').hidden = !ilk; $('#ilerle').hidden = !T.suruyor;
    $('.yenile').hidden = ilk || T.suruyor || !T.ayarAn || T.ayarAn === ayarIzi(D.ayar); const a = $('.ara'); a.hidden = !(aramaAcik || ilk || ara); $('.bas [data-is=ara]').setAttribute('aria-expanded', !a.hidden); $('.bas [data-is=ara]').hidden = ilk;
    if (i) { $('#ilerle i').style.transform = `scaleX(${i[1] ? i[0] / i[1] : 0})`; $('#ilerle small').textContent = i[1] ? `${i[0]} / ${i[1]}${i[2] ? ` · ${i[2]}` : ''}` : 'Coin listesi alınıyor'; } };
  const cizBas = () => { ilerle(); $('#ozet').textContent = ozet(); liste(); };
  cizBas();
  $('.ara').onsubmit = (e) => { e.preventDefault(); $('input', e.target).blur(); };
  $('.ara input').oninput = (e) => { ara = e.target.value; liste(); };
  kok.firstChild.addEventListener('click', (e) => { const q = (x) => e.target.closest(x); let x;
    if ((x = q('[data-ac]'))) YAPRAK[x.dataset.ac]();
    else if ((x = q('[data-ac-coin]'))) coinAc(x.dataset.acCoin, x.dataset.tf);
    else if ((x = q('[data-temiz]'))) { ayarla({ [x.dataset.temiz]: x.dataset.temiz === 'minCheck' ? 0 : 'all' }); liste(); }
    else if ((x = q('[data-hepsi]'))) { acik.add(x.dataset.hepsi); const n = $$('.sir').length, k = x.dataset.hepsi; liste(); (k === 'alt' ? $$('.sir')[n] : $$('.sir')[ILK.ust])?.focus({ preventScroll: true }); }
    else if ((x = q('[data-is]'))) { if (x.dataset.is === 'ara') { aramaAcik = $('.ara').hidden; if (!aramaAcik) { ara = ''; $('.ara input').value = ''; liste(); } ilerle(); if (aramaAcik) $('.ara input').focus(); } else if (T.suruyor) taramayiDurdur(); else { acik.clear(); taramaBaslat(); } } });
  // Canlı fiyat: satırlar yerinde yenilenir, sıra bir sonraki taramaya kadar değişmez.
  const canliYaz = () => {
    const m = new Map(); for (const o of okumalar()) (m.get(o.coin) || m.set(o.coin, []).get(o.coin)).push(o);
    for (const id of ['ust', 'alt']) { gruplar[id] = gruplar[id].map((c) => (m.has(c.coin) ? coinSirasi(c.coin, m.get(c.coin), c.o.tf) : c)); const e = $(`[data-sayac=${id}]`); if (e) e.textContent = sayac(gruplar[id]); }
    const y = new Map([...gruplar.ust, ...gruplar.alt].map((c) => [c.coin, c]));
    for (const b of $$('#sonuclar .sir')) { const c = y.get(b.dataset.acCoin); if (!c) continue; const t = document.createElement('template'); t.innerHTML = sira(c); const n = t.content.firstChild; if (n.innerHTML !== b.innerHTML) { b.innerHTML = n.innerHTML; b.setAttribute('aria-label', n.getAttribute('aria-label')); } }
    sayfaYaz?.();
  };
  return { ids: () => (T.suruyor ? [] : [...new Set(T.satirlar.filter((r) => !r.error).map((r) => r.instId))]), birak: () => { sayfaYaz = null; }, guncelle: (tur) => { if (tur === 'fiyat' || (tur === 'kurulum' && !T.suruyor)) canliYaz(); else if (tur === 'ilerleme') ilerle(); else if (tur === 'tara') cizBas(); else if (tur === 'tara-satir' || (tur === 'kontrol' && D.ayar.minCheck > 0)) liste(); else if (tur === 'ayar') { const y = scrollY; tara(); scrollTo(0, y); } } };
}

// ---- süzgeç ve ayar sayfaları; kapanınca Tara ekranı yenilenir
let yenidenCiz = () => {};
export const taraBagla = (f) => { yenidenCiz = f; };
const kapan = () => { if (location.hash === '#tara') yenidenCiz(); if (D.ayar.minCheck > 0) kontrolHepsi(); };
const cip = (l, s, ek) => `<div class="cips">${l.map(([v, a]) => `<button type="button" ${ek}="${v}" aria-pressed="${[].concat(s).includes(v)}">${a}</button>`).join('')}</div>`;
const YAPRAK = {
  preset() {
    const s = D.ayar.preset;
    yaprakAc('Neyi arasın?', `${s === 'custom' ? satir('Özel', 'Elle seçilen detektörler', 'data-p="custom" aria-pressed="true"', '<b class="secili">Seçili</b>') : ''}${PRESETS.map((p) => `<button type="button" class="sat" data-p="${p.id}" aria-pressed="${p.id === s}"><span>${esc(p.name)}<small>${esc(p.desc)}</small></span><span>${p.id === s ? '<b class="secili">Seçili</b>' : ''}</span></button>`).join('')}`, {
      kapan, kur: (k) => k.addEventListener('click', (e) => { const id = e.target.closest('[data-p]')?.dataset.p; if (!id) return; if (id !== 'custom') ayarla({ preset: id, detectors: null, weights: {}, minScore: PRESET_MAP[id].minScore }); yaprakKapat(); }),
    });
  },
  suz() {
    const s = D.ayar;
    yaprakAc('Süz ve ayarla', `${satir(esc(PRESET_MAP[s.preset]?.name || 'Özel'), 'Neyi arasın', 'data-is="preset"')}<div class="form"><div class="alan tam">Zaman dilimleri${cip(TF_ORDER.map((t) => [t, t]), s.timeframes, 'data-tf')}</div><div class="alan tam">Yön${cip(Object.entries(YON), s.dirFilter, 'data-y')}</div><label class="tam">Coinler<select data-evren>${Object.entries(EVREN).sort((a, b) => (+a[0] || 999) - (+b[0] || 999)).map(([v, a]) => `<option value="${v}" ${v === String(s.universe) ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label class="tam" data-elle ${s.universe === 'manual' ? '' : 'hidden'}>Coinler (virgülle)<input data-coinler autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="BTC, ETH, SOL" value="${esc(s.manualCoins)}"></label>
      <label>En az puan (0-100)<input type="number" inputmode="numeric" min="0" max="100" step="5" value="${+s.minScore}" data-puan></label><label>Kontrol listesi<select data-liste>${[[0, 'Hepsi'], [4, 'en az 4'], [5, 'en az 5'], [6, 'en az 6'], [7, 'en az 7'], [8, '8 / 8']].map(([v, a]) => `<option value="${v}" ${v === +(s.minCheck ?? 0) ? 'selected' : ''}>${a}</option>`).join('')}</select></label></div><p class="metin alt0">Arama, dilim ve coin seçimi bir sonraki taramada, kalanlar hemen uygulanır.</p>
      <p class="grup">Gelişmiş</p>${satir('Detektörler ve ağırlıklar', '', 'data-is="det"', effectiveDetectors(s).ids.length)}${satir('Elliott ve SMT ayarları', '', 'data-is="ew"')}<div style="padding:16px 20px 0"><button type="button" class="dugme bir" data-kapat>Tamam</button></div>`, {
      kapan, kur: (k) => {
        k.addEventListener('click', (e) => {
          const c = (q) => e.target.closest(q); let b;
          if ((b = c('[data-tf]'))) { const t = new Set(D.ayar.timeframes), x = b.dataset.tf; if (t.has(x)) { if (t.size === 1) { haber('En az bir zaman dilimi kalmalı'); return; } t.delete(x); } else t.add(x); ayarla({ timeframes: TF_ORDER.filter((y) => t.has(y)) }); b.setAttribute('aria-pressed', t.has(x)); }
          else if ((b = c('[data-y]'))) { ayarla({ dirFilter: b.dataset.y }); for (const x of $$('[data-y]', k)) x.setAttribute('aria-pressed', x === b); }
          else if ((b = c('[data-is]'))) YAPRAK[b.dataset.is]();
        });
        k.addEventListener('change', (e) => { const t = e.target, d = t.dataset; if ('evren' in d) { ayarla({ universe: t.value }); $('[data-elle]', k).hidden = t.value !== 'manual'; } else if ('coinler' in d) ayarla({ manualCoins: t.value }); else if ('puan' in d) ayarla({ minScore: Math.max(0, Math.min(100, +t.value || 0)) }); else if ('liste' in d) ayarla({ minCheck: +t.value || 0 }); });
      },
    });
  },
  det() {
    const { ids, weights } = effectiveDetectors(D.ayar);
    yaprakAc('Detektörler', `<p class="metin">Hazır arama seçince sıfırlanır; elle değiştirince "Özel" olur.</p>${DETECTORS.map((d) => `<div class="det"><span><b>${esc(d.label)}</b><small>${esc(d.desc)}</small></span><input type="number" inputmode="decimal" step="0.1" min="0" max="3" data-w="${d.id}" value="${(weights[d.id] ?? d.weight).toFixed(1)}" aria-label="${esc(d.label)} ağırlığı"><label class="tik"><input type="checkbox" role="switch" data-det="${d.id}" ${ids.includes(d.id) ? 'checked' : ''} aria-label="${esc(d.label)}"></label></div>`).join('')}`, {
      kapan, kur: (k) => k.addEventListener('change', () => ayarla({ preset: 'custom', detectors: $$('[data-det]', k).filter((x) => x.checked).map((x) => x.dataset.det), weights: Object.fromEntries($$('[data-w]', k).map((x) => [x.dataset.w, +x.value || 0])) })),
    });
  },
  ew() {
    const ciz = (el) => renderSettingsPanel(el, D.ayar.ew, (y) => { ayarla({ ew: y ? { ...D.ayar.ew, ...y } : { ...EW_UI_DEFAULTS } }); if (!y) { ciz(el); haber('Varsayılanlara dönüldü'); } });
    yaprakAc('Elliott ve SMT', '<div class="ew"></div>', { kapan, kur: (k) => ciz($('.ew', k)) });
  },
};
