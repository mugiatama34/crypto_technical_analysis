// Dönüş teyidi (Ders 7: "5-1'i gelsin, biz 2'sinden girelim"): fiyat bölgeye değdikten sonra uçtan ilk 5 parçalı dönüş geldi mi, geri çekilmesi nerede?
// Saf; yalnız GÖSTERİM. Puana, bildirime, listeye, takibe ve hoca-kayit.jsonl'e girmez. Bu tanımla kazancı ölçülmedi; akraba ölçümde (K1,
// docs/arastirma/on-kayit-elliott-hoca.md) 329 değmede işlem oluşmadı. Sayım altdilim.js'teki belirginSayim ile, yalnız kapanmış mumlarla.
import { belirginSayim, ALT_DILIM } from './altdilim.js';
import { TIMEFRAMES } from '../data/okx.js';

export const DONUS = {
  enAzAtr: 1,      // uçtan tepki bundan (× kurulum ATR'si) küçükse sayılmaz
  geri: 0.5,       // ilk 5'linin bu kadarı geri alınınca "geri çekilmede"
  giris: 0.618,    // hocanın girişi: ilk 5'linin 0,618'i (log)
  enCokUc: 40,     // bir dönüşte bakılan en çok tepe sayısı
};
const logSev = (a, b, r) => Math.exp(Math.log(b) - r * Math.log(b / a));

/** Bölgeye ilk değilen mumun zamanı | null. i0: son dönüşün sırası; tol: bölgenin yarı genişliği. */
export const bolgeDegme = (mum, i0, giris, d, tol) => { const m = mum.find((x, j) => j > i0 && d * ((d === 1 ? x.low : x.high) - giris) <= tol); return m ? m.time : null; };

/** m: bölgeden beri kapanmış mumlar. → { hal, uc, bes?, geri?, kirik?, parca? } | null (sayacak kadar mum yok). */
function oku(m, d, atr, o) {
  const dip = (x) => (d === 1 ? x.low : x.high), tep = (x) => (d === 1 ? x.high : x.low), ote = (a, b) => d * (a - b) > 0;
  let u = 0; m.forEach((x, i) => { if (!ote(dip(x), dip(m[u])) && dip(x) !== dip(m[u])) u = i; });
  const say = (a, b) => belirginSayim(m, { i: a, price: dip(m[a]) }, { i: b, price: tep(m[b]) }), yeter = (a, b) => d * (tep(m[b]) - dip(m[a])) >= o.enAzAtr * atr;
  const enTepe = (a, b) => { let t = a; for (let i = a + 1; i <= b; i++) if (t === a || ote(tep(m[i]), tep(m[t]))) t = i; return t; };
  // a'dan sonra b'ye kadar yeni uç yapan, yeterince büyük tepeler; sondan başa
  const tepeler = (a, b) => { const l = []; for (let i = a + 1, t = null; i <= b; i++) if (t == null || ote(tep(m[i]), t)) { t = tep(m[i]); if (l.at(-1) === i - 1) l.pop(); l.push(i); } return l.filter((i) => yeter(a, i)).slice(-o.enCokUc).reverse(); };
  const uc = { t: m[u].time, p: dip(m[u]) }, son = m.length - 1, out = { hal: 'bekle', uc };
  // Kırılan önceki uçlar: ondan sonraki dönüş 5 parçaydıysa teyit bozulmuştur
  for (let i = 0, e = 0; i <= u; i++) if (i === u || ote(dip(m[e]), dip(m[i]))) { if (i > e + 1) { if (tepeler(e, i - 1).some((t) => say(e, t)?.cls === 'five_ok')) out.kirik = { t: m[i].time, p: dip(m[e]) }; } e = i; }
  // Uçtan beri yeni tepe yapan dönüşler, sondan başa: kurallı 5 parça sayılan son tepe
  const ad = tepeler(u, son); let sayildi = false;
  for (const i of ad) {
    const c = say(u, i); if (c) sayildi = true; if (i === ad[0]) out.parca = c?.cls ?? null;
    if (c?.cls !== 'five_ok') continue;
    const p = tep(m[i]), sonra = m.slice(i + 1), gec = sonra.findIndex((x) => ote(tep(x), p)), ara = gec < 0 ? sonra : sonra.slice(0, gec);
    const en = ara.length ? Math.max(0, ...ara.map((x) => Math.log(p / dip(x)) / Math.log(p / uc.p))) : 0;
    // Uç geçildiyse: sonraki en uç nokta ve oradan bugüne geri verilen pay
    const s = gec < 0 ? null : tep(m[enTepe(i, son)]), pay = s && Math.max(0, Math.log(s / m[son].close) / Math.log(s / uc.p));
    return { ...out, ...(s ? { son: { p: s, geri: +pay.toFixed(2) } } : {}), hal: gec >= 0 ? 'gitti' : en >= o.geri ? 'geri' : 'bes', bes: { t: m[i].time, p, giris: logSev(uc.p, p, o.giris) }, geri: +en.toFixed(2) };
  }
  if (out.kirik) out.hal = 'kirildi';
  if (!ad.length) return m.length >= 2 ? { ...out, parca: 'kucuk' } : null;
  return sayildi || out.kirik ? out : null;
}
/**
 * alt: { '1H': mumlar, … }; tf: kurulumun dilimi; bas: bolgeDegme; d: 1 long, −1 short; atr: kurulumunki; simdi: bu andan sonra kapanan mum sayılmaz.
 * → { hal: 'yok' | 'bekle' | 'bes' | 'geri' | 'gitti' | 'kirildi', d, tf?, uc?, bes?, geri?, son?, kirik?, parca? }. Alt mum yoksa { hal: 'veri' }.
 */
export function donusOku({ alt, tf, bas, d, atr, simdi = Date.now() }, o = DONUS) {
  if (bas == null) return { hal: 'yok', d };
  // Uçları aynıdır; ilk dilimde 5'li yoksa alt dilimdeki geçerlidir (yeni uçla ilk dilim "3 parça" dese de gelmiş teyit silinmez)
  let ilk = null, kirik = null;
  for (const x of ALT_DILIM[tf] || []) {
    const mum = alt?.[x]; if (!mum?.length || mum[0].time > bas || !(atr > 0)) continue;
    const m = mum.filter((c) => c.time >= bas && c.time + TIMEFRAMES[x].ms <= simdi); if (!m.length) { ilk ||= { hal: 'bekle', d, tf: x, parca: 'yeni' }; continue; }
    const r = oku(m, d, atr, o); if (!r) continue;
    const y = { ...r, d, tf: x }; if (r.bes) return y; kirik ||= r.kirik;
    if (!ilk || ['yeni', 'kucuk'].includes(ilk.parca)) ilk = y;
  }
  if (kirik && ilk?.uc) return { ...ilk, hal: 'kirildi', kirik };
  return ilk || { hal: ALT_DILIM[tf]?.some((x) => alt?.[x]?.length && alt[x][0].time <= bas) ? 'bekle' : 'veri', d };
}
/** Canlı fiyat son taramadan sonra bir eşiği geçtiyse hâl ona çekilir. bolgede: fiyat bölgeye vardı mı. */
export function donusCanli(x, fiyat, bolgede) {
  if (!x || !Number.isFinite(fiyat)) return x;
  if (x.hal === 'yok') return bolgede ? { hal: 'bekle', d: x.d, parca: 'yeni' } : x;
  if (x.uc && x.d * (fiyat - x.uc.p) < 0) return { hal: x.bes || x.hal === 'kirildi' ? 'kirildi' : 'bekle', d: x.d, tf: x.tf, uc: { p: fiyat }, parca: 'yeni', ...(x.bes ? { kirik: { p: x.uc.p } } : x.kirik ? { kirik: x.kirik } : {}) };
  const pay = (uc) => +Math.max(0, Math.log(uc / fiyat) / Math.log(uc / x.uc.p)).toFixed(2);
  if (x.hal === 'gitti') { const p = x.son && x.d * (x.son.p - fiyat) > 0 ? x.son.p : fiyat; return { ...x, son: { p, geri: pay(p) } }; }
  if (x.hal === 'geri' && x.d * (fiyat - x.bes.p) > 0) return { ...x, hal: 'gitti', son: { p: fiyat, geri: 0 } };
  if (x.hal === 'geri' || x.hal === 'bes') { const g = Math.max(x.geri, pay(x.bes.p)); return { ...x, geri: g, hal: g >= DONUS.geri ? 'geri' : 'bes' }; }
  return x;
}
export const donusAdi = (x) => ({ yok: 'Fiyat bölgeye gelmedi', veri: 'Okunamadı', bekle: 'Henüz gelmedi', bes: 'Geldi, çekilme bekleniyor', geri: 'Geldi, geri çekiliyor', gitti: x.son?.geri >= DONUS.geri ? 'Geldi, geri verdi' : 'Geldi, fiyat uzaklaştı', kirildi: 'Bozuldu' }[x.hal]);
/** Açıklama cümleleri. f: fiyat biçimi; girildi: takipte girilmiş işlem (hocanın bekleyişi yerine teyidin ne demek olmadığı yazılır). */
export function donusMetni(x, f, girildi = false) {
  const u = x.d === 1, yuk = u ? 'yükseliş' : 'düşüş', nere = x.tf ? ` (${x.tf} grafikte)` : '', yuz = (g) => `%${Math.round(g * 100)}`;
  if (x.hal === 'yok') return `Fiyat bölgeye gelince ${u ? 'dipten' : 'tepeden'} ilk 5 parçalı ${yuk} aranır.`;
  if (x.hal === 'veri') return 'Alt dilimin mumları alınamadı; sonraki taramada yeniden bakılır.';
  const kirik = x.kirik ? `İlk 5'li gelmişti, fiyat ${f(x.kirik.p)} ${u ? 'dibinin altına indi' : 'tepesinin üstüne çıktı'}: teyit bozuldu; stop ayrı bir seviyedir. ` : '';
  if (kirik && x.parca === 'yeni') return `${kirik}${girildi ? 'Bu tek başına çıkış nedeni değildir.' : "Yeni bir ilk 5'li beklenir; mumlar kapanınca bakılır."}`;
  const bekler = girildi ? 'Teyidin gelmemesi tek başına çıkış nedeni değildir.' : kirik ? 'Yeni bir ilk 5\'li beklenir.' : 'Hoca emin değilse girmeden önce ilk 5 parçayı bekler.';
  if (!x.bes) return `${kirik}${x.parca === 'yeni' ? 'Yeni mumlar kapanınca bakılır.' : x.parca === 'kucuk' ? `${kirik ? 'Yeni' : 'Henüz belirgin bir'} ${yuk} yok.` : `${x.uc ? `${f(x.uc.p)} ${u ? 'dibinden' : 'tepesinden'} beri` : 'Şimdiye kadar'} gelen ${yuk}${nere} ${{ three: '3 parça, düzeltme olabilir', one: 'dümdüz, parçaları seçilmiyor', five_bad: '5 parça gibi ama dalga kuralına uymuyor, sayılmaz' }[x.parca] || 'net sayılamıyor'}.`} ${bekler}`;
  const bas = `${kirik}${kirik ? (u ? 'Yeni dipten' : 'Yeni tepeden') : u ? 'Dipten' : 'Tepeden'} ilk 5 parçalı ${yuk} geldi${nere}, ucu ${f(x.bes.p)}. `;
  if (x.hal === 'bes') return `${bas}${girildi ? 'Şimdi bir geri çekilme gelebilir.' : 'Hoca hemen girmez, geri çekilmeyi bekler.'}`;
  if (x.hal === 'geri') return `${bas}Fiyat bunun ${yuz(x.geri)} kadarını geri verdi, 0,618'e ${x.geri >= DONUS.giris ? 'vardı' : 'henüz varmadı'}. ${girildi ? '' : 'Hoca onaylı girişi bu geri çekilmede arar; yine de gir işareti değildir.'}`.trim();
  return `${bas}Fiyat sonra bu ucu geçti${x.son?.geri >= DONUS.geri ? `, ardından ${f(x.son.p)} ucundan ${yuz(x.son.geri)} geri verdi. İlk geri çekilme geride kaldı; yapı yeniden sayılmalı.` : `. ${girildi ? '' : 'Hoca peşinden koşmaz, yeni geri çekilmeyi bekler.'}`}`.trim();
}
/** İlk 5'li geldiyse onaylı girişin iki seviyesi: [[ad, fiyat]]. */
export const donusSeviye = (x) => (['bes', 'geri'].includes(x?.hal) ? [['Bakılacak yer (0,618)', x.bes.giris], [`${x.d === 1 ? 'Altına inerse' : 'Üstüne çıkarsa'} teyit bozulur`, x.uc.p]] : []);
