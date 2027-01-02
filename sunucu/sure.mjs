// Süre bildirimi: takipteki kurulumun düzeltmesi itki kadar sürünce kayıt başına bir kez haber (hocanın süre kuralı; src/scan/sure.js). Saf, ağ yok.
import { sureVakti, sureYazi, sureKalan } from '../src/scan/sure.js';
import { isOpen } from '../src/watch/watch.js?v=12';
import { konum } from '../src/ui/sahne/bicim.js';

export const SURE_TASI = 'sure';                                       // defterdeki taş; stepDoc kayıt durdukça eski taşları korur
/** Metin saat yazmaz (sunucunun saat dilimi başka), al-sat demez. */
export function sureMetni(w, o, fiyat) {
  const f = w.filledAt ?? w.activeAt, b = o.buyuk;
  const yer = f != null ? `İşleme süre ${f < o.dolma ? 'dolmadan' : 'dolduktan sonra'} girildi, işlem açık` : w.status === 'confirming' ? 'Giriş teyidi bekleniyor'
    : konum({ yon: w.direction, fiyat, giris: w.entry, stop: w.stop, h1: w.tp1, bolge: w.zone, atr: w.manual ? 0 : w.atr }).replace(/^Girişe (.*)$/, 'Girişe $1 var').replace(/^Fiyat bölgede$/, 'Fiyat bölgede, giriş dolmadı');
  return `Düzeltme süresi doldu: ${sureYazi(o.itki)} süren ${w.tur === 'd4' ? '3. dalga' : 'itki'} kadar sürdü. ${yer}.${b && !b.doldu ? ` Büyük itkiye göre süre ${sureKalan(b)} sonra dolar.` : ''}`;
}
/** → { defter, notlar }: gidenler deftere yazılmış hâliyle. mumlar: grup anahtarı → mumlar (yoksa sonraki turda bakılır). */
export function sureAdimi(items, defter, mumlar, now) {
  const notlar = [], yeni = { ...defter };
  for (const w of items) {
    if (!isOpen(w) || yeni[w.id]?.includes(SURE_TASI)) continue;
    const cs = mumlar.get(`${w.instId}|${w.tf}`), o = sureVakti(w, cs, now); if (!o) continue;
    yeni[w.id] = [...(yeni[w.id] || []), SURE_TASI];
    notlar.push({ id: w.id, coin: w.coin, tf: w.tf, direction: w.direction, keys: [SURE_TASI], texts: [sureMetni(w, o, cs.at(-1).close)] });
  }
  return { defter: yeni, notlar };
}
