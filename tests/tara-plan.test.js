// Tara'nın iki düzeltmesi (26.12.2026): üçgenin yönü ve gerçek seviyeden hedef. İkisi de yalnız arayüzde; bot aynı kalır.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../bot/plan.js';
import { GEVSEK } from '../src/scan/gevsek.js';
import { runScan } from '../src/scan/scanner.js';
import { fixtureProvider } from '../src/data/fixture.js';
import { effectiveDetectors, UI_DEFAULTS } from '../src/ui/settings.js';
import { makeWatch } from '../src/watch/watch.js';

const tara = (o = {}) => runScan({ timeframes: ['1H', '4H'], topN: 12, detectorOpts: o }, { provider: fixtureProvider });
test('üçgen: arayüzde tamamlanmamış üçgenin yönü hedefiyle aynı; bot (seçenek kapalı) eski yönde', async () => {
  const ui = effectiveDetectors({ ...UI_DEFAULTS, preset: 'all' }).detectorOpts; assert.equal(ui.elliott.ucgenYon, true);
  const say = async (o) => { let n = 0, dogru = 0; for (const r of (await tara(o)).rows) for (const s of r.signals) if (/Üçgen/.test(s.name) && !s.meta.complete && Number.isFinite(s.target)) { n++; dogru += (s.direction === 'long') === (s.target > s.zone[0]); } return [n, dogru]; };
  const [n, d] = await say({ elliott: { ucgenYon: true } }), [n0, d0] = await say({});
  assert.ok(n > 0 && d / n > 0.8, `${d}/${n}`); assert.ok(n0 > 0 && d0 / n0 < 0.2, `${d0}/${n0}`);
});
test('hedef: Tara planı gerçek seviyeyi kullanır, takibe alınan aynı; seçenek yoksa eski plan', async () => {
  const { hedefYapi, ...eski } = GEVSEK; assert.equal(hedefYapi, true); let n = 0, yapi = 0;
  for (const r of (await tara()).rows.filter((x) => x.best && x.direction)) {
    const p = buildPlan(r, GEVSEK), e = buildPlan(r, eski); if (!p.ok) continue; n++;
    assert.ok(p.rr1 >= 0.99 && p.rr1 <= 3.01 && p.rr > p.rr1 && p.d * (p.tp1 - p.entry) > 0, `${r.coin} ${r.tf} ${p.rr1} ${p.rr}`);
    if (e.ok) { assert.equal(p.entry, e.entry); assert.equal(p.stop, e.stop); assert.equal(e.onde, undefined); }
    if (Math.abs(p.rr1 - 1.5) > 0.02) yapi++;
    for (const y of p.onde || []) assert.ok(p.d * (p.tp1 - y) > 0 && p.d * (y - p.entry) > 0);
    const w = makeWatch(r, 1); assert.equal(w.tp1, p.tp1); assert.equal(w.tp2, p.tp2);
  }
  assert.ok(n > 3 && yapi > n / 3, `${yapi}/${n}`);
});
