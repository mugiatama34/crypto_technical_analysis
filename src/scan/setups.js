// Fi açılış ekranının kurulumları: bildirimleri gönderen kuralın (bot/fibalert.js clustersOf, 0,618×1,272) fiyata yakın sonuçları.
// Sunucu (GET api/kurulumlar) ve sunucusuz sayfa aynı işlevi kullanır; ekrandaki sayılar takibe alınca dondurulanla aynıdır (makeWatch).
import { clustersOf, FIB_ALERT_DEFAULTS } from '../../bot/fibalert.js';
import { buildPlan, PLAN_DEFAULTS } from '../../bot/plan.js';
import { GEVSEK } from './gevsek.js';
import { hocaKontrol, buyukItki, buyukYaz } from './hoca.js';
import { dersAdaylari, rsiOku, rsiMadde } from './dersler.js';
import { D4, d4Adaylari, d4Madde, ucuncuMu } from './dalga4.js';
import { makeContext } from './context.js';
import { altSayim, altCek } from './altdilim.js';
import { donusOku, bolgeDegme } from './donus.js';
import { TIMEFRAMES } from '../data/okx.js';

export const KURULUM_MUM = 130; // grafik için gönderilen mum sayısı
/** Fi'nin kuralı: botun kesişim kuralı + hocanın ayarı (log ölçek, ikinci hedef −0,236). Bot ve Telegram FIB_ALERT_DEFAULTS ile kalır. */
export const FI_KURAL = { ...FIB_ALERT_DEFAULTS, fib: { log: true, tp2Ext: 0.236 } };

/** Kurulum → makeWatch / buildPlan / checklist'in beklediği satır (best: yalnız bu kesişim). */
export const satirOf = (k) => ({ coin: k.coin, instId: k.instId, tf: k.tf, price: k.fiyat, atr: k.atr, score: k.puan, direction: k.yon, mtf: null, trend: null, best: { zone: k.sig.zone, score: k.puan, direction: k.yon, groups: [k.sig.group], signals: [k.sig] } });

/** Tarama satırının { coin, instId, tf, candles, live } yakın kurulumları (planı kurulamayan atılır). */
export function kurulumlarOf(satir, o = FI_KURAL, alt = null) {
  const mum = satir.live ? [...satir.candles, satir.live] : satir.candles, z = (p) => ({ time: mum[p.i].time, price: p.price });
  const say = alt && Object.keys(alt).length ? (a, b) => altSayim(alt, satir.tf, z(a), z(b)) : null;   // dalganın içi alt dilimde sayılır
  // Dönüş teyidi yalnız gösterimdir (donus.js); alt mum yoksa 'veri'
  const donus = (k) => { const d = k.yon === 'long' ? 1 : -1, t = k.pts.at(-1).time; return { ...k, donus: donusOku({ alt, tf: k.tf, d, atr: k.atr, bas: bolgeDegme(mum, mum.findIndex((m) => m.time === t), k.sig.entry, d, o.zoneAtr * k.atr) }) }; };
  return [...d4Notlu(kesisimler(satir, o, say), satir, o, alt), ...dersKurulumlari(satir, o, say), ...d4Kurulumlari(satir, o, say)].map(donus);
}
/** Kesişim kartlarına "bu itki 3. dalga olabilir" okuması (dalga4.js ucuncuMu) eklenir: k.d4. Yalnız ayrıntıda not ve çizim. */
function d4Notlu(l, satir, o, alt) {
  if (!l.length) return l; const ctx = makeContext({ candles: satir.candles, live: satir.live || null, tf: satir.tf, symbol: satir.coin });
  return l.map((k) => { const d4 = ucuncuMu({ ctx, ks: o.ks, tf: satir.tf, pts: k.pts, alt }); return d4 ? { ...k, d4 } : k; });
}
/**
 * Stopu takip sınırından (PLAN_DEFAULTS.maxRiskPct) uzak olduğu için kart olmayan kurulumlar (kesişim, X'ten giriş, üçgenin E'si, 4. dalga); öteki her şart aynı.
 * Yalnız bilgi: ayrı listede durur (`engel` alanı dolu), bildirilmez, takibe alınmaz, hoca kaydına girmez.
 */
export function uzakStoplar(satir, o = FI_KURAL, alt = null) {
  const mum = satir.live ? [...satir.candles, satir.live] : satir.candles, z = (p) => ({ time: mum[p.i].time, price: p.price });
  const say = alt && Object.keys(alt).length ? (a, b) => altSayim(alt, satir.tf, z(a), z(b)) : null;
  return [...d4Notlu(kesisimler(satir, o, say, true), satir, o, alt), ...dersKurulumlari(satir, o, say, true), ...d4Kurulumlari(satir, o, say, true)];
}
/** Kartlar ve stopu uzak olanlar. Alt mumlar ayrı çekilir: eski bir uzak kurulum kartın alt dilim sayımını değiştirmesin. ayir() ile ayrılır. */
export const hepsiAlt = async (satir, cek, o = FI_KURAL, sure = 8000) => (await Promise.all([kurulumlarOf, uzakStoplar].map((of) => kurulumlarAlt(satir, cek, o, sure, of)))).flat();
/** Tek engeli stop uzaklığı olan plan → sınırsız plan ve engel; değilse null. */
const engelliPlan = (k) => { const g = buildPlan(satirOf(k), { ...GEVSEK, maxRiskPct: Infinity }); return g.ok ? { g, engel: { stopYuzde: (Math.abs(g.entry - g.stop) / g.entry) * 100, sinir: PLAN_DEFAULTS.maxRiskPct } } : null; };
const noktalar = (k) => k.pts.map((p) => +Number(p.price).toPrecision(8)).join();
/** Aynı yapının iki okuması mı: aynı coin ve yönde aynı dönüş noktaları ya da aynı türün (X, üçgen, 4. dalga) aynı girişi. Kartı olan yapı "Stopu uzak"ta ikinci kez görünmesin. */
export const ayniYapi = (a, b) => a.coin === b.coin && a.yon === b.yon && (noktalar(a) === noktalar(b) || (!!a.tur && a.tur === b.tur && Math.abs(a.giris / b.giris - 1) < 0.003));
export const ayir = (l) => ({ kartlar: l.filter((k) => !k.engel), uzakStop: l.filter((k) => k.engel) });
/** Kurulum varsa alt dilimlerini çekip dalgaların içini orada sayar. cek(dilim, sayı) → mumlar. Çekilemezse ya da sure ms'de gelmezse kendi dilimindeki sayım kalır. */
export async function kurulumlarAlt(satir, cek, o = FI_KURAL, sure = 8000, of = kurulumlarOf) {
  const l = of(satir, o); if (!l.length) return l;
  // 4. dalgada yalnız 3'ün içi sayılır (2'den beri); başı eski olan bu sayım, öteki kartların alt dilim mumlarını uzatıp düşürmesin
  const oteki = l.filter((k) => k.tur !== 'd4'), bas = Math.min(...(oteki.length ? oteki.map((k) => k.pts[0].time) : l.map((k) => k.pts[2].time)));
  let z; const alt = await Promise.race([altCek(satir.tf, bas, cek), new Promise((c) => { z = setTimeout(c, Math.max(0, sure), {}); })]); clearTimeout(z);
  return Object.keys(alt).length ? of(satir, o, alt) : l;
}
/** Son dönüşten (i0) sonra fiyatın girişe ilk değdiği mum: { t, n: kaç mum önce } | null. */
const degmeOf = (mum, i0, p, d) => { const i = mum.findIndex((m, j) => j > i0 && (d === 1 ? m.low <= p : m.high >= p)); return i < 0 ? null : { t: mum[i].time, n: mum.length - 1 - i }; };
/** Büyük itki bilgisi hoca kontrolüne eklenir. Süre, hocaKontrol'deki gibi bölgeye ilk gelişe kadar sayılır. */
function buyukEkle(h, mum, pts, giris, atr, bolgeAtr) {
  const b = buyukItki({ mum, pts, atr }); if (!b) return h;
  const d = pts[1].price > pts[0].price ? 1 : -1, i = mum.findIndex((m, j) => j > pts[3].i && d * ((d === 1 ? m.low : m.high) - giris) <= bolgeAtr * atr);
  return buyukYaz(h, b, mum[i < 0 ? mum.length - 1 : i].time - mum[pts[1].i].time, d === 1, i >= 0);
}
function kesisimler(satir, o, say, uzak = false) {
  return clustersOf(satir, o).filter((c) => c.dist <= o.nearAtr).flatMap((c) => {
    const s = c.sig, all = satir.live ? [...satir.candles, satir.live] : satir.candles, N = s.meta.points, d = s.direction === 'long' ? 1 : -1;
    if (degmeOf(all, N[3].i, s.stop, d)) return [];   // stopu görmüş kurulum bitmiştir (X ve üçgende de öyle)
    const k = {
      key: c.key, coin: satir.coin, instId: satir.instId, tf: satir.tf, yon: s.direction, fiyat: c.price, atr: c.atr, uzak: c.dist, puan: c.score,
      bolgede: c.dist <= o.zoneAtr, pts: c.pts,
      sig: { id: s.id, name: s.name, note: s.note, group: s.group, detector: 'fibonacci', strength: s.strength ?? 0, status: s.status, direction: s.direction, entry: s.entry, stop: s.stop, target: s.target, zone: s.zone, invalidation: s.invalidation, meta: { target2: s.meta.target2, ...(s.meta.log ? { log: true } : {}) } },
      degme: degmeOf(all, N[3].i, s.entry, d),
      hoca: rsiEkle(buyukEkle(hocaKontrol({ mum: all, pts: N, giris: s.entry, atr: c.atr, k: s.meta.k, bolgeAtr: o.zoneAtr, say }), all, N, s.entry, c.atr, o.zoneAtr), all, satir.candles.length - 1, N, d),
      mum: all.slice(-KURULUM_MUM).map((m) => [m.time, m.open, m.high, m.low, m.close]),
    };
    const p = buildPlan(satirOf(k), GEVSEK);
    const kur = (q, ek) => [{ ...k, giris: q.entry, stop: q.stop, h1: q.tp1, h2: q.tp2, rr1: q.rr1, rr2: q.rr, ...ek }];
    if (p.ok) return uzak ? [] : kur(p);
    if (!uzak) return []; // takibe alınamayan (ör. stop %5'ten uzak) kurulum kart olmaz, bildirilmez (kullanıcı kararı, 25.12.2026)
    const e = engelliPlan(k); return e ? kur(e.g, { engel: e.engel }) : [];   // tek engel stop uzaklığıysa "Stopu uzak" listesine girer (27.12.2026)
  });
}
/** Kesişimin RSI maddesi (Ders 3): A'daki RSI ile son bacağın RSI'ı, itki ucundan beri çizilen RSI çizgisi. */
function rsiEkle(h, mum, kapali, [, P1, A, B], d) {
  const r = B.i < kapali ? rsiOku({ mum, d, once: A, bas: P1.i - 3, donus: B.i, kapali }) : null;
  const madde = [...h.madde, rsiMadde(r, d, kapali, !h.madde.some((x) => x.id === 'c' && x.bekler))];
  return { ...h, madde, n: madde.filter((x) => x.ok === true).length, of: madde.length };
}
export const DERS_AD = { x: "X'ten giriş", e: "Üçgenin E'si", d4: '4. dalga' };
const yz = (x) => String(+x.toFixed(2)).replace('.', ',');
/** X'ten giriş (Ders 6) ve üçgenin E'si (Ders 5). Ölçümde kazandırmadı (on-kayit-ders-kurulumlari.md): kart olur, bildirilmez, sona iner. */
export function dersKurulumlari(satir, o = FI_KURAL, say = null, uzak = false) {
  const ctx = makeContext({ candles: satir.candles, live: satir.live || null, tf: satir.tf, symbol: satir.coin }), atr = ctx.atrNow, mum = ctx.all, kapali = satir.candles.length - 1;
  if (ctx.n < 60 || !(atr > 0)) return [];
  const var_ = new Set();   // tür başına planı kurulabilen en yakın aday
  return dersAdaylari((k) => ctx.pivots(k), o.ks, { mum, atr, fiyat: ctx.price, uzak: o.nearAtr }).flatMap((s) => {
   if (var_.has(s.tur)) return []; const p = s.pts, son = p.at(-1), x = s.tur === 'x', yon = s.d === 1 ? 'long' : 'short', geldi = s.uzak <= o.zoneAtr, degme = degmeOf(mum, son.i, s.giris, s.d), dis = p.map((q) => ({ price: q.price, time: mum[q.i].time }));
    const r = son.i < kapali ? rsiOku({ mum, d: s.d, once: x ? p[2] : p[4], bas: p[1].i - 3, donus: son.i, kapali }) : null;
    const ic = [], bak = (a, b) => { const c = say?.(a, b); if (c?.pivots.length > 2) ic.push(c.pivots); return c; };
    const W = x ? bak(p[0], p[1]) : null, w = W ? W.cls : say ? null : s.w, Wd = W ? ` (${W.tf} grafikte)` : '', bc = x ? [] : s.bacak.map((c, j) => bak(p[j + 1], p[j + 2]) || { cls: say ? null : c });
    const madde = [
      ...(x ? [{ id: 'cakisma', ad: 'İki ölçü', ok: true, sart: true, metin: `W'nin ${s.retr === 0.786 ? '0,786' : '0,886'} geri çekilmesi ile X'in içindeki a'nın 1,272 uzantısı aynı yerde.` }, { id: 'itki', ad: 'W 3 parça', ok: w === 'three' ? true : w === 'five_ok' ? false : null, metin: !w && !W ? "W'nin içi alt dilimlerde de net sayılamadı." : W?.olasi5 ? `W'nin içi net değil${Wd}: 3 parça gibi duruyor, 5 parça da sayılabilir.` : w === 'three' ? `W'nin içi 3 parça${Wd}: itki değil, düzeltme.` : w === 'five_ok' ? `W'nin içi temiz 5 parça${Wd}: W değil, itki olabilir. O zaman giriş 0,618'den aranır.` : w === 'one' ? `W'nin içi tek parça görünüyor${Wd}.` : `W'nin içi 5 parça${Wd} ama dalga kuralı bozuk: hoca bunu W sayabilir.` }]
        : [{ id: 'c', ad: 'C ölçüsü', ok: true, sart: true, metin: `C, A'nın ${yz(s.c)} katı. Ders 0,618 der; 0,5–0,786 arası kabul edildi.` }, { id: 'd', ad: 'D ölçüsü', ok: true, sart: true, metin: `D, B'nin ${yz(s.dd)} katı. Ders 0,618 der; 0,5–0,786 arası kabul edildi.` }, { id: 'yapi', ad: 'Bacaklar 3 parça', ok: bc.every((y) => y.cls === 'three') ? true : bc.some((y) => /^five/.test(y.cls)) ? false : null, metin: `${bc.map((y, j) => `${'ABCD'[j]} ${{ three: '3 parça', five_ok: '5 parça', five_bad: '5 parça (kuralı bozuk)', one: 'dümdüz' }[y.cls] || 'net değil'}${y.tf ? ` (${y.tf})` : ''}`).join(' · ')}. ${bc.some((y) => /^five/.test(y.cls)) ? 'Üçgende her bacak 3 parça olmalı; bu yapı şüpheli.' : 'Üçgende her bacak 3 parça olmalı.'}` }]),
      rsiMadde(r, s.d, kapali, geldi || !!degme)];
    const ad = DERS_AD[s.tur], pay = 0.15 * atr, zone = x ? [Math.min(s.lr, s.le), Math.max(s.lr, s.le)] : [s.giris - pay, s.giris + pay];
    const k = {
      key: `${satir.coin}|${satir.tf}|${yon}|${s.tur}|${dis[0].time}|${dis.at(-2).time}`, tur: s.tur, coin: satir.coin, instId: satir.instId, tf: satir.tf, yon, fiyat: ctx.price, atr, uzak: s.uzak, puan: 0, bolgede: geldi, pts: dis, degme,
      sig: { id: `ders|${s.tur}|${yon}|${dis[0].time}`, name: ad, group: 'elliott', detector: 'elliott', strength: 0, status: geldi ? 'active' : 'forming', direction: yon, entry: s.giris, stop: s.stop, target: s.h1, zone, invalidation: s.invalid,
        note: x ? `Düzeltme sürüyor sayımı: ilk parça W, şimdi X. Giriş W'nin ${s.retr === 0.786 ? '0,786' : '0,886'} geri çekilmesi ile a'nın 1,272 uzantısının çakıştığı yer. Stop W'nin başının ötesi, hedefler W'nin ucu ve −0,236'sı.` : "Sıkışan üçgenin son bacağı E. Giriş D'den 0,618 × C uzakta. Stop C'nin ötesi: E, C'yi geçerse üçgen bozulur. Hedefler üçgenin başladığı uç ve itkinin −0,236'sı.",
        meta: { target2: s.h2, log: true, hocaPlan: true, ders: s.tur, ...(x ? { retr: s.retr, ext: s.ext } : {}) } },
      hoca: { madde, n: madde.filter((y) => !y.sart && y.ok === true).length, of: madde.filter((y) => !y.sart).length, yapi: ad, ...(say ? { alt: true } : {}), ...(ic.length ? { ic } : {}), hal: null },
      mum: mum.slice(-KURULUM_MUM).map((m) => [m.time, m.open, m.high, m.low, m.close]),
    };
    let pl = buildPlan(satirOf(k), GEVSEK), engel = null; if (uzak) { const e = pl.ok ? null : engelliPlan(k); if (!e) return []; pl = e.g; engel = e.engel; }
    // Ölçümdeki süzgeç: stop en az %1, hedef 1 en az 1,7R
    if (!pl.ok || Math.abs(pl.entry - pl.stop) / pl.entry < 0.01 || pl.rr1 < 1.7) return []; var_.add(s.tur);
    return [{ ...k, giris: pl.entry, stop: pl.stop, h1: pl.tp1, h2: pl.tp2, rr1: pl.rr1, rr2: pl.rr, ...(engel ? { engel } : {}) }];
  });
}
/** 4. dalga (src/scan/dalga4.js). X ve üçgen gibi: kart olur, bildirilmez, puana ve bota girmez, sona iner. Satır başına planı kurulabilen en yakın aday. */
export function d4Kurulumlari(satir, o = FI_KURAL, say = null, uzak = false) {
  const ctx = makeContext({ candles: satir.candles, live: satir.live || null, tf: satir.tf, symbol: satir.coin }), atr = ctx.atrNow, mum = ctx.all;
  if (ctx.n < 60 || !(atr > 0)) return [];
  for (const s of d4Adaylari((k) => ctx.pivots(k), o.ks, { mum, atrler: ctx.atr, atr, fiyat: ctx.price, uzak: o.nearAtr })) {
    const yon = s.d === 1 ? 'long' : 'short', geldi = s.uzak <= o.zoneAtr, dis = s.pts.map((q) => ({ price: q.price, time: mum[q.i].time })), pay = 0.15 * atr, ad = DERS_AD.d4, h = d4Madde(s, { mum, atr, say });
    const k = {
      key: `${satir.coin}|${satir.tf}|${yon}|d4|${dis[2].time}|${dis[3].time}`, tur: 'd4', coin: satir.coin, instId: satir.instId, tf: satir.tf, yon, fiyat: ctx.price, atr, uzak: s.uzak, puan: 0, bolgede: geldi, pts: dis, degme: degmeOf(mum, s.pts[3].i, s.giris, s.d),
      sig: { id: `ders|d4|${yon}|${dis[2].time}`, name: ad, group: 'elliott', detector: 'elliott', strength: 0, status: geldi ? 'active' : 'forming', direction: yon, entry: s.giris, stop: s.stop, target: s.h1, zone: [s.giris - pay, s.giris + pay], invalidation: s.invalid,
        note: "1-2-3 sayımı: şimdiki düzeltme 4. dalga olabilir. Giriş 2'den 3'e çekilen Fib'in 0,382'si, stop 0,5'inin 0,2 ATR ötesi. Hedefler 3'ün ucu ve −0,236; 5. dalga 3'ün ötesine geçmeyebilir.",
        meta: { target2: s.h2, log: true, hocaPlan: true, ders: 'd4' } },
      hoca: { madde: h.madde, n: h.madde.filter((y) => !y.sart && y.ok === true).length, of: h.madde.filter((y) => !y.sart).length, yapi: ad, ...(say ? { alt: true } : {}), ...(h.ic.length ? { ic: h.ic } : {}), hal: h.hal },
      mum: mum.slice(-KURULUM_MUM).map((m) => [m.time, m.open, m.high, m.low, m.close]),
    };
    const pl = buildPlan(satirOf(k), GEVSEK), e = uzak && !pl.ok ? engelliPlan(k) : null, p = uzak ? e?.g : pl.ok ? pl : null;
    if (!p || (100 * Math.abs(p.entry - p.stop)) / p.entry < D4.enAzStop || p.rr1 < D4.enAzR) continue;
    return [{ ...k, giris: p.entry, stop: p.stop, h1: p.tp1, h2: p.tp2, rr1: p.rr1, rr2: p.rr, ...(e ? { engel: e.engel } : {}) }];
  }
  return [];
}
const es = (k) => ({ key: k.key, tf: k.tf, ...(k.tur ? { tur: k.tur } : {}), giris: k.giris, stop: k.stop, h1: k.h1, h2: k.h2, degme: k.degme ?? null });
/**
 * Yakın olan önce; aynı coin + dilim + yönde yalnız en yakını (benzer itkilerden çift kart olmasın).
 * Aynı dönüş noktalarından çıkan kartlar tek karttır: kesişim X'in, büyük dilim küçüğün önünde kalır; düşenler kalanın `es` listesinde durur.
 * Noktaları tam tutmayan ama girişi %0,3 içinde olan iki X, üçgen ya da 4. dalgadan fiyata yakın olan kalır.
 */
export function kurulumSirala(l) {
  const ms = (k) => TIMEFRAMES[k.tf]?.ms || 0, imza = (k) => (k.pts?.length ? `${k.coin}|${k.yon}|${k.pts.map((p) => +Number(p.price).toPrecision(8)).join()}` : null), bas = new Map();
  for (const k of l) { const i = imza(k), b = i && bas.get(i); if (i && (!b || +!!k.tur < +!!b.tur || (!k.tur === !b.tur && ms(k) > ms(b)))) bas.set(i, k); }
  const esler = new Map(), dus = (k, b) => { if (b.key && k.key !== b.key) esler.set(b, [...(esler.get(b) || []), es(k), ...(esler.get(k) || [])]); return false; };
  const g = new Set(), once = [];
  return [...l].sort((a, b) => a.uzak - b.uzak).filter((k) => { const b = bas.get(imza(k)); return !b || b === k || dus(k, b); }).filter((k) => {
    // X, üçgen ve 4. dalga iki dilimde aynı yapıyı bulabilir: aynı girişli ikinci kart düşer
    if (k.tur) { const x = once.find((y) => y.coin === k.coin && y.yon === k.yon && y.tur === k.tur && Math.abs(y.giris / k.giris - 1) < 0.003); if (x) return dus(k, x); once.push(k); }
    const a = `${k.coin}|${k.tf}|${k.yon}|${k.tur || ''}`; return !g.has(a) && g.add(a); }).map((k) => (esler.has(k) ? { ...k, es: esler.get(k) } : k));
}
