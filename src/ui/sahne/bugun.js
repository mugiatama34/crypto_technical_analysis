// "Bugün ne oldu": takip listesindeki olaylar ve bugün bildirilen kurulumlar. Açılışta tek satır, dokununca liste.
import { D, gorunumW } from './durum.js?v=1';
import { bugunOf, R, renk, zaman } from './bicim.js?v=1';
import { esc } from '../format.js';
import { $, S, yon, yaprakAc, yaprakKapat } from './ortak.js?v=1';

const bugun = () => bugunOf(D.watch, gorunumW);
/** Bugün bildirilen kurulumlar (sunucu varsa): [{ key, coin, tf, yon, at }], yeni olan önce. */
const bildirilen = () => { const g = new Date(); g.setHours(0, 0, 0, 0); return (D.kur.bildirilen || []).filter((x) => x.at >= +g).map((x) => { const [coin, tf, yn] = x.key.split('|'); return { ...x, coin, tf, yon: yn }; }).sort((a, b) => b.at - a.at); };
const parca = (b) => [b.kapanan && `${b.kapanan} kapandı <b class="${renk(b.toplam)}">${R(b.toplam)}</b>`, b.acik && `${b.acik} açık <b class="${renk(b.acikR)}">${R(b.acikR)}</b>`, !b.kapanan && b.bekleyen && `${b.bekleyen} bekliyor`].filter(Boolean);
export function bugunSatir() {
  const b = bugun(), n = bildirilen().length, p = parca(b);
  if (!p.length && !b.olaylar.length && !n) return '';
  return `<button type="button" class="bugun" data-bugun><b>Bugün</b><span>${p.length ? p.join(' · ') : n ? `${n} kurulum bildirildi` : `${b.olaylar.length} olay`}</span>${S.ileri}</button>`;
}
export function bugunAc() {
  const b = bugun(), l = bildirilen(), olay = (t, adres, k, alt, sag = '') => `<a class="olay" href="${adres}"><time>${zaman(t)}</time><span><b>${esc(k.coin)}</b><small>${k.tf} ${yon(k.yon)}</small></span><span style="text-align:right">${alt}${sag}</span></a>`;
  yaprakAc('Bugün', `<div class="bgo">${b.kapanan ? `<b class="${renk(b.toplam)}">${R(b.toplam)}</b><p>Bugün kapanan ${b.kapanan} işlemin toplamı.</p>` : '<p>Bugün kapanan işlem yok.</p>'}<p>${b.acik ? `${b.acik} işlem açık, şu an toplam <b style="font-size:14px;letter-spacing:0" class="${renk(b.acikR)}">${R(b.acikR)}</b>.` : 'Açık işlem yok.'}${b.bekleyen ? ` ${b.bekleyen} kayıt girişi bekliyor.` : ''}</p></div>
    ${b.olaylar.length ? `<p class="grup">Takip listende</p>${b.olaylar.map((o) => olay(o.t, `#ayrinti/t/${encodeURIComponent(o.id)}`, o, esc(o.ad.replace(/ \(.*\)/, '')), o.R != null ? ` <b class="${renk(o.R)}">${R(o.R)}</b>` : '')).join('')}` : '<p class="metin">Takip listende bugün bir olay yok.</p>'}
    ${l.length ? `<details><summary class="sat">Bildirilen kurulumlar<span>${l.length} ${S.ileri}</span></summary>${l.map((k) => olay(k.at, `#ayrinti/k/${encodeURIComponent(k.key)}`, k, k.bolge ? 'Bölgeye girdi' : 'Yaklaştı')).join('')}</details>` : ''}`, {
    kur: (k) => k.addEventListener('click', (e) => { if (e.target.closest('.olay')) yaprakKapat(); }),
  });
}
/** Satırı yerinde günceller; belirir ya da kaybolursa true (yerleşim yeniden kurulmalı). */
export function bugunYenile() {
  const e = $('[data-bugun-yer]'); if (!e) return false; const h = bugunSatir(), vardi = !!e.firstElementChild;
  if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } return vardi !== !!h;
}
