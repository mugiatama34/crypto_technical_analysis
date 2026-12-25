// Dolar riski: işlem başına kaybetmeyi göze aldığın tutardan miktar, pozisyon ve kaldıraç sınırı. Yalnız hesap; emir göndermez.
import { D, ayarla } from './durum.js?v=1';
import { sayi, boyut, bolunur, komisyon, planR, dolar, yuzde, imzali } from './bicim.js?v=1';
import { esc } from '../format.js';
import { $, S, haber, yaprakAc, yaprakKapat } from './ortak.js?v=1';
import { num } from '../../watch/watch.js?v=12';

/** Yönün riski: short boşsa long ile aynı. */
export const riskOf = (ayar, yon) => (yon === 'short' && ayar.riskShort > 0 ? ayar.riskShort : ayar.riskLong > 0 ? ayar.riskLong : null);
export function riskBlok(v, ayar, m) {
  if (v.giris == null) return '';
  const risk = riskOf(ayar, v.yon);
  if (!risk) return `<button type="button" class="rsk ilk" data-risk-ac><span>Dolar riski<small>Miktarı hesaplamak için riskini yaz</small></span>${S.ileri}</button>`;
  const b = boyut(v, risk, m); if (!b) return '';
  const bas = `<button type="button" class="rsk" data-risk-ac><span>Risk ${dolar(risk)}</span><span>Değiştir</span></button>`;
  if (b.yetersiz) return `${bas}<p class="rnot">Bu riskle emir açılamaz. Bybit'in en küçük emri bu stopla en az ${dolar(Math.ceil(b.yetersiz * 100) / 100)} risk ister.</p>`;
  const kom = komisyon(b.tutar), bol = bolunur(v, b.adet, m), kr = bol ? planR(v) : null, ad = sayi(b.adet, m?.adim ? b.adetHane : Math.max(0, Math.min(6, 3 - Math.floor(Math.log10(b.adet)))));
  return `${bas}<div class="rk"><button type="button" data-kopya="${b.adet}" aria-label="Miktar ${ad} ${esc(v.coin)}, kopyala"><small>Miktar, ${esc(v.coin.length > 7 ? 'adet' : v.coin)}</small><b>${ad}</b></button><div><small>Pozisyon</small><b>${dolar(b.tutar)}</b></div><div><small>Kaldıraç sınırı</small><b>${b.kaldirac}x</b></div></div>
  <p class="rnot">Stopta <b class="eksi">${imzali(-b.zarar, 2)} $</b>${kr ? `, bütün hedefler görülürse <b class="arti">${imzali(b.zarar * kr, 2)} $</b>` : ''}. ${b.kaldirac}x bir öneri değil, üst sınır; o kaldıraçla ${dolar(b.teminat)} teminat gerekir. Komisyon hariç; gidiş dönüş yaklaşık ${dolar(kom)}${kom > 0.25 * b.zarar ? `, riskin ${yuzde((kom / b.zarar) * 100, 0)} kadarı. Stop çok yakın` : ''}.${bol ? '' : ' Bu miktar plandaki kademelere bölünemeyecek kadar küçük; tek seferde kapatman gerekir.'}</p>`;
}
export function riskAc(yon, sonra) {
  const y = (x) => (x > 0 ? String(x).replace('.', ',') : '');
  yaprakAc('İşlem başına risk', `<form class="form" novalidate><label>Long, $<input name="l" inputmode="decimal" autocomplete="off" value="${y(D.ayar.riskLong)}"></label><label>Short, $<input name="s" inputmode="decimal" autocomplete="off" placeholder="long ile aynı" value="${y(D.ayar.riskShort)}"></label>
    <p class="oku tam" role="status">Stop olursa kaybetmeyi göze aldığın tutar. Yalnız bu cihazda saklanır.</p><button class="dugme bir tam">Kaydet</button><p class="tam kucuk">Kaldıraç sınırı, tasfiye fiyatı stopun ötesinde kalsın diye stop uzaklığının 1,5 katından hesaplanır ve en çok 20x olur. Yaklaşık değerdir; tasfiye fiyatını borsada gör.</p></form>`, {
    kur: (k) => { const f = $('form', k); f.onsubmit = (e) => {
      e.preventDefault(); const o = (a) => (f[a].value.trim() ? num(f[a].value) : 0), l = o('l'), s = o('s'), h = $('.oku', f);
      const bin = ['l', 's'].map((a) => f[a].value.trim()).find((x) => /^[1-9]\d{0,2}\.\d{3}$/.test(x));
      if (bin) { h.textContent = `"${bin}" iki türlü okunur. Binlikse noktasız yaz (${bin.replace('.', '')}), ondalıksa virgülle (${bin.replace('.', ',')}).`; h.classList.add('hata'); return; }
      if (!(l >= 0) || !(s >= 0) || (!l && s)) { h.textContent = !l && s ? 'Long riskini de yaz.' : 'Sayı okunamadı. Örnek: 1 ya da 0,5'; h.classList.add('hata'); return; }
      ayarla({ riskLong: l || null, riskShort: s || null }); yaprakKapat(); haber(l ? 'Risk kaydedildi' : 'Dolar riski kapatıldı'); sonra?.();
    }; },
  });
}
