// Takip: dolan kartlar (stopta boş, son hedefte dolu), kapananlar ve liste işlemleri.
import { D, gorunumW, isOpen, takipYenile, takipEsitle, kapananlariSil, elleEkle, elleOku, coinFiyati, gorunumK, iceAktar, esitHata } from './durum.js?v=1';
import { sayi, haneOf, R, yuzde, konum, stopUzak, renk, doluluk, zaman, adBoy, adKisa, kurulumHali, turAdi } from './bicim.js?v=1';
import { esc } from '../format.js';
import { sureBlok } from './sure.js?v=1';
import { stopEki } from './stopyeri.js?v=1';
import { nedenAlinamaz } from './acilis.js?v=1';
import { WATCH_TAGS, num } from '../../watch/watch.js?v=12';
import { mountCloudForm } from '../../sync/cloud-ui.js';
import { $, $$, S, yon, haber, satir, yaprakAc, yaprakKapat, onayla } from './ortak.js?v=1';

const adres = (k) => `#ayrinti/t/${encodeURIComponent(k.id)}`, kisa = (k) => esc(k.durum.replace(/ \(.*\)/, '')), etiket = (k) => (k.ham.label ? `<span>${esc(k.ham.label)}</span>` : '');
const tur = (k) => (turAdi(k) ? `<span class="tr">${turAdi(k)}</span>` : '');
/** Bekleyen kaydın sağ yanı: girişe uzaklık, giriş ve stop fiyatı; konum() ile aynı ölçüt. */
const bekleyen = (k) => [k.yer === 'bolgede' ? 'Bölgede' : k.yer === 'gecti' ? `Stopa ${yuzde(stopUzak(k))}` : konum(k), `${k.ham.status === 'waiting' ? '' : `${kisa(k)} · `}<span>giriş ${sayi(k.giris, k.hane)}${k.yer === 'gecti' ? ' geçildi' : ''}</span> <span>stop ${sayi(k.stop, k.hane)}${stopEki(k) && `, ${stopEki(k)}`}</span>`];
/** Çizgi adı çizginin yanında: girişin adı solda, hedefinki sağda; kenara ya da birbirine değecekse yer değiştirir. */
const cizgi = (x, ad, sol, ek = '') => `<i class="cen${ek}" style="left:${Math.min(x, 97).toFixed(1)}%">${ad ? `<em class="${sol ? 'sol' : ''}">${ad}</em>` : ''}</i>`;
export function dol(k) {
  const o = doluluk(k), y = (p) => doluluk(k, p) * 100, g = y(k.giris), h = y(k.h1), kay = o != null && !k.bekliyor, solG = g > 16, solH = h > 76, [b, alt] = k.bekliyor ? bekleyen(k) : [k.R == null ? '–' : R(k.R), kisa(k)];
  return `<a class="dol${k.sure ? ' sreli' : ''}" data-id="${esc(k.id)}" href="${adres(k)}" style="--uc:${(k.R ?? 0) < 0 ? '#ff5c70' : '#3ddc97'}">${kay ? `<i class="su" style="width:${(o * 100).toFixed(1)}%"></i>` : ''}${cizgi(g, 'giriş', solG)}${cizgi(h, solH && h - g < 22 ? '' : k.h2 === k.h1 ? 'hedef' : 'hedef 1', solH)}${k.erken ? cizgi(y(k.erken), '', 0, ' er') : ''}
  <span><b class="${adBoy(adKisa(k.coin))}">${esc(adKisa(k.coin))}</b><small>${k.tf} ${yon(k.yon)}${tur(k)}${etiket(k)}</small></span><span class="s${k.bekliyor ? ' gen' : ''}"><b class="${k.bekliyor ? 'bk' : renk(k.R)}">${b}</b><small>${alt}</small></span>${sureBlok(k)}</a>`;
}
const kapanan = (k) => `<a class="kapali" href="${adres(k)}"><span><b class="${adBoy(adKisa(k.coin))}">${esc(adKisa(k.coin))}</b><small>${k.tf} ${yon(k.yon)}${tur(k)}${etiket(k)}</small></span><span class="s"><b class="${renk(k.R)}">${k.R == null ? '–' : R(k.R)}</b><small>${kisa(k)}</small></span></a>`;
let kapAcik = false;

export function takip(git) {
  const bek = (w) => w.status === 'waiting', A = D.watch.filter(isOpen).sort((a, b) => bek(a) - bek(b)), K = D.watch.filter((w) => !isOpen(w)), kok = $('#uyg'), imza = () => D.watch.map((w) => w.id + isOpen(w) + bek(w)).join('~'), ilk = imza();
  const not = () => { if (esitHata()) return 'Fi sunucusuna yazılamadı, liste şimdilik yalnız bu cihazda.'; const t = Math.min(...A.map((w) => gorunumW(w).fiyatAt || Infinity)); return `Hedefe doğru dolar, stopa doğru boşalır${Number.isFinite(t) ? ` · ${zaman(t)}` : ''}`; };
  const bas = `<header class="bas"><h1 tabindex="-1">Takip<span>${A.length} açık</span></h1><button type="button" class="sim" data-ekle aria-label="Elle işlem ekle">${S.arti}</button><button type="button" class="sim" data-liste aria-label="Liste seçenekleri">${S.nokta}</button></header>`;
  // Boş listede yol: takibe alınabilecek kurulum varsa oraya, yoksa Tara ve elle eklemeye.
  const al = D.kur.liste.some((x) => !nedenAlinamaz(gorunumK(x))), bil = ['liste', 'bos'].includes(kurulumHali(D.kur));
  const bosAcik = al ? ['Bir kurulumda "Takibe al"a dokun ya da kendi işlemini ekle.', 'kurulum', 'Kurulumlara git'] : [`${bil ? 'Şu an takibe alınabilecek kurulum yok. ' : ''}Kendin tarayabilir ya da işlemini elle ekleyebilirsin.`, 'tara', 'Kendin tara'];
  kok.innerHTML = `<main class="sayfa">${bas}${!D.watch.length ? '<div class="bos ic"><h2>Takip listen boş</h2><p class="kucuk">' + bosAcik[0] + '</p><a class="dugme bir" href="#' + bosAcik[1] + '">' + bosAcik[2] + '</a><button type="button" class="dugme" data-ekle>Elle işlem ekle</button></div>'
    : `${A.length ? `<p class="aciklama" role="status">${not()}</p><p class="kucuk bilk" ${D.bildirim === 'kapali' ? '' : 'hidden'}>Bildirim kapalı, takipten haber gelmez. <a class="ba" href="#bildirim">Bildirimi aç</a></p><div class="dolan">${A.map(gorunumW).map(dol).join('')}</div>` : '<p class="metin">Açık işlem yok.</p>'}${K.length ? `<details data-kap ${kapAcik ? 'open' : ''}><summary class="sat">Kapananlar<span>${K.length} ${S.ileri}</span></summary>${K.map(gorunumW).map(kapanan).join('')}</details>` : ''}`}</main>`;
  kok.firstChild.addEventListener('click', (e) => { if (e.target.closest('[data-ekle]')) ekleAc(); else if (e.target.closest('[data-liste]')) listeAc(); });
  $('[data-kap]')?.addEventListener('toggle', (e) => { kapAcik = e.target.open; });
  return {
    ids: () => A.map((w) => w.instId),
    guncelle: (tur) => {
      if (tur === 'bildirim') { const e = $('.bilk'); if (e) e.hidden = D.bildirim !== 'kapali'; return; }
      if (tur === 'kurulum' && !D.watch.length) { git(); return; }
      if (!['takip', 'fiyat', 'hane', 'bulut'].includes(tur)) return;
      if (imza() !== ilk) { const y = scrollY; git(); scrollTo(0, y); return; }
      if (!A.length) return;
      const m = new Map(D.watch.map((w) => [w.id, w])); $('.aciklama').textContent = not();
      for (const e of $$('.dol')) { const h = dol(gorunumW(m.get(e.dataset.id))); if (e.outerHTML === h) continue; const o = document.activeElement === e, t = document.createElement('template'); t.innerHTML = h; const y = t.content.firstChild; e.replaceWith(y); if (o) y.focus({ preventScroll: true }); }
    },
  };
}

const sec = (ad, l, s) => `<select name="${ad}">${l.map((x) => `<option ${x === s ? 'selected' : ''}>${x}</option>`).join('')}</select>`, say = (ad, y, yer = '') => `<label>${y}<input name="${ad}" inputmode="decimal" autocomplete="off" placeholder="${yer}"></label>`;
export function ekleAc() {
  const simdi = new Date(Date.now() - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
  yaprakAc('Elle işlem ekle', `<form class="form" novalidate><label>Coin<input name="coin" placeholder="WLD" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"><small data-canli role="status"></small></label><label>Zaman dilimi${sec('tf', ['15m', '1H', '4H', '1D'], '1H')}</label>
    <div class="alan tam">Yön<div class="cips" role="group" aria-label="Yön"><button type="button" data-yon="long" aria-pressed="true">Long</button><button type="button" data-yon="short" aria-pressed="false">Short</button></div></div>
    ${say('entry', 'Giriş')}${say('stop', 'Stop')}${say('tp1', 'Hedef 1')}${say('tp2', 'Hedef 2', 'boşsa hedef 1')}
    <details class="tam"><summary class="sat" style="padding:8px 0">Ek alanlar<span>${S.ileri}</span></summary><div class="form" style="padding:14px 0 0">${say('early', 'Erken hedef', 'boş = yok')}<label>Etiket${sec('label', WATCH_TAGS, 'kendi')}</label><label class="tam">Kurulum zamanı<input name="sentAt" type="datetime-local" value="${simdi}"></label><label class="tam">Limit geçerlilik (saat)<input name="expireHours" inputmode="numeric" placeholder="boş = 4H'de 72, ötekilerde 24"></label><label class="tam">Not<input name="note" autocomplete="off" placeholder="ör. range dibi + likidite süpürme"></label></div></details>
    <p class="oku tam" role="status"></p><button class="dugme bir tam" data-gonder>Takibe ekle</button><p class="tam kucuk">Fiyat ${D.borsa} vadeli ile izlenir. Geçmiş tarihli kurulum o andan sonraki mumlarla değerlendirilir. Erken hedef doluysa orada %50 kapanır ve stop girişe çekilir.</p></form>`, {
    kur: (k) => {
      const f = $('form', k), yaz = $('.oku', f), canliY = $('[data-canli]', f), dug = $('[data-gonder]', f), AD = [['entry', 'Giriş'], ['stop', 'Stop'], ['early', 'Erken'], ['tp1', 'Hedef 1'], ['tp2', 'Hedef 2']];
      let yn = 'long', c = null, sor = 0, zam = 0, onay = false;     // c: son coin yanıtı; sor: yanıtın sırası (geç gelen eski yanıt yazılmaz)
      const bic = (x) => x.toLocaleString('tr-TR', { maximumFractionDigits: 8 }), veri = () => { const v = Object.fromEntries(new FormData(f)), t = Date.parse(v.sentAt); return { ...v, direction: yn, canli: c?.fiyat || null, sentAt: Number.isFinite(t) ? t : Date.now() }; };
      const goster = (m, hata) => { yaz.textContent = m; yaz.classList.toggle('hata', !!hata); };
      // Yazdıkça: çözülen sayılar; hepsi doluysa kuralın itirazı. Yer sabit, form kaymaz.
      const oku = () => {
        onay = false; dug.textContent = 'Takibe ekle'; const v = veri(), dolu = AD.filter(([a]) => v[a]?.trim());
        const ozet = dolu.map(([a, y]) => { const x = num(v[a], v.canli); return `${y} ${Number.isFinite(x) ? bic(x) : 'okunamadı'}`; }).join(' · ');
        const e = c?.yok ? `${c.coin}: ${D.borsa}'te yok` : ['coin', 'entry', 'stop', 'tp1'].every((a) => v[a]?.trim()) ? elleOku(v).error : '';
        goster(e || ozet, e);
      };
      const ara = async () => {
        clearTimeout(zam); const ad = f.coin.value.trim(), s = ++sor; if (!ad) { c = null; canliY.textContent = ''; canliY.className = ''; oku(); return; }
        canliY.className = ''; canliY.textContent = 'Fiyat alınıyor'; const y = await Promise.race([coinFiyati(ad), new Promise((r) => setTimeout(r, 5000, { coin: ad, fiyat: null }))]); if (s !== sor) return;
        c = y; canliY.className = y.fiyat ? '' : 'eksi'; canliY.textContent = y.fiyat ? `Canlı ${sayi(y.fiyat, haneOf(null, y.fiyat))}` : y.yok ? `${D.borsa}'te yok` : 'Fiyat okunamadı'; oku();
      };
      f.addEventListener('input', (e) => { if (e.target.name === 'coin') { c = null; sor++; canliY.textContent = ''; clearTimeout(zam); zam = setTimeout(ara, 500); } oku(); });
      f.addEventListener('click', (e) => { const b = e.target.closest('[data-yon]'); if (b) { yn = b.dataset.yon; for (const x of $$('[data-yon]', f)) x.setAttribute('aria-pressed', x === b); oku(); } });
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); if (dug.disabled) return;
        if (f.coin.value.trim() && !c) { dug.disabled = true; await ara(); dug.disabled = false; if (!f.isConnected) return; }
        if (c?.yok) { oku(); return; }
        const v = veri(), d = elleOku(v); if (d.error) { goster(d.error, 1); return; }
        if (!c?.fiyat && !onay) { oku(); onay = true; dug.textContent = 'Yine de ekle'; const bin = AD.map(([a]) => v[a]?.trim() || '').find((x) => /^[1-9]\d{0,2}\.\d{3}$/.test(x)); // 96.000: 96 mı, doksan altı bin mi?
          goster(`Canlı fiyat okunamadı, sayılar denetlenemedi. ${yaz.textContent}${bin ? `. "${bin}" ${bic(num(bin))} olarak okundu; binlikse noktasız yaz` : ''}`, 1); return; }
        const r = elleEkle(v); if (r.error) { goster(r.error, 1); return; }
        const W = gorunumW(r.w); yaprakKapat(); haber(`${r.w.coin} eklendi (${R(W.rr1)}${r.w.tp2 !== r.w.tp1 ? ` ve ${R(W.rr2)}` : ''})`); if (location.hash !== '#takip') location.hash = 'takip';
      });
    },
  });
}
export function listeAc() {
  const ks = D.watch.filter((w) => !isOpen(w)).length;
  yaprakAc('Takip listesi', `${satir('Bugün ne oldu', 'Bugünkü olaylar ve toplam R', 'data-bugun')}${satir('Şimdi güncelle', '', 'data-is="yenile"')}${satir('Kapananları sil', ks ? `${ks} kayıt` : 'Kapanan kayıt yok', `data-is="sil" ${ks ? '' : 'disabled'}`)}${satir('Dışa aktar', 'JSON dosyası', `data-is="disa" ${D.watch.length ? '' : 'disabled'}`)}<label class="sat"><span>İçe aktar<small>Aynı kayıtlar atlanır</small></span><span>${S.ileri}</span><input type="file" accept="application/json,.json" class="gizli"></label>${satir('Bulut kaydı', '', 'data-is="bulut"')}
    <p class="metin">Seviyeler takibe alındığı anda dondurulur. Bekleyen giriş 4H'de 72, öteki dilimlerde 24 saat geçerlidir; düzeltme süresi daha geç doluyorsa o kayıtta uzar. Sayfa açıkken 5 dakikada bir yenilenir.${D.esit ? `<br>${esc(D.esit)}` : ''}</p>`, {
    kur: (k) => {
      k.addEventListener('click', async (e) => {
        const is = e.target.closest('[data-is]')?.dataset.is;
        if (is === 'yenile') { yaprakKapat(); haber('Güncelleniyor'); const [r] = await Promise.all([takipYenile(true), takipEsitle()]); haber(r?.hata ? `${r.hata} grafik okunamadı, kalanlar güncel` : 'Liste güncel'); }
        else if (is === 'bulut') bulutAc();
        else if (is === 'disa') disaAktar();
        else if (is === 'sil' && await onayla('Kapananlar silinsin mi?', `${ks} kapanan kayıt bütün cihazlarından silinir. Geri alınamaz; istersen önce dışa aktar.`, 'Sil')) { kapananlariSil(); haber(`${ks} kayıt silindi`); }
      });
      $('input[type=file]', k).addEventListener('change', async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const n = iceAktar(await f.text()); yaprakKapat(); haber(n ? `${n} kayıt eklendi` : 'Yeni kayıt yok'); takipYenile(); } catch (err) { haber(`İçe aktarılamadı: ${err instanceof SyntaxError ? 'dosya okunamadı' : err.message}`); } e.target.value = ''; });
    },
  });
}
async function disaAktar() {
  const ad = `takip-listesi-${new Date().toISOString().slice(0, 10)}.json`, f = new File([JSON.stringify(D.watch, null, 1)], ad, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10e3); haber('Dosya kaydedildi');
}
let form = null;
export const bulutDurumu = (m) => form?.status(m);
export function bulutAc() { yaprakAc('Bulut kaydı', '<div class="bulut"></div>', { kapan: () => { form = null; }, kur: (k) => { form = mountCloudForm($('.bulut', k), () => takipEsitle()); $('details', k).open = true; if (D.esit) form.status(D.esit); } }); }
