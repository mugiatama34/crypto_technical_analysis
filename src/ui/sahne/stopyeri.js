// Stop yeri seçici (ayrıntı): Fi'nin stopu ya da son tepe / son dip. Seçim bu cihazda saklanır (ayar.stopYeri) ve bütün Fib kartlarında geçerlidir.
import { stopAdi, TEPE } from '../../scan/tepestop.js';
import { sayi, yuzde, engelYuzde, R, rKat } from './bicim.js?v=1';

/** Kart ve paylaşımda: varsayılan dışı stopun kısa adı ("son tepe"); varsayılanda boş. */
export const stopEki = (v) => (v.stopYeri === 'tepe' ? stopAdi('tepe', v.yon).toLocaleLowerCase('tr-TR') : '');
/** Kayıttaki stop ekrandakinden farklıysa tek satır. */
const takipSatiri = (v, w) => (w && sayi(w.stop, v.hane) !== sayi(v.stop, v.hane) ? `<p class="tks">Takipteki stop ${sayi(w.stop, v.hane)} olarak kalır</p>` : '');
/** v.stopSec: { fi, tepe } (iki fiyat) | { uzakYuzde } | yok. takip: bu kurulumun açık takip kaydı. */
export function stopBlok(v, takip = null) {
  const s = v.stopSec, kayit = takipSatiri(v, takip); if (!s) return kayit;
  const ad = stopAdi('tepe', v.yon), u = (p) => yuzde((p / v.giris - 1) * 100), dugAd = { fi: "Fi'nin stopu", tepe: v.yon === 'short' ? 'Son tepenin altı' : 'Son dibin üstü' };
  if (s.uzakYuzde) return `<p class="rnot">${ad} stopu seçilemez: girişten ${engelYuzde({ stopYuzde: s.uzakYuzde, sinir: TEPE.enUzak * 100 })} uzakta, takip kuralı en çok ${yuzde(TEPE.enUzak * 100, 0)}.</p>${kayit}`;
  const tepe = v.stopYeri === 'tepe', dug = (y, p) => `<button type="button" data-stopyeri="${y}" aria-pressed="${tepe === (y === 'tepe')}"><span>${dugAd[y]}</span><b>${sayi(p, v.hane)}</b><small><i>${u(p)} uzak</i> <i>Hedef 1 ${R(rKat({ ...v, stop: p }, v.h1))}</i></small></button>`;
  return `<div class="sty" role="group" aria-label="Stop yeri">${dug('fi', s.fi)}${dug('tepe', s.tepe)}</div>${kayit}`;
}
/** Seçimin açıklaması: miktar yukarıda kalsın diye dolar riskinin altında durur. */
export const stopNot = (v) => (v.stopSec?.tepe ? `<p class="rnot">${v.yon === 'short' ? 'Son tepenin altında' : 'Son dibin üstünde'} aynı riskle adet ve R küçülür. Ölçümde iki stop da kazandırmadı, aralarında fark çıkmadı; 15m ölçülmedi. Seçim bütün Fib kartlarında geçerli. Kurulum bildirimi Fi'nin stopunu, takip bildirimi aldığın stopu yazar.${v.stopYeri === 'tepe' ? " Fiyat Fi'nin stopunu görünce kart listeden düşer; takipteki işlem sürer." : ''}</p>` : '');
