// OpenMarket (saf, DOM yok): grafiği açan bağlantı ve kişinin kendi Claude'una verilecek çizim metni.
// Fi çizmez ve OpenMarket hesabına bağlanmaz: metni kişi kendi Claude'una gönderir, Claude onun kendi OpenMarket bağlantısıyla çizer.
// Noktalar kartın katmanından gelir (cizim.js); burada yeni bir tepe, dip ya da seviye hesaplanmaz.
import { TIMEFRAMES } from '../../data/okx.js';
import { engelMetni } from './bicim.js?v=1';

export const BAGLANTI = 'https://mcp.openmarket.xyz/';
const pazar = (coin, borsa) => (borsa === 'Bybit' ? ['BYBIT', `${coin}USDT`] : ['OKEX_SWAP', `${coin}-USDT-SWAP`]);
/** Coin ve dilim hazır açılır; oturum açıksa kişinin son çalışma alanında. */
export const omAdres = (coin, tf, borsa) => { const [b, s] = pazar(coin, borsa); return `https://openmarket.xyz/chart/?symbol=${b}:${encodeURIComponent(s)}&interval=${String(tf).toLowerCase()}`; };
export const claudeAdres = (metin) => `https://claude.ai/new?q=${encodeURIComponent(metin)}`;

/** Dolu stop ve hedefi doğru tarafta olan plan mı (OpenMarket ters pozisyon kutusunu geri çevirir). */
const planVar = (v) => { const d = v.yon === 'long' ? 1 : -1; return [v.giris, v.stop, v.h1, v.h2].every(Number.isFinite) && d * (v.giris - v.stop) > 0 && d * (v.h1 - v.giris) > 0 && d * (v.h2 - v.giris) > 0; };

/** OpenMarket'in Fib seviyeleri: varsayılanda 1,272 kapalı; yalnız kartın kullandıkları açılır, ana olan renkli. */
const seviye = (l, ana) => ({ fibLevels: [...new Set([...l, ana])].sort((x, y) => x - y).map((value) => ({ value, color: value === ana ? '#FFD166' : '#9598A1', enabled: true })) });
const oran = (K, ek) => +(K.seviye.find((x) => x.ana && (ek ? x.ad.endsWith(ek) : /^[\d,]+$/.test(x.ad)))?.ad.match(/^[\d,]+/)?.[0].replace(',', '.') || (ek ? 1.272 : 0.618));

/** Kanal çizgisinin adı ve biçimi ekrandakiyle aynı: büyük kalın, ortası kesikli, küçük ince; ad yalnız ilk çizgide. */
const kanalYazi = (l, c) => [c.tur !== 'kesik' && l.find((x) => x.tur === c.tur) === c ? (c.tur === 'ic' ? 'Küçük kanal' : 'Büyük kanal') : '', { color: '#FFA05C', fontColor: '#FFA05C', lineWidth: { ana: 3, kesik: 2 }[c.tur] || 1, lineStyle: c.tur === 'kesik' ? 'dashed' : 'solid' }];
/** v: ekran görünümü, kat: çizilecek katmanlar. → [{ tool, text?, anchors: [{ role, time, price }] }] (chart_drawing_add girdisi) */
export function cizimler(v, kat = []) {
  const ms = TIMEFRAMES[v.tf]?.ms || 3600e3, son = v.mum?.at(-1)?.[0], simdi = son ?? Math.floor((v.fiyatAt || Date.now()) / ms) * ms, bas = v.girdi ? Math.floor(v.girdi / ms) * ms : simdi, sag = bas + 24 * ms, l = [];
  const f = (p) => +Number(p).toPrecision(8), y = (p) => (Number.isInteger(v.hane) ? +p.toFixed(v.hane) : p), a = (role, time, price) => ({ role, time, price: f(price) }), ekle = (tool, anchors, text, style) => l.push({ tool, ...(text ? { text } : {}), anchors, ...(style ? { style } : {}) });
  for (const K of kat) {
    const N = Object.fromEntries(K.nokta.map((q) => [q.ad, q])), al = (rol, ad) => a(rol, N[ad].t, N[ad].f), var_ = (...x) => x.every((y) => N[y]);
    const giris = (rol, ad) => a(rol, Math.max(bas + 3 * ms, N[ad].t + ms), v.giris != null ? y(v.giris) : N[ad].f);
    if (var_('İtki başı', 'İtki ucu', 'A', 'B')) {                        // ABC sonu: itkinin geri çekilmesi, A'nın B'ye taşınması, sayım
      ekle('FibonacciRetracement', [al('from', 'İtki başı'), al('to', 'İtki ucu')], '', seviye([0, 0.382, 0.5, 0.786, 1], oran(K)));
      ekle('FibonacciTrend', [al('start', 'İtki ucu'), al('pivot', 'A'), al('retracement', 'B')], '', seviye([0, 1], oran(K, '× A')));
      ekle('ElliottCorrection', [al('p0', 'İtki ucu'), al('a', 'A'), al('b', 'B'), giris('c', 'B')]);
    } else if (var_('0', 'W', 'a', 'b')) {                                // X'ten giriş
      ekle('FibonacciRetracement', [al('from', '0'), al('to', 'W')], '', seviye([0, 0.5, 1], oran(K)));
      ekle('FibonacciTrend', [al('start', 'W'), al('pivot', 'a'), al('retracement', 'b')], '', seviye([0, 1], oran(K, '× a')));
      ekle('ElliottCorrection', [al('p0', 'W'), al('a', 'a'), al('b', 'b'), giris('c', 'b')]);
    } else if (var_('0', 'A', 'B', 'C', 'D', 'E?')) ekle('ElliottTriangle', [al('p0', '0'), al('a', 'A'), al('b', 'B'), al('c', 'C'), al('d', 'D'), giris('e', 'D')]);
    else {                                                                // öteki kalıplar: ana çizgi, nokta adları, öne çıkan seviyeler
      const kanal = K.grup === 'kanal', dolu = kanal ? K.cizgi : K.cizgi.filter((x) => x.tur !== 'ic'), ana = dolu.length ? dolu : K.cizgi, p = ana[0]?.p || [], harf = K.nokta.map((q) => q.ad.replace(/[^0-9A-Z]/gi, '').toLowerCase()).join('');
      const hazir = p.length === 6 && /^0?12345$/.test(harf) ? ['ElliottImpulse', ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']] : p.length === 4 && /^0?abc$/.test(harf) ? ['ElliottCorrection', ['p0', 'a', 'b', 'c']] : p.length === 6 && /^0?abcde$/.test(harf) ? ['ElliottTriangle', ['p0', 'a', 'b', 'c', 'd', 'e']] : p.length === 4 && /^0?wxy$/.test(harf) ? ['ElliottDoubleCombo', ['p0', 'w', 'x', 'y']] : null;
      if (hazir) ekle(hazir[0], p.map((q, i) => a(hazir[1][i], q.t, q.f)));   // nokta adlarını OpenMarket'in kendi aracı yazar
      for (const c of hazir ? ana.slice(1, 3) : ana.slice(0, kanal ? 5 : 3)) {              // Path tam 4 nokta ister
        if (c.p.length === 4) ekle('Path', c.p.map((q) => a('point', q.t, q.f)));
        else for (let i = Math.max(1, c.p.length - 8); i < c.p.length; i++) ekle('TrendLine', [a('start', c.p[i - 1].t, c.p[i - 1].f), a('end', c.p[i].t, c.p[i].f)], ...(kanal ? kanalYazi(ana, c) : []));
      }
      for (const q of K.kutu.slice(0, 3)) ekle('Rectangle', [a('from', q.t, q.lo), a('to', Math.max(q.t2, q.t + 2 * ms), q.hi)]);
      for (const q of hazir ? [] : K.nokta.filter((x) => x.ad).slice(0, 8)) ekle('Text', [a('point', q.t, q.f)], q.ad);
      for (const q of K.seviye.filter((x) => x.ana).slice(0, 3)) ekle('HorizontalLine', [a('point', q.t ?? simdi, q.f)], q.ad);
    }
  }
  if (planVar(v)) {
    if (v.bolge?.every(Number.isFinite) && y(v.bolge[0]) !== y(v.bolge[1])) ekle('Rectangle', [a('from', bas, y(v.bolge[0])), a('to', sag, y(v.bolge[1]))]);
    ekle(v.yon === 'long' ? 'LongPosition' : 'ShortPosition', [a('entry', bas, y(v.giris)), a('target', sag, y(v.h2)), a('stop', sag, y(v.stop))]);
    if (Number.isFinite(v.erken)) ekle('HorizontalRay', [a('point', bas, y(v.erken))], 'Erken');
    if (v.h2 !== v.h1) ekle('HorizontalRay', [a('point', bas, y(v.h1))], 'Hedef 1');
  }
  const var_ = new Set(); return l.filter((x) => { const k = JSON.stringify([x.tool, x.text, x.anchors]); return !var_.has(k) && var_.add(k); });   // iki katmanın ortak bacağı bir kez
}
/** Metne gerçekten bir şey yazan katmanlar: sayfa yalnız bunların adını söyler. */
export const cizilen = (v, kat) => kat.filter((K) => cizimler({ ...v, giris: null }, [K]).length);
/** Giriş hâlâ bekleniyor mu: alarm ancak o zaman sorulur. */
const girisBekler = (v) => !v.engel && planVar(v) && (v.tip === 't' ? !!v.bekliyor : !['bolgede', 'gecti', 'stop', 'bozuk'].includes(v.yer));

/** Kişinin Claude'una gidecek metin. Çizilecek bir şey yoksa boş. */
export function cizMetni(v, kat, borsa) {
  const l = cizimler(v, kat); if (!l.length) return '';
  const [b, s] = pazar(v.coin, borsa), tf = String(v.tf).toLowerCase();
  return `Bu kurulumu OpenMarket grafiğime çizer misin? OpenMarket bağlantımı kullan, cevabı Türkçe ver.

${v.coin} ${v.tf}${planVar(v) ? ` ${v.yon === 'long' ? 'Long' : 'Short'}` : ''}. Grafik: ${b}:${s}, ${tf}.${v.engel ? `\n${engelMetni(v.engel)}. Bu yüzden takibe alınmıyor, çizim yalnız bilgi için.` : ''}${kat.some((K) => K.grup === 'kanal') ? '\nTuruncu kanal çizgileri yalnız çizim, giriş sebebi değil.' : ''}

1. chart_list ile çalışma alanlarıma bak. Kalıcı bir tane varsa onu seç, birkaç taneyse hangisi olduğunu bana sor. Yeni geçici grafik açma.
2. Sembolü ve dilimi yukarıdakine getir. Eski çizimlerimi silme; aynısı zaten varsa ikinci kez ekleme.
3. Aşağıdakileri sırayla chart_drawing_add ile, değerleri değiştirmeden ekle (time: epoch ms).
4. Bitince ne çizdiğini kısaca yaz${girisBekler(v) ? ' ve girişe alarm isteyip istemediğimi sor' : ''}. Emir girme.

${l.map((x) => JSON.stringify(x)).join('\n')}`;
}
