// 4. dalga taraması (yalnız preset 'ew_wave4'; fibonacci detektörünün only: 'wave4' seçeneğiyle). Bakılacak yer, sinyal değil:
// 21.12.2026 ölçümünde geçmedi. Varsayılan taramalarda, puanlı kümelerde ve botta çalışmaz.
import { signal } from '../core/signal.js';
import { W4, wave4Plan } from '../ew/wave4.js';

export const W4_LABEL = '4. dalga 0,382 · testi geçmedi';
export const W4_WARNING = "UYARI: 36 aylık testi geçmedi (4H, 49 coin; ilk 24 ay −0,16R, son 12 ay +0,45R; BTC'nin etkisi çıkınca ≈ 0). İşlem sinyali değil, bakılacak yer.";

const num = (x) => { const a = Math.abs(x), n = a >= 1000 ? 1 : a >= 100 ? 2 : a >= 1 ? 4 : Math.min(8, Math.ceil(-Math.log10(a)) + 3); return x.toLocaleString('tr-TR', { minimumFractionDigits: n, maximumFractionDigits: n }); };

/**
 * Şu an geçerli 4. dalga planları. Geçerli: 3'ün ucu onaylı, onay anında 0,382'ye değilmemiş, limit süresi dolmamış, 3'ün ucu
 * aşılmamış, stop görülmemiş. touched: onaydan sonra 0,382'ye değdi mi. → [{ plan, pts, k, touched, left }]
 */
export function wave4Now(ctx, o = W4) {
  const out = [], seen = new Set(), c = ctx.candles, bars = ctx.live ? [...c, ctx.live] : c;
  for (const k of o.ks) {
    const { pivots } = ctx.pivots(k);
    if (pivots.length < 4) continue;
    const pts = pivots.slice(-4), P3 = pts[3], at = P3.at;
    if (at == null) continue;
    const plan = wave4Plan(pts, ctx.atr[at], o);
    if (!plan) continue;
    const key = `${pts[2].i}|${P3.i}|${plan.d}`;
    if (seen.has(key)) continue;
    const d = plan.d, past = (b, p) => (d === 1 ? b.low <= p : b.high >= p);
    let dead = false, touchI = -1;
    for (let q = P3.i + 1; q < bars.length && !dead; q++) {
      const b = bars[q];
      if (past(b, plan.stop) || (d === 1 ? b.high > P3.price : b.low < P3.price)) dead = true;
      if (touchI < 0 && past(b, plan.entry)) { if (q <= at) dead = true; else touchI = q; }
    }
    const left = plan.expireBars - (bars.length - 1 - at);
    if (dead || (touchI < 0 ? left <= 0 : touchI - at > plan.expireBars)) continue;
    seen.add(key);
    out.push({ plan, pts, k, touched: touchI >= 0, left });
  }
  return out;
}

export function detect(ctx) {
  return wave4Now(ctx).map(({ plan: p, pts, k, touched, left }) => {
    const [P0, P1, P2, P3] = pts, z = 0.25 * ctx.atrNow, up = p.d === 1, col = '#f0c75e', pos = (hi) => (hi ? 'aboveBar' : 'belowBar');
    return signal({
      id: `fib|wave4|${P2.i}|${P3.i}`, type: 'fibonacci', group: 'fib', name: W4_LABEL, direction: p.direction, strength: 0.5,
      zone: [p.entry - z, p.entry + z], index: ctx.last, status: touched ? 'active' : 'forming',
      entry: p.entry, stop: p.stop, target: P3.price, invalidation: P1.price,
      note: `${W4_WARNING} Kural: 3. dalga ${num(P2.price)} → ${num(P3.price)}; giriş 0,382 = ${num(p.entry)}, stop 0,5'in ötesi ${num(p.stop)}, H1 3'ün ucu ${num(P3.price)}, H2 −0,236 = ${num(p.tp1)} (testte tek hedef H2 idi). ${touched ? "Fiyat 0,382'ye değdi." : `Fiyat henüz değmedi; kurulum ${left} mum daha geçerli.`} 1'in ucu ${num(P1.price)} aşılırsa 4. dalga sayımı biter.${ctx.tf !== '4H' ? ` ${ctx.tf} hiç ölçülmedi.` : ''}`,
      draw: [
        { kind: 'line', points: pts.map((q) => ({ i: q.i, price: q.price })), color: col, style: 'solid' },
        ...pts.map((q, j) => ({ kind: 'marker', i: q.i, position: pos((j % 2 === 1) === up), shape: 'circle', color: col, text: String(j) })),
        { kind: 'hline', price: p.entry, color: '#7cc4a8', label: 'Giriş 0,382', style: 'solid' }, { kind: 'hline', price: p.stop, color: '#ef7d7d', label: 'Stop (0,5 ötesi)', style: 'dashed' },
        { kind: 'hline', price: P3.price, color: '#4cc24c', label: "H1 (3'ün ucu)", style: 'dotted' }, { kind: 'hline', price: p.tp1, color: '#4cc24c', label: 'H2 (−0,236)', style: 'dotted' },
      ],
      meta: { target2: p.tp1, k, touched, left, failedTest: true, points: pts.map((q) => ({ i: q.i, price: q.price })) },
    });
  });
}
