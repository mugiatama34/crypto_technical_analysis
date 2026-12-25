// Hoca kontrolü: Fib kesişimi kurulumunu (itki P0→P1, düzeltme A-B, C oluşuyor) Elliott hocasının ders kurallarına göre okur.
// Saf; yalnız verilen mumlara bakar. Fi kartı (src/scan/setups.js) ve ölçüm (backtest/lab/hoca-kontrol.mjs) aynı işlevi kullanır.
// Botun kuralına, bildirimine ve tarayıcı puanına girmez. Tanımlar: docs/arastirma/on-kayit-hoca-kontrol.md (ölçülmüş tanım; sessizce değiştirme).
import { legClass } from '../ew/innerCount.js';
import { zigzag } from '../core/zigzag.js';

export const HOCA = {
  tolAtr: 0.5,      // "aynı yer": kesişimin toleransıyla aynı
  flatB: 0.7,       // B, A'nın en az %70'ini geri alırsa flat; altı X
  zigzagB: 0.786,   // A 5'liyken B'nin olağan üst sınırı
  yatayMum: 300, yatayTolAtr: 0.35, yatayEnAz: 2, // yatay seviye: son 300 mumda bölgeye denk gelen en az 2 dönüş
  hacimMum: 200,    // en çok hacmin olduğu fiyat bu kadar mumdan
};
export const HOCA_AD = { yavas: 'Düzeltmenin süresi', itki: 'İtki 5 parça', yapi: 'Düzeltmenin yapısı', c: 'Son bacak', destek: 'Üçüncü ölçü' };
/** Log ölçekte a→b bacağının b'den r kadar geri çekilmesi (r < 0: b'nin ötesi). */
const seviye = (a, b, r) => Math.exp(Math.log(b) - r * (Math.log(b) - Math.log(a)));

/** Bölgede üçüncü ölçü arar → [{ id, ad }]. son: bakılan mum indeksi. */
export function destekler({ mum, pts: [P0, P1, A, B], giris, atr, son }, o = HOCA) {
  const out = [], yakin = (p, t = o.tolAtr) => Number.isFinite(p) && Math.abs(p - giris) <= t * atr;
  if (yakin(seviye(A.price, B.price, 1.236))) out.push({ id: 'ic', ad: 'iç dalganın −0,236\'sı' });
  // Kanal: itki ucu ile B'den geçen çizginin A'dan geçen paraleli
  if (B.i > P1.i && yakin(A.price + ((B.price - P1.price) / (B.i - P1.i)) * (son - A.i))) out.push({ id: 'kanal', ad: 'kanal çizgisi' });
  // Yatay: itkiden önceki ve itki içindeki dönüşler (kurulumun kendi noktaları sayılmaz)
  const bas = Math.max(0, son - o.yatayMum), kendi = new Set([P0.i, P1.i, A.i, B.i]), dilim = mum.slice(bas, A.i);
  if (dilim.length > 10) {
    const { pivots } = zigzag(dilim, new Array(dilim.length).fill(atr), 2);
    if (pivots.filter((p) => !kendi.has(p.i + bas) && yakin(p.price, o.yatayTolAtr)).length >= o.yatayEnAz) out.push({ id: 'yatay', ad: 'yatay seviye' });
  }
  const kova = new Map(), gen = o.tolAtr * atr;
  for (const m of mum.slice(Math.max(0, son + 1 - o.hacimMum), son + 1)) if (m.volume > 0) { const b = Math.floor((m.high + m.low + m.close) / 3 / gen); kova.set(b, (kova.get(b) || 0) + m.volume); }
  if (kova.size > 3) { const [b] = [...kova].reduce((x, y) => (y[1] > x[1] ? y : x)); if (yakin((b + 0.5) * gen)) out.push({ id: 'hacim', ad: 'en çok hacmin olduğu fiyat' }); }
  return out;
}

const sure = (ms) => { const s = ms / 3600e3; return s >= 72 ? `${Math.round(s / 24)} gün` : s >= 1 ? `${Math.round(s)} saat` : `${Math.round(ms / 60e3)} dk`; };
/**
 * Taramadan sonra canlı fiyat bölgeye girdiyse sonuç o ana çekilir (tarama 15 dakikada bir): süre belli olur, son bacak sonraki taramaya kalır.
 * pts: [{ time, price }]; simdi: canlı fiyatın zamanı.
 */
export function hocaCanli(h, pts, simdi) {
  if (!h?.madde || !h.madde.some((x) => x.id === 'c' && x.bekler) || !(pts?.length === 4)) return h;
  const itki = pts[1].time - pts[0].time, duz = simdi - pts[1].time, yavas = duz >= itki;
  const madde = h.madde.map((m) => { if (m.id === 'rsi') return m; const { bekler, ...x } = m; return (x.id === 'c' ? { ...x, bekler, metin: 'Fiyat bölgeye yeni geldi; sonraki taramada bakılır.' } : x.id === 'yavas' ? { ...x, ok: yavas, metin: `İtki ${sure(itki)}, düzeltme ${sure(duz)}. ${yavas ? 'Düzeltme itkiden uzun sürdü.' : 'Bölgeye itkiden kısa sürede geldi; hoca böyle gelişi almaz.'}` } : x); });
  return { ...h, madde, n: madde.filter((x) => x.ok === true).length, hal: yavas ? 'yavas' : 'hizli' };
}
/** [uyan, uymayan, belli olmayan] madde sayısı. Kurulumun var olma şartı olan maddeler (sart) sayılmaz. */
export const hocaSay = (h) => [true, false, null].map((o) => h.madde.filter((x) => !x.sart && (x.ok ?? null) === o).length);
/**
 * mum: kapanmış + canlı mumlar; pts: [P0, P1, A, B] ({ i, price }); giris: bölge ortası; atr; k: kurulumu bulan ZigZag eşiği.
 * say(a, b): bacağın alt dilimdeki sayımı (altdilim.js) → { cls, tf, pivots } | null; verilmezse kendi diliminde yarı eşikle
 * sayılır (ölçülen tanım budur); verilip net çıkmazsa "net sayılamadı" denir, kaba sayıma dönülmez. say verilince sonuçta ic: sayılan bacakların iç dönüşleri.
 * son: bakılan mum (vars. sonuncu); degdi: fiyat son mumda bölgede sayılsın mı (yoksa mumlardan bakılır).
 * → { madde: [{ id, ad, ok: true | false | null, bekler?, metin }], n, of, hal } ; hal: 'hizli' | 'bekle' | 'yavas'
 */
export function hocaKontrol({ mum, pts, giris, atr, k = 2, son = mum.length - 1, bolgeAtr = 0.35, say = null }, o = HOCA) {
  const [P0, P1, A, B] = pts, d = P1.price > P0.price ? 1 : -1, t = (i) => mum[i].time, esik = (k / 2) * atr, dip = (m) => (d === 1 ? m.low : m.high);
  const ic = [], bak = (a, b) => { const x = say?.(a, b); if (x) { if (x.pivots.length > 2) ic.push(x.pivots); return { cls: x.cls, dil: ` (${x.tf} grafikte)`, not: x.olasi5 ? `net değil (${x.tf} grafikte): 3 parça gibi duruyor, 5 parça da sayılabilir` : x.cls === 'one' ? `dümdüz (${x.tf} grafikte): en büyük geri çekilme %${Math.round(x.geri * 100)}, içi ayırt edilmiyor` : null }; } return { cls: say ? null : legClass(mum, a, b, esik)?.cls ?? null, dil: '' }; };
  const yokM = say ? 'alt dilimlerde de net sayılamadı' : 'bu dilimde sayılamadı';
  let deg = null, uc = null;
  for (let i = B.i + 1; i <= son; i++) {
    if (deg == null && d * (dip(mum[i]) - giris) <= bolgeAtr * atr) deg = i;
    if (!uc || d * (dip(mum[i]) - uc.price) < 0) uc = { i, price: dip(mum[i]) };
  }
  const itki = t(P1.i) - t(P0.i), duz = t(deg ?? son) - t(P1.i), yavas = duz >= itki;
  const madde = [{ id: 'yavas', ok: yavas ? true : deg != null ? false : null, ...(yavas || deg != null ? {} : { bekler: true }),
    metin: `İtki ${sure(itki)}, düzeltme ${sure(duz)}. ${yavas ? 'Düzeltme itkiden uzun sürdü.' : deg != null ? 'Bölgeye itkiden kısa sürede geldi; hoca böyle gelişi almaz.' : `Bölgeye en erken ${sure(itki - duz)} sonra gelirse yavaş sayılır.`}` }];
  const { cls: I, dil: Id, not: In } = bak(P0, P1), { cls: Ac, dil: Ad, not: An } = bak(P1, A), b = Math.log(B.price / A.price) / Math.log(P1.price / A.price), yb = `B, A'nın %${Math.round(b * 100)} kadarını geri aldı`;
  madde.push({ id: 'itki', ...(I === 'five_ok' ? { ok: true, metin: `İtkinin içi 5 parça sayılıyor${Id}.` } : I === 'three' ? { ok: false, metin: `İtkinin içi 3 parça${Id}: bu hareket itki değil, düzeltme olabilir.` } : I === 'five_bad' ? { ok: false, metin: `İçi 5 parça${Id} ama dalga kuralı bozuk.` } : { ok: null, metin: `İtkinin içi ${In || yokM}.` }) });
  const bes = Ac === 'five_ok', uclu = Ac === 'three', yapi = uclu ? (b >= o.flatB ? 'flat' : 'wxy') : bes ? (b <= o.zigzagB ? 'zigzag' : null) : null;
  madde.push({ id: 'yapi', ok: yapi ? true : bes || Ac === 'five_bad' ? false : null, metin: `${yb}. ${Ad && !An ? `A'nın içi${Ad} sayıldı. ` : ''}${yapi === 'flat' ? 'A 3 parça ve B derin: bu düzeltmeye flat denir (3-3-5). Son bacak 5 parça beklenir.' : yapi === 'wxy' ? 'A 3 parça ama B %70\'e ulaşmadı: art arda iki düzeltme (W-X-Y). Son bacak 3 parça beklenir.' : yapi === 'zigzag' ? 'A 5 parça: zikzak düzeltme (5-3-5). Son bacak 5 parça beklenir.' : bes ? 'A 5 parça iken B bu kadar derin olmaz; sayım şüpheli.' : Ac === 'five_bad' ? 'A\'nın içi dalga kuralına uymuyor.' : `A'nın içi ${An || yokM}.`}` });
  const { cls: C, dil: Cd, not: Cn } = deg != null && uc && uc.i > B.i ? bak(B, uc) : { cls: null, dil: '', not: null }, bek = yapi === 'wxy' ? 3 : 5;
  madde.push({ id: 'c', ...(deg == null ? { ok: null, bekler: true, metin: 'Fiyat bölgeye gelince bakılır.' } : C === 'five_ok' ? { ok: bek === 5, metin: bek === 5 ? `Son bacak 5 parçayı tamamlamış görünüyor${Cd}.` : `Son bacak 5 parça${Cd}; W-X-Y'de 3 parça beklenirdi.` } : C === 'three' ? { ok: bek === 3, metin: bek === 3 ? `Son bacak 3 parça${Cd}, W-X-Y'ye uyuyor.` : `Son bacak şimdilik 3 parça${Cd}: 5. parça eksik olabilir, hoca burada bekler.` } : C === 'five_bad' ? { ok: false, metin: `Son bacağın içi${Cd} dalga kuralına uymuyor.` } : { ok: null, metin: `Son bacağın içi ${Cn || yokM}.` }) });
  const ek = destekler({ mum, pts, giris, atr, son }, o);
  madde.push({ id: 'destek', ok: ek.some((x) => x.id !== 'ic'), metin: ek.length === 1 && ek[0].id === 'ic' ? 'Yalnız iç dalganın −0,236\'sı aynı yerde. B çok derin olduğunda 1,272 ile kendiliğinden çakışır, ayrı ölçü sayılmaz.' : ek.length ? `0,618 ve 1,272 dışında aynı yerde: ${ek.map((x) => x.ad).join(', ')}.` : '0,618 ve 1,272 dışında aynı yere düşen ölçü yok.', ek: ek.map((x) => x.id) });
  return { madde: madde.map((m) => ({ id: m.id, ad: HOCA_AD[m.id], ...m })), n: madde.filter((m) => m.ok === true).length, of: madde.length, yapi, ...(say ? { alt: true } : {}), ...(ic.length ? { ic } : {}), hal: yavas ? 'yavas' : deg != null ? 'hizli' : 'bekle' };
}
