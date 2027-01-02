// İç içe sayımların gösterimi: kart rozeti, ayrıntı bölümü ve küçük kurulumun çizim katmanı. Bağ yoksa hiçbiri görünmez (src/scan/icice.js).
import { icZincir, icCumle } from '../../scan/icice.js';
import { sayi } from './bicim.js?v=1';
import { satir } from './ortak.js?v=1';

export const icRozet = (v) => (v.ic?.length ? `<span class="icr">${icZincir(v)}</span>` : '');
export function icBolum(v) {
  if (!v.ic?.length) return '';
  const f = (p) => sayi(p, v.hane), alt = (x) => `${icCumle(x)}<br>Giriş ${f(x.giris)} · ${x.stopAd || 'Stop'} ${f(x.stop)}${x.kart ? '' : ' · Listede kartı yok'}`;
  return `<section class="ici" aria-label="İç içe sayımlar"><p class="icb"><b>İç içe sayımlar</b><span class="icr">${icZincir(v)}</span></p>${v.ic.map((x) => (x.kart ? satir(`${x.tf} kurulumu`, alt(x), `href="#ayrinti/k/${encodeURIComponent(x.key)}"`) : `<div class="sat durgun sar"><span>${x.tf} kurulumu<small>${alt(x)}</small></span></div>`)).join('')}<p class="kucuk">${v.ic.some((x) => x.kart) ? 'Aynı yön: ikisine birden girmek riski ikiye katlar. ' : ''}Bu bağın işe yarayıp yaramadığı ölçülmedi.</p></section>`;
}
/** Küçük dilimdeki kurulumlar bu kartın grafiğinde: dönüş noktaları ve girişi. */
export const icKatmanlari = (v) => (v.ic || []).filter((x) => x.alt).map((x) => {
  const p = x.pts.map((q) => ({ t: q.time, f: q.price })), f = (y) => sayi(y, v.hane);
  return { id: `ic|${x.key}`, ad: `${x.tf} kurulumu`, grup: 'icice', kume: 'cizim', renk: '#f5f0ff', cizgi: [{ tur: 'ana', p }], nokta: p.map((q) => ({ ...q, ad: '', ust: false })), seviye: [{ f: x.giris, t: p.at(-1).t, ad: `${x.tf} giriş`, ana: true }], kutu: [], sayim: [],
    metin: [`Noktalar: ${p.map((q) => f(q.f)).join(' → ')}. Giriş ${f(x.giris)}, ${(x.stopAd || 'stop').replace(/^S/, 's')} ${f(x.stop)}.`], bas: p[0].t, uclar: [...p.map((q) => q.f), x.giris] };
});
