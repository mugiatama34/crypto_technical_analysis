import test from 'node:test';
import assert from 'node:assert/strict';
import { build, mirror, randomWalk } from './helpers.js';
import { makeContext } from '../src/scan/context.js';
import { analyzeRow } from '../src/scan/scanner.js';
import { PRESETS, PRESET_MAP } from '../src/scan/presets.js';
import { DETECTORS } from '../src/scan/registry.js';
import { detect as detectFib } from '../src/detectors/fibonacci.js';
import { wave4Now } from '../src/detectors/wave4.js';
import { wave4Signals } from '../backtest/lab/elliott-hoca.js';
import { buildPlan } from '../bot/plan.js';

const LOOSE = { minScore: 0, minRR: 0, minRR1: 0, maxDistAtr: 99, fibPlan: true };
const H4 = 4 * 3600e3, base = [[0, 100], [60, 100], [66, 106], [70, 102.5], [84, 125]];
const mk = (tail) => build([...base, ...tail], { spread: 0.3, tfMs: H4 });
const P = PRESET_MAP.ew_wave4;
const row = (candles, tf = '4H') => analyzeRow({ coin: 'X', instId: 'X-USDT-SWAP', tf, candles, live: null }, { ids: P.detectors, weights: P.weights, settings: { detectorOpts: P.detectorOpts } });

test('4. dalga: preset kurulumu bulur; uyarı ad ve notta; plan detektörün giriş / stop / hedefi', () => {
  const r = row(mk([[88, 119.5]]));
  assert.equal(r.signals.length, 1);
  const s = r.signals[0];
  assert.match(s.name, /testi geçmedi/); assert.match(s.note, /geçmedi.*bakılacak yer/); assert.equal(s.direction, 'long'); assert.equal(s.status, 'forming');
  assert.ok(s.stop < s.entry && s.entry < 119.5 && s.target > 125 && s.meta.target2 > s.target);
  assert.ok(r.score >= P.minScore, `puan ${r.score}`);
  const p = buildPlan(r, LOOSE);
  assert.ok(p.ok, p.reason); for (const [a, b] of [[p.entry, s.entry], [p.stop, s.stop], [p.tp1, s.target], [p.tp2, s.meta.target2]]) assert.ok(Math.abs(a - b) / b < 1e-3);
  assert.match(row(mk([[88, 119.5]]), '1H').signals[0].note, /1H hiç ölçülmedi/);
});

test('4. dalga: değince aktif; stop, yeni uç ya da süre sonunda düşer; short ayna', () => {
  assert.equal(row(mk([[88, 119.5], [92, 114.8]])).signals[0].status, 'active');
  assert.equal(row(mk([[88, 119.5], [94, 109]])).signals.length, 0, 'stop görüldü');
  assert.equal(row(mk([[88, 119.5], [94, 127]])).signals.length, 0, "3'ün ucu aşıldı");
  assert.equal(row(mk([[88, 119.5], [120, 120]])).signals.length, 0, 'süre doldu');
  assert.equal(row(mirror(mk([[88, 119.5]]), 230)).signals[0]?.direction, 'short');
});

test('4. dalga: tarayıcı kuralı = ölçülen kural (onay mumunda aynı plan)', () => {
  let n = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const c = randomWalk(500, { seed, step: 0.9, tfMs: H4 });
    for (const { i, plan } of wave4Signals(c)) {
      const now = wave4Now(makeContext({ candles: c.slice(0, i + 1), tf: '4H' }));
      if (plan.d === 1 ? c.slice(plan.tags.extI + 1, i + 1).some((b) => b.low <= plan.stop) : false) continue;
      const hit = now.find((x) => x.plan.entry === plan.entry && x.plan.stop === plan.stop && x.plan.tp1 === plan.tp1);
      assert.ok(hit && !hit.touched, `tohum ${seed} mum ${i}`); n++;
    }
  }
  assert.ok(n >= 5, `n ${n}`);
});

test('4. dalga: başka hiçbir tarama ve varsayılan (bot) detektör seti bunu üretmez', () => {
  assert.equal(PRESETS.filter((p) => p.detectorOpts?.fibonacci?.only === 'wave4').length, 1);
  assert.ok(!DETECTORS.some((d) => /wave4/.test(d.id)));
  const c = mk([[88, 119.5]]);
  assert.ok(!detectFib(makeContext({ candles: c, tf: '4H' })).some((s) => s.id.startsWith('fib|wave4')));
  for (const p of PRESETS.filter((x) => x.id !== 'ew_wave4')) assert.ok(!analyzeRow({ coin: 'X', tf: '4H', candles: c, live: null }, { ids: p.detectors, weights: p.weights, settings: { detectorOpts: p.detectorOpts || {} } }).signals.some((s) => s.id.startsWith('fib|wave4')), p.id);
});
