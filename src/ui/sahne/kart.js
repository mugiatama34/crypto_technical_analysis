// Paylaşım kartı: ayrıntı ekranındaki grafiğin aynısı + seviyeler → PNG (1080 px geniş). kartSvg saf; kartSayfasi önizlemeyi açar.
// Resim önizlemede hazırlanır, dokununca beklemeden paylaşılır (iOS paylaşımı dokunuşun içinde ister).
// Kartta kişisel veri yok: not, miktar, dolar riski ve uygulamanın adresi yazılmaz.
import { sayi, konum, R, renk, adKisa, engelMetni } from './bicim.js?v=1';
import { grafik, RSI_BOY } from './grafik.js?v=1';
import { resimPaylas } from '../share-card.js?v=1';
import { esc } from '../format.js';
import { $, fi, haber, yaprakAc } from './ortak.js?v=1';

const G = 540, P = 26, YF = '-apple-system,"SF Pro Display",system-ui,sans-serif', R_ = { arti: '#3ddc97', eksi: '#ff8291', '': '#fff' };
/** Aynı coindeki öteki kartın adı: biri Fib, öbürü değilse hangisi olduğu yazılır. */
export const otekiAd = (v, k) => `${k.yon === 'long' ? 'Long' : 'Short'} ${k.tur ? `${k.hoca?.yapi} kartı` : v.tur ? 'Fib kartı' : 'kart'}`;
/** Kurulumun adı: neye dayandığı, tek satır. */
export const kurulumAdi = (v, kat = []) => (v.tip === 'k' ? (v.tur ? v.hoca?.yapi : `Fib kesişimi 0,618 × 1,272${v.hoca?.flat?.kesin ? ' · flat olabilir' : ''}`) : kat.find((K) => K.grup !== 'kanal')?.ad.replace(/\s*\([^)]*\)/g, '')) || '';
const gunSaat = (t) => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** → { svg, w, h }. x: { kat, rsi, hoca, seviyeler: [[ad, fiyat, sınıf, "yüzde · R", pay]], stil: gömülecek CSS, simdi }. */
export function kartSvg(v, { kat = [], adKat = kat, rsi = null, seviyeler = [], uyari = [], stil = '', simdi = Date.now() } = {}) {
  const y0 = 168, gh = 350, gr = grafik(v, { w: G, h: gh, n: 66, kat, rsi }), yok = !gr.startsWith('<svg'), gb = yok ? 60 : gh + (rsi ? RSI_BOY : 0), t = v.tip === 't';
  const y = (x, Y, m, { b = 18, k = 500, r = '#fff', son = '' } = {}) => `<text x="${x}" y="${Y}" font-size="${b}" font-weight="${k}" fill="${r}"${son ? ' text-anchor="end"' : ''}>${esc(m)}</text>`;
  const coin = adKisa(v.coin), cb = coin.length > 11 ? 26 : coin.length > 7 ? 34 : 44, long = v.yon === 'long', yr = long ? '#3ddc97' : '#ff8291', sag = t && v.R != null && !v.bekliyor ? [R(v.R), R_[renk(v.R)], v.durum] : [t ? v.durum : v.giris == null ? '' : konum(v), '#fff', ''];
  const ad = kurulumAdi(v, adKat), sy = y0 + gb + 18, SR = 50, l = v.giris == null ? [] : seviyeler, sb = l.length ? l.length * SR : 56, us = satirla(uyari, 58), ub = us.length ? us.length * 22 + 10 : 0, H = sy + sb + ub + 78;
  const sat = l.map(([a, p, c, r1], i) => { const Y = sy + i * SR; return `${i ? `<path d="M${P} ${Y}H${G - P}" stroke="#c8b4ff" stroke-opacity=".14"/>` : ''}${y(P, Y + 32, a, { r: '#c4bcd6' })}${y(150, Y + 34, sayi(p, v.hane), { b: 26, k: 800, r: R_[c] || '#fff' })}${y(G - P, Y + 32, r1, { son: 1, r: '#e4dcf4' })}`; }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${G}" height="${H}" viewBox="0 0 ${G} ${H}" font-family='${YF}'><style>${stil.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</style><rect width="${G}" height="${H}" fill="#07050d"/>
  <text x="${P}" y="62" font-size="${cb}" font-weight="800" fill="#fff">${esc(coin)}<tspan dx="10" font-size="22" font-weight="500" fill="#c4bcd6">${esc(v.tf)}</tspan></text><g transform="translate(${G - P - 22} 42)"><path d="${long ? 'M3 17 17 3M7 3h10v10' : 'M3 3l14 14M17 7v10H7'}" fill="none" stroke="${yr}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g>${y(G - P - 32, 61, long ? 'Long' : 'Short', { b: 26, k: 800, r: yr, son: 1 })}
  ${y(P, 90, ad.length > 46 ? `${ad.slice(0, 45)}…` : ad, { r: '#c4bcd6' })}
  ${y(P, 146, sayi(v.fiyat, v.hane), { b: 42, k: 800 })}${y(G - P, sag[2] ? 126 : 134, sag[0], { b: sag[2] ? 26 : 20, k: 800, r: sag[1], son: 1 })}${y(G - P, sag[2] ? 150 : 158, sag[2] ? `${sag[2]} · ${gunSaat(v.fiyatAt || simdi)}` : gunSaat(v.fiyatAt || simdi), { b: 16, r: '#c4bcd6', son: 1 })}
  ${yok ? y(P, y0 + 34, 'Grafik yüklenemedi', { r: '#c4bcd6' }) : gr.replace('<svg class="gr"', `<svg class="gr" x="0" y="${y0}"`)}
  <rect x="0" y="${sy - 2}" width="${G}" height="${H - sy + 2}" fill="#120d20"/>${l.length ? sat : y(P, sy + 36, 'Bu tarama için plan kurulamadı', { r: '#e4dcf4' })}
  ${us.map((m, i) => y(P, sy + sb + 20 + i * 22, m, { b: 16, r: '#ffd166' })).join('')}
  <g transform="translate(${P} ${H - 48})">${fi(26)}</g>${y(P + 34, H - 28, 'Fi', { b: 20, k: 800 })}${y(G - P, v.tip === 'k' ? H - 40 : H - 29, t ? 'Kâğıt işlem, tavsiye değil' : 'Bakılacak yer, sinyal değil', { b: 16, r: '#c4bcd6', son: 1 })}${v.tip === 'k' ? y(G - P, H - 19, 'Bu kural geçmiş ölçümde kazandırmadı', { b: 16, r: '#c4bcd6', son: 1 }) : ''}</svg>`;
  return { svg, w: G, h: H };
}
/** Uyarıları en çok n karakterlik satırlara böler; bir uyarı ortadan bölünmez. */
const satirla = (l, n) => l.reduce((o, m) => { const s = o.at(-1); if (s && s.length + m.length + 3 <= n) o[o.length - 1] = `${s} · ${m}`; else o.push(m); return o; }, []);
export function kartMetni(v, seviyeler = []) {
  return [`${v.coin} ${v.tf} ${v.yon === 'long' ? 'Long' : 'Short'}`, ...(v.giris == null ? [] : seviyeler.map(([a, p]) => `${a} ${sayi(p, v.hane)}`))].join(' · ');
}
/** Sayfanın stilinden yalnız grafiğin kuralları: resim ekranla aynı renkte çıkar. */
const grafikStili = () => { let s = ''; for (const f of document.styleSheets) { let l = []; try { l = [...f.cssRules]; } catch { /* başka kaynak */ } s += l.filter((r) => /^:root$|\.(gr|mum|kcz)\b/.test(r.selectorText || '') && !/\.yok|\.ayr/.test(r.selectorText)).map((r) => r.cssText).join(''); } return s; };
async function pngYap({ svg, w, h }) {
  const im = new Image(), a = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    await new Promise((coz, at) => { im.onload = coz; im.onerror = () => at(new Error('resim çizilemedi')); im.src = a; });
    const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; c.getContext('2d').drawImage(im, 0, 0, w * 2, h * 2);
    return await new Promise((coz, at) => c.toBlob((b) => (b ? coz(b) : at(new Error('resim üretilemedi'))), 'image/png'));
  } finally { URL.revokeObjectURL(a); }
}
/** Önizleme sayfası: resim hazır olunca Paylaş açılır. */
export function kartSayfasi(v, x) {
  let ac = null, acik = true;
  yaprakAc('Kartı paylaş', '<div class="kon"><p class="metin" role="status">Resim hazırlanıyor</p><button type="button" class="dugme bir" data-gonder disabled>Paylaş</button></div>', {
    kapan: () => { acik = false; if (ac) URL.revokeObjectURL(ac); },
    kur: (k) => {
      let blob = null; const b = $('[data-gonder]', k), z = new Date(), ad = { fileName: `${v.coin}-${v.tf}-${v.yon}-${z.toISOString().slice(0, 16).replace(/[-:T]/g, '')}.png`, shareTitle: `${v.coin} ${v.tf}`, shareText: [kartMetni(v, x.seviyeler), v.engel && engelMetni(v.engel)].filter(Boolean).join(' · ') };
      pngYap(kartSvg(v, { ...x, stil: grafikStili() })).then((p) => { if (!acik) return; blob = p; ac = URL.createObjectURL(p); const i = new Image(); i.alt = ad.shareText; i.src = ac; $('.metin', k).replaceWith(i); b.disabled = false; }).catch((e) => { if (acik) $('.metin', k).textContent = `Kart hazırlanamadı: ${e.message}`; });
      b.addEventListener('click', () => { if (blob) resimPaylas(blob, ad, haber); });
    },
  });
}
