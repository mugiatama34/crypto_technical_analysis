// Fi açılış ekranının kurulumları: bildirimleri gönderen kuralın (bot/fibalert.js clustersOf, 0,618×1,272) fiyata yakın sonuçları.
// Sunucu (GET api/kurulumlar) ve sunucusuz sayfa aynı işlevi kullanır; ekrandaki sayılar takibe alınca dondurulanla aynıdır (makeWatch).
import { clustersOf, FIB_ALERT_DEFAULTS } from '../../bot/fibalert.js';
import { buildPlan } from '../../bot/plan.js';
import { hocaKontrol } from './hoca.js';
import { dersAdaylari, rsiOku, rsiMadde } from './dersler.js';
import { makeContext } from './context.js';
import { altSayim, altCek } from './altdilim.js';

export const KURULUM_MUM = 130; // grafik için gönderilen mum sayısı
/** Fi'nin kuralı: botun kesişim kuralı + hocanın ayarı (log ölçek, ikinci hedef −0,236). Bot ve Telegram FIB_ALERT_DEFAULTS ile kalır. */
export const FI_KURAL = { ...FIB_ALERT_DEFAULTS, fib: { log: true, tp2Ext: 0.236 } };

/** Kurulum → makeWatch / buildPlan / checklist'in beklediği satır (best: yalnız bu kesişim). */
export const satirOf = (k) => ({ coin: k.coin, instId: k.instId, tf: k.tf, price: k.fiyat, atr: k.atr, score: k.puan, direction: k.yon, mtf: null, trend: null, best: { zone: k.sig.zone, score: k.puan, direction: k.yon, groups: [k.sig.group], signals: [k.sig] } });

/** Tarama satırının { coin, instId, tf, candles, live } yakın kurulumları (planı kurulamayan atılır). */
export function kurulumlarOf(satir, o = FI_KURAL, alt = null) {
  const mum = satir.live ? [...satir.candles, satir.live] : satir.candles, z = (p) => ({ time: mum[p.i].time, price: p.price });
  const say = alt && Object.keys(alt).length ? (a, b) => altSayim(alt, satir.tf, z(a), z(b)) : null;   // dalganın içi alt dilimde sayılır
  return [...kesisimler(satir, o, say), ...dersKurulumlari(satir, o, say)];
}
/** Kurulum varsa alt dilimlerini çekip dalgaların içini orada sayar. cek(dilim, sayı) → mumlar. Çekilemezse ya da sure ms'de gelmezse kendi dilimindeki sayım kalır. */
export async function kurulumlarAlt(satir, cek, o = FI_KURAL, sure = 8000) {
  const l = kurulumlarOf(satir, o); if (!l.length) return l;
  let z; const alt = await Promise.race([altCek(satir.tf, Math.min(...l.map((k) => k.pts[0].time)), cek), new Promise((c) => { z = setTimeout(c, Math.max(0, sure), {}); })]); clearTimeout(z);
  return Object.keys(alt).length ? kurulumlarOf(satir, o, alt) : l;
}
function kesisimler(satir, o, say) {
  return clustersOf(satir, o).filter((c) => c.dist <= o.nearAtr).flatMap((c) => {
    const s = c.sig, all = satir.live ? [...satir.candles, satir.live] : satir.candles;
    const k = {
      key: c.key, coin: satir.coin, instId: satir.instId, tf: satir.tf, yon: s.direction, fiyat: c.price, atr: c.atr, uzak: c.dist, puan: c.score,
      bolgede: c.dist <= o.zoneAtr, pts: c.pts,
      sig: { id: s.id, name: s.name, note: s.note, group: s.group, detector: 'fibonacci', strength: s.strength ?? 0, status: s.status, direction: s.direction, entry: s.entry, stop: s.stop, target: s.target, zone: s.zone, invalidation: s.invalidation, meta: { target2: s.meta.target2, ...(s.meta.log ? { log: true } : {}) } },
      hoca: rsiEkle(hocaKontrol({ mum: all, pts: s.meta.points, giris: s.entry, atr: c.atr, k: s.meta.k, bolgeAtr: o.zoneAtr, say }), all, satir.candles.length - 1, s.meta.points, s.direction === 'long' ? 1 : -1),
      mum: all.slice(-KURULUM_MUM).map((m) => [m.time, m.open, m.high, m.low, m.close]),
    };
    const p = buildPlan(satirOf(k), { minScore: 0, minRR: 0, minRR1: 0, maxDistAtr: 99, fibPlan: true });
    if (p.ok) return [{ ...k, giris: p.entry, stop: p.stop, h1: p.tp1, h2: p.tp2, rr1: p.rr1, rr2: p.rr }];
    return []; // takibe alınamayan (ör. stop %5'ten uzak) kurulum listelenmez, bildirilmez (kullanıcı kararı, 25.12.2026)
  });
}
/** Kesişimin RSI maddesi (Ders 3): A'daki RSI ile son bacağın RSI'ı, itki ucundan beri çizilen RSI çizgisi. */
function rsiEkle(h, mum, kapali, [, P1, A, B], d) {
  const r = B.i < kapali ? rsiOku({ mum, d, once: A, bas: P1.i - 3, donus: B.i, kapali }) : null;
  const madde = [...h.madde, rsiMadde(r, d, kapali, !h.madde.some((x) => x.id === 'c' && x.bekler))];
  return { ...h, madde, n: madde.filter((x) => x.ok === true).length, of: madde.length };
}
export const DERS_AD = { x: "X'ten giriş", e: "Üçgenin E'si" };
const yz = (x) => String(+x.toFixed(2)).replace('.', ',');
/** X'ten giriş (Ders 6) ve üçgenin E'si (Ders 5). Ölçümde kazandırmadı (on-kayit-ders-kurulumlari.md): kart olur, bildirilmez, sona iner. */
export function dersKurulumlari(satir, o = FI_KURAL, say = null) {
  const ctx = makeContext({ candles: satir.candles, live: satir.live || null, tf: satir.tf, symbol: satir.coin }), atr = ctx.atrNow, mum = ctx.all, kapali = satir.candles.length - 1;
  if (ctx.n < 60 || !(atr > 0)) return [];
  const var_ = new Set();   // tür başına planı kurulabilen en yakın aday
  return dersAdaylari((k) => ctx.pivots(k), o.ks, { mum, atr, fiyat: ctx.price, uzak: o.nearAtr }).flatMap((s) => {
   if (var_.has(s.tur)) return []; const p = s.pts, son = p.at(-1), x = s.tur === 'x', yon = s.d === 1 ? 'long' : 'short', geldi = s.uzak <= o.zoneAtr, dis = p.map((q) => ({ price: q.price, time: mum[q.i].time }));
    const r = son.i < kapali ? rsiOku({ mum, d: s.d, once: x ? p[2] : p[4], bas: p[1].i - 3, donus: son.i, kapali }) : null;
    const ic = [], bak = (a, b) => { const c = say?.(a, b); if (c?.pivots.length > 2) ic.push(c.pivots); return c; };
    const W = x ? bak(p[0], p[1]) : null, w = W ? W.cls : say ? null : s.w, Wd = W ? ` (${W.tf} grafikte)` : '', bc = x ? [] : s.bacak.map((c, j) => bak(p[j + 1], p[j + 2]) || { cls: say ? null : c });
    const madde = [
      ...(x ? [{ id: 'cakisma', ad: 'İki ölçü', ok: true, sart: true, metin: `W'nin ${s.retr === 0.786 ? '0,786' : '0,886'} geri çekilmesi ile X'in içindeki a'nın 1,272 uzantısı aynı yerde.` }, { id: 'itki', ad: 'W 3 parça', ok: w === 'three' ? true : w === 'five_ok' ? false : null, metin: !w && !W ? "W'nin içi alt dilimlerde de net sayılamadı." : W?.olasi5 ? `W'nin içi net değil${Wd}: 3 parça gibi duruyor, 5 parça da sayılabilir.` : w === 'three' ? `W'nin içi 3 parça${Wd}: itki değil, düzeltme.` : w === 'five_ok' ? `W'nin içi temiz 5 parça${Wd}: W değil, itki olabilir. O zaman giriş 0,618'den aranır.` : w === 'one' ? `W'nin içi tek parça görünüyor${Wd}.` : `W'nin içi 5 parça${Wd} ama dalga kuralı bozuk: hoca bunu W sayabilir.` }]
        : [{ id: 'c', ad: 'C ölçüsü', ok: true, sart: true, metin: `C, A'nın ${yz(s.c)} katı. Ders 0,618 der; 0,5–0,786 arası kabul edildi.` }, { id: 'd', ad: 'D ölçüsü', ok: true, sart: true, metin: `D, B'nin ${yz(s.dd)} katı. Ders 0,618 der; 0,5–0,786 arası kabul edildi.` }, { id: 'yapi', ad: 'Bacaklar 3 parça', ok: bc.every((y) => y.cls === 'three') ? true : bc.some((y) => /^five/.test(y.cls)) ? false : null, metin: `${bc.map((y, j) => `${'ABCD'[j]} ${{ three: '3 parça', five_ok: '5 parça', five_bad: '5 parça (kuralı bozuk)', one: 'dümdüz' }[y.cls] || 'net değil'}${y.tf ? ` (${y.tf})` : ''}`).join(' · ')}. ${bc.some((y) => /^five/.test(y.cls)) ? 'Üçgende her bacak 3 parça olmalı; bu yapı şüpheli.' : 'Üçgende her bacak 3 parça olmalı.'}` }]),
      rsiMadde(r, s.d, kapali, geldi)];
    const ad = DERS_AD[s.tur], pay = 0.15 * atr, zone = x ? [Math.min(s.lr, s.le), Math.max(s.lr, s.le)] : [s.giris - pay, s.giris + pay];
    const k = {
      key: `${satir.coin}|${satir.tf}|${yon}|${s.tur}|${dis[0].time}|${dis.at(-2).time}`, tur: s.tur, coin: satir.coin, instId: satir.instId, tf: satir.tf, yon, fiyat: ctx.price, atr, uzak: s.uzak, puan: 0, bolgede: geldi, pts: dis,
      sig: { id: `ders|${s.tur}|${yon}|${dis[0].time}`, name: ad, group: 'elliott', detector: 'elliott', strength: 0, status: geldi ? 'active' : 'forming', direction: yon, entry: s.giris, stop: s.stop, target: s.h1, zone, invalidation: s.invalid,
        note: x ? `Düzeltme sürüyor sayımı: ilk parça W, şimdi X. Giriş W'nin ${s.retr === 0.786 ? '0,786' : '0,886'} geri çekilmesi ile a'nın 1,272 uzantısının çakıştığı yer. Stop W'nin başının ötesi, hedefler W'nin ucu ve −0,236'sı.` : "Sıkışan üçgenin son bacağı E. Giriş D'den 0,618 × C uzakta. Stop C'nin ötesi: E, C'yi geçerse üçgen bozulur. Hedefler üçgenin başladığı uç ve itkinin −0,236'sı.",
        meta: { target2: s.h2, log: true, hocaPlan: true, ders: s.tur, ...(x ? { retr: s.retr, ext: s.ext } : {}) } },
      hoca: { madde, n: madde.filter((y) => !y.sart && y.ok === true).length, of: madde.filter((y) => !y.sart).length, yapi: ad, ...(say ? { alt: true } : {}), ...(ic.length ? { ic } : {}), hal: null },
      mum: mum.slice(-KURULUM_MUM).map((m) => [m.time, m.open, m.high, m.low, m.close]),
    };
    const pl = buildPlan(satirOf(k), { minScore: 0, minRR: 0, minRR1: 0, maxDistAtr: 99, fibPlan: true });
    // Ölçümdeki süzgeç: stop en az %1, hedef 1 en az 1,7R
    if (!pl.ok || Math.abs(pl.entry - pl.stop) / pl.entry < 0.01 || pl.rr1 < 1.7) return []; var_.add(s.tur);
    return [{ ...k, giris: pl.entry, stop: pl.stop, h1: pl.tp1, h2: pl.tp2, rr1: pl.rr1, rr2: pl.rr }];
  });
}
/** Yakın olan önce; aynı coin + dilim + yönde yalnız en yakını (benzer itkilerden çift kart olmasın). */
export function kurulumSirala(l) {
  const g = new Set(), once = [];
  return [...l].sort((a, b) => a.uzak - b.uzak).filter((k) => {
    // X ve üçgen iki dilimde aynı yapıyı bulabilir: aynı girişli ikinci kart düşer
    if (k.tur) { if (once.some((x) => x.coin === k.coin && x.yon === k.yon && x.tur === k.tur && Math.abs(x.giris / k.giris - 1) < 0.003)) return false; once.push(k); }
    const a = `${k.coin}|${k.tf}|${k.yon}|${k.tur || ''}`; return !g.has(a) && g.add(a); });
}
