import test from 'node:test';
import assert from 'node:assert/strict';
import { updateWatch } from '../src/watch/watch.js?v=12';
import { dolumMumlari, applyWatchCandles } from '../src/watch/refresh.js?v=1';
import { dolumGerek } from '../src/watch/dolum.js';
import { takipAdimi } from '../sunucu/cekirdek.mjs';
const M = 60e3, H = 3600e3, T = 1000 * H; // 1H ve 4H sınırı
const w0 = { id: 'x', key: 'k', coin: 'ATOM', instId: 'ATOM-USDT-SWAP', tf: '4H', direction: 'long', d: 1, entry: 100, stop: 97, tp1: 107, tp2: 110, rr1: 2.3, rr: 3.3, early: 101.2, earlyPortion: 0.5, midPortion: 0.25, midStop: 'early', sentAt: T - 9 * H, addedAt: T - 9 * H, updatedAt: 1, status: 'waiting', activeAt: null, expireHours: 72 };
// yol: dakika → fiyat; dakikalık mumlar ve onlardan 4H mumu
const alt = (yol, bas = T) => yol.map((p, i) => { const o = i ? yol[i - 1] : p; return { time: bas + i * M, open: o, high: Math.max(o, p), low: Math.min(o, p), close: p, volume: 1 }; });
const top = (l, time = T) => ({ time, open: l[0].open, high: Math.max(...l.map((c) => c.high)), low: Math.min(...l.map((c) => c.low)), close: l.at(-1).close, volume: 1 });
const uz = (...p) => p.flatMap(([n, v]) => Array(n).fill(v));

test('dolumdan önceki tepe erken hedef sayılmaz; sonra stop gelirse stop (ATOM 27.12)', () => {
  const l = alt(uz([120, 103], [120, 99.5])), b = top(l), s = { time: T + 4 * H, open: 99.5, high: 100.5, low: 96.9, close: 98, volume: 1 };
  const a = updateWatch(w0, [b], T + 4 * H + 6000, l);
  assert.equal(a.item.status, 'active'); assert.deepEqual(a.events, ['active']); assert.equal(a.item.filledAt, T + 120 * M); assert.equal(a.item.dolumTam, T);
  assert.equal(dolumGerek(a.item, [b, s], T + 5 * H), null, 'kesinleşti, yeniden istenmez');
  const c = updateWatch(a.item, [b, s], T + 5 * H, null); assert.equal(c.item.status, 'stopped'); assert.equal(c.item.earlyAt, undefined);
  assert.equal(updateWatch(w0, [b, s], T + 5 * H, l).item.status, 'stopped', 'tek geçişte de aynı');
});
test('dolumdan sonra gerçekten erken hedef: yazılır; aynı mumda girişe dönüş başa baş; short ayna', () => {
  const l = alt(uz([60, 103], [60, 99.5], [60, 101.5], [60, 101.1])), r = updateWatch(w0, [top(l)], T + 5 * H, l);
  assert.deepEqual(r.events, ['active', 'early']); assert.equal(r.item.earlyAt, T + 120 * M);
  const l2 = alt(uz([60, 103], [60, 99.5], [60, 101.5], [60, 99.9])); assert.equal(updateWatch(w0, [top(l2)], T + 5 * H, l2).item.status, 'be');
  const k = { ...w0, d: -1, direction: 'short', stop: 103, tp1: 93, tp2: 90, early: 98.8 }, l3 = alt(uz([120, 97], [120, 100.5]));
  assert.equal(updateWatch(k, [top(l3)], T + 5 * H, l3).item.status, 'active');
});
test('mum sürerken adım adım: erken, sonra girişe dönüş kaçmaz', () => {
  const l = alt(uz([60, 103], [60, 99.5], [60, 101.5], [60, 99.9])); let w = w0; const ev = [];
  for (const n of [50, 61, 100, 121, 150, 181, 240]) { const p = l.slice(0, n), r = updateWatch(w, [top(p)], T + n * M, p); w = r.item; ev.push(...r.events); }
  assert.deepEqual(ev, ['active', 'early', 'be']);
});
test('dakikalık mum alınamazsa bu tur karar verilmez; bilinmiyorsa hedef yalnız kapanışla sayılır', () => {
  const l = alt(uz([120, 103], [120, 99.5])), b = top(l), s = { time: T + 4 * H, open: 99.5, high: 100.5, low: 96.9, close: 98, volume: 1 };
  assert.equal(updateWatch(w0, [b, s], T + 5 * H, null).item.status, 'waiting');
  assert.equal(updateWatch(w0, [b], T + 5 * H).item.status, 'active');
  const e = { ...w0, status: 'early', sira: 1, filledAt: T + 5 * M, earlyAt: T + 9 * M, activeAt: T + 5 * M };
  assert.equal(updateWatch(e, [b, s], T + 5 * H, null).item.status, 'early');
});
test('eski sahte erken kaydı kendiliğinden düzelir; sırasına bakılmış kayda dokunulmaz', () => {
  const l = alt(uz([120, 103], [120, 99.5])), b = top(l), e = { ...w0, status: 'early', activeAt: T, filledAt: T, earlyAt: T };
  const r = updateWatch(e, [b], T + 5 * H, l); assert.equal(r.item.status, 'active'); assert.equal(r.item.earlyAt, undefined); assert.equal(r.item.sira, 1);
  assert.equal(updateWatch({ ...e, sira: 1 }, [b], T + 5 * H, l).item.earlyAt, T);
});
test('sunucu turu: dakikalar istenir, sahte bildirim gitmez', async () => {
  const l = alt(uz([120, 103], [120, 99.5])), key = 'ATOM-USDT-SWAP|4H', cs = [top(l)], now = T + 5 * H, ist = [];
  const m = await dolumMumlari([w0], key, cs, now, async (...a) => { ist.push(a); return l; });
  assert.deepEqual(ist, [['ATOM-USDT-SWAP', '1m', 302]]);
  const r = takipAdimi({ items: [w0], deleted: [] }, { x: [] }, new Map([[key, cs]]), now, new Map(), m);
  assert.deepEqual(r.notlar.map((n) => n.keys), [['active']]);
  const yok = await dolumMumlari([w0], key, cs, now, async () => { throw new Error('ağ'); });
  assert.equal(applyWatchCandles([w0], key, cs, now, yok).list[0].status, 'waiting');
});
