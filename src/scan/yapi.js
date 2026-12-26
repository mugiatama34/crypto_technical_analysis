// Tara satırını hocanın yapılarına göre okur (saf; yalnız gösterim). Puana, bota ve kurulum kartlarına girmez.
// Okuma sırası: Kurulum kartı → 3. dalga bölgesi (0-1-A-B) → biten ABC → üç nokta → yalnız bölge çakışması (planın sayıları).
import { makeContext } from './context.js';
import { runDetectors } from './registry.js';
import { hocaKontrol, hocaSay } from './hoca.js';

/** Üç noktada beklenen geri çekilme (Ders: X, W'nin 0,786–0,886'sı). */
export const X_ORAN = [0.786, 0.886];
/** 3. dalga adayının üst gruba girme şartı: en az bu kadar madde uyuyor ve uyanlar uymayanlardan çok. Gösterim eşiği, ölçülmüş kural değil. */
export const EN_AZ_UYAN = 2;
const NOKTA = { 3: ['0', '1', '2'], 4: ['0', 'A', 'B', 'C'] };

/** Satırın Elliott sinyalleri; hazır arama Elliott'u kapsamıyorsa ayrıca hesaplanır (yapı, seçilen aramaya bağlı kalmasın). */
function elliottOf(r, detectorOpts, calisti) {
  if (calisti) return r.signals.filter((s) => s.detector === 'elliott');
  try { return runDetectors(makeContext({ candles: r.candles, live: r.live, tf: r.tf, symbol: r.coin, opts: detectorOpts || {} }), ['elliott']); } catch { return []; }
}
const noktalar = (s, mum, ad, n = 99) => s.draw.find((x) => x.kind === 'line').points.slice(0, n).map((p, i) => ({ t: mum[p.i]?.time, f: p.price, ad: ad[i] || '' }));

/**
 * r: tarama satırı → satırın yönündeki yapı | null. Kurulum kartları burada bakılmaz (ekran, listedeki kartı verir).
 * { tur: 'dalga3' | 'abc' | 'uc', giris, stop, h1, h2, bolge, nokta: [{t, f, ad}], hoca?, say?, guclu?, … }
 */
export function yapiOku(r, { detectorOpts, calisti = true } = {}) {
  if (!r?.candles?.length || !['long', 'short'].includes(r.direction)) return null;
  const mum = r.live ? [...r.candles, r.live] : r.candles, d = r.direction === 'long' ? 1 : -1;
  const E = elliottOf(r, detectorOpts, calisti).filter((s) => s.direction === r.direction);
  const adaylar = E.filter((s) => /^ew\|w3/.test(s.id) && s.meta.plan === 'zone' && s.draw[0].points.length === 5 && d * (s.entry - s.stop) > 0).map((s) => {
    try {
      const h = hocaKontrol({ mum, pts: s.draw[0].points.slice(0, 4), giris: s.entry, atr: r.atr }), say = hocaSay(h);
      return { tur: 'dalga3', giris: s.entry, stop: s.stop, h1: s.target, bolge: s.zone, nokta: noktalar(s, mum, ['0', '1', 'A', 'B'], 4), hoca: h, say, guclu: say[0] >= EN_AZ_UYAN && say[0] > say[1] };
    } catch { return null; }
  }).filter(Boolean).sort((a, b) => b.guclu - a.guclu || (b.say[0] - b.say[1]) - (a.say[0] - a.say[1]) || Math.abs(a.giris - r.price) - Math.abs(b.giris - r.price));
  if (adaylar[0]?.guclu) return adaylar[0];
  const abc = E.find((s) => s.meta?.n === 4 && ['zigzag', 'flat'].includes(s.meta.pattern) && [s.entry, s.stop, s.target].every(Number.isFinite) && d * (s.entry - s.stop) > 0);
  if (abc) return { tur: 'abc', kalip: abc.meta.pattern, guclu: true, giris: abc.entry, stop: abc.stop, h1: abc.target, h2: abc.meta.target2 ?? null, bolge: abc.zone, nokta: noktalar(abc, mum, NOKTA[4]) };
  const uc = E.find((s) => s.meta?.n === 3 && /^ew\|count/.test(s.id)), p = uc && noktalar(uc, mum, NOKTA[3]);
  if (p && d * (p[1].f - p[0].f) > 0) {
    const [a, b, c] = p.map((x) => Math.log(x.f)), geri = (b - c) / (b - a), f = (o) => Math.exp(b - o * (b - a));
    if (geri > 0 && geri < 1) return { tur: 'uc', guclu: false, sistem: uc.name.replace(/^EW /, ''), geri, giris: f(X_ORAN[0]), stop: p[0].f, h1: null, bolge: [f(X_ORAN[0]), f(X_ORAN[1])], nokta: p, geldi: geri >= X_ORAN[0] };
  }
  return adaylar[0] || null;                                           // zayıf 3. dalga adayı: alt grupta, neden zayıf olduğuyla
}
