// Hocanın süre kuralı ("düzeltme en az itki kadar sürmeli") sayaç olarak. Saf; tanım hoca.js hocaKontrol / hocaCanli ile aynıdır:
// itki süresi = P1 − P0, düzeltme = şimdi − P1 (mum açılış zamanları), düzeltme ≥ itki olunca süre dolar.
// Yalnız gösterim ve hatırlatma: puana, bota, süzgece girmez (ölçümde kenar göstermedi). X ve üçgende bu kural yoktur; 4. dalgada itki 3. dalgadır (2→3).
export const SURE_ESKI = 12 * 3600e3;   // dolma anı bundan eskiyse bildirilmez (sunucu kapalı kaldıysa bayat haber gitmesin; stepDoc'un STALE_MS'i gibi)
const SAAT = 3600e3, sayi = Number.isFinite;

const gecerli = (s) => (s && [s.p0, s.p1, s.uc].every(sayi) && s.p1 > s.p0 && Math.abs(s.d) === 1 ? s : null);
/** Süresi sayılan noktalar: kesişimde P0'dan, 4. dalgada 2'den başlar; X ve üçgende yok. */
const itkiden = (k) => (!k?.tur ? k?.pts : k.tur === 'd4' && k.pts?.length === 4 ? k.pts.slice(2) : null), sayilmaz = (k) => !!k?.tur && k.tur !== 'd4';
/** Kartın süre kaydı. */
export const sureKart = (k) => sureYap(itkiden(k), k?.hoca?.buyuk);
/** Kurulumun dönüş noktalarından ([P0, P1, A, B] ya da yalnız [P0, P1]: { time, price }) süre kaydı → { p0, p1, uc (P1 fiyatı), d, buyuk? (büyük itkinin başı) } | null */
export function sureYap(pts, buyuk = null) {
  const [a, b] = [2, 4].includes(pts?.length) ? pts : []; if (!a || !b) return null;
  return gecerli({ p0: a.time, p1: b.time, uc: b.price, d: b.price > a.price ? 1 : -1, ...(buyuk?.t < a.time ? { buyuk: buyuk.t } : {}) });
}
/** Takip kaydının süre bilgisi; alanı olmayan eski kayıtta saklanmış noktalardan okunur, o da yoksa null. */
export const sureKaydi = (w) => (!w || sayilmaz(w) ? null : w.sure ? gecerli(w.sure) : sureKart(w));

const say = (p0, p1, simdi) => { const itki = p1 - p0, dolma = p1 + itki, gecen = Math.max(0, simdi - p1); return { itki, dolma, gecen, kalan: Math.max(0, dolma - simdi), oran: Math.min(1, gecen / itki), doldu: simdi >= dolma }; };
/** Sayaç → { itki, dolma, gecen, kalan, oran, doldu, asim, buyuk: { aynı alanlar } | null } */
export const sureOku = (s, simdi) => ({ ...say(s.p0, s.p1, simdi), asim: s.asim ?? null, buyuk: sayi(s.buyuk) ? say(s.buyuk, s.p1, simdi) : null });

/** Fiyat P1'in ötesine geçtiyse itki uzamıştır, sayım geçersizdir → geçen ilk mumun zamanı | null. */
export function asimBul(s, mumlar) { const m = (mumlar || []).find((c) => c?.time > s.p1 && s.d * ((s.d === 1 ? c.high : c.low) - s.uc) > 0); return m ? m.time : null; }
/** updateWatch için: aşım görüldüyse kayda yazılır (sonradan fiyat dönse de geçersiz kalır). Değişmediyse null. */
export function asimYaz(w, mumlar) { const s = sureKaydi(w); if (!s || s.asim != null) return null; const t = asimBul(s, mumlar); return t == null ? null : { ...s, asim: t }; }

/**
 * Takibe alırken kayda eklenecek alanlar. Bekleyen girişin süresi düzeltme süresi dolmadan (ya da dolmasına bir saatten az kala)
 * bitecekse yalnız bu kayıtta uzar: kalan + olağan bekleme. → { sure, expireHours? } | {}
 */
export function sureEkle(w, k, now, olagan = w.expireHours) {
  const s = sureKart(k); if (!s) return {};
  const kalan = sureOku(s, now).kalan / SAAT;
  return { sure: s, ...(w.status === 'waiting' && kalan > 0 && kalan + 1 > olagan ? { expireHours: Math.ceil(kalan + olagan) } : {}) };
}

/** Süre alanı olmayan eski açık kayıt (saklı noktalarından) yenisi gibi tamamlanır: girişi bekliyorsa ve süre daha geç dolacaksa bekleme uzar. Bekleme sentAt'ten sayılır. Değişmezse aynı kayıt. */
export function sureTamamla(w, now, olagan) {
  if (w.sure || sayilmaz(w)) return w; const s = sureKaydi(w); if (!s) return w;
  const o = sureOku(s, now), saat = (o.dolma - w.sentAt) / SAAT;
  return { ...w, sure: s, ...(w.status === 'waiting' && !o.doldu && saat + 1 > olagan ? { expireHours: Math.ceil(saat + olagan) } : {}) };
}

/** Süre bildirimi şimdi gitmeli mi (defter dışındaki şartlar): takipteyken doldu, taze, sayım geçerli. Kaydın açık olduğuna çağıran bakar. */
export function sureVakti(w, mumlar, now) {
  const s = sureKaydi(w); if (!s || !mumlar?.length) return null;
  const o = sureOku(s, now);
  return o.doldu && o.dolma > (w.addedAt ?? w.sentAt) && now - o.dolma <= SURE_ESKI && o.asim == null && asimBul(s, mumlar) == null ? o : null;
}

// ---------- metin
const tr = (x, h) => x.toLocaleString('tr-TR', { maximumFractionDigits: h });
const birim = (ms) => (ms >= 72 * SAAT ? ['gün', 24 * SAAT] : ms >= SAAT ? ['saat', SAAT] : ['dk', 60e3]);
const yuv = (x, h, f) => f(+(x * 10 ** h).toFixed(6)) / 10 ** h;
/** "32 saat" · "4,5 gün" · "45 dk". Kalan süre yukarı yuvarlanır ("0 saat kaldı" denmesin). */
export function sureYazi(ms, f = Math.round) { const [ad, b] = birim(ms), h = ad === 'gün' || (ad === 'saat' && ms < 10 * SAAT) ? 1 : 0; return `${tr(yuv(ms / b, h, f), h)} ${ad}`; }
/** Kalan süre; itki günle ölçülüyorsa ve bir günden çok kaldıysa o da günle ("1,6 / 4,3 gün · 2,8 gün"). */
export const sureKalan = (o) => (o.itki >= 72 * SAAT && o.kalan >= 24 * SAAT ? `${tr(yuv(o.kalan / (24 * SAAT), 1, Math.ceil), 1)} gün` : sureYazi(o.kalan, Math.ceil));
/** "14 / 32 saat": ikisi de itkinin biriminde; dolmadan eşit görünmesin diye geçen aşağı yuvarlanır. */
export function sureOrani(o) { const [ad, b] = birim(o.itki), h = o.itki / b < 10 && ad !== 'dk' ? 1 : 0; return `${tr(yuv(o.gecen / b, h, Math.floor), h)} / ${tr(yuv(o.itki / b, h, Math.round), h)} ${ad}`; }
