// Süre kuralının gösterimi (kart, ayrıntı, takip satırı): ince çubuk + kısa metin. Hesap src/scan/sure.js'te.
import { sureKart, sureKaydi, sureOku, sureOrani, sureKalan } from '../../scan/sure.js';
import { zaman } from './bicim.js?v=1';

const asti = (s, p) => s.asim != null || (Number.isFinite(p) && s.d * (p - s.uc) > 0);
/** Kurulum kartının sayacı. erken: fiyat bölgeye süre dolmadan geldi ('bolge') ya da giriş süre dolmadan doldu ('giris'). */
export function kartSuresi(k, v, simdi = Date.now()) {
  const s = sureKart(k); if (!s) return null;
  return { ...sureOku(s, simdi), asim: asti(s, v.fiyat), erken: v.hoca?.hal === 'hizli' ? 'bolge' : null };
}
/** Açık takip kaydının sayacı; süre bilgisi olmayan ve kapanan kayıtta null. */
export function kayitSuresi(w, v, simdi = Date.now()) {
  const s = v.acik ? sureKaydi(w) : null; if (!s) return null;
  const o = sureOku(s, simdi), f = w.filledAt ?? w.activeAt;
  return { ...o, asim: asti(s, v.fiyat), erken: f != null ? (f < o.dolma ? 'giris' : null) : w.hoca?.hal === 'hizli' || (!o.doldu && ['bolgede', 'gecti'].includes(v.yer)) ? 'bolge' : null };
}
const GEC = { bolge: 'Süre sonradan doldu, fiyat erken gelmişti', giris: 'Süre sonradan doldu, işleme erken girilmişti' };   // erken geldi, süre sonra doldu: tek cümle, yeşil değil
const ERKEN = { bolge: 'Fiyat bölgeye süre dolmadan geldi', giris: 'İşleme süre dolmadan girildi' };
/** Kart ve takip satırında iki satır + çubuk (yükseklik sabit: 58 px); uzun: ayrıntı, bütün bilgi. not: en alttaki açıklama. */
export function sureBlok(v, { uzun = false, not = '' } = {}) {
  const o = v.sure; if (!o) return '';
  const d4 = (v.tur ?? v.ham?.tur) === 'd4', itki = d4 ? '3. dalga' : 'itki', gec = o.erken && o.doldu ? GEC[o.erken] : '', dol = o.doldu && !gec ? ' doldu' : '';
  if (o.asim) return `<div class="sr asim"><p><span>Süre sayımı geçersiz</span></p><small>Fiyat ${d4 ? '3. dalganın' : 'itkinin'} ucunu geçti, ${itki} uzadı</small></div>`;
  const b = o.buyuk && !o.buyuk.doldu ? o.buyuk : null, dolma = `Dolma anı ${zaman(o.dolma)}`;
  const cubuk = (x) => `<i class="srb"><i style="width: ${(x.oran * 100).toFixed(1)}%;"></i></i>`, sag = (x) => (x.doldu ? 'Süre tamam' : `${sureKalan(x)} kaldı`);
  const erken = o.erken ? `<em>${gec || ERKEN[o.erken]}</em>` : '', hal = gec ? '' : sag(o);
  if (!uzun) return `<div class="sr${dol}"><p><span>Düzeltme ${sureOrani(o)}</span><b class="tb">${hal}</b><b class="kb${o.erken ? ' uy' : ''}">${gec ? (o.erken === 'giris' ? 'Erken girilmişti' : 'Erken gelmişti') : o.erken ? 'Süre dolmadan' : o.doldu ? 'Süre tamam' : `Dolma ${zaman(o.dolma)}`}</b></p>${cubuk(o)}<small class="iki"><span>${erken || (!o.doldu ? 'Dolma anı' : b ? 'Büyük itkiye göre dolma anı' : `Düzeltme ${itki} kadar sürdü`)}</span>${!o.doldu ? `<span>${zaman(o.dolma)}</span>` : b && !erken ? `<span>${zaman(b.dolma)}</span>` : ''}</small></div>`;
  return `<div class="sr uzun${dol}"><p><span>Düzeltme ${sureOrani(o)}</span><b>${hal}</b></p>${cubuk(o)}<small>${gec ? `${erken}. ${dolma}` : o.doldu ? `Düzeltme ${itki} kadar sürdü, dolma anı ${zaman(o.dolma)}` : dolma}</small>${erken && !gec ? `<small>${erken}</small>` : ''}${o.buyuk ? `<p class="bu"><span>Büyük itkiye göre ${sureOrani(o.buyuk)}</span><b>${o.buyuk.doldu ? 'Doldu' : sag(o.buyuk)}</b></p>${o.buyuk.doldu ? '' : `<small>Dolma anı ${zaman(b.dolma)}</small>`}` : ''}${not ? `<small>${not}</small>` : ''}</div>`;
}
