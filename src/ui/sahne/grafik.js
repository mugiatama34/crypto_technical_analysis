// Fi grafiği (SVG metni, bağımlılık yok): mumlar, mor giriş bölgesi, saydam pozisyon alanı (hedefe yeşil, stopa kırmızı).
// k: durum.js görünümü { coin, tf, yon, giris, stop, h1, h2, erken, bolge, mum: [[t,o,h,l,c]], girdi, kapandi, pts, hane }.
import { sayi } from './bicim.js?v=1';
import { esc } from '../format.js';

const gun = (t, tf) => new Date(t).toLocaleString('tr-TR', /m$/.test(tf) ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
/**
 * Açık çizim katmanları (cizim.js) → { alt: mumların arkası, ust: mumların önü }. Yazılar birbirine değmesin diye her yazı yerini
 * tutar; sığmayan yan seviye adsız çizilir, ana seviyenin ve dönüş noktasının adı en yakın boş yere kayar.
 */
function katmanCiz(kat, { x, y, icinde, mw, ust, taban, hane }) {
  let alt = '', on = ''; const dolu = [], yazili = new Set(), f1 = (v) => v.toFixed(1);
  const bos = (r) => r.y >= ust - 24 && r.y + r.h <= taban + 24 && !dolu.some((q) => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h);
  const yaz = (ad, X, Y, renk, { son, yon = -1, kaymalar = [0, 15, 30, -30, 45] } = {}) => {
    const an = `${ad}|${Math.round(X)}|${Math.round(Y)}|${renk}`; if (yazili.has(an)) return; yazili.add(an);
    const w = ad.length * 7.6 + 6, x0 = Math.max(2, Math.min(mw - w, son ? X - w : X - w / 2));
    for (const kay of kaymalar) { const r = { x: x0, y: Y + yon * kay - 12, w, h: 15 }; if (!bos(r)) continue; dolu.push(r); on += `<text class="cad" x="${f1(x0 + 3)}" y="${f1(r.y + 12)}" style="fill:${renk}">${esc(ad)}</text>`; return; }
  };
  for (const K of kat) {
    const X = (t) => x(icinde(t));
    for (const q of K.kutu) { const a = Math.max(0, X(q.t)), Y = y(q.hi); alt += `<rect x="${f1(a)}" y="${f1(Y)}" width="${f1(Math.max(4, Math.max(X(q.t2), a) - a))}" height="${f1(Math.max(2, y(q.lo) - Y))}" fill="${K.renk}" fill-opacity=".16" stroke="${K.renk}" stroke-opacity=".7"/>`; }
    for (const s of K.seviye) { const Y = y(s.f); if (Y < ust - 6 || Y > taban + 6) continue; const a = s.t == null ? mw * 0.45 : Math.max(0, X(s.t)); alt += `<path d="M${f1(Math.min(a, mw - 30))} ${f1(Y)}H${f1(mw)}" stroke="${K.renk}" stroke-width="${s.ana ? 1.8 : 1}" stroke-opacity="${s.ana ? 1 : 0.5}" ${s.ana ? '' : 'stroke-dasharray="2 4"'}/>`; }
    for (const c of K.cizgi) on += `<path class="kcz ${c.tur}" stroke="${K.renk}" d="M${c.p.map((q) => `${f1(X(q.t))} ${f1(y(q.f))}`).join('L')}"/>`;
    for (const q of K.nokta) on += `<circle cx="${f1(X(q.t))}" cy="${f1(y(q.f))}" r="3.5" fill="${K.renk}" stroke="#0c0817" stroke-width="1.5"/>`;
  }
  const seviyeYaz = (ana) => { for (const [K, s] of kat.flatMap((K) => K.seviye.map((s) => [K, s])).sort((a, b) => b[1].f - a[1].f)) { const Y = y(s.f); if (!!(s.ana || s.fiyat) !== ana || !s.ad || Y < ust - 6 || Y > taban + 6) continue;
    const ad = ana ? `${s.ad} · ${sayi(s.f, hane)}` : s.ad, a = s.sol ? x(icinde(s.t)) - 6 : 0, sol = a - ad.length * 7.6 - 6 > 2;   // sol: ad çizginin başında, sağdaki hedef yazısından uzak
    yaz(ad, sol ? a : mw - 2, sol ? Y + 5 : s.alt ? Y + 15 : Y - 4, K.renk, { son: true, kaymalar: ana ? [0, -20, 16, -36] : [0] }); } };
  seviyeYaz(true);                                                     // ölçünün kendisi önce yer alır: çizginin üstü, doluysa altı
  for (const K of kat) for (const q of K.nokta) if (q.ad) yaz(q.ad, x(icinde(q.t)), y(q.f) + (q.ust ? -8 : 19), K.renk, { yon: q.ust ? -1 : 1 });
  seviyeYaz(false);
  return { alt, on };
}
export const RSI_BOY = 96;
/** Grafiğin altındaki RSI paneli. r: { d, dizi: [[t, v]], once, simdi: {t, v}, uyumsuz, cizgi: { a, b, son, kirik: {t, v} | null } }; x: zaman → yatay yer. */
function rsiPanel(r, { x, bas, w, mw, y0 }) {
  const f1 = (v) => v.toFixed(1), l = r.dizi.filter((p) => p[0] >= bas && p[1] != null), s = l.at(-1); if (!s) return '';
  const alt = Math.min(26, ...l.map((p) => p[1])), ust = Math.max(74, ...l.map((p) => p[1])), Y = (v) => y0 + 14 + ((ust - v) / (ust - alt)) * (RSI_BOY - 26);
  // Çizgi pencerenin solunda başlıyorsa kenardan kesilir.
  const cz = (a, b, c, ek = '') => { let [xa, ya, xb, yb] = [x(a.t), Y(a.v), x(b.t), Y(b.v)]; if (xb <= 0 || xb <= xa) return ''; if (xa < 0) { ya += ((yb - ya) * -xa) / (xb - xa); xa = 0; } return `<path d="M${f1(xa)} ${f1(ya)}L${f1(xb)} ${f1(yb)}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" ${ek}/>`; };
  const c = r.cizgi, k = c?.kirik, yaz = (X, Yy, m, renk, son) => `<text class="cad" x="${f1(X)}" y="${f1(Yy)}" text-anchor="${son || 'end'}" style="fill:${renk}">${m}</text>`;
  return `<g class="rsi"><path d="M0 ${y0}H${w}" stroke="#c8b4ff" stroke-opacity=".16"/>${[70, 30].map((v) => `<path d="M0 ${f1(Y(v))}H${mw}" stroke="#c4bcd6" stroke-opacity=".32" stroke-dasharray="2 5"/><text x="${w - 12}" y="${f1(Y(v) + 5)}" text-anchor="end">${v}</text>`).join('')}
  <path d="M${l.map((p) => `${f1(x(p[0]))} ${f1(Y(p[1]))}`).join('L')}" fill="none" stroke="#a78bfa" stroke-width="1.8" stroke-linejoin="round"/>
  ${c ? cz(c.a, k || c.son, '#ffd166', k ? '' : 'stroke-dasharray="5 4"') : ''}${k ? `<circle cx="${f1(x(k.t))}" cy="${f1(Y(k.v))}" r="4" fill="#ffd166" stroke="#0c0817" stroke-width="1.5"/>${yaz(Math.max(64, x(k.t) - 8), r.d === 1 ? y0 + 16 : y0 + RSI_BOY - 3, 'kırıldı', '#ffd166')}` : ''}
  ${r.uyumsuz ? cz(r.once, r.simdi, '#7fe7d2') + yaz(Math.max(76, x(r.simdi.t) - 8), r.d === 1 ? y0 + RSI_BOY - 3 : y0 + 16, 'uyumsuz', '#7fe7d2') : ''}
  <text class="k" x="${w - 12}" y="${f1(Y(50) + 5)}" text-anchor="end" style="fill:#c9b8ff">RSI ${Math.round(s[1])}</text></g>`;
}
let no = 0;
/** adli: çizim katmanı açıkken de seviyelerin adı yazılır (Tara'nın coin sayfası).
 * kat: açık çizim katmanları; açıkken pencere en eski noktayı içine alacak kadar genişler. */
export function grafik(k, { w, h, n, kisa, kat = [], rsi = null, adli = false }) {
  let m = k.mum || [];
  kat = kat.filter(Boolean); const eski = Math.min(...kat.map((K) => K.bas ?? Infinity)), genis = kat.length > 0;
  const icinde = (t) => { let i = -1; for (let j = 0; j < m.length && m[j][0] <= t; j++) i = j; return i; };
  if (k.kapandi) { const i = icinde(k.kapandi); if (i >= 0) m = m.slice(0, i + 13); }       // biten işlem: kapanışın çevresi
  if (genis && Number.isFinite(eski)) { const i = icinde(eski); n = Math.max(n, m.length - Math.max(0, i) + 4); }
  m = m.slice(-n);
  if (m.length < 2) return `<div class="gr yok" style="height:${h}px">${k.mumHata ? 'Mumlar alınamadı' : 'Mumlar yükleniyor'}</div>`;
  const plan = [k.giris, k.stop, k.h1].every(Number.isFinite) && !(k.kapandi && k.kapandi < m[0][0]), iki = !kisa && Number.isFinite(k.h2) && k.h2 !== k.h1;
  const id = `g${++no}`, son = iki ? k.h2 : k.h1, bol = k.bolge || [k.giris, k.giris], girdi = plan && k.girdi ? k.girdi : null, ust = kisa ? 12 : genis ? 28 : 18, alt = kisa ? 12 : genis ? 50 : 30;
  const fiyatlar = [...(plan ? [k.stop, son, k.giris] : [...bol].filter(Number.isFinite)), ...kat.flatMap((K) => K.uclar)];
  const lo = Math.min(...m.map((c) => c[3]), ...fiyatlar), hi = Math.max(...m.map((c) => c[2]), ...fiyatlar), y = (p) => ust + ((hi - p) / (hi - lo || 1)) * (h - ust - alt);
  // Pozisyon alanı: girilmemişse son mumun sağındaki boşlukta; girilmişse giriş mumundan başlar, kapandıysa kapanış mumunda biter.
  const kutu = Math.round(kisa ? w * 0.34 : genis && !adli ? Math.max(104, w * 0.26) : Math.max(166, w * 0.4)), mw = w - (!plan ? (rsi ? 66 : 14) : girdi ? (kisa ? 70 : 152) : kutu), adim = mw / m.length, x = (i) => (i + 0.5) * adim, g = Math.max(adim < 3 ? 1 : 2, adim * 0.62);
  const kx = !plan ? mw : girdi ? Math.max(0, icinde(girdi)) * adim : mw + 4, kx2 = girdi && k.kapandi ? Math.max(kx + 4, (icinde(k.kapandi) + 1) * adim) : w, d = k.yon === 'long' ? -1 : 1;
  const alan = (a, b, c, o) => `<rect x="${kx.toFixed(1)}" y="${Math.min(y(a), y(b)).toFixed(1)}" width="${(kx2 - kx).toFixed(1)}" height="${Math.abs(y(a) - y(b)).toFixed(1)}" fill="${c}" fill-opacity="${o}"/>`;
  const cz = (p, c, ek = '') => `<path d="M${kx.toFixed(1)} ${y(p).toFixed(1)}H${w}" stroke="${c}" stroke-width="1.5" ${ek}/>`;
  const by = Math.min(y(bol[0]), y(bol[1])), bh = Math.max(kisa ? 8 : 9, Math.abs(y(bol[0]) - y(bol[1])));
  const mumSvg = m.map((c, i) => { const [, o, H, L, z] = c, X = x(i).toFixed(1); return `<g class="${z >= o ? 'a' : 'e'}"><path d="M${X} ${y(H).toFixed(1)}V${y(L).toFixed(1)}"/><rect x="${(x(i) - g / 2).toFixed(1)}" y="${y(Math.max(o, z)).toFixed(1)}" width="${g.toFixed(1)}" height="${Math.max(1.5, Math.abs(y(o) - y(z))).toFixed(1)}" ${adim < 4 ? '' : 'rx="1"'}/></g>`; }).join('');
  let ustu = '', alti = '', etiket = '';
  if (plan) {
    const yg = y(k.giris);
    alti = `${alan(k.giris, k.h1, '#3ddc97', 0.2)}${iki ? alan(k.h1, k.h2, '#3ddc97', 0.1) : ''}${alan(k.giris, k.stop, '#ff5c70', 0.22)}${cz(k.h1, '#3ddc97')}${iki ? cz(k.h2, '#3ddc97') : ''}${cz(k.stop, '#ff8291')}${!kisa && Number.isFinite(k.erken) ? cz(k.erken, '#3ddc97', 'stroke-dasharray="2 5" opacity=".8"') : ''}`;
    ustu = `<path d="M${kx.toFixed(1)} ${yg.toFixed(1)}H${w}" stroke="#c9b8ff" stroke-width="2"/>`;
    // Etiketler çizginin iç tarafında; yakın düşenler birbirinden ayrılır.
    // Çok alçak kart grafiğinde (dar ekran + uyarı satırları) stop yazısı sığmaz; çizgisi ve altındaki sayı durur.
    const tek = kisa || !iki, l = [...(iki ? [['Hedef 2', k.h2, 'var(--art)']] : []), [tek ? 'Hedef' : 'Hedef 1', k.h1, 'var(--art)'], ['Giriş', k.giris, '#120a26'], ...(kisa && h < 100 ? [] : [['Stop', k.stop, 'var(--eks)']])]
      .map(([a, p, c]) => ({ a, p, c, y: a === 'Giriş' ? yg : y(p) + (a === 'Stop' ? 1 : -1) * d * 13 })), ara = 23;
    const dk = kisa ? null : l.find((e) => e.a === 'Stop'); if (dk && (dk.y - yg) * -d < ara) dk.y = yg - d * ara;   // dar stopta yazı girişin öteki yanına geçmesin
    l.sort((p, q) => p.y - q.y);
    l.forEach((e, i) => { e.y = Math.max(e.y, i ? l[i - 1].y + ara : 12); }); for (let i = l.length - 1; i >= 0; i--) l[i].y = Math.min(l[i].y, i < l.length - 1 ? l[i + 1].y - ara : h - (kisa ? 12 : 34));
    // Sıkışınca stopun yazısı kendi çizgisinin üstüne binmesin: çizginin dışına geçer
    const st = l.find((e) => e.a === 'Stop'), sy = y(k.stop); if (st && Math.abs(st.y - sy) < 11) { const o = sy >= yg ? 14 : -14; if (kisa || (sy + o >= 12 && sy + o <= h - 24)) st.y = sy + o; if (kisa && (st.y > h - 9 || st.y < 9)) st.y = sy - o; }   // kartta kenardan taşarsa iç yanda kalır
    const sg = w - (kisa ? 14 : 12), dar = kisa || girdi;
    etiket = l.map((e) => { const gir = e.a === 'Giriş', fy = sayi(e.p, k.hane), yaz = kisa ? e.a : girdi ? `<tspan class="sa" style="fill:${gir ? '#120a26' : '#fff'}">${e.a}</tspan> ${fy}` : fy, pw = kisa ? e.a.length * 8.2 + 14 : (girdi ? e.a.length * 7.4 + 6 : 0) + fy.length * 8.7 + 14;
      return `${gir ? `<rect x="${(dar ? sg - pw + 6 : kx).toFixed(1)}" y="${(e.y - 12).toFixed(1)}" width="${(dar ? pw : w - kx).toFixed(1)}" height="24" rx="${dar ? 12 : 0}" fill="#a78bfa"/>` : ''}<text class="k${gir || !(girdi || genis) ? '' : ' gol'}" x="${gir ? sg - 1 : sg}" y="${(e.y + 5).toFixed(1)}" text-anchor="end" style="fill:${e.c}">${yaz}</text>${dar || (genis && !adli) ? '' : `<text x="${kx + 8}" y="${(e.y + 5).toFixed(1)}" style="fill:${gir ? '#120a26' : '#fff'}">${e.a}</text>`}`; }).join('');
  }
  const uy = rsi?.uyumsuz && rsi.fiyat, uyum = uy && uy[0].t >= m[0][0] ? `<path d="M${x(icinde(uy[0].t)).toFixed(1)} ${y(uy[0].f).toFixed(1)}L${x(icinde(uy[1].t)).toFixed(1)} ${y(uy[1].f).toFixed(1)}" fill="none" stroke="#7fe7d2" stroke-width="2.2" stroke-linecap="round"/>` : '';   // uyumsuzluğun fiyat ayağı
  const cizim = genis ? katmanCiz(kat, { x, y, icinde, mw, ust, taban: h - alt, hane: k.hane }) : { alt: '', on: '' };
  const ad = `${k.coin} ${k.tf} grafiği.${genis ? ` Çizim: ${kat.map((K) => K.ad).join(', ')}.` : ''}${plan ? ` ${k.yon === 'long' ? 'Long' : 'Short'}: giriş ${sayi(k.giris, k.hane)}, stop ${sayi(k.stop, k.hane)}, hedef ${sayi(k.h1, k.hane)}` : ''}`;
  const H = h + (rsi ? RSI_BOY : 0);
  return `<svg class="gr" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${esc(ad)}">
  <defs><linearGradient id="${id}"><stop offset="0" stop-color="#a78bfa" stop-opacity=".1"/><stop offset="1" stop-color="#a78bfa" stop-opacity=".62"/></linearGradient></defs>
  ${bol.every(Number.isFinite) ? `<rect x="0" y="${by.toFixed(1)}" width="${kx.toFixed(1)}" height="${bh.toFixed(1)}" fill="url(#${id})"/>` : ''}${alti}${cizim.alt}<g class="mum${genis ? ' geri' : ''}">${mumSvg}</g>${uyum}${cizim.on}${ustu}${etiket}
  ${kisa ? '' : [0.06, 0.4, 0.74].map((o) => { const i = Math.floor(o * m.length); return `<text x="${x(i).toFixed(0)}" y="${h - 8}">${gun(m[i][0], k.tf)}</text>`; }).join('')}${rsi ? rsiPanel(rsi, { x: (t) => (t < m[0][0] ? ((t - m[0][0]) / (m[1][0] - m[0][0]) + 0.5) * adim : x(icinde(t))), bas: m[0][0], w, mw, y0: h }) : ''}</svg>`;
}
