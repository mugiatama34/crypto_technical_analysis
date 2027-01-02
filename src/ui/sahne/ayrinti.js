// Ayrıntı: fiyat, saydam pozisyon alanlı grafik, seviyeler; altında açılan ölçüler, check list ve sinyaller. Gelişmiş grafik üç noktada.
// tür: 'k' açılış kurulumu · 't' takip kaydı · 's' tarama sonucu.
import { D, gorunumK, gorunumW, gorunumR, kurulumuTakibeAl, takibeAl, takiptenCikar, notYaz, ayrintiMumu, mumDizi, kurulumYukle, kontrolListesi, kontrolYaz, altMum, kurulumSatiri, katmanlar, ayarla, planOf, sozlesmeOf, coindeki, guncelKurulum, takipDonusu, kurulumOf, takipte, ayniYonD4 } from './durum.js?v=1';
import { sayi, R, imzali, yuzde, konum, paylar, renk, zaman, kurulumHali, cevir, notOku, eskiMi, adBoy, adKisa, hataMetni, uyarilar, igneMetni, eskidi, sinirGecti, engelMetni } from './bicim.js?v=1';
import { grafik } from './grafik.js?v=1';
import { katmanlarOf, kanalKatmani, kanalYeri, kurulumSinyali, saklanacak, talimat, halMetni } from './cizim.js?v=1';
import { altCek } from '../../scan/altdilim.js';
import { rsiGorunumu } from './rsi.js?v=1';
import { omAdres, claudeAdres, cizMetni, cizilen, BAGLANTI } from './omarket.js?v=1';
import { kartSayfasi, otekiAd } from './kart.js?v=1';
import { sureBlok } from './sure.js?v=1';
import { beklemeSaati } from '../../watch/watch.js?v=12';
import { stopBlok, stopNot, stopEki } from './stopyeri.js?v=1';
import { stopAdi } from '../../scan/tepestop.js';
import { icBolum, icKatmanlari } from './icice.js?v=1';
import { d4Bolum, d4Katmani } from './dalga4.js?v=1';
import { riskBlok, riskAc } from './risk.js?v=1';
import { takipDugmesi, nedenHtml, takibeAlDokun } from './acilis.js?v=1';
import { esc, fmtTime } from '../format.js';
import { satirOf } from '../../scan/setups.js';
import { hocaSay, RSI_ERKEN } from '../../scan/hoca.js';
import { donusAdi, donusMetni, donusCanli, donusSeviye } from '../../scan/donus.js';
import { CHECKS } from '../../scan/checklist.js?v=12';
import { GROUPS } from '../../scan/registry.js';
import { drawRow, destroyChart } from '../chart.js';
import { $, $$, S, yon, haber, satir, anahtar, yaprakAc, yaprakKapat, onayla } from './ortak.js?v=1';

const bul = (tip, id) => { try {
  if (tip === 'k') { const k = kurulumOf(id); return k && gorunumK(k); }
  if (tip === 't') { const w = D.watch.find((x) => x.id === id); return w && gorunumW(w); }
  const r = D.tara.satirlar.find((x) => `${x.coin}|${x.tf}` === id); return r?.best ? gorunumR(r) : null;
} catch (e) { console.warn(e); return null; } };
const DURUM = { active: 'aktif', forming: 'oluşuyor', triggered: 'tetiklendi', mitigated: 'dokunulmuş', done: 'eski', invalid: 'geçersiz' };
const sinyal = (s, v, mum, notsuz) => {
  const f = (p) => sayi(p, v.hane), l = [s.zone && `bölge ${f(s.zone[0])} – ${f(s.zone[1])}`, Number.isFinite(s.entry) && `giriş ${f(s.entry)}`, Number.isFinite(s.stop) && `stop ${f(s.stop)}`, Number.isFinite(s.invalidation) && `${/^EW Üçgen/.test(s.name) && !s.meta?.complete ? 'üçgen sınırı' : 'geçersiz'} ${f(s.invalidation)}`, Number.isFinite(s.target) && `hedef ${f(s.target)}`, s.index != null && mum?.[s.index] && fmtTime(mum[s.index].time)].filter(Boolean).join(' · ');
  return `<li class="sny"><p><b>${esc(s.name)}</b>${s.strength ? `<small>güç ${Math.round(s.strength * 100)}</small>` : ''}</p><small>${s.direction === 'neutral' ? 'Nötr' : s.direction === 'long' ? 'Long' : 'Short'} · ${esc(GROUPS[s.group]?.label || '')} · ${DURUM[s.status] || esc(s.status)}${s.meta?.wave ? ` · ${esc(s.meta.wave.text)}` : ''}</small>${s.note && !notsuz ? `<p>${esc(notOku(s.note))}</p>` : ''}${l ? `<small>${esc(l)}</small>` : ''}</li>`;
};
const engeller = (po, v) => (po?.items?.length ? `<ul class="yol">${po.items.map((x) => `<li><b>${R(x.r)}</b><span>${esc(cevir(x.name))}<small>${x.kind === 'engel' ? 'engel' : 'likidite, olası dönüş'} · ${sayi(x.zone[0], v.hane)} – ${sayi(x.zone[1], v.hane)}${x.beforeTp1 ? '' : ' · Hedef 1 sonrası'}</small></span></li>`).join('')}</ul>` : '') + (po?.warnings?.length ? `<small>${po.warnings.map((x) => esc(cevir(x))).join(' · ')}</small>` : '');
const maddeler = (l, v) => `<ul class="metin kl">${l.map((x) => `<li><b class="${x.ok === true ? '' : 'sol'}">${x.ok === true ? 'Tamam' : x.ok === false ? 'Eksik' : 'Veri yok'}</b><div>${esc(cevir(x.label))}<small>${[x.ev && `ölçüm: ${x.ev}`, x.detail].filter(Boolean).map((y) => esc(cevir(y))).join(' · ')}</small>${engeller(x.obstacles, v)}</div></li>`).join('')}</ul>`;
const bolum = (ad, sag, ic, d) => `<details data-d="${d}"><summary class="sat">${ad}<span>${sag} ${S.ileri}</span></summary>${ic}</details>`;
/** Hoca kontrolü: ders maddeleri. Üç hâl: uyuyor, uymuyor, henüz belli değil. */
const HOCA_HAL = (x) => (x.bilgi ? '' : x.tartismali ? 'Tartışmalı' : x.sart ? 'Tamam' : x.simdilik ? 'Şimdilik' : x.ok === true ? 'Uyuyor' : x.ok === false ? 'Uymuyor' : x.bekler ? 'Bekliyor' : 'Net değil');
const belirsiz = (h) => { const [, y, n] = hocaSay(h); return `${y ? ` ${y} madde uymuyor.` : ''}${n ? ` ${n} madde henüz belli değil.` : ''}`; };
const OLCUM = {
  fib: '2021–2026 ölçümünde yavaş gelenler hızlı gelenlerden, son 36 ayda RSI işareti olanlar olmayanlardan anlamlı biçimde ayrılmadı.',
  x: '36 aylık ölçümde X\'ten giriş iki dönemde de kaybettirdi: 100 $ riskle işlem başına ortalama yaklaşık 9–19 $.',
  e: '36 aylık ölçümde üçgenin E\'si iki dönemde de kaybettirdi: 100 $ riskle işlem başına ortalama yaklaşık 5–14 $.',
  d4: 'Ölçümde geçmedi (1H ve 4H, yavaş gelenler): işlem başına 2021–2023\'te +0,04R, 2024–2026\'da −0,30R. Dönüşün yerini de öngörmedi. 15m ölçülmedi. Sayımı makine yapıyor: 0 gerçekten hareketin başı mı, çizimde bak.',
};
const hocaBolum = (h, bas, tur) => (h?.madde ? bolum('Hoca kontrolü', `${hocaSay(h).slice(0, 2).map((n, i) => n && `${n} ${i ? 'uymuyor' : 'uyuyor'}`).filter(Boolean).join(', ') || 'henüz belli değil'}`, `<p class="metin alt0">${bas}Kurulumun derslerdeki kurallara uyumu.${belirsiz(h)}</p><p class="metin alt0">${OLCUM[tur] || OLCUM.fib} Okuma yardımı, kazandıran kural değil.</p><ul class="metin kl">${h.madde.map((x) => `<li><b class="${x.ok === true ? '' : x.ok === false ? 'eksi' : 'sol'}">${HOCA_HAL(x)}</b><div>${esc(x.ad)}<small>${esc(x.metin)}</small></div></li>`).join('')}</ul>`, 'hoca') : '');
const olcu = (l) => `<dl class="olcu">${l.filter((x) => x && x[1] != null && x[1] !== '').map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

/** Flat okuması (Ders 4): C'nin gelebileceği yerler; C sınırı geçildiyse onu söyler. bas: okumanın ne zamana ait olduğu. Ölçüm: docs/arastirma/on-kayit-yavas-buyuk.md */
const flatBolum = (h, v, bas) => {
  const F = h?.flat, sinir = h?.asti ?? h?.sinir; if (!sinir) return '';
  const u = v.yon === 'long', f = (p) => sayi(p, v.hane);
  const stop = (u ? sinir > v.stop : sinir < v.stop) ? ` Stop daha ${u ? 'aşağıda' : 'yukarıda'}: ${f(v.stop)}.` : '';
  if (h.asti || sinirGecti(v, sinir)) return `<div class="flat"><b>C sınırı geçildi</b><p>Fiyat ${f(sinir)} ${u ? 'altına indi' : 'üstüne çıktı'}: bu C değil, 3. dalga olabilir.${stop}</p></div>`;
  if (!F) return ''; const oran = F.b < 0.786 ? "75'inde" : F.b < 0.87 ? "68'inde" : F.b < 0.95 ? "64'ünde" : "60'ında";
  return `<div class="flat"><b>Flat olabilir</b><p>${bas}${F.kesin ? '' : "A'nın 3'lü olduğu kesin değil. "}B, A'nın %${Math.round(F.b * 100)} kadarını geri alıp döndü. C'nin gelebileceği yerler:</p>${olcu(F.c.map(([r, p]) => [r === 1 ? 'A kadar uzarsa' : `A'nın ${String(r).replace('.', ',')} katı`, f(p)]))}<p>${f(sinir)} ${u ? 'altına inerse' : 'üstüne çıkarsa'} C değildir.${stop}</p><p>1H ve 4H ölçümünde böyle B'lerin %${oran} C, A'nın ucuna vardı; rastgele fiyatta da oran bu kadar.</p></div>`;
};

/** Dönüş teyidi (Ders 7): bölgeden sonra ilk 5 parçalı dönüş. */
const donusBolum = (x, v) => (x ? `<div class="flat"><b class="dnb"><span>Dönüş teyidi</span><em class="${x.hal === 'kirildi' ? 'dk' : ''}">${donusAdi(x)}</em></b><p>${esc(donusMetni(x, (p) => sayi(p, v.hane), v.tip === 't' && !v.bekliyor))}</p>${donusSeviye(x).length ? `${olcu(donusSeviye(x).map(([a, p]) => [a, sayi(p, v.hane)]))}<p>Ayrı bir giriş yolu; ${v.tip === 't' ? 'işlemin' : 'kartın'} girişi ve stopu değişmez.</p>` : ''}<p class="kucuk">Bilgi içindir. Ölçümde yeterli örnek çıkmadı, işe yarayıp yaramadığı bilinmiyor.</p></div>` : '');

let aranan = null, engelliId = null;                                                     // listede aranıp bulunamayan son bildirim anahtarı
const acikD = new Set(); let sonId = ''; const acikKat = new Set();                    // açık çizim katmanları: seçilen kalır, başka kayda geçince kapanır
export function ayrinti(git, tip, id) {
  let v = bul(tip, id), mum = null, kl = null, birakildi = false; const kok = $('#uyg');
  if (sonId !== tip + id) { sonId = tip + id; acikD.clear(); acikKat.clear(); }
  const geri = `<button type="button" class="sim" data-geri aria-label="Geri">${S.geri}</button>`;
  if (!v) {
    // Bildirimden gelinmiş olabilir: eldeki liste eskiyse önce yenisi alınır, "artık yok" ancak ondan sonra denir.
    const hal = kurulumHali(D.kur), [coin, tf] = String(id).split('|'), taze = tip !== 'k' || aranan === id, bekle = !taze || ['yukleniyor', 'ilk'].includes(hal), bilinmez = ['ag', 'hata', 'eski'].includes(hal) || D.kur.ag, ad = /^[A-Z0-9]{1,20}$/i.test(coin) ? coin.toUpperCase() : '';
    if (!taze) kurulumYukle().finally(() => { aranan = id; if (!birakildi) git(); });
    const [bas, acik] = tip !== 'k' ? ['Kayıt bulunamadı', { t: 'Bu kayıt listede yok; silinmiş olabilir.', s: 'Tarama sonuçları sayfa yenilenince silinir. Yeniden tara.' }[tip] || ''] : bekle ? ['Yükleniyor', 'Kurulumlar alınıyor.'] : bilinmez ? ['Kurulum okunamadı', 'Güncel kurulum listesi alınamadı. Bağlantı gelince yeniden denenir.'] : ['Bu kurulum artık listede yok', `${ad ? `${ad} ${esc(tf || '')}: fiyat` : 'Fiyat'} bölgeden uzaklaşmış ya da kurulum geçersiz olmuş.${engelliId === id ? '' : ' Takibe aldıysan Takip ekranında durur.'}`];
    kok.innerHTML = `<main class="sayfa"><header class="bas geri">${geri}<h1 tabindex="-1">${bas}</h1></header><p class="metin" role="status">${acik}</p>${tip === 'k' && ad && !bekle ? satir(`${ad} coin analizi`, 'Bütün dilimler', `href="coin.html#${encodeURIComponent(ad)}"`) : ''}</main>`;
    return { ids: () => [], birak: () => { birakildi = true; }, guncelle: (tur) => { if ((tur === 'kurulum' && tip === 'k' && taze) || (tur === 'takip' && tip === 't' && bul(tip, id))) git(); } };
  }
  id = v.id; engelliId = v.engel ? id : null;                                                           // bildirimdeki anahtar değişmişse bulunan kurulumunki
  const t = tip === 't', W = () => kok.clientWidth || 390, GH = () => Math.max(296, Math.min(400, innerHeight - 562)) + (acikKat.size ? 76 : 0);
  const yuzR = (p, r) => `${imzali((p / v.giris - 1) * 100, 1, '%')} · ${R(r)}`, P = () => paylar(v), pk = (x) => (x ? `%${x} kapanır` : '');
  const seviyeler = () => { if (v.giris == null) return []; const p = P(); return [['Giriş', v.giris, '', '', ''], ['Stop', v.stop, 'eksi', yuzR(v.stop, -1), v.stopYeri && (t || v.stopYeri === 'tepe') ? stopAdi(v.stopYeri, v.yon) : ''], ...(v.erken ? [['Erken', v.erken, 'arti', yuzR(v.erken, v.erkenR), pk(p.erken)]] : []), ...(v.h2 !== v.h1 ? [['Hedef 1', v.h1, 'arti', yuzR(v.h1, v.rr1), pk(p.h1)], ['Hedef 2', v.h2, 'arti', yuzR(v.h2, v.rr2), pk(p.h2)]] : [['Hedef', v.h1, 'arti', yuzR(v.h1, v.rr1), pk(p.h1)]])]; };
  // ---- çizim katmanları: tarama sonucunda bütün sinyaller, kurulumda Fib kesişimi. Hesap mumlar değişince bir kez yapılır.
  let katlar = [], katMum = null, alt = null, altIstendi = false;
  /** Elliott çizimlerinin içi alt dilimde sayılır: bu kartın yapısı için bir kez çekilir, gelince sayımlar yenilenir. */
  const altIste = () => {
    if (tip !== 's' || altIstendi) return; const bas = Math.min(...katlar.filter((K) => K.grup === 'elliott' && K.kume && K.sayim.length).map((K) => K.bas)); if (!Number.isFinite(bas)) return;
    altIstendi = true; altCek(v.tf, bas, (d, n) => altMum(v.instId, d, n)).then((a) => { if (birakildi || !Object.keys(a).length) return; alt = a; katMum = null; katYenile(); });
  };
  /** Takipte girişten sonraki teyit burada sayılır; en çok 5 dakikada bir yenilenir. */
  let tDonus = null, tAt = 0;
  const donusu = () => (!t ? v.donus : !v.acik ? null : v.bekliyor ? guncelKurulum(v.ham)?.donus : donusCanli(tDonus, v.fiyat, true));
  const donusYaz = () => { const e = $('[data-dn]', g), h = donusBolum(donusu(), v); if (e && e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } };
  const d4Yaz = () => { const e = $('[data-d4]', g), h = d4Bolum(v); if (e && e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } };
  const donusIste = () => { if (!t || !v.acik || v.bekliyor || Date.now() - tAt < 300e3) return; tAt = Date.now(); takipDonusu(v.ham).then((x) => { if (birakildi) return; tDonus = x; donusYaz(); }).catch((e) => console.warn('Dönüş teyidi', e)); };
  const cizMum = () => (tip === 's' && !mum ? (v.ham.live ? [...v.ham.candles, v.ham.live] : v.ham.candles) : (v.mum || []).map((m) => ({ time: m[0], open: m[1], high: m[2], low: m[3], close: m[4] })));
  const kurulumu = () => (tip === 'k' ? v.ham : t ? D.kur.liste.find((x) => !v.ham.manual && x.coin === v.coin && x.tf === v.tf && x.yon === v.yon && Math.abs(x.giris / v.giris - 1) < 1e-3) : null);
  const kaynakSinyal = () => {
    if (tip === 's') return v.ham.signals;
    const k = kurulumu();
    return k?.pts?.length >= 4 ? [kurulumSinyali(k)] : [];
  };
  /** Kanal her açılışta güncel mumlardan bulunur, kayıtla saklanmaz. Kurulum kartının kısa mum dizisi yetmez: uzun dizi gelince çizilir. Biten işlemde yok. */
  let kanalMum = null;
  const kanalEkle = () => {
    const hazir = tip === 's' || !!mum; let K = null; katlar = katlar.filter((x) => x.grup !== 'kanal'); kanalMum = mum; if (hazir && !(t && !v.acik)) try { K = kanalKatmani({ mum: cizMum(), yon: v.yon, tf: v.tf, hane: v.hane, pts: kurulumu()?.pts || v.ham.pts }); } catch (e) { console.warn('Kanal', e); }
    // Asıl çizimin hemen yanında durur; kendi grubundadır, kurulumu oluşturanlardan sayılmaz
    if (K) katlar.splice(katlar.findIndex((x) => x.kume) + 1, 0, { ...K, kume: 'cizim' }); else if (hazir) acikKat.delete('kanal');
  };
  const katHesap = () => {
    // Sinyalin mum sırası taramadaki mumlara göredir; tarama sonucunda hep o mumlardan çevrilir.
    if (tip === 's' ? katMum : katMum === v.mum) { if (!d4Katmani(v).length && katlar.some((x) => x.id === 'd4')) { katlar = katlar.filter((x) => x.id !== 'd4'); acikKat.delete('d4'); } if (kanalMum !== mum) kanalEkle(); return; }
    const m = tip === 's' ? (v.ham.live ? [...v.ham.candles, v.ham.live] : v.ham.candles) : cizMum(); katMum = tip === 's' ? m : v.mum;
    if (t && v.ham.cizim?.length) { katlar = v.ham.cizim.map((K) => ({ ...K, kume: true })); katlar.push(...d4Katmani(v)); kanalEkle(); return; }
    const once = new Set(tip === 's' ? v.ham.best.signals.map((s) => s.id) : []);
    katlar = katmanlarOf(kaynakSinyal(), { mum: m, atr: v.atr, hane: v.hane, plan: [v.giris, v.stop, v.h1, v.h2], alt, tf: v.tf }).map((K) => ({ ...K, kume: tip !== 's' || once.has(K.id) })).concat(icKatmanlari(v), d4Katmani(v)); kanalEkle(); altIste();
  };
  const acikler = () => katlar.filter((K) => acikKat.has(K.id));
  const cizG = () => { katHesap(); return grafik(v, { w: W(), h: GH(), n: 66, kat: acikler(), rsi: rsiHesap() }); };
  // RSI paneli: kurulumda kendi noktalarıyla, ötekilerde son iki dip ya da tepeyle. Mumlar değişince bir kez hesaplanır.
  let rsiV = null, rsiMum = null;
  const rsiHesap = () => { if (rsiMum !== v.mum) { rsiMum = v.mum; try { rsiV = rsiGorunumu(v, tip === 'k' || v.ham.pts ? v.ham : null, tip === 's' ? v.ham : null); } catch (e) { console.warn('RSI', e); rsiV = null; } } return rsiV; };
  const cip = (K) => `<button type="button" data-kat="${esc(K.id)}" aria-pressed="${acikKat.has(K.id)}" style="--kr:${K.renk}"><i></i>${esc(K.ad)}</button>`;
  const katSec = () => {
    katHesap(); if (!katlar.length) return '';
    const l = katlar.filter((K) => K.kume || acikKat.has(K.id)), ilk = l.filter((K, i) => i < 6 || acikKat.has(K.id));
    return `<div class="kbs"><p class="kucuk">${acikKat.size ? 'Nasıl çizildi?' : 'Nasıl çizildi? Dokun, grafikte görünsün.'}</p>${acikKat.size ? '<button type="button" data-kat-temiz>Temizle</button><button type="button" data-buyut>Büyüt</button>' : ''}</div><div class="kser">${ilk.map(cip).join('')}${katlar.length > ilk.length ? `<button type="button" data-kat-hepsi>Tümü, ${katlar.length}</button>` : ''}</div>${acikler().map((K) => `<div class="kacik" style="--kr:${K.renk}"><b><i></i>${esc(K.ad)}</b>${K.sinir ? `<p data-kyr>${kanalYeri(K, v.fiyat)}</p>` : ''}${K.metin.map((x) => `<p>${esc(x)}</p>`).join('')}${K.sayim.length ? `<ul>${K.sayim.map((x) => `<li><b>${esc(x.ad)}</b><span>${x.beklenen}'li olmalı: ${esc(x.metin)}</span><em class="${x.hal}">${halMetni(x.hal)}</em></li>`).join('')}</ul><p>${esc(K.sayimOzet)}</p>` : ''}</div>`).join('')}`;
  };
  const katYenile = () => { const e = $('.kat', g), kay = $('.kser', e)?.scrollLeft || 0; $('.gk', g).innerHTML = cizG(); rsiYaz(); d4Yaz(); e.innerHTML = katSec(); const s = $('.kser', e); if (s) s.scrollLeft = kay; };
  const rsiYaz = () => { const e = $('.rsm', g); if (e) e.textContent = rsiMetin(); };
  /** Bölgeye gelmemiş kurulumda RSI işareti geçicidir; geldi mi kararı Hoca kontrolündeki maddeyle aynı yerden okunur. */
  const rsiMetin = () => (rsiV?.metin ? `${rsiV.metin}${tip === 'k' && v.hoca?.madde.some((x) => x.id === 'rsi' && x.simdilik) ? RSI_ERKEN : ''}` : '');
  const kanalYerYaz = () => { const e = $('[data-kyr]', g), m = e && kanalYeri(katlar.find((K) => K.grup === 'kanal'), v.fiyat); if (m && e.textContent !== m) e.textContent = m; };
  const katDegis = (id) => { acikKat[acikKat.has(id) ? 'delete' : 'add'](id); };
  const ozetSag = () => (t ? (v.bekliyor && Number.isFinite(v.fiyat) ? `${konum(v)}<small>${esc(v.durum)}</small>` : `<b class="${v.bekliyor ? '' : renk(v.R)}">${R(v.R)}</b><small>${esc(v.durum)}</small>`)
    : `${v.giris == null ? `Puan ${v.puan} / 100` : konum(v)}<small>${eskiMi(v.fiyatAt, Date.now(), 120e3) ? 'son fiyat ' : ''}${zaman(v.fiyatAt)}</small>`);
  const fibNot = () => v.not || v.fib?.note || '';
  const dayanak = () => { const f = v.fib; if (!f || v.tur || !Number.isFinite(f.invalidation)) return ''; const y = v.yon === 'long' ? 'altı' : 'üstü';
    const gecersiz = `<p class="metin alt0">Geçersiz ${sayi(f.invalidation, v.hane)}: itkinin başladığı yer. Oraya varan fiyat itkiyi bütünüyle geri almış olur ve kurulumun dayanağı kalmaz; stop bundan önce gelir.</p>`;
    if (v.stopYeri === 'tepe') return `<p class="metin alt0">Stop ${sayi(v.stop, v.hane)}: itkinin başladığı ${v.yon === 'long' ? 'son dibin 0,1 ATR üstü' : 'son tepenin 0,1 ATR altı'}. Oraya varan fiyat işlemi kapatır.</p><p class="metin alt0">Fi'nin stopu ${sayi(v.fiStop, v.hane)}: itkinin %88,6 geri çekilmesinin 0,2 ATR ${y}. Fiyat orayı görünce kart listeden düşer.</p>${gecersiz}`;
    return `<p class="metin alt0">Stop ${sayi(v.stop, v.hane)}: itkinin %88,6 geri çekilmesinin 0,2 ATR ${y}. Oraya varan fiyat bölgeyi geçip gitmiş sayılır ve işlem kapanır.</p>${f.invalidation !== f.stop ? gecersiz : ''}`; };
  const cikis = () => (!v.erken ? (v.h2 === v.h1 ? 'Çıkış: hedefte tamamı kapanır.' : 'Çıkış: hedef 1\'de yarısı kapanır ve stop girişe çekilir, kalan hedef 2\'ye gider.') : `Çıkış: erken hedefte ${yuzde(v.pay * 100, 0)} kapanır ve stop girişe çekilir${v.uc ? `; hedef 1'de ${yuzde(v.uc * 100, 0)} daha kapanır, stop erken hedefe çekilir` : ''}; kalan hedef ${v.h2 !== v.h1 ? '2\'ye' : 'e'} gider.`);
  const klBolum = () => {
    if (t) { const l = v.ham.checklist?.items?.map((x) => ({ ...CHECKS.find((c) => c.id === x.id), ok: x.ok })).filter((x) => x.label); return l?.length ? bolum('Kontrol listesi', `${l.filter((x) => x.ok === true).length} / ${l.length}`, `<p class="metin alt0">Takibe alındığı andaki hâli.</p>${maddeler(l, v)}`, 'kl') : ''; }
    if (!kl) return '<div class="sat durgun">Kontrol listesi<span>hesaplanıyor</span></div>';
    if (kl.error) return `<div class="sat durgun"><span>Kontrol listesi yok<small>${esc(hataMetni(kl.error))}</small></span></div>`;
    return bolum('Kontrol listesi', `${kl.n} / ${kl.of}`, `<p class="metin alt0">12 aylık ölçümde madde sayısı iyi ile kötüyü ayırt etmedi.${kl.known < kl.of ? ` ${kl.of - kl.known} madde verisiz.` : ''}</p>${maddeler(kl.items, v)}`, 'kl');
  };
  /** Girmeden bilinmesi gerekenler: ilk değme eskidi, stop dar. Takip kaydında yazılmaz, karar verilmiştir. */
  const dikkat = () => { const l = t ? (v.acik && v.ham.igne ? [igneMetni({ hane: v.hane, tur: v.ham.tur, igne: v.ham.igne })] : []) : uyarilar(v, tip === 'k' ? coindeki(v) : []), n = tip === 'k' && v.tur === 'd4' ? ayniYonD4(v) : 0; if (n > 3) l.push({ uzun: `Şu an aynı yönde ${n} tane 4. dalga kartı var; hepsini almak tek büyük bahistir.` }); return l.length ? `<ul class="dikkat" aria-label="Dikkat">${l.map((x) => `<li>${esc(x.uzun)}</li>`).join('')}</ul>` : ''; };
  /** Aynı dört noktanın öteki okumaları (tek kartta birleşti) ve aynı coinin öteki kartları. */
  const ayniCoin = () => { if (tip !== 'k') return '';
    const f = (p) => sayi(p, v.hane), denk = (k) => { const h = k.yon !== v.yon && [[v.h1, 1], [v.h2, 2]].find(([p]) => Math.abs(p / k.giris - 1) < 0.004); return h ? `, bu kartın hedef ${h[1]}'${h[1] === 1 ? 'i' : 'si'}yle aynı yer` : ''; }, es = (v.es || []).map((e) => `<div class="sat durgun sar"><span>${e.tur && !v.tur ? `Aynı noktalar ${{ x: "X'ten giriş", d4: '4. dalga' }[e.tur] || 'üçgen'} de sayılabilir${e.tf !== v.tf ? ` (${e.tf})` : ''}` : `Aynı yapı ${e.tf} grafiğinde de var`}<small>Ayrı işlem değil, bu kartın sayıları geçerli. Öteki okumada giriş ${f(e.giris)}, ${v.stopYeri === 'tepe' && !e.tur ? "Fi'nin stopu" : 'stop'} ${f(e.stop)}${eskidi(e) ? `, ilk değme ${zaman(e.degme.t)}` : ''}</small></span></div>`).join('');
    return es + coindeki(v).filter((k) => !v.ic?.some((x) => x.key === k.id)).map((k) => satir(`${k.tf}'de ${otekiAd(v, k)} da var`, `${k.yon === v.yon ? `Aynı yön${!v.tur !== !k.tur ? ', başka sayım' : ''}: ikisine birden girmek riski ikiye katlar` : 'Ters yön'} · Giriş ${f(k.giris)}${denk(k)}`, `href="#ayrinti/k/${encodeURIComponent(k.id)}"`)).join(''); };
  /** Aynı coin ve dilimde öteki ekranda ters yönlü sonuç varsa söylenir. */
  const tersSonuc = () => {
    const ters = v.yon === 'long' ? 'short' : 'long', ad = ters === 'long' ? 'Long' : 'Short', r = tip !== 's' && D.tara.satirlar.find((x) => x.coin === v.coin && x.tf === v.tf && x.best && x.direction === ters), k = tip === 's' && D.kur.liste.find((x) => x.coin === v.coin && x.tf === v.tf && x.yon === ters);
    return r ? satir(`Tara'da ${ad} sonuç da var`, 'Aynı coin, aynı dilim, ters yön', `href="#ayrinti/s/${encodeURIComponent(`${v.coin}|${v.tf}`)}"`) : k ? satir(`Kurulumlarda ${ad} da var`, 'Aynı coin, aynı dilim, ters yön', `href="#ayrinti/k/${encodeURIComponent(k.key)}"`) : '';
  };
  /** Takip kaydında giriş beklenirken güncel kurulumun okuması, sonra eklendiği andaki okuma. */
  const guncel = () => (t ? guncelKurulum(v.ham)?.hoca : null), hocaSimdi = () => (t ? guncel() || v.ham.hoca : v.hoca), cGecti = () => { const h = hocaSimdi(); return !!h && (h.asti != null || sinirGecti(v, h.sinir)); }, okumaAni = () => (!t ? '' : guncel() ? 'Girene kadar güncellenir. ' : 'Takibe alındığı andaki hâli. ');
  /** Süre kuralı: sayaç, büyük itki, bildirim ve uzayan bekleme. */
  const sureB = () => { const o = v.sure, w = v.ham, bek = o && !o.doldu && !o.asim, uz = t && w.sure && w.status === 'waiting' && w.expireHours > beklemeSaati(v.tf) ? `Giriş beklemesi bu kayıtta uzatıldı, son an ${zaman(w.sentAt + w.expireHours * 3600e3)}. ` : '';
    const al = bek && D.sunucu && !v.engel && (t || (v.yer !== 'stop' && !takipte(v))), hangi = o?.buyuk && !o.buyuk.doldu ? ` (${zaman(o.dolma)}, büyük itkiye göre değil)` : '';
    if (!o && ['x', 'e'].includes(v.ham?.tur) && (tip === 'k' || v.acik)) return '<p class="kucuk">Süre kuralı X\'ten girişte ve üçgende aranmaz.</p>';
    return sureBlok(v, { uzun: true, not: `${uz}${!al ? '' : D.bildirim === 'acik' ? `${t ? 'Süre' : 'Takibe alırsan süre'} dolunca bildirim gelir${hangi}.` : D.bildirim ? 'Bildirim kapalı, süre dolunca haber gelmez. <a class="ba" href="#bildirim">Bildirimi aç</a>' : ''}` }); };
  const govde = () => {
    const w = v.ham, r = tip === 's' ? w : null, m = r?.mtf, tr = r?.trend, diger = r ? r.clusters.slice(1).filter((c) => c.score >= D.ayar.minScore).sort((a, b) => b.score - a.score).slice(0, 3) : [];
    const olculer = t ? [['Eklendi', zaman(w.addedAt)], ['Girildi', w.activeAt && zaman(w.activeAt)], ['Erken hedef', w.earlyAt && zaman(w.earlyAt)], ['Hedef 1', w.tp1At && zaman(w.tp1At)], ['Kapandı', w.closedAt && zaman(w.closedAt)], ['Eklenince fiyat', w.priceAtAdd && sayi(w.priceAtAdd, v.hane)], ['Etiket', w.label && esc(w.label)], ['Güncellendi', zaman(w.updatedAt)]]
      : [['ATR', sayi(v.atr, v.hane)], ['Puan', tip === 's' && v.puan != null ? `${v.puan} / 100` : null], ['Dolma şansı', v.dolma != null && v.dolma < 1 ? `yaklaşık ${yuzde(v.dolma * 100, 0)}` : null], ['Uyumlu dilimler', m ? (m.direction === r.direction ? `${m.tfs.join(', ')} · ${m.score}` : 'çelişkili') : null], ['BTC\'ye göre', tr?.rsBtc != null ? `${imzali(tr.rsBtc, 1, '%')} · ${tr.rsSide > 0 ? 'güçlü' : 'zayıf'}` : null]];
    return `<div class="ozet"><div class="fiyat" data-f>${sayi(v.fiyat, v.hane)}</div><p data-oz>${ozetSag()}</p></div><div class="gk">${cizG()}</div><div data-sr>${sureB()}</div><p class="kucuk rsm">${esc(rsiMetin())}</p>${dikkat()}<div class="kat">${katSec()}</div>
    ${v.giris == null ? `<section class="cam"><p class="planyok"><b>Plan kurulamadı</b><small>${esc(v.planYok || '')}</small></p></section>` : `<section class="cam"><ul class="sev">${seviyeler().map(([a, p, c, r1, pay]) => `<li><button type="button" data-kopya="${p.toFixed(v.hane)}" aria-label="${a} ${sayi(p, v.hane)}, kopyala"><small>${a}</small><b class="${c}">${sayi(p, v.hane)}</b><small class="r">${r1}${pay ? `<span>${pay}</span>` : ''}</small>${S.kopya}</button></li>`).join('')}</ul>${tip === 'k' ? stopBlok(v, takipte(v)) : ''}${(t && !v.acik) || v.engel ? '' : `<div data-risk>${riskBlok(v, D.ayar, sozlesmeOf(v.coin))}</div>`}${tip === 'k' ? stopNot(v) : ''}
    ${t ? `<input class="not" data-not aria-label="Not" autocomplete="off" placeholder="Not (ör. Bybit'te açtım, 0,5 risk)" value="${esc(w.note || '')}"><button type="button" class="dugme" data-cikar>${v.acik ? 'Takipten çıkar' : 'Kaydı sil'}</button>` : `<div class="alt">${takipDugmesi(v)}</div><div class="nd">${nedenHtml(v)}</div>`}</section>`}
    ${t ? '' : `<p class="metin uyari">${v.tur ? `Bakılacak yer, sinyal değil. ${OLCUM[v.tur]}` : v.fib ? 'Bakılacak yer, sinyal değil. Bu kural geçmiş ölçümde kazandırmadı.' : 'Bakılacak yer, sinyal değil.'}</p>`}
    <div data-dn>${donusBolum(donusu(), v)}</div><div data-d4>${d4Bolum(v)}</div>${t && !v.acik ? '' : flatBolum(hocaSimdi(), v, okumaAni())}${icBolum(v)}${ayniCoin()}${tersSonuc()}<div class="bolumler">${hocaBolum(hocaSimdi(), okumaAni(), v.tur || { "X'ten giriş": 'x', "Üçgenin E'si": 'e', '4. dalga': 'd4' }[v.ham.hoca?.yapi])}${fibNot() ? bolum('Bölge neden burada?', '', `<p class="metin">${esc(cevir(fibNot()))}</p>${dayanak()}`, 'not') : ''}${(v.giris != null && !v.engel) || t ? klBolum() : ''}
    ${bolum(t ? 'Kayıt' : 'Ölçüler', '', `${olcu(olculer)}${v.giris == null || v.engel ? '' : `<p class="metin alt0">${cikis()}</p>`}`, 'olcu')}
    ${t ? ((w.signals || []).length ? bolum('Sinyaller', `${w.signals.length}`, `<p class="metin">${esc(w.signals.join(' · '))}</p>`, 'sin') : '') : r ? bolum('Sinyaller', `${r.best.signals.length}`, `<ul class="snl">${r.best.signals.map((s) => sinyal(s, v, r.candles, s === v.fib)).join('')}</ul>${r.signals.length > r.best.signals.length ? bolum('Kümenin dışındakiler', `${r.signals.length - r.best.signals.length}`, `<ul class="snl">${r.signals.filter((s) => !r.best.signals.includes(s)).map((s) => sinyal(s, v, r.candles)).join('')}</ul>`, 'sin2') : ''}`, 'sin') : bolum('Sinyal', '1', `<ul class="snl">${sinyal({ ...w.sig, entry: v.giris, stop: v.stop, target: v.h1 }, v, null, 1)}</ul>`, 'sin')}
    ${diger.length ? bolum('Diğer kümeler', `${diger.length}`, `<ul class="snl">${diger.map((c) => `<li class="sny"><p>${yon(c.direction)}<small>puan ${c.score}</small></p><small>${sayi(c.zone[0], v.hane)} – ${sayi(c.zone[1], v.hane)}</small><p>${c.signals.map((s) => esc(s.name)).join(' · ')}</p></li>`).join('')}</ul>`, 'kume') : ''}
    ${satir(`${esc(v.coin)} coin analizi`, '', `href="coin.html#${encodeURIComponent(v.coin)}"`)}</div>
    ${t ? '<p class="metin">Kâğıt üstünde izleme; emir göndermez.</p>' : ''}`;
  };
  kok.innerHTML = `<main class="sayfa ayr"><header class="bas geri">${geri}<h1 tabindex="-1" class="${adBoy(adKisa(v.coin))}">${esc(adKisa(v.coin))}<span>${v.tf}</span></h1>${yon(v.yon)}<button type="button" class="sim" data-menu aria-label="Grafik seçenekleri ve paylaş">${S.nokta}</button></header><div data-govde></div></main>`;
  const g = $('[data-govde]'), main = kok.firstChild;
  const ciz = () => { const y = scrollY; g.innerHTML = govde(); for (const d of $$('details[data-d]', g)) if (acikD.has(d.dataset.d)) d.open = true; if (y) scrollTo(0, y); donusIste(); };
  const al = (tur) => {
    const y = bul(tip, id); if (!y) { if (tur === 'takip' || tur === 'kurulum') git(); return; }
    const once = v, c0 = cGecti(); if (y.id !== v.id) { git(); return; } v = y; if (mum) v.mum = mum; if (!t && once.stop !== v.stop) { kl = null; klAl(); }
    if (tur === 'fiyat' && ((once.yer === v.yer && c0 === cGecti()) || $('[data-al]:disabled', g))) { $('[data-f]', g).textContent = sayi(v.fiyat, v.hane); $('[data-oz]', g).innerHTML = ozetSag(); $('.gk', g).innerHTML = cizG(); $('[data-sr]', g).innerHTML = sureB(); kanalYerYaz(); donusYaz(); d4Yaz(); donusIste(); const a = $('.alt', g), h = v.giris != null && !t && takipDugmesi(v); if (a && h && !a.querySelector('[data-al]:disabled') && once.yer !== v.yer) { a.innerHTML = h; $('.nd', g).innerHTML = nedenHtml(v); } return; }
    if (document.activeElement?.matches('.not')) return;             // not yazılırken yeniden çizme
    ciz();
  };
  g.addEventListener('toggle', (e) => { const d = e.target.dataset?.d; if (d) acikD[e.target.open ? 'add' : 'delete'](d); }, true);
  main.addEventListener('change', (e) => { if (e.target.matches('[data-not]')) { notYaz(id, e.target.value); haber('Not kaydedildi'); } });
  main.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-not]')) e.target.blur(); });
  main.addEventListener('click', async (e) => {
    const c = (s) => e.target.closest(s), b = c('[data-al]');
    if (b) { const r = await takibeAlDokun(b, () => (tip === 'k' ? kurulumuTakibeAl(id) : takibeAl(v.ham, saklanacak(katlar.filter((K) => K.kume)).map(({ kume, ...K }) => K)))); if (!r?.error && !birakildi) ciz(); }
    else if (c('[data-kat]')) { const x = c('[data-kat]').dataset.kat; katDegis(x); katYenile(); $$('[data-kat]', g).find((y) => y.dataset.kat === x)?.focus({ preventScroll: true }); }
    else if (c('[data-kat-temiz]')) { acikKat.clear(); katYenile(); }
    else if (c('[data-kat-hepsi]')) katListe();
    else if (c('[data-buyut]')) gelismis(true);
    else if (c('[data-stopyeri]')) { const y = c('[data-stopyeri]').dataset.stopyeri; if ((v.stopYeri || 'fi') === y) return; ayarla({ stopYeri: y }); al('kurulum'); if (birakildi) return; $(`[data-stopyeri="${y}"]`, g)?.focus({ preventScroll: true }); }
    else if (c('[data-risk-ac]')) riskAc(v.yon, () => { if (!birakildi) $('[data-risk]', g).innerHTML = riskBlok(v, D.ayar, sozlesmeOf(v.coin)); });
    else if (c('[data-menu]')) menu();
    else if (c('[data-cikar]') && await onayla(v.acik ? 'Takipten çıkarılsın mı?' : 'Kayıt silinsin mi?', `${v.coin} ${v.tf} bütün cihazlarından silinir. Geri alınamaz.`, v.acik ? 'Çıkar' : 'Sil')) { birakildi = true; takiptenCikar(id); haber(`${v.coin} listeden çıkarıldı`); location.hash = 'takip'; }
  });

  const paylas = () => kartSayfasi(v, { kat: acikler().length ? acikler() : anaKat(), adKat: cizKat(), rsi: rsiHesap(), uyari: [...(stopEki(v) ? [`Stop ${v.yon === 'short' ? 'son tepeye' : 'son dibe'} göre`] : []), ...(acikler().some((K) => K.grup === 'kanal') ? ['Kanal yalnız çizim, giriş sebebi değil'] : []), ...(tip === 'k' ? [...(v.engel ? [`${engelMetni(v.engel)}, takibe alınmaz`] : []), ...uyarilar(v, coindeki(v)).map((x) => x.kisa), ...(v.hoca?.madde.some((x) => x.id === 'rsi' && x.simdilik) ? ['RSI uyumu şimdilik'] : [])] : tip === 's' ? uyarilar(v).map((x) => x.kisa) : [])], hoca: hocaSimdi(), seviyeler: seviyeler() });
  function menu() {
    yaprakAc(`${v.coin} ${v.tf}`, `${satir('Gelişmiş grafik', 'Yakınlaştırma, yapı, yol engelleri', 'data-is="gelismis"')}${satir('Kart olarak paylaş', '', 'data-is="paylas"')}${satir('OpenMarket\'te aç', 'Coin ve dilim hazır gelir', `href="${esc(omAdres(v.coin, v.tf, D.borsa))}" target="_blank" rel="noopener"`)}${cizdirilir() ? satir('OpenMarket\'e çizdir', 'Claude senin grafiğine çizer', 'data-is="cizdir"') : ''}`, {
      kur: (k) => { k.addEventListener('click', (e) => { const is = e.target.closest('[data-is]')?.dataset.is; if (is === 'paylas') paylas(); else if (is === 'gelismis') gelismis(); else if (is === 'cizdir') cizdir(); }); },
    });
  }
  // ---- OpenMarket'e çizdir: metni kişi kendi Claude'una gönderir, Claude onun OpenMarket hesabında çizer.
  const anaKat = () => katlar.filter((K) => K.kume === true).slice(0, 1);
  /** Çizdirilecekler: yalnız kanal ya da iç kurulum açıksa kurulumun kendi çizimi de eklenir. */
  const cizKat = () => { katHesap(); const l = acikler(); return l.some((K) => K.kume !== 'cizim') ? l : [...anaKat(), ...l]; };
  function cizdirilir() { return v.yer !== 'bozuk' && !!cizMetni(v, cizKat(), D.borsa); }
  function cizdir() {
    const metin = cizMetni(v, cizKat(), D.borsa), ad = cizilen(v, cizKat()).map((K) => esc(K.ad)).join(', ');
    yaprakAc('OpenMarket\'e çizdir', `<p class="metin">Claude bu kartı senin OpenMarket grafiğine çizer: ${[ad, v.giris != null && `giriş, stop ve hedef${v.h2 !== v.h1 || v.erken ? 'ler' : ''}`].filter(Boolean).join('; ')}. Metin hazır gelir, göndermek sende.</p><div class="ikili" style="padding:8px 20px 4px"><button type="button" class="dugme" data-metin aria-live="polite">Metni kopyala</button><a class="dugme bir" href="${esc(claudeAdres(metin))}" target="_blank" rel="noopener">Claude'da aç</a></div>
      ${bolum('İlk kez mi kullanıyorsun?', 'Bağlama', `<p class="metin alt0">Bir kez yapılır, en kolayı bilgisayarda. Herkes kendi Claude ve OpenMarket hesabını bağlar.</p><ol class="metin adim"><li>claude.ai'de Customize, sonra Connectors bölümünü aç.</li><li>Artıya bas, "Add custom connector" seç ve şu adresi yapıştır: <b>${BAGLANTI}</b></li><li>OpenMarket hesabınla gir ve "Read and control charts" iznini seç.</li><li>Sohbette artı, Connectors altında OpenMarket açık olsun.</li></ol>${satir('Adresi kopyala', '', 'data-adres')}`, 'om')}`, {
      kur: (k) => k.addEventListener('click', async (e) => {               // sonuç düğmenin üstünde: haber şeridi açık sayfanın altında kalır
        const m = e.target.closest('[data-metin]'), b = m || e.target.closest('[data-adres]'); if (!b) return;
        const y = b.querySelector('span') || b, once = b.dataset.ad ||= y.textContent; let s = 'Kopyalandı';
        try { await navigator.clipboard.writeText(m ? metin : BAGLANTI); } catch { s = 'Kopyalanamadı'; }
        y.textContent = s; clearTimeout(b.hz); b.hz = setTimeout(() => { y.textContent = once; }, 2000);
      }),
    });
  }
  const katAnahtar = () => [[true, tip === 's' ? 'Bu kurulumu oluşturanlar' : 'Çizimler'], ['cizim', 'Yalnız çizim'], [false, 'Bu coinde bulunan ötekiler']].map(([kume, ad]) => { const l = katlar.filter((K) => K.kume === kume); return l.length ? `<p class="grup">${ad}</p>${l.map((K) => anahtar(esc(K.ad), '', `data-s="${esc(K.id)}"`, acikKat.has(K.id))).join('')}` : ''; }).join('');
  function katListe() { yaprakAc('Çizimler', `<p class="metin">Az sayıda açık tut; hepsi birden açılınca grafik okunmaz.</p>${katAnahtar()}`, { kur: (k) => k.addEventListener('change', (e) => { if (e.target.dataset.s) { katDegis(e.target.dataset.s); katYenile(); } }) }); }
  const planCizgi = () => (v.giris == null ? [] : [{ id: 'plan', name: 'Plan', draw: [['Giriş', v.giris, '#a78bfa', 'solid'], ['Stop', v.stop, '#ff8291', 'dashed'], [v.h2 !== v.h1 ? 'Hedef 1' : 'Hedef', v.h1, '#3ddc97', 'dashed'], ...(v.h2 !== v.h1 ? [['Hedef 2', v.h2, '#3ddc97', 'dashed']] : [])].map(([label, price, color, style]) => ({ kind: 'hline', price, color, label, style })) }]);
  /** Bugünkü lightweight-charts grafiği ve katmanları. */
  async function gelismis(sade = false) {
    // Büyüt: yalnız açık çizimler. Senaryo ve engeller kapalı başlar; kayıtlı ayar değişmez.
    const s = sade ? { ...D.ayar, showStructure: false, showScenario: false, showPath: false } : D.ayar, ek = { ...s };
    yaprakAc(`${v.coin} ${v.tf} grafiği`, `<div class="lw"><p class="metin">Grafik yükleniyor</p></div>${anahtar('Yapı', 'Tepe dip etiketleri, BOS', 'data-k="showStructure"', s.showStructure)}${t ? '' : `${anahtar('Senaryo okları', 'Ana ve alternatif yol; tahmin değil', 'data-k="showScenario"', s.showScenario !== false)}${anahtar('Yol engelleri', 'Ters FVG, OB ve likidite', 'data-k="showPath"', s.showPath !== false)}`}<div class="sgn"></div>`, { sinif: 'genis', kapan: () => { destroyChart(); if (!birakildi && $('.kat', g)) katYenile(); }, kur: (k) => bagla(k) });
    async function bagla(k) {
      const el = $('.lw', k); let r;
      try { await kutuphane(); r = t ? await takipSatiri() : tip === 'k' ? await kurulumSatiri(v.ham) : v.ham; } catch (e) { el.innerHTML = `<p class="metin">Grafik açılamadı. ${esc(hataMetni(e.message))}</p>`; return; }
      const cizL = () => { if (!el.isConnected) return; el.innerHTML = ''; drawRow(el, r.candles, r.live, katmanlar([...(t ? r.sigs : planCizgi()), ...acikler().map((K) => talimat(K, r.live ? [...r.candles, r.live] : r.candles))], r, ek), t ? (r.live || r.candles.at(-1)).close : r.price); };
      const dugmeler = () => { $('.sgn', k).innerHTML = katlar.length ? katAnahtar() : ''; };
      if (!el.isConnected) return;
      dugmeler(); cizL();
      k.addEventListener('change', (e) => { const d = e.target.dataset; if (d.k) { ek[d.k] = e.target.checked; if (!sade) ayarla({ [d.k]: e.target.checked }); } else if (d.s) katDegis(d.s); cizL(); });
    }
  }
  async function takipSatiri() {
    const w = v.ham, m = await ayrintiMumu(v), all = m.live ? [...m.candles, m.live] : m.candles, A = '#3ddc97', K = '#ff8291', M = '#a78bfa';
    const c = (p, renk1, label, style) => ({ kind: 'hline', price: p, color: renk1, label, style }), isaret = (ts, text, color, alt) => { const i = all.findLastIndex((x) => x.time <= ts); return ts && i >= 0 ? [{ kind: 'marker', i, price: all[i].close, position: alt ? 'belowBar' : 'aboveBar', shape: alt ? 'arrowUp' : 'arrowDown', color, text }] : []; };
    return { coin: w.coin, tf: w.tf, candles: m.candles, live: m.live, sigs: [{ id: 'watch', name: 'Takip', type: 'watch', group: 'smc', direction: w.direction, strength: 1, draw: [c(w.entry, M, 'Giriş', 'solid'), c(w.stop, K, 'Stop', 'dashed'), ...(v.erken ? [c(v.erken, A, 'Erken', 'dotted')] : []), c(w.tp1, A, 'Hedef 1', 'dashed'), ...(w.tp2 !== w.tp1 ? [c(w.tp2, A, 'Hedef 2', 'dashed')] : []),
      ...isaret(w.addedAt, 'eklendi', M), ...isaret(w.activeAt, 'giriş', M, w.d === 1), ...isaret(w.earlyAt, 'erken', A), ...isaret(w.tp1At, 'hedef 1', A), ...isaret(w.closedAt, v.durum, (v.R ?? 0) < 0 ? K : A)] }] };
  }

  ciz();
  const mumAl = () => ayrintiMumu(v).then((m) => { if (birakildi) return; mum = mumDizi(m, 1400); v.mum = mum; katYenile(); }).catch(() => { if (birakildi || v.mum) return; v.mumHata = true; $('.gk', g).innerHTML = cizG(); });
  mumAl(); const sz = setInterval(() => { if (document.visibilityState === 'visible' && (!t || v.acik)) mumAl(); }, 60e3);
  let klNo = 0;
  /** Kontrol listesi stopa bağlıdır: stop değişince (seçim ya da yeni tarama) yeniden hesaplanır, geç gelen eski sonuç yazılmaz. */
  function klAl() { if (t || v.giris == null) return; const no = ++klNo, r = tip === 's' ? v.ham : satirOf(v.ham); kontrolListesi(r).catch((e) => ({ error: e.message })).then((c) => { if (no !== klNo) return; kl = c; if (tip === 's') kontrolYaz(r, c); if (!birakildi) ciz(); }); }
  klAl();
  const boy = () => { $('.gk', g).innerHTML = cizG(); }; addEventListener('resize', boy);
  return { ids: () => (t && !v.acik ? [] : [v.instId]), guncelle: (tur) => { if (tur === 'bildirim') { const e = $('[data-sr]', g); if (e) e.innerHTML = sureB(); return; } if (!birakildi && ['fiyat', 'takip', 'hane', ...(tip === 'k' || v.bekliyor ? ['kurulum'] : [])].includes(tur)) al(tur); }, birak: () => { birakildi = true; clearInterval(sz); removeEventListener('resize', boy); } };
}
let kut = null;
const kutuphane = () => (window.LightweightCharts ? Promise.resolve() : (kut ||= new Promise((coz, at) => { const s = document.createElement('script'); s.src = 'lib/lightweight-charts.standalone.production.js'; s.onload = coz; s.onerror = () => { kut = null; at(new Error('dosya yüklenemedi')); }; document.head.append(s); })));
