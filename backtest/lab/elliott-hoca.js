// Elliott hocasının yöntemi — ölçülmemiş iki parça (ön kayıt docs/arastirma/on-kayit-elliott-hoca.md; tanım kilitli). Saf fonksiyonlar.
//   K1 onaylı giriş: 4H fib kesişimi (0,618 × 1,272) bölgesine değdikten sonra 1H'de ilk 5'li dönüş → onun 0,618'inden limit.
//   K2 4. dalga    : 4H 0-1-2-3 onaylı → 2→3'ün 0,382'sinden limit, stop 0,5'in ötesi, hedef −0,236.
// Geleceğe bakmaz: 4H pivotlar pivotsAsOf ile, 1H içi yalnız o ana kadarki mumlarla. Fib'ler log ölçekte.
import * as I from '../../src/data/indicators.js';
import { zigzag, fillAtr, pivotsAsOf } from '../../src/core/zigzag.js';
import { fibClusterOf, FIB_DEFAULTS } from '../../src/detectors/fibonacci.js';
import { classifyPivots } from '../../src/ew/innerCount.js';

export const EH = {
  ks: [2, 3, 4], bufferAtr: 0.2, minStopPct: 1, minRR: 1.7,
  cluster: { ...FIB_DEFAULTS, clusterRetr: [0.618], clusterExt: [1.272], clusterTolAtr: 0.5, bRetr: [0.382, 1.0] }, maxDistAtr: 6,
  touchBars4h: 20, turnHours: 40, turnMaxHours: 80, turnK: 2, limitHours: 24,
  w3Min: 1.618, k2MaxBars: 20,
};
const H = 3600e3, r8 = (x) => +Number(x).toPrecision(8);

/** Log ölçekte a→b bacağının b'den r kadar geri çekilme seviyesi (r < 0: b'nin ötesi). */
export const logLevel = (a, b, r) => Math.exp(Math.log(b) - r * (Math.log(b) - Math.log(a)));

/** 1H mumlar → 4H (UTC 0/4/8…); yalnız 4 mumu tam olan dilimler. */
export function to4h(h1) {
  const out = [];
  let cur = null, n = 0;
  const flush = () => { if (cur && n === 4) out.push(cur); };
  for (const c of h1) {
    const t = Math.floor(c.time / (4 * H)) * 4 * H;
    if (!cur || cur.time !== t) { flush(); cur = { time: t, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume }; n = 1; }
    else { cur.high = Math.max(cur.high, c.high); cur.low = Math.min(cur.low, c.low); cur.close = c.close; cur.volume += c.volume; n++; }
  }
  flush();
  return out;
}

const atrOf = (cs) => fillAtr(I.atr(cs.map((c) => c.high), cs.map((c) => c.low), cs.map((c) => c.close), 14));
/** İlk indeks: candles[i].time ≥ t. */
export function idxAt(candles, t) { let lo = 0, hi = candles.length; while (lo < hi) { const m = (lo + hi) >> 1; if (candles[m].time >= t) hi = m; else lo = m + 1; } return lo; }

/** Plan alt sınırları: stop uzaklığı ≥ %1 ve ilk hedefte RR ≥ 1,7. */
export function planOk(p, o = EH) {
  const risk = p.d * (p.entry - p.stop);
  return risk > 0 && (100 * risk) / p.entry >= o.minStopPct && (p.d * (p.tp1 - p.entry)) / risk >= o.minRR;
}

/** 4H'de onaylı 0-1-2-3 → K2 planı ya da null. pts: [P0,P1,P2,P3]; atr: sinyal anı. */
export function wave4Plan(pts, atr, o = EH) {
  const [P0, P1, P2, P3] = pts, d = P1.price > P0.price ? 1 : -1, ln = (p) => Math.log(p.price);
  if (d * (P2.price - P0.price) <= 0 || d * (P3.price - P1.price) <= 0) return null; // 2, 0'ı geçmez; 3, 1'in ucunu geçer
  const w1 = Math.abs(ln(P1) - ln(P0)), w3 = Math.abs(ln(P3) - ln(P2));
  if (!(w3 >= o.w3Min * w1)) return null;
  const entry = logLevel(P2.price, P3.price, 0.382), stop = logLevel(P2.price, P3.price, 0.5) - d * o.bufferAtr * atr;
  if (d * (entry - P1.price) <= 0 || d * (stop - P1.price) <= 0) return null; // 1'in alanı
  const target = logLevel(P2.price, P3.price, -0.236);
  const p = { d, direction: d === 1 ? 'long' : 'short', entry: r8(entry), stop: r8(stop), tp1: r8(target), tp2: r8(target), missTp: P3.price, inZone: false, atr, expireBars: Math.max(1, Math.min(o.k2MaxBars, P3.i - P2.i)), tags: { impBars: P3.i - P2.i, extI: P3.i } };
  return planOk(p, o) ? p : null;
}

/** K2 planları: [{ i, plan }] (i: 4H sinyal mumu). */
export function wave4Signals(c4, o = EH) {
  const atr = atrOf(c4), out = [], seen = new Set();
  for (const k of o.ks) {
    const { pivots } = zigzag(c4, atr, k);
    for (let j = 3; j < pivots.length; j++) {
      const pts = pivots.slice(j - 3, j + 1), i = pts[3].at;
      if (i < 60) continue;
      const plan = wave4Plan(pts, atr[i], o);
      if (!plan) continue;
      let touched = false; // onay beklerken 0,382'ye değdiyse geç kalınmıştır
      for (let q = pts[3].i + 1; q <= i; q++) if (plan.d === 1 ? c4[q].low <= plan.entry : c4[q].high >= plan.entry) { touched = true; break; }
      const key = `${i}:${pts[3].i}:${plan.d}`;
      if (touched || seen.has(key)) continue;
      seen.add(key); plan.tags.k = k; out.push({ i, plan });
    }
  }
  return out.sort((a, b) => a.i - b.i);
}

/** 4H kesişim kurulumları (log): [{ i, d, mid, atr, P0, P1, impBars }]. */
export function clusterSetups(c4, o = EH) {
  const atr = atrOf(c4), out = [], seen = new Set();
  const zz = o.ks.map((k) => zigzag(c4, atr, k));
  for (let i = 60; i < c4.length; i++) for (let z = 0; z < zz.length; z++) {
    const { pivots, tentative } = asOfTail(zz[z], c4, i);
    const wins = [];
    if (pivots.length >= 4) wins.push(pivots.slice(-4));
    if (tentative && pivots.length >= 3) wins.push([...pivots.slice(-3), tentative]);
    for (const w of wins) {
      const key = `${z}:${w.map((q) => q.i).join('-')}`;
      if (seen.has(key)) continue;
      const px = c4[i].close, la = atr[i] / px;
      const k = fibClusterOf(w.map((p) => ({ price: Math.log(p.price) })), la, o.cluster);
      if (!k) continue;
      const mid = Math.exp(k.mid), dist = k.d * (px - mid);
      if (dist <= 0 || dist > o.maxDistAtr * atr[i]) continue;
      // B'den bu yana bölgeye değildiyse kurulum taze değil
      let touched = false;
      for (let q = w[3].i + 1; q <= i; q++) if (k.d === 1 ? c4[q].low <= mid : c4[q].high >= mid) { touched = true; break; }
      if (touched) continue;
      seen.add(key);
      out.push({ i, d: k.d, mid, atr: atr[i], P0: w[0].price, P1: w[1].price, p1Time: c4[w[1].i].time, impMs: c4[w[1].i].time - c4[w[0].i].time, k: o.ks[z] });
    }
  }
  return out;
}
/** Geniş kurulum (yalnız bilgi satırı K1g): onaylı itki P0→P1 (≥ 3 ATR), bölge = yalnız 0,618; uzantı kesişimi aranmaz. */
export function goldenSetups(c4, o = EH) {
  const atr = atrOf(c4), out = [], seen = new Set();
  for (const k of o.ks) {
    const { pivots } = zigzag(c4, atr, k);
    for (let j = 1; j < pivots.length; j++) {
      const P0 = pivots[j - 1], P1 = pivots[j], i = P1.at, d = P1.price > P0.price ? 1 : -1;
      if (i < 60 || Math.abs(P1.price - P0.price) < 3 * atr[i]) continue;
      const mid = logLevel(P0.price, P1.price, 0.618), key = `${P0.i}:${P1.i}`;
      let touched = false;
      for (let q = P1.i + 1; q <= i; q++) if (d === 1 ? c4[q].low <= mid : c4[q].high >= mid) { touched = true; break; }
      if (touched || seen.has(key)) continue;
      seen.add(key);
      out.push({ i, d, mid, atr: atr[i], P0: P0.price, P1: P1.price, p1Time: c4[P1.i].time, impMs: c4[P1.i].time - c4[P0.i].time, k });
    }
  }
  return out.sort((a, b) => a.i - b.i);
}
// pivotsAsOf ile aynı sonuç; yalnız son pivotlar gerektiği için ikili arama (36 aylık seride hız)
function asOfTail(zz, candles, i) {
  const P = zz.pivots; let lo = 0, hi = P.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if ((P[m].at ?? P[m].i) <= i) lo = m + 1; else hi = m; }
  return pivotsAsOf({ pivots: P.slice(Math.max(0, lo - 4), lo) }, candles, i);
}

/**
 * Dönüş 5'lisi: e (uç, 1H indeks) → j anında onaylı 5 bacak var mı? → { top } ya da null / 'bad'.
 * Yön d=1: uç dip, 5'li yukarı.
 */
export function fiveAt(h1, atr1, e, j, d, k = EH.turnK) {
  const { pivots } = zigzag(h1, atr1, k, { from: e, to: j, start: { i: e, type: d === 1 ? 'L' : 'H' } });
  if (pivots.length < 6) return null;
  if (pivots.length > 6 || pivots[5].at !== j) return 'bad';
  return classifyPivots(pivots)?.cls === 'five_ok' ? { top: pivots[5].price, topI: pivots[5].i } : 'bad';
}

/** Bir K1 kurulumunun 1H'de izlenmesi → { touchI, j, plan } | { touchI } | null. */
export function confirmEntry(s, h1, atr1, from, o = EH) {
  const { d } = s, past = (c, p) => (d === 1 ? c.low <= p : c.high >= p), over = (c) => (d === 1 ? c.high >= s.P1 : c.low <= s.P1);
  let touchI = -1;
  const endT = Math.min(h1.length, from + o.touchBars4h * 4);
  for (let q = from; q < endT; q++) { if (past(h1[q], s.mid)) { touchI = q; break; } if (over(h1[q])) return null; }
  if (touchI < 0) return null;
  let e = touchI, badE = -1;
  const ext = (q) => (d === 1 ? h1[q].low : h1[q].high);
  for (let j = touchI; j < Math.min(h1.length, touchI + o.turnMaxHours + 1); j++) {
    if (past(h1[j], s.P0)) return { touchI }; // itki başı kırıldı
    if (d * (ext(j) - ext(e)) < 0) e = j;
    if (over(h1[j])) return { touchI }; // itki ucu aşıldı
    if (e === badE || j - e > o.turnHours || j - e < 5) continue;
    const f = fiveAt(h1, atr1, e, j, d, o.turnK);
    if (!f) continue;
    if (f === 'bad') { badE = e; continue; }
    const E = ext(e);
    const plan = { d, direction: d === 1 ? 'long' : 'short', entry: r8(logLevel(E, f.top, 0.618)), stop: r8(E - d * o.bufferAtr * atr1[j]), tp1: s.P1, tp2: r8(logLevel(s.P0, s.P1, -0.236)), inZone: false, atr: atr1[j], expireBars: o.limitHours, tags: { slow: h1[touchI].time - s.p1Time >= s.impMs, k: s.k } };
    return { touchI, j, e, ...(planOk(plan, o) ? { plan } : {}) };
  }
  return { touchI };
}

/** Kör limit (bilgi satırı): aynı kurulum, bölge ortasına limit; stop itkinin 0,886'sı ötesi. */
export function blindPlan(s, o = EH) {
  const p = { d: s.d, direction: s.d === 1 ? 'long' : 'short', entry: r8(s.mid), stop: r8(logLevel(s.P0, s.P1, 0.886) - s.d * o.bufferAtr * s.atr), tp1: s.P1, tp2: r8(logLevel(s.P0, s.P1, -0.236)), inZone: false, atr: s.atr, expireBars: o.touchBars4h * 4, tags: { k: s.k } };
  return planOk(p, o) ? p : null;
}
export const h1Atr = atrOf;
