// Fi grafiği (SVG metni, bağımlılık yok): mumlar, mor giriş bölgesi, saydam pozisyon alanı (hedefe yeşil, stopa kırmızı).
// k: durum.js görünümü { coin, tf, yon, giris, stop, h1, h2, erken, bolge, mum: [[t,o,h,l,c]], girdi, kapandi, pts, hane }.
import { sayi } from './bicim.js?v=1';
import { esc } from '../format.js';

const gun = (t, tf) => new Date(t).toLocaleString('tr-TR', /m$/.test(tf) ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
/** Dalga çizgisi bu pencerede görünür mü (en az üç nokta). */
export const dalgaVar = (k, n) => { const m = (k.mum || []).slice(-n); return m.length > 1 && (k.pts || []).filter((q) => q.time >= m[0][0]).length > 2; };
let no = 0;
export function grafik(k, { w, h, n, kisa }) {
  let m = k.mum || [];
  const icinde = (t) => { let i = -1; for (let j = 0; j < m.length && m[j][0] <= t; j++) i = j; return i; };
  if (k.kapandi) { const i = icinde(k.kapandi); if (i >= 0) m = m.slice(0, i + 13); }       // biten işlem: kapanışın çevresi
  m = m.slice(-n);
  if (m.length < 2) return `<div class="gr yok" style="height:${h}px">${k.mumHata ? 'Mumlar alınamadı' : 'Mumlar yükleniyor'}</div>`;
  const plan = [k.giris, k.stop, k.h1].every(Number.isFinite) && !(k.kapandi && k.kapandi < m[0][0]), iki = !kisa && Number.isFinite(k.h2) && k.h2 !== k.h1;
  const id = `g${++no}`, son = iki ? k.h2 : k.h1, bol = k.bolge || [k.giris, k.giris], girdi = plan && k.girdi ? k.girdi : null, ust = kisa ? 12 : 18, alt = kisa ? 12 : 30;
  const fiyatlar = plan ? [k.stop, son, k.giris] : [...bol].filter(Number.isFinite);
  const lo = Math.min(...m.map((c) => c[3]), ...fiyatlar), hi = Math.max(...m.map((c) => c[2]), ...fiyatlar), y = (p) => ust + ((hi - p) / (hi - lo || 1)) * (h - ust - alt);
  // Pozisyon alanı: girilmemişse son mumun sağındaki boşlukta; girilmişse giriş mumundan başlar, kapandıysa kapanış mumunda biter.
  const kutu = Math.round(kisa ? w * 0.34 : Math.max(166, w * 0.4)), mw = w - (!plan ? 14 : girdi ? (kisa ? 70 : 152) : kutu), adim = mw / m.length, x = (i) => (i + 0.5) * adim, g = Math.max(2, adim * 0.62);
  const kx = !plan ? mw : girdi ? Math.max(0, icinde(girdi)) * adim : mw + 4, kx2 = girdi && k.kapandi ? Math.max(kx + 4, (icinde(k.kapandi) + 1) * adim) : w, d = k.yon === 'long' ? -1 : 1;
  const alan = (a, b, c, o) => `<rect x="${kx.toFixed(1)}" y="${Math.min(y(a), y(b)).toFixed(1)}" width="${(kx2 - kx).toFixed(1)}" height="${Math.abs(y(a) - y(b)).toFixed(1)}" fill="${c}" fill-opacity="${o}"/>`;
  const cz = (p, c, ek = '') => `<path d="M${kx.toFixed(1)} ${y(p).toFixed(1)}H${w}" stroke="${c}" stroke-width="1.5" ${ek}/>`;
  const by = Math.min(y(bol[0]), y(bol[1])), bh = Math.max(kisa ? 8 : 9, Math.abs(y(bol[0]) - y(bol[1])));
  const mumSvg = m.map((c, i) => { const [, o, H, L, z] = c, X = x(i).toFixed(1); return `<g class="${z >= o ? 'a' : 'e'}"><path d="M${X} ${y(H).toFixed(1)}V${y(L).toFixed(1)}"/><rect x="${(x(i) - g / 2).toFixed(1)}" y="${y(Math.max(o, z)).toFixed(1)}" width="${g.toFixed(1)}" height="${Math.max(1.5, Math.abs(y(o) - y(z))).toFixed(1)}" rx="1"/></g>`; }).join('');
  let ustu = '', alti = '', etiket = '';
  if (plan) {
    const yg = y(k.giris), nok = !kisa && k.pts ? k.pts.filter((q) => q.time >= m[0][0]).map((q) => [x(icinde(q.time)), y(q.price)]) : [];
    alti = `${alan(k.giris, k.h1, '#3ddc97', 0.2)}${iki ? alan(k.h1, k.h2, '#3ddc97', 0.1) : ''}${alan(k.giris, k.stop, '#ff5c70', 0.22)}${cz(k.h1, '#3ddc97')}${iki ? cz(k.h2, '#3ddc97') : ''}${cz(k.stop, '#ff8291')}${!kisa && Number.isFinite(k.erken) ? cz(k.erken, '#3ddc97', 'stroke-dasharray="2 5" opacity=".8"') : ''}`;
    ustu = `<path d="M${kx.toFixed(1)} ${yg.toFixed(1)}H${w}" stroke="#c9b8ff" stroke-width="2"/>${nok.length > 2 ? `<path class="dalga" d="M${[...nok, ...(girdi ? [] : [[mw + 4, yg]])].map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L')}"/>` : ''}`;
    // Etiketler çizginin iç tarafında; yakın düşenler birbirinden ayrılır.
    const tek = kisa || !iki, l = [...(iki ? [['Hedef 2', k.h2, 'var(--art)']] : []), [tek ? 'Hedef' : 'Hedef 1', k.h1, 'var(--art)'], ['Giriş', k.giris, '#120a26'], ['Stop', k.stop, 'var(--eks)']]
      .map(([a, p, c]) => ({ a, p, c, y: a === 'Giriş' ? yg : y(p) + (a === 'Stop' ? 1 : -1) * d * 13 })).sort((p, q) => p.y - q.y), ara = 23;
    l.forEach((e, i) => { e.y = Math.max(e.y, i ? l[i - 1].y + ara : 12); }); for (let i = l.length - 1; i >= 0; i--) l[i].y = Math.min(l[i].y, i < l.length - 1 ? l[i + 1].y - ara : h - (kisa ? 12 : 34));
    const sg = w - (kisa ? 14 : 12), dar = kisa || girdi;
    etiket = l.map((e) => { const gir = e.a === 'Giriş', fy = sayi(e.p, k.hane), yaz = kisa ? e.a : girdi ? `<tspan class="sa" style="fill:${gir ? '#120a26' : '#fff'}">${e.a}</tspan> ${fy}` : fy, pw = kisa ? e.a.length * 8.2 + 14 : (girdi ? e.a.length * 7.4 + 6 : 0) + fy.length * 8.7 + 14;
      return `${gir ? `<rect x="${(dar ? sg - pw + 6 : kx).toFixed(1)}" y="${(e.y - 12).toFixed(1)}" width="${(dar ? pw : w - kx).toFixed(1)}" height="24" rx="${dar ? 12 : 0}" fill="#a78bfa"/>` : ''}<text class="k${gir || !girdi ? '' : ' gol'}" x="${gir ? sg - 1 : sg}" y="${(e.y + 5).toFixed(1)}" text-anchor="end" style="fill:${e.c}">${yaz}</text>${dar ? '' : `<text x="${kx + 8}" y="${(e.y + 5).toFixed(1)}" style="fill:${gir ? '#120a26' : '#fff'}">${e.a}</text>`}`; }).join('');
  }
  const ad = `${k.coin} ${k.tf} grafiği.${plan ? ` ${k.yon === 'long' ? 'Long' : 'Short'}: giriş ${sayi(k.giris, k.hane)}, stop ${sayi(k.stop, k.hane)}, hedef ${sayi(k.h1, k.hane)}` : ''}`;
  return `<svg class="gr" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(ad)}">
  <defs><linearGradient id="${id}"><stop offset="0" stop-color="#a78bfa" stop-opacity=".1"/><stop offset="1" stop-color="#a78bfa" stop-opacity=".62"/></linearGradient></defs>
  ${bol.every(Number.isFinite) ? `<rect x="0" y="${by.toFixed(1)}" width="${kx.toFixed(1)}" height="${bh.toFixed(1)}" fill="url(#${id})"/>` : ''}${alti}<g class="mum">${mumSvg}</g>${ustu}${etiket}
  ${kisa ? '' : [0.06, 0.4, 0.74].map((o) => { const i = Math.floor(o * m.length); return `<text x="${x(i).toFixed(0)}" y="${h - 8}">${gun(m[i][0], k.tf)}</text>`; }).join('')}</svg>`;
}
