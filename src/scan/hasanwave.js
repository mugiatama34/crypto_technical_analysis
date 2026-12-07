// Arkadaşın "Hasanwavebot" Elliott dalga-3 giriş mantığının birebir JS portu (wave_detector.py + main.py
// _find_wave_setup + try_open_position geçerlilik / stop aralığı kontrolleri) ve bizim eklediğimiz "ön kurulum"
// (girişten ÖNCE: dalga-2 adayı henüz onaylanmamış, onay = tetik seviyesi). SAF: ağ / dosya yok.
// Mum: { time, open, high, low, close } (eskiden yeniye; son mum oluşan mum olabilir — arkadaşın botu da öyle çeker).
// Yalnız bildirim için kullanılır (bot/hwalert.js); sinyal kaydına / plan motoruna / backtest'e karışmaz.

/** learner.py ızgarası: dev = ATR% katsayısı, tp_mult, sl_mult sabit 0.382; retrace 0.5–0.886 (WaveParams). */
export const HW_DEVS = [0.8, 1.2, 1.8, 2.5];
export const HW_TP_MULTS = [1.272, 1.618, 2.0];
export const HW_SL_MULT = 0.382;
export const HW_RETRACE = { min: 0.5, max: 0.886 };
/** run-bot.yml r50(u)-4h profili: --min-sl-pct 0.5 --max-sl-pct 30, fetch limit 300 (son mum oluşan). */
export const HW_SL_PCT = { min: 0.5, max: 30 };
export const HW_LIMIT = 300;
export const HW_HTF_LIMIT = 60; // main.py: fetch_ohlcv(exchange, symbol, higher_tf, limit=60)

/** atr_pct: TR'nin 14'lük basit ortalamasının (son satır) son kapanışa oranı ×100. İlk satırda TR = high − low. */
export function atrPct(candles, period = 14) {
  const n = candles.length;
  if (n < period || !n) return 0;
  let sum = 0;
  for (let i = n - period; i < n; i++) {
    const c = candles[i], pc = i > 0 ? candles[i - 1].close : NaN;
    const tr = Number.isFinite(pc) ? Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc)) : c.high - c.low;
    sum += tr;
  }
  const atr = sum / period, last = candles[n - 1].close;
  if (!(last > 0) || !Number.isFinite(atr)) return 0;
  return atr / last * 100;
}

/** zigzag_pivots: yüzde eşikli; son eleman onaysız "devam eden" uç. Pivot = { idx, price, kind: 'H'|'L', time }. */
export function zigzagPivots(candles, deviationPct = 2.5) {
  const n = candles.length;
  if (!n) return [];
  const H = (i) => candles[i].high, L = (i) => candles[i].low, T = (i) => candles[i].time;
  const pivots = [];
  let trend = null;
  const startPrice = (H(0) + L(0)) / 2;
  let refHigh = H(0), refLow = L(0), refHighIdx = 0, refLowIdx = 0;
  let lastPrice = startPrice, lastIdx = 0, lastKind = 'L';
  const up = 1 + deviationPct / 100, dn = 1 - deviationPct / 100;
  for (let i = 1; i < n; i++) {
    const h = H(i), l = L(i);
    if (trend === null) {
      if (h > refHigh) { refHigh = h; refHighIdx = i; }
      if (l < refLow) { refLow = l; refLowIdx = i; }
      if (refHigh >= startPrice * up && refHighIdx > refLowIdx) {
        trend = 'up';
        pivots.push({ idx: refLowIdx, price: refLow, kind: 'L', time: T(refLowIdx) });
        lastPrice = refHigh; lastIdx = refHighIdx; lastKind = 'H';
      } else if (refLow <= startPrice * dn && refLowIdx > refHighIdx) {
        trend = 'down';
        pivots.push({ idx: refHighIdx, price: refHigh, kind: 'H', time: T(refHighIdx) });
        lastPrice = refLow; lastIdx = refLowIdx; lastKind = 'L';
      }
      continue;
    }
    if (trend === 'up') {
      if (h > lastPrice) { lastPrice = h; lastIdx = i; } else if (l <= lastPrice * dn) {
        pivots.push({ idx: lastIdx, price: lastPrice, kind: 'H', time: T(lastIdx) });
        trend = 'down'; lastPrice = l; lastIdx = i; lastKind = 'L';
      }
    } else {
      if (l < lastPrice) { lastPrice = l; lastIdx = i; } else if (h >= lastPrice * up) {
        pivots.push({ idx: lastIdx, price: lastPrice, kind: 'L', time: T(lastIdx) });
        trend = 'up'; lastPrice = h; lastIdx = i; lastKind = 'H';
      }
    }
  }
  pivots.push({ idx: lastIdx, price: lastPrice, kind: lastKind, time: T(lastIdx) });
  return pivots;
}

/** wave1_has_internal_structure: p0..p1 aralığında yarı eşikli (≥ 0,02) ikinci zigzag ≥ minSub pivot; aralık < 3 mum → false. */
export function wave1HasInternalStructure(candles, p0, p1, effectiveDevPct, minSub = 4) {
  const lo = Math.min(p0.idx, p1.idx), hi = Math.max(p0.idx, p1.idx);
  if (hi - lo < 3) return false;
  const fine = Math.max(effectiveDevPct / 2, 0.02);
  return zigzagPivots(candles.slice(lo, hi + 1), fine).length >= minSub;
}

/** higher_timeframe_trend: son kapanış > SMA50 → 'up', değilse 'down'; < 50 mum → null (filtre yok). */
export function higherTimeframeTrend(htf, smaPeriod = 50) {
  if (!htf || htf.length < smaPeriod) return null;
  let s = 0;
  for (let i = htf.length - smaPeriod; i < htf.length; i++) s += htf[i].close;
  const sma = s / smaPeriod, last = htf[htf.length - 1].close;
  if (!Number.isFinite(sma)) return null;
  return last > sma ? 'up' : 'down';
}

/** detect_wave3_setup: onaylı son 3 pivot L-H-L → BUY / H-L-H → SELL; retrace aralıkta; p2 p0'ı geçmemiş. */
export function detectWave3Setup(pivots, { retraceMin = HW_RETRACE.min, retraceMax = HW_RETRACE.max } = {}) {
  const confirmed = pivots.slice(0, -1);
  if (confirmed.length < 3) return null;
  const [p0, p1, p2] = confirmed.slice(-3);
  if (p0.kind === 'L' && p1.kind === 'H' && p2.kind === 'L') {
    const w = p1.price - p0.price;
    if (w <= 0) return null;
    const r = (p1.price - p2.price) / w;
    if (p2.price <= p0.price) return null;
    if (!(retraceMin <= r && r <= retraceMax)) return null;
    return { direction: 'BUY', p0, p1, p2, wave1Len: w, retracePct: r * 100 };
  }
  if (p0.kind === 'H' && p1.kind === 'L' && p2.kind === 'H') {
    const w = p0.price - p1.price;
    if (w <= 0) return null;
    const r = (p2.price - p1.price) / w;
    if (p2.price >= p0.price) return null;
    if (!(retraceMin <= r && r <= retraceMax)) return null;
    return { direction: 'SELL', p0, p1, p2, wave1Len: w, retracePct: r * 100 };
  }
  return null;
}

/** build_signal_levels: entry = son kapanış; BUY tp = p2 + W1·tp, sl = p2 − W1·sl (SELL simetrik). */
export function buildSignalLevels(setup, { tpMult = 1.618, slMult = HW_SL_MULT } = {}, lastClose) {
  const p2 = setup.p2.price, w = setup.wave1Len;
  return setup.direction === 'BUY'
    ? { entry: lastClose, tp: p2 + w * tpMult, sl: p2 - w * slMult }
    : { entry: lastClose, tp: p2 - w * tpMult, sl: p2 + w * slMult };
}

export const effDevOf = (candles, dev) => Math.max(dev * atrPct(candles), 0.05);
const htfBlocks = (dir, trend) => (dir === 'BUY' && trend === 'down') || (dir === 'SELL' && trend === 'up');
const slPctOk = (entry, sl, { min, max } = HW_SL_PCT) => { const p = Math.abs(entry - sl) / entry * 100; return !(p < min || (max > 0 && p > max)); };

/**
 * main.py _find_wave_setup + try_open_position + PaperAccount.open_trade süzgeçleri, tek dev / tp_mult için.
 * htfTrend: 'up' | 'down' | null (null = filtre yok, arkadaşın "fail-open" davranışı).
 * @returns {{ok:boolean, reason?:string, direction?, entry?, tp?, sl?, setup?, eff?}}
 */
export function findWaveSetup(candles, { dev, tpMult = 1.618, slMult = HW_SL_MULT, eff } = {}, { htfTrend = null, slPct = HW_SL_PCT } = {}) {
  const e = eff ?? effDevOf(candles, dev);
  const setup = detectWave3Setup(zigzagPivots(candles, e));
  if (!setup) return { ok: false, reason: 'kurulum yok', eff: e };
  if (!wave1HasInternalStructure(candles, setup.p0, setup.p1, e)) return { ok: false, reason: 'iç yapı yok', eff: e, setup };
  if (htfBlocks(setup.direction, htfTrend)) return { ok: false, reason: 'üst TF ters', eff: e, setup };
  const { entry, tp, sl } = buildSignalLevels(setup, { tpMult, slMult }, candles[candles.length - 1].close);
  const base = { direction: setup.direction, entry, tp, sl, setup, eff: e };
  const valid = setup.direction === 'BUY' ? sl < entry && entry < tp : tp < entry && entry < sl;
  if (!valid) return { ok: false, reason: 'giriş TP/SL dışında', ...base };
  if (tp <= 0 || sl <= 0) return { ok: false, reason: 'negatif seviye', ...base };
  if (!slPctOk(entry, sl, slPct)) return { ok: false, reason: 'stop % aralık dışı', ...base };
  return { ok: true, ...base };
}

/**
 * Ön kurulum (bizim eklememiz): son iki onaylı pivot p0, p1 + devam eden (onaysız) son uç = dalga-2 adayı.
 * Tetik = zigzag'ın adayı onaylayacağı fiyat: BUY aday·(1+eff/100) (onay koşulu h ≥ last·(1+dev/100)),
 * SELL aday·(1−eff/100). Tetik anında tahmini giriş ≈ tetik; stop / TP adaya (p2) göre.
 * Elenir: tür / retrace / aday p0'ı geçmiş / iç yapı yok / üst TF ters / tetikte stop % aralık dışı / tetik 2,0 TP'nin ötesinde.
 */
export function findPreSetup(candles, { dev, eff } = {}, { htfTrend = null, slPct = HW_SL_PCT, retrace = HW_RETRACE } = {}) {
  const e = eff ?? effDevOf(candles, dev);
  const pv = zigzagPivots(candles, e);
  if (pv.length < 3) return null;
  const [p0, p1, cand] = pv.slice(-3);
  let direction, w, r;
  if (p0.kind === 'L' && p1.kind === 'H' && cand.kind === 'L') {
    direction = 'BUY'; w = p1.price - p0.price;
    if (w <= 0 || cand.price <= p0.price) return null;
    r = (p1.price - cand.price) / w;
  } else if (p0.kind === 'H' && p1.kind === 'L' && cand.kind === 'H') {
    direction = 'SELL'; w = p0.price - p1.price;
    if (w <= 0 || cand.price >= p0.price) return null;
    r = (cand.price - p1.price) / w;
  } else return null;
  if (!(retrace.min <= r && r <= retrace.max)) return null;
  if (!wave1HasInternalStructure(candles, p0, p1, e)) return null;
  if (htfBlocks(direction, htfTrend)) return null;
  const trigger = direction === 'BUY' ? cand.price * (1 + e / 100) : cand.price * (1 - e / 100);
  const setup = { direction, p0, p1, p2: cand, wave1Len: w, retracePct: r * 100 };
  const sl = buildSignalLevels(setup, { tpMult: 1, slMult: HW_SL_MULT }, trigger).sl;
  const tps = HW_TP_MULTS.map((m) => buildSignalLevels(setup, { tpMult: m }, trigger).tp);
  const farTp = tps[tps.length - 1];
  const okTp = direction === 'BUY' ? trigger < farTp : trigger > farTp;
  if (!okTp || sl <= 0 || !slPctOk(trigger, sl, slPct)) return null;
  return { ...setup, dev, eff: e, trigger, sl, tps, price: candles[candles.length - 1].close };
}

const pk = (p) => `${p.time}`;
/** Ön kurulum kimliği (aday uç uzasa da sabit): yön + p0 + p1 zamanı. */
export const preKeyOf = (coin, s) => `${coin}|${s.direction}|${pk(s.p0)}|${pk(s.p1)}`;
/** Tetiklenmiş kurulum kimliği: + p2 zamanı. */
export const setupKeyOf = (coin, s) => `${preKeyOf(coin, s)}|${pk(s.p2)}`;

/**
 * Bir coin için 4 dev'in tamamını tarar. candles: son HW_LIMIT mum (oluşan dahil), htf: 1D son 60 mum (oluşan dahil) ya da null.
 * Aynı p0/p1/p2'yi üreten dev'ler birleşir (dev başına tetik ayrı; stop/TP p2 ve W1'e bağlı olduğundan ortak).
 * @returns {{ pre: object[], setups: object[], htfTrend }}
 */
export function scanHasanWave(coin, candles, htf, opts = {}) {
  const htfTrend = opts.htfTrend !== undefined ? opts.htfTrend : higherTimeframeTrend(htf);
  const pre = new Map(), setups = new Map();
  const atr = opts.atrPct ?? atrPct(candles); // test için sabitlenebilir
  for (const dev of opts.devs || HW_DEVS) {
    const eff = Math.max(dev * atr, 0.05);
    const p = findPreSetup(candles, { dev, eff }, { htfTrend, slPct: opts.slPct });
    if (p) {
      const k = `${setupKeyOf(coin, p)}`;
      const g = pre.get(k) || { coin, key: preKeyOf(coin, p), candKey: k, direction: p.direction, p0: p.p0, p1: p.p1, p2: p.p2, wave1Len: p.wave1Len, retracePct: p.retracePct, sl: p.sl, tps: p.tps, price: p.price, devs: [] };
      g.devs.push({ dev, eff: p.eff, trigger: p.trigger });
      pre.set(k, g);
    }
    // Tetiklenmiş (arkadaşın botunun bu dev'i seçerse gireceği) kurulum: tp_mult geçerliliği ayrı ayrı
    const fs = HW_TP_MULTS.map((tpMult) => findWaveSetup(candles, { dev, tpMult, eff }, { htfTrend, slPct: opts.slPct }));
    const ok = fs.filter((f) => f.ok);
    if (ok.length) {
      const s = ok[0].setup, k = setupKeyOf(coin, s);
      const g = setups.get(k) || { coin, key: k, preKey: preKeyOf(coin, s), direction: s.direction, p0: s.p0, p1: s.p1, p2: s.p2, wave1Len: s.wave1Len, retracePct: s.retracePct, entry: ok[0].entry, sl: ok[0].sl, tps: fs.map((f) => (f.ok ? f.tp : null)), devs: [] };
      g.devs.push({ dev, eff: ok[0].eff });
      setups.set(k, g);
    }
  }
  return { pre: [...pre.values()], setups: [...setups.values()], htfTrend };
}
