// "Stopu uzak": bölgesi bulunan ama stopu takip sınırından (%5) uzak olduğu için kart olmayan kurulumlar.
// Kurulum ekranının en altında tek satır, dokununca liste. Yalnız bilgi: bildirilmez, takibe alınmaz (kullanıcı kararı, 27.12.2026).
import { D, uzakStoplar } from './durum.js?v=1';
import { konum, yuzde, engelYuzde, adKisa, zaman, eskiMi } from './bicim.js?v=1';
import { DERS_AD } from '../../scan/setups.js';
import { esc } from '../format.js';
import { S, yon, yaprakAc, yaprakKapat } from './ortak.js?v=1';

/** Liste eski ya da okunamadıysa satır görünmez: güncelmiş gibi durmasın. */
const guvenilir = () => !D.kur.ag && typeof D.kur.hata !== 'string' && !!D.kur.bitti && !eskiMi(D.kur.bitti);
export const uzakStopIds = () => uzakStoplar().map((k) => k.instId);
export function uzakStopSatir() {
  const n = guvenilir() ? uzakStoplar().length : 0;
  return n ? `<button type="button" class="bugun" data-uzakstop><b>Stopu uzak</b><span>${n} kurulum, yalnız bilgi</span>${S.ileri}</button>` : '';
}
export function uzakStopAc() {
  const l = uzakStoplar();
  yaprakAc('Stopu uzak', `<p class="metin">${l.length ? `Stopu girişten ${yuzde(l[0].engel.sinir, 0)}'ten uzak kurulumlar. Takip kuralına uymadığı için kart olmaz, takibe alınmaz, bildirim gelmez. Fiyat, coinin oynaklığına göre girişe yaklaşınca burada görünür. Son tarama ${zaman(D.kur.bitti)}.` : 'Şu an stopu uzak kurulum yok.'}</p>${l.map((k) => `<a class="olay us" href="#ayrinti/k/${encodeURIComponent(k.id)}"><span><b>${esc(adKisa(k.coin))}</b><small>${k.tf} ${yon(k.yon)}</small><small>${DERS_AD[k.tur] || 'Fib kesişimi'}</small></span><span><b>Stop ${engelYuzde(k.engel)}</b><small>${konum(k)}</small></span>${S.ileri}</a>`).join('')}`, {
    kur: (y) => y.addEventListener('click', (e) => { if (e.target.closest('.olay')) yaprakKapat(); }),
  });
}
