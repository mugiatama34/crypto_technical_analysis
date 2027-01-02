import test from 'node:test';
import assert from 'node:assert/strict';
import { seviyeler, kurulumlar, karar } from '../backtest/lab/kesisim-236.mjs';
import { clusterSetups } from '../backtest/lab/elliott-hoca.js';
import { mulberry32 } from '../backtest/report.js';

const P = (...f) => f.map((price, i) => ({ i, price }));
test('−0,236 ilk bacaktan (P1→A) ölçülür; iki yönde ayna', () => {
  const e = Math.exp, s = seviyeler(P(e(0), e(1), e(0.5), e(0.8)), 0.01), t = seviyeler(P(e(0), e(-1), e(-0.5), e(-0.8)), 0.01);
  assert.ok(Math.abs(s.l236 - 0.382) < 1e-9 && Math.abs(s.l618 - 0.382) < 1e-9 && s.fark < 1e-6); assert.ok(Math.abs(t.l236 + 0.382) < 1e-9 && t.d === -1); assert.equal(s.c127, false);
  assert.equal(seviyeler(P(e(0), e(1), e(0.5), e(0.6)), 0.01), null); assert.equal(seviyeler(P(e(0), e(1), e(0.5), e(1.01)), 0.01), null);   // B sığ · B tepeyi aştı
});
test('aynı tarama 1,272 ile çalışınca clusterSetups\'ın listesini verir; geleceğe bakmaz', () => {
  const rnd = mulberry32(7), c = []; let p = 100; for (let i = 0; i < 3000; i++) { const o = p; p *= Math.exp((rnd() - 0.5) * 0.02); c.push({ time: i * 36e5, open: o, close: p, high: Math.max(o, p) * (1 + rnd() * 0.004), low: Math.min(o, p) * (1 - rnd() * 0.004), volume: 1 }); }
  const oz = (l) => l.map((s) => `${s.i}|${s.d}|${s.mid.toPrecision(5)}|${s.pts.map((q) => q.i)}`), a = oz(kurulumlar(c, 'c127')), b = oz(clusterSetups(c)); assert.ok(b.length > 10); assert.deepEqual(a, b);
  const tam = oz(kurulumlar(c)).filter((x) => +x.split('|')[0] < 2000); assert.ok(tam.length > 5); assert.deepEqual(oz(kurulumlar(c.slice(0, 2000))), tam);
});
test('karar: her dilim ve ikinci dönem gerekir; az işlem sonuçsuz', () => {
  const d = (avgR, n = 200) => ({ n, avgR, pf: 1.2, hedgedR: 0.1 }); assert.equal(karar({ train: d(0.1), valid: d(0.1) }, d(0.1)), 'geçti (aday)'); assert.equal(karar({ train: d(0.1), valid: d(0.1) }, d(-0.1)), 'geçmedi'); assert.equal(karar({ train: d(0.1, 99), valid: d(0.1) }, d(0.1)), 'sonuçsuz');
});
