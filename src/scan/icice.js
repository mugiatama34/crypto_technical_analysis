// İç içe sayımlar: aynı coin ve yönde, büyük dilimdeki kurulumu tamamlayan küçük dilim kurulumu (saf; ağ yok, mumları çağıran verir).
//   teyit : küçük kurulum büyüğün son dönüşünden sonra, büyüğün girişine en çok 1 büyük-ATR uzakta başlamış (yakından başlayan dönüşün geri çekilmesi; fiyatın 0,35 ATR'lik bölgeye girmiş olması şart değil)
//   bolge : iki giriş arası en çok 0,5 büyük-ATR
// Ters yönlü iç bacak ve aynı yapının iki dilimde görünmesi (`es`) bağ değildir. Yalnız gösterim: puana, sıraya, süzgece ve bota girmez; ölçülmedi.
import { TIMEFRAMES } from '../data/okx.js';
import { barsFor } from './scanner.js';
import { kurulumlarOf, kurulumSirala, ayniYapi } from './setups.js';

export const ICICE = { teyitAtr: 1, bolgeAtr: 0.5 };
export const DILIM = ['1D', '4H', '1H', '15m'];
const ms = (tf) => TIMEFRAMES[tf]?.ms || 0;

/** Girişin ölçüldüğü itki: 4. dalgada 2→3, ötekilerde ilk iki nokta. */
const itki = (k) => (k.tur === 'd4' ? k.pts.slice(2) : k.pts);
/** İki dilim aynı itkiyi mi sayıyor: başı ve ucu aynı yerde (fiyat 0,25 büyük-ATR, zaman bir büyük mum içinde). A ya da B'nin yarım saat kayması onu ikinci bir sayım yapmaz. */
export const ayniItki = (ust, alt) => [0, 1].every((i) => { const a = itki(ust)[i], b = itki(alt)[i]; return a && b && Math.abs(a.price - b.price) <= 0.25 * ust.atr && Math.abs(a.time - b.time) <= ms(ust.tf); });
/** ust: büyük dilimdeki kurulum, alt: küçük dilimdeki. → 'teyit' | 'bolge' | null */
export function bagTuru(ust, alt, o = ICICE) {
  if (ust.coin !== alt.coin || ust.yon !== alt.yon || !(ms(alt.tf) < ms(ust.tf)) || !(ust.atr > 0) || !ust.pts?.length || !alt.pts?.length || ayniYapi(ust, alt) || ayniItki(ust, alt)) return null;
  const bas = alt.pts[0];
  if (bas.time > ust.pts.at(-1).time && Math.abs(bas.price - ust.giris) <= o.teyitAtr * ust.atr) return 'teyit';
  return Math.abs(alt.giris - ust.giris) <= o.bolgeAtr * ust.atr ? 'bolge' : null;
}
/** k'den bir yöne (alt: küçük dilimlere) uzanan bağlar. Her kurulum bir kez; birden çok yol varsa en uzun zincirdeki yeri. */
function bagla(k, havuz, alt) {
  const l = havuz.filter((x) => (alt ? ms(x.tf) < ms(k.tf) : ms(x.tf) > ms(k.tf))).sort((a, b) => (alt ? ms(b.tf) - ms(a.tf) : ms(a.tf) - ms(b.tf))), derin = new Map([[k, 0]]), o = [];
  for (const x of l) {
    let en = null;
    for (const [y, n] of derin) { const tur = alt ? bagTuru(y, x) : bagTuru(x, y); if (tur && (!en || n >= en.n)) en = { y, n, tur }; }
    if (en) { derin.set(x, en.n + 1); o.push({ key: x.key, tf: x.tf, tur: en.tur, alt, ana: en.y.key, anaTf: en.y.tf, giris: x.giris, stop: x.stop, h1: x.h1, pts: x.pts, ...(x.gizli ? {} : { kart: true }) }); }
  }
  return o;
}
/**
 * Kartlara bağ listesi (`ic`) ekler; bağı olmayan kart aynen döner. gizli: yalnız bağ için taranan dilimlerin kurulumları (listeye girmez).
 * liste: bağlanabilecek kartlar (ekrandaki liste). → ic: [{ key, tf, tur, alt, ana, anaTf, giris, stop, h1, pts, kart? }]; ana: bağın öteki ucu.
 */
export function icIceBagla(kartlar, gizli = [], liste = kartlar) {
  const havuz = [...liste, ...gizli.filter((g) => !liste.some((k) => k.key === g.key || ayniYapi(k, g))).map((g) => ({ ...g, gizli: true }))];
  return kartlar.map((k) => {
    const h = havuz.filter((x) => x.coin === k.coin && x.yon === k.yon && x.key !== k.key); if (!h.length) return k;
    const ic = [...bagla(k, h, false).reverse(), ...bagla(k, h, true)]; return ic.length ? { ...k, ic } : k;
  });
}
/** Canlı fiyatla stopu ya da hedef 1'i geçen halka düşer; ona tutunan halkalar da. */
export function icCanli(k, fiyat) {
  const d = k.yon === 'long' ? 1 : -1; let l = (k.ic || []).filter((x) => !Number.isFinite(fiyat) || (d * (fiyat - x.stop) > 0 && d * (fiyat - x.h1) < 0));
  for (let n = -1; n !== l.length;) { n = l.length; l = l.filter((x) => x.ana === k.key || l.some((y) => y.key === x.ana)); }
  return l;
}
/** "4H › 1H › 15m": kartın içinden geçen en uzun zincir. */
export function icZincir(k) {
  const yol = (alt) => { let en = []; for (const x of k.ic.filter((y) => y.alt === alt)) { const p = []; for (let a = x; a; a = k.ic.find((y) => y.alt === alt && y.key === a.ana)) p.push(a.tf); if (p.length > en.length) en = p; } return en; };
  return [...yol(false), k.tf, ...yol(true).reverse()].join(' › ');
}
export function icCumle(x) {
  const [ust, alt] = x.alt ? [x.anaTf, x.tf] : [x.tf, x.anaTf];
  return x.tur === 'teyit' ? `${ust} girişine yakın bir yerden dönüş başlamış; ${alt} kurulumu bu dönüşün geri çekilmesi.` : `${ust} ve ${alt} kurulumlarının girişleri aynı bölgede.`;
}

// ---------- kullanıcının açmadığı dilimler
const YAS = { '15m': 3 * 60e3, '1H': 15 * 60e3, '4H': 3600e3, '1D': 3600e3 };
/**
 * Açılmamış dilimleri yalnız kartı olan coinlerde, yalnız bağ için tarar. cek(instId, tf, n) → { candles, live }.
 * altMum: dalga içi sayımın çektiği mumlar saklanır ve ara() onları kullanır; 15m için çoğunlukla ek istek gerekmez.
 */
export function gizliTarayici(cek, simdi = Date.now) {
  const bellek = new Map();
  const al = (instId, tf, n) => {
    const a = `${instId}|${tf}`, v = { at: simdi(), n, soz: Promise.resolve().then(() => cek(instId, tf, n)) };
    bellek.set(a, v); v.soz.catch(() => { if (bellek.get(a) === v) bellek.delete(a); }); return v.soz;
  };
  const T = {
    ek: 0,                                                              // son aramanın ek istek sayısı
    altMum: (instId, tf, n) => (DILIM.includes(tf) ? al(instId, tf, Math.max(n, barsFor(tf))) : cek(instId, tf, n)),
    /** kartlar: ekrandaki kartlar; tfs: açık dilimler. En çok sure ms; gelmeyen dilim atlanır, hata taramayı bozmaz. → sadeleştirilmiş kurulumlar */
    async ara(kartlar, tfs, sure = 4000) {
      const t = simdi(), coin = new Map(kartlar.map((k) => [k.instId, k])), l = []; let bitti = false, z; T.ek = 0;
      for (const [a, v] of bellek) if (t - v.at > 2 * 3600e3) bellek.delete(a);
      const isler = DILIM.filter((tf) => !tfs.includes(tf)).flatMap((tf) => [...coin.values()].map((k) => [k, tf]));
      const isci = async () => {
        for (let j; !bitti && (j = isler.shift());) {
          const [k, tf] = j, v = bellek.get(`${k.instId}|${tf}`), taze = v && v.n >= barsFor(tf) && t - v.at < YAS[tf] && Math.floor(v.at / ms(tf)) === Math.floor(t / ms(tf));
          if (!taze) T.ek++;
          try {
            const r = await (taze ? v.soz : al(k.instId, tf, barsFor(tf))); if (bitti) return;
            // Önbellekteki açık mum güncel fiyata getirilir
            const f = k.fiyat, c = r.live, live = c && f > 0 ? { ...c, close: f, high: Math.max(c.high, f), low: Math.min(c.low, f) } : c;
            l.push(...kurulumlarOf({ coin: k.coin, instId: k.instId, tf, candles: r.candles.slice(-barsFor(tf)), live }));
          } catch { /* bağ eksik kalır */ }
        }
      };
      await Promise.race([Promise.all([isci(), isci(), isci(), isci()]), new Promise((c) => { z = setTimeout(c, Math.max(0, sure)); })]); clearTimeout(z); bitti = true;
      return kurulumSirala(l).map(({ key, coin: c, tf, yon, tur, giris, stop, h1, atr, pts, uzak }) => ({ key, coin: c, tf, yon, tur, giris, stop, h1, atr, pts, uzak }));
    },
  };
  return T;
}
