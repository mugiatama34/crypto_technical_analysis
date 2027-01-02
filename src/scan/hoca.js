// Hoca kontrolü: Fib kesişimi kurulumunu (itki P0→P1, düzeltme A-B, C oluşuyor) Elliott hocasının ders kurallarına göre okur.
// Saf; yalnız verilen mumlara bakar. Fi kartı (src/scan/setups.js) ve ölçüm (backtest/lab/hoca-kontrol.mjs) aynı işlevi kullanır.
// Botun kuralına, bildirimine ve tarayıcı puanına girmez. Tanımlar: docs/arastirma/on-kayit-hoca-kontrol.md (ölçülmüş tanım; sessizce değiştirme).
import { legClass, classifyPivots } from '../ew/innerCount.js';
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

/**
 * Flat'ta (3-3-5) C'nin yerleri: A'nın log boyu B'ye eklenir (Ders 4: 1 / 1,272 / 1,38; 1,618'i geçerse C değil 3. dalga).
 * kesin: A'nın 3'lü olduğu sayımdan belli mi (değilse kama da olabilir). → { kesin, b, c: [[oran, fiyat]], sinir }
 */
export function flatYerleri([, P1, A, B], kesin) {
  const c = (r) => Math.exp(Math.log(B.price) + r * Math.log(A.price / P1.price));
  return { kesin, b: Math.log(B.price / A.price) / Math.log(P1.price / A.price), c: [1, 1.272, 1.38].map((r) => [r, c(r)]), sinir: c(1.618) };
}

/** Son bacak A'nın 1,618 katını geçti: C sayılmaz (Ders 2 ve 4). Yapı uymuyor olur, son bacağın parça sayısı artık dönüş işareti değildir. */
export function cDegil(h) {
  const degis = (m, ok, metin) => { const { bekler, ...x } = m, e = 'eski' in m ? m.eski : m.ok; return { ...x, ok, metin, ...(e !== ok ? { eski: e } : {}) }; }, { flat, sinir, ...y } = h;
  const madde = h.madde.map((m) => (m.id === 'yapi' ? degis(m, false, `${m.metin.split('. ')[0]}. Son bacak A'nın 1,618 katını geçti: bu C değil, 3. dalga olabilir.`) : m.id === 'c' ? degis(m, null, 'Son bacak C sayılmıyor; 5 parça olması dönüş işareti değil.') : m));
  return { ...y, madde, n: madde.filter((m) => m.ok === true).length, yapi: null, asti: sinir };
}

/** Ders 1: düzeltmenin ilk bacağına (P1→A) çekilen Fib'in −0,236'sı. */
export const ilkBacak236 = (P1, A) => seviye(P1.price, A.price, -0.236);
/** Bölgede üçüncü ölçü arar → [{ id, ad }]. son: bakılan mum indeksi. */
export function destekler({ mum, pts: [P0, P1, A, B], giris, atr, son }, o = HOCA) {
  const out = [], yakin = (p, t = o.tolAtr) => Number.isFinite(p) && Math.abs(p - giris) <= t * atr;
  if (yakin(ilkBacak236(P1, A))) out.push({ id: 'ic', ad: 'ilk bacağın −0,236\'sı' });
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

/**
 * Kurulumun itkisi daha büyük bir hareketin parçası mı? ZigZag eşiği büyütülür; itkinin ucunda biten bacak (log) itkinin en az `BUYUK` katına ilk
 * ulaştığında o bacak bir üst derecedeki harekettir → { t, price, oran, sure, giris (0,618'i), hane (fiyatların ondalığı) } | null (başı elimizdeki mumların dışında kalıyorsa da null).
 * Yalnız gösterim ve ileriye dönük kayıt; ölçülmüş "yavaş geliş" tanımı (hocaKontrol) değişmez.
 */
export const BUYUK = 1.25, DERECE = [1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 13, 16, 20];
export function buyukItki({ mum, pts: [P0, P1], atr }) {
  const boy = (p) => Math.abs(Math.log(P1.price / p)), A = new Array(mum.length).fill(atr);
  for (const k of DERECE) {
    const { pivots, tentative } = zigzag(mum, A, k), l = tentative ? [...pivots, tentative] : pivots, j = l.findIndex((p) => p.i === P1.i && p.price === P1.price), u = l[j - 1]; if (!u) continue;
    const oran = boy(u.price) / boy(P0.price); if (oran < BUYUK) continue; if (u.i < 3) return null;
    return { t: mum[u.i].time, price: u.price, oran: +oran.toFixed(2), sure: mum[P1.i].time - mum[u.i].time, giris: seviye(u.price, P1.price, 0.618), hane: Math.max(...[P0, P1, u].map((p) => (String(+p.price).split('.')[1] || '').length)) };
  }
  return null;
}
/** Süre maddesine büyük hareketi yazar. Küçük itkiye göre yavaş, büyüğe göre değilse madde "Tartışmalı" olur ve uyan sayılmaz; hal (sıralama) değişmez. geldi: fiyat bölgeye vardı mı. */
export function buyukYaz(h, b, duz, yukari, geldi) {
  if (!b) return h;
  const f = (x) => x.toLocaleString('tr-TR', { minimumFractionDigits: b.hane, maximumFractionDigits: b.hane }), yavas = duz >= b.sure, celiski = h.hal === 'yavas' && !yavas;
  const madde = h.madde.map((m) => (m.id !== 'yavas' ? m : { ...m, ...(celiski ? { ok: null, tartismali: true } : {}),
    metin: `${celiski ? 'Küçük dalgaya göre yavaş, büyük dalgaya göre değil. ' : ''}${m.metin} Bu itki daha büyük bir ${yukari ? 'yükselişin' : 'düşüşün'} parçası olabilir: başı ${f(b.price)}, ${sure(b.sure)} sürdü, 0,618'i ${f(b.giris)}. ${yavas ? 'Ona göre de yavaş.' : h.hal === 'hizli' ? 'Ona göre de hızlı.' : geldi ? 'Ona göre ise hızlı geldi.' : `Ona göre yavaş sayılması için ${sure(b.sure - duz)} daha gerekir.`}` }));
  return { ...h, madde, n: madde.filter((m) => m.ok === true).length, buyuk: { ...b, yavas } };
}

const uzun = (a, b) => (sure(a) === sure(b) ? 'Düzeltme itki kadar sürdü.' : 'Düzeltme itkiden uzun sürdü.');
/** Fiyat bölgeye gelmeden verilen RSI uyumunun notu (dersler.js rsiMadde ve ayrıntı ekranı). */
export const RSI_ERKEN = ' Fiyat henüz bölgede değil; gelince yeniden bakılır.';

const sure = (ms) => { const s = ms / 3600e3; return s >= 72 ? `${Math.round(s / 24)} gün` : s >= 1 ? `${Math.round(s)} saat` : `${Math.round(ms / 60e3)} dk`; };
/**
 * Taramadan sonra canlı fiyat bölgeye girdiyse sonuç o ana çekilir (tarama 15 dakikada bir): süre belli olur, son bacak sonraki taramaya kalır.
 * pts: [{ time, price }]; simdi: canlı fiyatın zamanı.
 */
export function hocaCanli(h, pts, simdi) {
  if (!h?.madde) return h;
  // Bölge dışındayken verilmiş RSI sözü geçersizleşir; yeniden okuma sonraki taramada
  const rsi = (m) => (m.id === 'rsi' && (m.simdilik || m.bekler) ? { ...m, simdilik: undefined, bekler: true, metin: `${m.metin.replace(RSI_ERKEN, '')} Fiyat bölgeye yeni geldi; sonraki taramada yeniden bakılır.` } : m);
  if (!h.madde.some((x) => x.id === 'c' && x.bekler) || !(pts?.length === 4)) return h.madde.some((m) => m !== rsi(m)) ? { ...h, madde: h.madde.map(rsi) } : h;
  const itki = pts[1].time - pts[0].time, duz = simdi - pts[1].time, yavas = duz >= itki;
  const madde = h.madde.map((m) => { if (m.id === 'rsi') return rsi(m); const { bekler, tartismali, ...x } = m; return (x.id === 'c' ? { ...x, bekler, metin: 'Fiyat bölgeye yeni geldi; sonraki taramada bakılır.' } : x.id === 'yavas' ? { ...x, ok: yavas, metin: `İtki ${sure(itki)}, düzeltme ${sure(duz)}. ${yavas ? uzun(itki, duz) : 'Bölgeye itkiden kısa sürede geldi; hoca böyle gelişi almaz.'}` } : x); });
  return buyukYaz({ ...h, madde, n: madde.filter((x) => x.ok === true).length, hal: yavas ? 'yavas' : 'hizli' }, h.buyuk, duz, pts[1].price > pts[0].price, true);
}
/** Geliş hızının adı; küçük ve büyük itki farklı söylüyorsa bunu söyler. */
export const gelisAdi = (h) => (h.hal === 'yavas' && h.buyuk && !h.buyuk.yavas ? 'Yavaş geliş?' : { yavas: 'Yavaş geliş', hizli: 'Hızlı geliş', bekle: 'Henüz erken' }[h.hal]);
/** [uyan, uymayan, belli olmayan] madde sayısı. Kurulumun var olma şartı olan maddeler (sart) sayılmaz; tartışmalı olan belli olmayana girer. */
export const hocaSay = (h) => [true, false, null].map((o) => h.madde.filter((x) => (!x.sart || x.tartismali) && (x.ok ?? null) === o).length);
/**
 * mum: kapanmış + canlı mumlar; pts: [P0, P1, A, B] ({ i, price }); giris: bölge ortası; atr; k: kurulumu bulan ZigZag eşiği.
 * say(a, b): bacağın alt dilimdeki sayımı (altdilim.js) → { cls, tf, pivots } | null; verilmezse kendi diliminde yarı eşikle
 * sayılır (ölçülen tanım budur); verilip net çıkmazsa "net sayılamadı" denir, kaba sayıma dönülmez. say verilince sonuçta ic: sayılan bacakların iç dönüşleri.
 * son: bakılan mum (vars. sonuncu); degdi: fiyat son mumda bölgede sayılsın mı (yoksa mumlardan bakılır).
 * → { madde: [{ id, ad, ok: true | false | null, bekler?, metin }], n, of, hal } ; hal: 'hizli' | 'bekle' | 'yavas'
 */
export function hocaKontrol({ mum, pts, giris, atr, k = 2, son = mum.length - 1, bolgeAtr = 0.35, say = null }, o = HOCA) {
  const [P0, P1, A, B] = pts, d = P1.price > P0.price ? 1 : -1, t = (i) => mum[i].time, esik = (k / 2) * atr, dip = (m) => (d === 1 ? m.low : m.high);
  const ic = [], bak = (a, b) => { const x = say?.(a, b); if (x) { if (x.pivots.length > 2) ic.push(x.pivots); return { cls: x.cls, piv: x.pivots, dil: ` (${x.tf} grafikte)`, not: x.olasi5 ? `net değil (${x.tf} grafikte): 3 parça gibi duruyor, 5 parça da sayılabilir` : x.cls === 'one' ? `dümdüz (${x.tf} grafikte): en büyük geri çekilme %${Math.round(x.geri * 100)}, içi ayırt edilmiyor` : null }; } return { cls: say ? null : legClass(mum, a, b, esik)?.cls ?? null, dil: '' }; };
  const yokM = say ? 'alt dilimlerde de net sayılamadı' : 'bu dilimde sayılamadı';
  let deg = null, uc = null;
  for (let i = B.i + 1; i <= son; i++) {
    if (deg == null && d * (dip(mum[i]) - giris) <= bolgeAtr * atr) deg = i;
    if (!uc || d * (dip(mum[i]) - uc.price) < 0) uc = { i, price: dip(mum[i]) };
  }
  const itki = t(P1.i) - t(P0.i), duz = t(deg ?? son) - t(P1.i), yavas = duz >= itki;
  const madde = [{ id: 'yavas', ok: yavas ? true : deg != null ? false : null, ...(yavas || deg != null ? {} : { bekler: true }),
    metin: `İtki ${sure(itki)}, düzeltme ${sure(duz)}. ${yavas ? uzun(itki, duz) : deg != null ? 'Bölgeye itkiden kısa sürede geldi; hoca böyle gelişi almaz.' : `Bölgeye en erken ${sure(itki - duz)} sonra gelirse yavaş sayılır.`}` }];
  const { cls: I, dil: Id, not: In } = bak(P0, P1), { cls: Ac, piv: Ap, dil: Ad, not: An } = bak(P1, A), b = Math.log(B.price / A.price) / Math.log(P1.price / A.price), yb = `B, A'nın %${Math.round(b * 100)} kadarını geri aldı`;
  madde.push({ id: 'itki', ...(I === 'five_ok' ? { ok: true, metin: `İtkinin içi 5 parça sayılıyor${Id}.` } : I === 'three' ? { ok: false, metin: `İtkinin içi 3 parça${Id}: bu hareket itki değil, düzeltme olabilir.` } : I === 'five_bad' ? { ok: false, metin: `İçi 5 parça${Id} ama dalga kuralı bozuk.` } : { ok: null, metin: `İtkinin içi ${In || yokM}.` }) });
  // Kuralı bozuk 5 parça itki olamaz (yalnız alt dilimde sayılınca bakılır; ölçülen tanımda "uymuyor"dur). 3. parça en kısaysa A 3'lüdür;
  // yalnız 4. parça 1'in alanına giriyorsa kama da olabilir: B çok derinse flat daha olası, değilse belli değil.
  const kr = say && Ac === 'five_bad' ? classifyPivots(Ap)?.rules : null, bozuk = kr ? (kr.w3NotShortest ? 'kama' : 'uclu') : null;
  const bes = Ac === 'five_ok', uclu = Ac === 'three' || bozuk === 'uclu';
  const yapi = bozuk === 'kama' ? (b >= o.zigzagB ? 'flat' : null) : uclu ? (b >= o.flatB ? 'flat' : 'wxy') : bes ? (b <= o.zigzagB ? 'zigzag' : null) : null;
  // A net sayılamadı ama B derin: A 3'lüyse flat olur; okuma verilir, madde "net değil" kalır.
  const belirsizA = say && Ac == null && b >= o.zigzagB, F = say && (yapi === 'flat' || belirsizA) ? flatYerleri(pts, uclu) : null;
  const eskiYapi = Ac === 'five_bad' ? false : yapi && !bozuk ? true : bes ? false : null, yapiOk = bozuk ? (bozuk === 'uclu' ? true : null) : eskiYapi, SON = ' Son bacak 5 parça gelirse flat (3-3-5), 3 parçada biterse W-X-Y.';
  // Kama ölçüsü (Ders 3): 4. parça, başlangıçtan 3'ün ucuna çekilen Fib'in 0,382–0,5'inden döner.
  const k4 = bozuk === 'kama' ? Math.log(Ap[4].price / Ap[3].price) / Math.log(Ap[0].price / Ap[3].price) : null;
  const bozukMetin = bozuk && `A'nın içi${Ad} 5 parça ama ${bozuk === 'uclu' ? `en kısası 3. parça: itki sayılmaz, 3'lü okunur. ${b >= o.flatB ? `B de derin: flat olabilir.${SON}` : 'B %70\'e ulaşmadı: art arda iki düzeltme (W-X-Y) olabilir. Son bacak 3 parça beklenir.'}` : `4. parça 1'in alanına giriyor: ${k4 >= 0.382 && k4 <= 0.5 ? '3\'lü de olabilir, kama da' : '3\'lü daha olası, kama ölçüsü tutmuyor'}. ${b >= o.zigzagB ? `Derse göre B bu kadar derinken flat daha olası.${SON}` : b >= o.flatB ? 'Flat mı zikzak mı belli değil.' : 'Zikzak mı W-X-Y mi belli değil.'}`}`;
  madde.push({ id: 'yapi', ok: yapiOk, ...(yapiOk !== eskiYapi ? { eski: eskiYapi } : {}), metin: `${yb}. ${bozuk ? bozukMetin : `${Ad && !An ? `A'nın içi${Ad} sayıldı. ` : ''}${yapi === 'flat' ? `A 3 parça ve B derin: flat olabilir.${SON}` : yapi === 'wxy' ? 'A 3 parça ama B %70\'e ulaşmadı: art arda iki düzeltme (W-X-Y). Son bacak 3 parça beklenir.' : yapi === 'zigzag' ? 'A 5 parça: zikzak düzeltme (5-3-5). Son bacak 5 parça beklenir.' : bes ? 'A 5 parça iken B bu kadar derin olmaz; sayım şüpheli.' : Ac === 'five_bad' ? 'A\'nın içi dalga kuralına uymuyor.' : `A'nın içi ${An || yokM}.${belirsizA ? ' B derin: A 3\'lüyse bu flat olur.' : ''}`}`}` });
  const { cls: C, dil: Cd, not: Cn } = deg != null && uc && uc.i > B.i ? bak(B, uc) : { cls: null, dil: '', not: null }, bek = yapi === 'wxy' ? 3 : 5;
  // Kama ve sığ B: zikzak (C 5'li) da W-X-Y (Y 3'lü) de olabilir; son bacağın parça sayısı hüküm vermez.
  const sig = bozuk === 'kama' && b < o.flatB && (C === 'five_ok' || C === 'three'), cEski = bozuk && b < o.flatB && deg != null && (C === 'five_ok' || C === 'three') ? { eski: C === 'five_ok' } : {};
  madde.push({ id: 'c', ...cEski, ...(deg == null ? { ok: null, bekler: true, metin: 'Fiyat bölgeye gelince bakılır.' } : sig ? { ok: null, metin: `Son bacak ${C === 'three' ? 3 : 5} parça${Cd}: zikzakta 5, W-X-Y'de 3 beklenir; hangisi olduğu belli değil.` } : C === 'five_ok' ? { ok: bek === 5, metin: bek === 5 ? `Son bacak 5 parçayı tamamlamış görünüyor${Cd}.` : `Son bacak 5 parça${Cd}; W-X-Y'de 3 parça beklenirdi.` } : C === 'three' ? { ok: bek === 3, metin: bek === 3 ? `Son bacak 3 parça${Cd}, W-X-Y'ye uyuyor.` : `Son bacak şimdilik 3 parça${Cd}: 5. parça eksik olabilir${F ? ' ya da yapı W-X-Y\'dir' : ''}; hoca burada bekler.` } : C === 'five_bad' ? { ok: false, metin: `Son bacağın içi${Cd} dalga kuralına uymuyor.` } : { ok: null, metin: `Son bacağın içi ${Cn || yokM}.` }) });
  const ek = destekler({ mum, pts, giris, atr, son }, o), s236 = ilkBacak236(P1, A), hn = Math.max(...[P0, P1, A, B].map((p) => (String(+p.price).split('.')[1] || '').length));
  const yer236 = ek.some((x) => x.id === 'ic') ? '' : ` İlk bacağın −0,236'sı ${s236.toLocaleString('tr-TR', { minimumFractionDigits: hn, maximumFractionDigits: hn })}, girişle aynı yerde değil.`;
  madde.push({ id: 'destek', ok: ek.some((x) => x.id !== 'ic'), metin: ek.length === 1 && ek[0].id === 'ic' ? 'Yalnız ilk bacağın −0,236\'sı aynı yerde. B çok derin olduğunda 1,272 ile kendiliğinden çakışır, ayrı ölçü sayılmaz.' : ek.length ? `0,618 ve 1,272 dışında aynı yerde: ${ek.map((x) => x.ad).join(', ')}.${yer236}` : `0,618 ve 1,272 dışında aynı yere düşen ölçü yok.${yer236}`, ek: ek.map((x) => x.id) });
  // C'nin 1,618 sınırı: A 5'liyse her B'de, değilse B %70'i bulduysa (altı W-X-Y olabilir, derste Y için sınır yazmaz).
  const sinir = say && (bes || b >= o.flatB) ? flatYerleri(pts, false).sinir : null, h = { madde: madde.map((m) => ({ id: m.id, ad: HOCA_AD[m.id], ...m })), n: madde.filter((m) => m.ok === true).length, of: madde.length, yapi, ...(F ? { flat: F } : {}), ...(sinir ? { sinir } : {}), ...(say ? { alt: true } : {}), ...(ic.length ? { ic } : {}), hal: yavas ? 'yavas' : deg != null ? 'hizli' : 'bekle' };
  return sinir && uc && d * (uc.price - sinir) < 0 ? cDegil(h) : h;
}
