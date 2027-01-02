// Fib kartında ikinci sayım: itkinin ucu 3. dalgaysa düzeltme 4. dalgadır. Ayrıntıdaki not ve kapalı başlayan çizim (hesap src/scan/dalga4.js ucuncuMu).
import { sayi } from './bicim.js?v=1';
import { RENK } from './cizim.js?v=1';
import { oncekiMetin } from '../../scan/dalga4.js';

/**
 * Kartta k.d4, girişi bekleyen takip kaydında eklendiği andaki w.d4. Kayıttaki okuma grafikteki mumlarla yürütülür (en uç fiyat).
 * Fiyat 0,5'in ötesindeki stopu ya da 3'ün ucunu geçtiyse okuma bitmiştir → null.
 */
function gecerli(v) {
  const x = v.ham?.d4, d = v.yon === 'long' ? 1 : -1; if (!x || !(v.tip === 'k' || (v.tip === 't' && v.bekliyor))) return null;
  let { uc } = x;
  if (v.tip === 't') for (const m of v.mum || []) if (m[0] > x.nokta[3].time) { const [ileri, geri] = d === 1 ? [m[2], m[3]] : [m[3], m[2]]; if (d * (ileri - x.nokta[3].price) > 0) return null; if (d * (geri - uc) < 0) uc = geri; }
  if (d * (uc - x.stop) <= 0 || d * (v.fiyat - x.stop) <= 0 || d * (v.fiyat - x.nokta[3].price) > 0) return null;
  return uc === x.uc ? x : { ...x, uc, degdi: x.degdi || d * (uc - x.giris) <= 0 };
}
/** Hoca kontrolünün itki maddesi bu notla çelişiyor gibi durmasın. */
function itkiNotu(v, x) {
  const m = (v.hoca || v.ham.hoca)?.madde?.find((y) => y.id === 'itki')?.metin || '';
  if (/gibi duruyor/.test(m)) return ' Hoca kontrolünde itkinin içi net değil.';
  return /3 parça/.test(m) ? (x.ic ? ' Hoca kontrolündeki "3 parça" bu 1-2-3\'tür.' : ' Hoca kontrolü içini 3 parça sayıyor; 3. dalgada 5 beklenir, bu sayım zayıf.') : /ayırt edilmiyor/.test(m) ? ' Hoca kontrolü içini ayırt edemedi; 1-2-3 yalnız dönüş noktalarından okundu.' : '';
}
export function d4Bolum(v) {
  const x = gecerli(v); if (!x) return '';
  const f = (p) => sayi(p, v.hane), u = v.yon === 'long', d = u ? 1 : -1, girdi = x.degdi || d * (v.fiyat - x.giris) <= 0;
  const hal = !girdi ? 'Fiyat 4. dalga aralığına henüz gelmedi.' : d * (v.fiyat - x.giris) > 0 ? `Fiyat 4. dalga aralığına girip döndü, en uç ${f(x.uc)}.` : 'Fiyat şu an 4. dalga aralığında.';
  const satirlar = [['4. dalga aralığı', `${f(x.giris)} – ${f(x.yari)}`], [`1'in ucu, ${u ? 'altında' : 'üstünde'} sayım bozulur`, f(x.nokta[1].price)], [`3'ün ucu, ${u ? 'üstünde' : 'altında'} 0,618 girişi beklenmez`, f(x.nokta[3].price)]];
  return `<div class="flat"><b>4. dalga da olabilir</b><p>${x.ic ? `Bu itkinin içi ${x.ic} grafiğinde 1-2-3 sayılabilir.` : 'Bu itki 3. dalga olabilir.'} Öyleyse düzeltme 4. dalgadır ve 0,618 girişine gelmeyebilir. ${hal}</p><dl class="olcu">${satirlar.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p>${f(x.stop)} geçilince sayım zayıflar, bu not kalkar. Hangisi doğru, sonradan belli olur.${itkiNotu(v, x)}</p>${x.once ? `<p>${oncekiMetin(x.once, f)}</p>` : ''}<p>Ölçümde bu sayım dönüş yerini ayırt etmedi, 0,382'den giriş de kazandırmadı (15m ölçülmedi).</p></div>`;
}
/** Çizim katmanı: 0-1-2-3, 0,382–0,5 bandı ve −0,236. Grafik 0'ın soluna 0→3 süresi kadar açılır: 0 hareketin başı mı görülsün. */
export function d4Katmani(v) {
  const x = gecerli(v); if (!x) return [];
  const f = (y) => sayi(y, v.hane), p = x.nokta.map((q) => ({ t: q.time, f: q.price })), d = v.yon === 'long' ? 1 : -1, son = v.mum?.at(-1)?.[0] ?? p[3].t, bant = [x.giris, x.yari].sort((a, b) => a - b);
  return [{ id: 'd4', ad: '4. dalga sayımı', grup: 'sayim', kume: 'cizim', renk: RENK.elliott, cizgi: [{ tur: 'ana', p }], nokta: p.map((q, i) => ({ ...q, ad: String(i), ust: i % 2 ? d > 0 : d < 0 })),
    seviye: [{ f: x.h2, t: p[3].t, ad: '−0,236', ana: true, sol: true }, { f: x.giris, t: p[3].t, ad: '0,382', fiyat: true, alt: d < 0 }, { f: x.yari, t: p[3].t, ad: '0,5', fiyat: true, alt: d > 0 }],
    kutu: [{ t: p[3].t, t2: son, lo: bant[0], hi: bant[1], ad: '4. dalga 0,382–0,5' }], sayim: [], metin: [`${p.map((q, i) => `${i}: ${f(q.f)}`).join(' · ')}.`, `2'den 3'e çekilen Fib'in 0,382–0,5 arası ${f(x.giris)} – ${f(x.yari)}, −0,236'sı ${f(x.h2)}.`, 'İkinci bir sayım; kartın girişi, stopu ve hedefleri değişmez.'], bas: 2 * p[0].t - p[3].t, uclar: [...p.map((q) => q.f), x.h2, ...bant] }];
}
