// Çizim katmanları (saf, DOM yok): tarayıcı sinyalinin `draw` talimatı ve ölçü noktaları → grafikte tek tek açılan katman.
// Noktalar motorun bulduğu tepe ve dipler; burada yeni bir dalga ya da bacak aranmaz. Yalnız iç sayım (bacağın içi kaç parça) bilgi
// olarak eklenir: aynı ZigZag, yarı eşik (src/ew/innerCount.js). Puanı ve planı değiştirmez.
//
// Katman = { id, ad, renk, cizgi: [{ p: [{t, f}], tur: 'ana' | 'ic' | 'kesik' }], nokta: [{ t, f, ust, ad }], seviye: [{ f, t, ad, ana, fiyat?: adın yanına sayı, alt?: ad çizginin altında, sol?: ad çizginin başında }],
//            kutu: [{ t, t2, lo, hi, ad }], bas: en eski zaman, uclar: ölçeğe girecek fiyatlar, metin: [satır], sayim: [{ ad, hal, metin }] }
import { legClass } from '../../ew/innerCount.js';
import { altSayim } from '../../scan/altdilim.js';
import { tersKanal, gidisGelis, KANAL, EN_AZ_GIDIS } from '../../scan/kanal.js';
import { atr as atrDizi } from '../../data/indicators.js';
import { fillAtr } from '../../core/zigzag.js';
import { TIMEFRAMES } from '../../data/okx.js';
import { sayi, yuzde, cevir, notOku } from './bicim.js?v=1';

export const RENK = { elliott: '#ffd166', fib: '#5cc8ff', harmonic: '#ff8fd0', pattern: '#ffa05c', smc: '#8fb4ff', divergence: '#7fe7d2', candle: '#ffc48a', wyckoff: '#ff9f9f', indicator: '#cfc9dc' };
const SIRA = ['elliott', 'fib', 'harmonic', 'pattern', 'divergence', 'wyckoff', 'smc', 'candle', 'indicator'];
const ORAN = [0, 0.382, 0.5, 0.618, 0.786, 1], oranTxt = (r) => String(r).replace('.', ',');
/** İç sayımda kalıbın beklediği parça sayıları (bacak başına). */
const BEKLENEN = { zigzag: [5, 3, 5], flat: [3, 3, 5], impulse: [5, 3, 5, 3, 5], triangle: [3, 3, 3, 3, 3], wxy: [3, 3, 3] };
const HAL = { uyuyor: 'uyuyor', uymuyor: 'uymuyor', belirsiz: 'net değil' };

/** Bacağın içi beklenen sayıya uyuyor mu. c: legClass sonucu. */
export function sayimHali(c, beklenen) {
  if (!c) return { hal: 'belirsiz', metin: 'sayılamadı' };
  const metin = c.cls === 'one' ? (c.tf ? `dümdüz, en büyük geri çekilme ${yuzde(c.geri * 100, 0)} (${c.tf})` : 'tek parça, bu dilimde içi görünmüyor') : c.cls === 'five_bad' ? '5 parça ama Elliott kuralı bozuk' : c.cls === 'seven' ? 'çok parçalı, sayılamadı' : `${c.m} parça`;
  if (c.cls === 'one' || c.cls === 'seven') return { hal: 'belirsiz', metin };
  if (c.tf) return { hal: (beklenen === 5 && c.cls === 'five_ok') || (beklenen === 3 && c.cls === 'three') ? 'uyuyor' : 'uymuyor', metin: `${metin} (${c.tf})` };
  return { hal: (beklenen === 5 && c.cls === 'five_ok') || (beklenen === 3 && c.cls === 'three') ? 'uyuyor' : 'uymuyor', metin };
}
/** Bacakların iç sayımı → { cizgi, sayim }. nk: [{ i, price }], ad: bacak adları. */
function icSayim(nk, adlar, beklenen, mum, esik, alt, tf) {
  const cizgi = [], sayim = [];
  for (let j = 1; j < nk.length; j++) {
    const z = (p) => ({ time: mum[Math.max(0, Math.min(mum.length - 1, p.i))].time, price: p.price }), x = alt && altSayim(alt, tf, z(nk[j - 1]), z(nk[j])), c = x?.cls ? { ...x, pivots: x.pivots.map((p) => ({ t: p.time, price: p.price })) } : esik > 0 ? legClass(mum, nk[j - 1], nk[j], esik) : null, b = beklenen?.[j - 1];
    if (c && c.m > 1 && (!alt || x?.cls)) cizgi.push(c.pivots);           // net olmayan sayım çizilmez
    const h = b && sayimHali(c, b); if (h) sayim.push({ ad: adlar[j], beklenen: b, ...h, ...(alt && !x?.cls ? { hal: 'belirsiz', metin: x ? `3 parça gibi, 5 de sayılabilir (${x.tf})` : 'alt dilimlerde de net sayılamadı' } : {}) });
  }
  return { cizgi, sayim };
}

/**
 * sinyal: tarama sinyali (draw, meta). x: { mum: [{time, high, low}], atr, hane, plan: [plan fiyatları] }.
 * Çizilecek bir şeyi yoksa null.
 */
export function katmanOf(sinyal, { mum, atr, hane = 4, plan = [], alt = null, tf = null }) {
  if (!mum?.length) return null;
  const s = sinyal, m = s.meta || {}, son = mum.length - 1, T = (i) => mum[Math.max(0, Math.min(son, Math.round(i)))].time, F = (p) => sayi(p, hane);
  const K = { id: s.id, ad: cevir(s.name).replace(/^EW /, '').replace(/^dalga/, 'Dalga').replace(' 📐', ', ders kitabı ') + (m.bacaklar?.length > 1 ? ` ${oranTxt(m.a.r)} + ${oranTxt(m.b.r)}` : ''), grup: s.group, renk: RENK[s.group] || RENK.indicator, cizgi: [], nokta: [], seviye: [], kutu: [], metin: [], sayim: [] };
  const cz = (p, tur = 'ana') => K.cizgi.push({ tur, p: p.map((q) => ({ t: q.t ?? T(q.i), f: q.price })) });
  const nk = (q, ad, ust) => K.nokta.push({ t: q.t ?? T(q.i), f: q.price, ad, ust });
  /** Fib merdiveni: 0 = bacağın ucu, 1 = başı. ana: öne çıkan oranlar. */
  const G = (a, b, r) => (m.log ? Math.exp(Math.log(b) - r * Math.log(b / a)) : b - r * (b - a));   // a→b bacağının b'den r geri çekilmesi
  const merdiven = (a, b, ana, oranlar = ORAN) => { for (const r of [...new Set([...oranlar, ...ana])]) K.seviye.push({ f: G(a.price, b.price, r), t: b.t ?? T(b.i), ad: r === 0 || r === 1 ? '' : oranTxt(r), ana: ana.includes(r) }); };

  if (m.ders === 'd4') {                                                  // 4. dalga: 0-1-2-3 ve 2→3'ün Fib'i
    const p = m.points, d = s.direction === 'long' ? 1 : -1;
    cz(p); cz([p[3], { i: son, price: s.entry }], 'kesik'); p.forEach((q, j) => nk(q, String(j), j % 2 ? d > 0 : d < 0)); K.nokta.push({ t: T(son), f: s.entry, ad: '4?', ust: d < 0 });
    merdiven(p[2], p[3], [0.382], [0.382, 0.5]); K.seviye.forEach((q) => { q.fiyat = true; q.alt = q.ana === d < 0; });   // ad bandın dış yanında
    K.seviye.push({ f: G(p[2].price, p[3].price, -0.236), t: p[3].t ?? T(p[3].i), ad: '−0,236', ana: false, sol: true });
    K.metin.push(`1. dalga ${F(p[0].price)} → ${F(p[1].price)}, 3. dalga ${F(p[2].price)} → ${F(p[3].price)}.`, `2'den 3'e çekilen Fib'in 0,382'si ${F(G(p[2].price, p[3].price, 0.382))}, 0,5'i ${F(G(p[2].price, p[3].price, 0.5))}.`, 'Oranlar log ölçekte, hocanın ayarı.');
  } else if (m.ders) {                                                    // X'ten giriş ve üçgenin E'si: noktalar dersteki adlarıyla
    const p = m.points, d = s.direction === 'long' ? 1 : -1, ad = m.ders === 'x' ? ['0', 'W', 'a', 'b'] : ['', '0', 'A', 'B', 'C', 'D'], hedef = { i: son, price: s.entry };
    cz(p); cz([p.at(-1), hedef], 'kesik'); if (m.ders === 'e') { cz([p[2], p[4]], 'ic'); cz([p[1], p[3], p[5]], 'ic'); }
    p.forEach((q, j) => nk(q, ad[j], j % 2 ? d > 0 : d < 0)); K.nokta.push({ t: T(son), f: s.entry, ad: m.ders === 'x' ? 'X?' : 'E?', ust: d < 0 });
    if (m.ders === 'x') { merdiven(p[0], p[1], [m.retr], [m.retr]); const le = p[3].price * (p[2].price / p[1].price) ** m.ext; K.seviye.push({ f: le, t: p[3].t ?? T(p[3].i), ad: `${oranTxt(m.ext)} × a`, ana: true }); K.metin.push(`W ${F(p[0].price)} → ${F(p[1].price)}. X'in içi: a ${F(p[2].price)}, b ${F(p[3].price)}, son bacak girişe iniyor sayılır.`.replace('iniyor', d > 0 ? 'iniyor' : 'çıkıyor')); }
    else K.metin.push(`Üçgen: 0 ${F(p[1].price)} · A ${F(p[2].price)} · B ${F(p[3].price)} · C ${F(p[4].price)} · D ${F(p[5].price)}.`, `E, D'den 0,618 × C uzakta: ${F(s.entry)}.`);
    K.metin.push('Oranlar log ölçekte, hocanın ayarı.');
  } else if (m.points?.length === 4 && m.ext) {                                  // Fib kesişimi: itki 0-1, düzeltme A-B
    const [P0, P1, A, B] = m.points, d = P1.price > P0.price ? 1 : -1, le = m.log ? B.price * (A.price / P1.price) ** m.ext : B.price - d * m.ext * Math.abs(P1.price - A.price);
    cz([P0, P1]); cz([P1, A, B]); cz([B, { i: son, price: s.entry }], 'kesik');
    nk(P0, 'İtki başı', d < 0); nk(P1, 'İtki ucu', d > 0); nk(A, 'A', d < 0); nk(B, 'B', d > 0);
    merdiven(P0, P1, [m.retr]); K.seviye.push({ f: le, t: B.t ?? T(B.i), ad: `${oranTxt(m.ext)} × A`, ana: true });
    K.metin.push(`İtki ${F(P0.price)} → ${F(P1.price)}. Bunun ${oranTxt(m.retr)} geri çekilmesi ${F(G(P0.price, P1.price, m.retr))}.`, `A bacağı ${F(P1.price)} → ${F(A.price)}, B ${F(B.price)}. B'den ${oranTxt(m.ext)} × A uzantısı ${F(le)}.`, 'İki ölçü aynı yere düştüğü için giriş orada.', ...(m.log ? ['Oranlar log ölçekte, hocanın ayarı. TradingView\'da "Log ölçeğine göre Fib seviyeleri" açıkken aynı çıkar.'] : []));
  } else if (m.bacaklar?.length) {                                        // Fib seviyesi / çakışması / hedefi
    const sec = m.a ? [m.a, m.b] : [{ leg: 0, r: m.r, kind: /\|ext\|/.test(s.id) ? 'ext' : 'retr' }];
    m.bacaklar.forEach(([a, b], j) => {
      const l = sec.filter((x) => (m.a ? x.leg === j : true)); cz([a, b], j ? 'ic' : 'ana'); const ek = m.a ? ['', ''] : l[0]?.kind === 'ext' ? ['0', '1'] : ['1', '0']; nk(a, ek[0], a.price > b.price); nk(b, ek[1], b.price > a.price);
      for (const x of l) if (x.kind === 'ext') K.seviye.push({ f: G(b.price, a.price, x.r), t: T(b.i), ad: oranTxt(x.r), ana: true });
      const g = l.filter((x) => x.kind === 'retr').map((x) => x.r); if (g.length) merdiven(a, b, g, m.a ? [] : ORAN);
      K.metin.push(`${m.bacaklar.length > 1 ? (j ? 'Önceki bacak' : 'Son bacak') : 'Ölçülen bacak'} ${F(a.price)} → ${F(b.price)}: ${l.map((x) => `${oranTxt(x.r)} ${x.kind === 'ext' ? 'uzantısı' : 'geri çekilmesi'} ${F(x.kind === 'ext' ? G(b.price, a.price, x.r) : G(a.price, b.price, x.r))}`).join(', ')}.`);
    });
  } else {
    // Planın kendi seviyeleri grafikte zaten var; aynı çizgi ikinci kez çizilmez.
    const planda = (p) => plan.some((y) => Number.isFinite(y) && Math.abs(y - p) <= Math.abs(p) * 2e-4);
    for (const q of s.draw || []) {
      if (q.kind === 'line' && q.points?.length > 1) cz(q.points, q.style && q.style !== 'solid' ? 'kesik' : 'ana');
      else if (q.kind === 'marker') { const i = Math.max(0, Math.min(son, Math.round(q.i))), ust = q.position === 'aboveBar'; nk({ i, price: Number.isFinite(q.price) ? q.price : ust ? mum[i].high : mum[i].low }, cevir(q.text || ''), ust); }
      else if (q.kind === 'box') K.kutu.push({ t: T(q.from), t2: T(q.to), lo: q.lo, hi: q.hi, ad: cevir(q.label || '') });
      else if (q.kind === 'hline' && !planda(q.price) && !(s.group === 'elliott' && /^(giriş|stop|h[12])/i.test(q.label || ''))) K.seviye.push({ f: q.price, t: null, ad: cevir(q.label || '').replace(/^EW (.)/, (_, c) => c.toLocaleUpperCase('tr-TR')).replace(/^Hedef$/, 'Kalıp hedefi'), ana: true });
    }
    if (s.group === 'elliott') elliott();
    else {
      const ad = K.nokta.filter((q) => q.ad), cz0 = K.cizgi.find((c) => c.p.length > 2)?.p;   // ölçü noktaları: harfli, yoksa kırılma sırasıyla
      if (ad.length > 1) K.metin.push(ad.map((q) => `${q.ad}: ${F(q.f)}`).join(' · ')); else if (cz0?.length <= 7) K.metin.push(`Noktalar: ${cz0.map((q) => F(q.f)).join(' → ')}`);
      if (s.note) K.metin.push(notOku(s.note));
    }
  }
  function elliott() {
    const ana = s.draw?.find((q) => q.kind === 'line')?.points, ad = (s.draw || []).filter((q) => q.kind === 'marker').map((q) => q.text); if (!ana) return;
    K.metin.push(ana.map((p, j) => `${ad[j] ?? j}: ${F(p.price)}`).join(' · '));
    const boy = (j) => Math.abs(ana[j].price - ana[j - 1].price), abc = ['zigzag', 'flat'].includes(m.pattern);
    if (abc && ana.length > 2) K.metin.push(`B, A'nın ${yuzde((boy(2) / boy(1)) * 100, 0)} kadarını geri aldı${ana.length > 3 ? `; C, A'nın ${sayi(boy(3) / boy(1), 2)} katı` : ''}.`);
    const w3 = m.plan ? (ana.length === 5 ? { zigzag: [5, 5, 3, 5], flat: [5, 3, 3, 5] }[m.abc] : [5]) : null, bek = w3 || (/^EW Ending/.test(s.name) ? [3, 3, 3, 3, 3] : BEKLENEN[m.pattern]), k = m.sensitivity || 2;
    const ic = icSayim(ana, ad, bek, mum, (k / 2) * atr, alt, tf);
    for (const p of ic.cizgi) cz(p, 'ic');
    K.sayim = ic.sayim;
    const u = K.sayim.filter((x) => x.hal === 'uyuyor').length;
    if (K.sayim.length) K.sayimOzet = `${m.pattern === 'zigzag' ? '5-3-5' : m.pattern === 'flat' ? '3-3-5' : 'Kalıp adı'} ana noktalardan geliyor; tarayıcı bacakların içini saymadan bu adı verir. ${alt ? 'Alt dilimdeki' : 'İnce'} sayımda ${K.sayim.length} bacağın ${u} tanesi uyuyor.`;
  }
  for (const p of m.ic || []) cz(p, 'ic');                                // dalgaların alt dilimde sayılan içi
  if (!K.cizgi.length && !K.nokta.length && !K.kutu.length && !K.seviye.length) return null;
  const zaman = [...K.cizgi.flatMap((c) => c.p.map((q) => q.t)), ...K.nokta.map((q) => q.t), ...K.kutu.map((q) => q.t)];
  K.bas = zaman.length ? Math.min(...zaman) : null;
  if (m.ders === 'd4') { const [a, , , b] = m.points.map((q) => q.t ?? T(q.i)); K.bas = 2 * a - b; }   // 0'ın solunda 0→3 süresi kadar mum: 0 hareketin başı mı görülsün
  K.uclar = [...K.cizgi.flatMap((c) => c.p.map((q) => q.f)), ...K.nokta.map((q) => q.f), ...K.kutu.flatMap((q) => [q.lo, q.hi])].filter(Number.isFinite);
  return K;
}
/**
 * Kanal çizimi: büyük kanal (işlem yönüne ters eğimli, src/scan/kanal.js) ve düzeltmenin kendi küçük kanalı (itki ucu–B çizgisi ile A'dan geçen
 * paraleli). İkisi de ancak belirginse çizilir: fiyat iki çizgi arasında yeterince (EN_AZ_GIDIS) sırayla dönmüş, en az KANAL.enAzMum mum sürmüş ve canlı fiyat hâlâ içinde. Yalnız gösterim: puana, karta, takibe ve bota girmez (ölçümü docs/arastirma/on-kayit-kanal-yolda.md, geçmedi).
 * mum: mumlar (sonuncusu açık olabilir); pts: kurulumun dört noktası [{ time, price }] ya da null. Kanal yoksa null.
 */
export function kanalKatmani({ mum, yon, tf, hane = 4, pts = null, simdi = Date.now() }) {
  const son = mum.length - 1; if (son < 40) return null;
  const kapali = mum[son].time + (TIMEFRAMES[tf]?.ms || 0) > simdi ? son - 1 : son, d = yon === 'short' ? -1 : 1, F = (p) => sayi(p, hane);
  const atr = fillAtr(atrDizi(mum.map((c) => c.high), mum.map((c) => c.low), mum.map((c) => c.close), 14));
  const K = { id: 'kanal', ad: '', grup: 'kanal', renk: RENK.pattern, cizgi: [], nokta: [], seviye: [], kutu: [], metin: [], sayim: [], sinir: [] };
  const cz = (i, p, e, tur) => K.cizgi.push({ tur, p: [{ t: mum[i].time, f: p }, { t: mum[son].time, f: p + e * (son - i) }] });
  // Belirgin kanal: çizgilerin ikisinden de sırayla dönülmüş, son kapanış ve düzeltmenin %90'ı içeride. Üç noktadan her zaman bir "kanal" geçer; o çizilmez.
  const D = mum.slice(0, kapali + 1), A_ = atr.slice(0, kapali + 1), belirgin = (enAz, bas, ust, alt, oran = 0) => {
    const ic = (i) => D[i].close <= ust(i) + 0.5 * A_[i] && D[i].close >= alt(i) - 0.5 * A_[i];
    if (!ic(kapali) || kapali - bas < KANAL.enAzMum || !(mum[son].close <= ust(son) && mum[son].close >= alt(son)) || gidisGelis({ mum: D, atr: A_, bas, ust, alt }) < enAz) return false;
    let n = 0; for (let i = bas; i <= kapali; i++) n += ic(i); return n >= oran * (kapali - bas + 1);
  };
  let b = tersKanal({ mum, atr, d, son: kapali });
  if (b) { const on = (i) => b.simdi + b.egim * (i - kapali), ar = (i) => on(i) - d * b.gen; if (!belirgin(EN_AZ_GIDIS.buyuk, b.a.i, d === 1 ? on : ar, d === 1 ? ar : on)) b = null; }
  if (b) {
    const g = d * b.gen, on = b.simdi + b.egim * (son - kapali), [ust, alt] = d === 1 ? [on, on - g] : [on - g, on];
    cz(b.a.i, b.a.price, b.egim, 'ana'); cz(b.a.i, b.a.price - g, b.egim, 'ana'); cz(b.a.i, b.a.price - g / 2, b.egim, 'kesik');
    K.sinir.push(['büyük', ust, alt]);
    K.metin.push(`Büyük kanal ${Math.abs(b.egim) * (kapali - b.a.i) < 0.25 * b.gen ? 'neredeyse yatay' : d === 1 ? 'alçalıyor' : 'yükseliyor'}: üst çizgisi şu an ${F(ust)}, alt çizgisi ${F(alt)}. Fiyat ${d === 1 ? 'üst' : 'alt'} çizgisinden ${b.on.length} kez döndü.`);
  }
  if (pts?.length === 4) {
    const [, P, A, B] = pts.map((p) => ({ i: mum.findIndex((c) => c.time === p.time), price: p.price }));
    if (P.i >= 0 && A.i > P.i && B.i > A.i) {
      const e = (B.price - P.price) / (B.i - P.i), L = (i) => P.price + e * (i - P.i), M = (i) => A.price + e * (i - A.i), on = L(son), ar = M(son);
      if (belirgin(EN_AZ_GIDIS.kucuk, P.i, (i) => Math.max(L(i), M(i)), (i) => Math.min(L(i), M(i)), 0.9)) {
        cz(P.i, P.price, e, 'ic'); cz(P.i, A.price - e * (A.i - P.i), e, 'ic');
        K.sinir.push(['küçük', Math.max(on, ar), Math.min(on, ar)]);
        K.metin.push(`Küçük kanal düzeltmenin kendisi: üst çizgisi şu an ${F(Math.max(on, ar))}, alt çizgisi ${F(Math.min(on, ar))}.`);
      }
    }
  }
  if (!K.cizgi.length) return null;
  K.ad = K.metin.length > 1 ? 'Kanallar' : 'Kanal';
  K.metin.push('Yalnız çizim, giriş sebebi değil: ölçümde kanal çizgisi sonucu değiştirmedi.');
  K.bas = Math.min(...K.cizgi.map((c) => c.p[0].t)); K.uclar = K.cizgi.flatMap((c) => c.p.map((q) => q.f));
  return K;
}
/** Canlı fiyat kanalın neresinde: tek cümle. Ekran fiyatla birlikte yeniler. */
export function kanalYeri(K, fiyat) {
  if (!K?.sinir?.length || !Number.isFinite(fiyat)) return '';
  const tek = K.sinir.length === 1, dis = K.sinir.filter(([, u, a]) => fiyat > u || fiyat < a);
  if (!dis.length) return `Fiyat şu an ${tek ? 'kanalın' : 'iki kanalın da'} içinde.`;
  if (dis.length === 2 && (fiyat > dis[0][1]) === (fiyat > dis[1][1])) return `Fiyat şu an iki kanalın da ${fiyat > dis[0][1] ? 'üstünde' : 'altında'}.`;
  return `Fiyat şu an ${dis.map(([ad, u]) => `${ad} kanalın ${fiyat > u ? 'üst çizgisinin üstünde' : 'alt çizgisinin altında'}`).join(', ')}.`;
}
/** Takip kaydıyla saklanacak çizimler: kurulumu oluşturan ana kalıplar, en çok 4. Zaman ve fiyatla saklandığı için sonradan da çizilir. */
export const saklanacak = (katlar) => katlar.filter((K) => ['elliott', 'fib', 'harmonic', 'pattern'].includes(K.grup)).slice(0, 4);
export const halMetni = (h) => HAL[h] || h;

/** Kurulum kartının Fib sinyali: sunucu yalnız noktaları gönderir (zamanlı) → aynı katman. */
export function kurulumSinyali(k) {
  const o = /([\d,.]+)×([\d,.]+)/.exec(k.sig.name) || [], x = (y, v) => +(String(y || v).replace(',', '.'));
  return { ...k.sig, meta: { retr: x(o[1], 0.618), ext: x(o[2], 1.272), ...k.sig.meta, points: k.pts.map((p) => ({ t: p.time, price: p.price })), ic: k.hoca?.ic?.map((l) => l.map((p) => ({ t: p.time, price: p.price }))) } };
}
/** Çizilebilen sinyaller, önem sırasıyla (Elliott, Fib, harmonik, formasyon, ...). */
export const katmanlarOf = (sinyaller, x) => sinyaller.map((s) => { try { return katmanOf(s, x); } catch (e) { console.warn('Çizim', s.id, e); return null; } }).filter(Boolean).sort((a, b) => SIRA.indexOf(a.grup) - SIRA.indexOf(b.grup)).map((K, i, l) => { const n = l.slice(0, i).filter((q) => q.ad === K.ad).length; return n ? { ...K, ad: `${K.ad} (${n + 1})` } : K; });

/** Katman → gelişmiş grafiğin (chart.js) çizim talimatları. */
export function talimat(K, mum) {
  const I = (t) => { let i = mum.findIndex((c) => c.time > t); return i < 0 ? mum.length - 1 : Math.max(0, i - 1); }, son = mum.length - 1;
  return { id: K.id, name: K.ad, draw: [
    ...K.cizgi.map((c) => ({ kind: 'line', color: K.renk + (c.tur === 'ic' ? '99' : ''), style: c.tur === 'kesik' ? 'dashed' : 'solid', points: c.p.map((q) => ({ i: I(q.t), price: q.f })) })),
    ...K.seviye.map((v) => (v.ana ? { kind: 'hline', price: v.f, color: K.renk, label: v.ad, style: 'dashed' } : { kind: 'line', points: [{ i: I(v.t), price: v.f }, { i: son, price: v.f }], color: `${K.renk}66`, style: 'dotted' })),
    ...K.kutu.map((q) => ({ kind: 'box', from: I(q.t), to: I(q.t2), lo: q.lo, hi: q.hi, color: K.renk, label: q.ad })),
    ...K.nokta.map((q) => ({ kind: 'marker', i: I(q.t), price: q.f, position: q.ust ? 'aboveBar' : 'belowBar', shape: 'circle', color: K.renk, text: q.ad })),
  ] };
}
