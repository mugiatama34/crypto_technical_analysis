import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { atrPct, zigzagPivots, wave1HasInternalStructure, higherTimeframeTrend, detectWave3Setup, buildSignalLevels, findWaveSetup, findPreSetup, scanHasanWave, preKeyOf, setupKeyOf } from '../src/scan/hasanwave.js';
import { syncHw, formatHwReady, formatHwTrigger } from '../bot/hwalert.js';

const H = 4 * 3600e3;
const mk = (rows) => rows.map(([h, l, c], i) => ({ time: i * H, open: (h + l) / 2, high: h, low: l, close: c ?? (h + l) / 2 }));
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const brief = (pv) => pv.map((p) => `${p.kind}${p.idx}@${p.price}`).join(' ');

// Elle türetilmiş seri (Python zigzag kurallarına göre, eşik %4): dalga-1 0→5 (99→112, içinde yarı eşikli 6 pivot),
// dalga-2 adayı 7'de 103 (geri çekilme 9/13 = %69,2); 8. mum adayı onaylamaz (h 106 < 103·1,04 = 107,12).
const W = [[101, 99], [106, 100], [105, 103], [110, 104], [109, 107], [112, 108], [111, 105], [107, 103], [106, 104]];

test('atrPct: TR (ilk satır h−l) 14→n basit ortalama / son kapanış; yetersiz mum → 0', () => {
  const cs = mk([[10, 8, 9], [12, 9, 11], [11, 10, 10.5]]);
  near(atrPct(cs, 3), 2 / 10.5 * 100); // TR 2, 3, 1
  assert.equal(atrPct(cs, 14), 0);
});

test('zigzagPivots: başlangıç = ilk mum ortası; onay h ≥ last·(1+d/100) / l ≤ last·(1−d/100); son uç onaysız', () => {
  const cs = mk([[101, 99], [103, 100], [104, 102], [103, 101], [102, 100], [103, 101]]);
  assert.equal(brief(zigzagPivots(cs, 2)), 'L0@99 H2@104 L4@100 H5@103');
  assert.equal(brief(zigzagPivots(mk(W), 4)), 'L0@99 H5@112 L7@103');
  // Eşik tam sınırda: 103·1,04 = 107,12 → h = 107,12 onaylar (≥), 107,11 onaylamaz
  const t = 103 * (1 + 4 / 100);
  assert.equal(brief(zigzagPivots(mk([...W, [t, 104]]), 4)), `L0@99 H5@112 L7@103 H9@${t}`);
  assert.equal(brief(zigzagPivots(mk([...W, [t - 0.01, 104]]), 4)), 'L0@99 H5@112 L7@103');
});

test('wave1HasInternalStructure: yarı eşik (min 0,02) ile ≥ 4 pivot; aralık < 3 mum → false; düz çıkış → false', () => {
  const cs = mk(W), pv = zigzagPivots(cs, 4);
  assert.equal(wave1HasInternalStructure(cs, pv[0], pv[1], 4), true); // alt zigzag (%2): L0 H1 L2 H3 L4 H5
  assert.equal(wave1HasInternalStructure(cs, pv[0], pv[1], 20), false); // %10 alt eşik: tek bacak
  const s = mk([[101, 99], [103, 100], [104, 102], [103, 101]]);
  assert.equal(wave1HasInternalStructure(s, { idx: 0 }, { idx: 2 }, 2), false); // 2 mum aralık
  const line = mk(Array.from({ length: 8 }, (_, i) => [101 + i * 2, 99 + i * 2]));
  assert.equal(wave1HasInternalStructure(line, { idx: 0 }, { idx: 7 }, 4), false);
});

test('higherTimeframeTrend: son kapanış > SMA50 → up; < 50 mum → null', () => {
  const up = mk(Array.from({ length: 50 }, (_, i) => [i + 2, i, i + 1])); // kapanış 1..50, SMA 25,5
  assert.equal(higherTimeframeTrend(up), 'up');
  assert.equal(higherTimeframeTrend(up.slice(1)), null);
  assert.equal(higherTimeframeTrend([...up].reverse().map((c, i) => ({ ...c, time: i }))), 'down');
});

test('detectWave3Setup + buildSignalLevels: BUY / SELL, retrace sınırları, p2 p0\'ı geçerse yok', () => {
  const P = (kind, price, idx) => ({ kind, price, idx, time: idx });
  const last = P('H', 0, 9); // onaysız son uç (yok sayılır)
  const b = detectWave3Setup([P('L', 99, 0), P('H', 104, 2), P('L', 100, 4), last]);
  assert.equal(b.direction, 'BUY'); near(b.wave1Len, 5); near(b.retracePct, 80);
  const lv = buildSignalLevels(b, { tpMult: 1.618 }, 101);
  near(lv.tp, 100 + 5 * 1.618); near(lv.sl, 100 - 5 * 0.382); assert.equal(lv.entry, 101);
  const s = detectWave3Setup([P('H', 200, 0), P('L', 180, 3), P('H', 193, 5), P('L', 0, 9)]);
  assert.equal(s.direction, 'SELL'); near(s.retracePct, 65);
  const sl = buildSignalLevels(s, { tpMult: 2 }, 190);
  near(sl.tp, 193 - 40); near(sl.sl, 193 + 20 * 0.382);
  assert.equal(detectWave3Setup([P('L', 99, 0), P('H', 104, 2), P('L', 101.6, 4), last]), null); // %48 < %50
  assert.ok(detectWave3Setup([P('L', 99, 0), P('H', 104, 2), P('L', 101.5, 4), last])); // tam %50 (≥)
  assert.equal(detectWave3Setup([P('L', 99, 0), P('H', 104, 2), P('L', 99, 4), last]), null); // p2 = p0
  assert.equal(detectWave3Setup([P('L', 99, 0), P('H', 104, 2), last]), null); // < 3 onaylı
});

test('findPreSetup: onaysız dalga-2 adayı → tetik = aday·(1+eff/100), stop/TP adaya göre; tetik aşılınca detectWave3Setup aynı p2', () => {
  const cs = mk(W);
  const pre = findPreSetup(cs, { eff: 4 });
  assert.equal(pre.direction, 'BUY');
  assert.equal(pre.p2.price, 103); assert.equal(pre.p2.idx, 7);
  near(pre.trigger, 103 * 1.04); near(pre.sl, 103 - 13 * 0.382);
  near(pre.tps[0], 103 + 13 * 1.272); near(pre.tps[1], 103 + 13 * 1.618); near(pre.tps[2], 103 + 26);
  near(pre.retracePct, 9 / 13 * 100);
  assert.equal(findWaveSetup(cs, { eff: 4 }).ok, false); // henüz onay yok
  // Tutarlılık: tetiğe dokunan mum → arkadaşın tam süzgeci aynı p0/p1/p2 ile kurulum verir; seviyeler ön kurulumla aynı
  const hit = mk([...W, [pre.trigger, 104, 107]]);
  const f = findWaveSetup(hit, { eff: 4, tpMult: 1.618 });
  assert.equal(f.ok, true); assert.equal(f.direction, 'BUY');
  assert.equal(f.setup.p2.idx, pre.p2.idx); near(f.sl, pre.sl); near(f.tp, pre.tps[1]); assert.equal(f.entry, 107);
  assert.equal(setupKeyOf('X', f.setup), setupKeyOf('X', pre)); assert.equal(preKeyOf('X', f.setup), preKeyOf('X', pre));
  assert.equal(findPreSetup(hit, { eff: 4 }), null); // onaylanınca ön kurulum biter
});

test('findPreSetup / findWaveSetup elemeleri: üst TF ters, stop % aralığı, iç yapı, giriş TP ötesinde', () => {
  const cs = mk(W);
  assert.equal(findPreSetup(cs, { eff: 4 }, { htfTrend: 'down' }), null);
  assert.ok(findPreSetup(cs, { eff: 4 }, { htfTrend: 'up' }));
  assert.equal(findPreSetup(cs, { eff: 4 }, { slPct: { min: 9, max: 30 } }), null); // tetikte stop %8,5
  assert.equal(findPreSetup(cs, { eff: 4 }, { slPct: { min: 0.5, max: 8 } }), null);
  const hit = mk([...W, [107.2, 104, 107]]);
  assert.equal(findWaveSetup(hit, { eff: 4 }, { htfTrend: 'down' }).reason, 'üst TF ters');
  const far = mk([...W, [130, 104, 129.5]]); // giriş 2,0 TP'nin (129) ötesinde
  assert.equal(findWaveSetup(far, { eff: 4, tpMult: 2 }).reason, 'giriş TP/SL dışında');
});

test('scanHasanWave: aynı p0/p1/p2 veren dev\'ler birleşir (dev başına tetik); tetik sonrası setups\'ta tek kurulum', () => {
  const r = scanHasanWave('X', mk(W), null, { devs: [1, 1.05], atrPct: 4 }); // eff 4 ve 4,2
  assert.equal(r.pre.length, 1); assert.equal(r.setups.length, 0);
  const g = r.pre[0];
  assert.deepEqual(g.devs.map((d) => d.dev), [1, 1.05]);
  near(g.devs[0].trigger, 103 * 1.04); near(g.devs[1].trigger, 103 * (1 + 4.2 / 100));
  assert.equal(g.key, 'X|BUY|0|' + 5 * H);
  const t = scanHasanWave('X', mk([...W, [108, 104, 107.5]]), null, { devs: [1, 1.05], atrPct: 4 });
  assert.equal(t.pre.length, 0); assert.equal(t.setups.length, 1);
  assert.equal(t.setups[0].key, g.candKey); assert.equal(t.setups[0].devs.length, 2); near(t.setups[0].tps[2], 129);
});

const preG = (o = {}) => ({ coin: 'ABC', key: 'ABC|BUY|0|5', candKey: 'ABC|BUY|0|5|7', direction: 'BUY', p0: { price: 99, time: 0 }, p1: { price: 112, time: 5 }, p2: { price: 103, time: 7 }, wave1Len: 13, retracePct: 69.2, sl: 98.034, tps: [119.5, 124, 129], price: 105, devs: [{ dev: 0.8, eff: 4, trigger: 107.12 }], ...o });
const trgG = (o = {}) => ({ coin: 'ABC', key: 'ABC|BUY|0|5|7', preKey: 'ABC|BUY|0|5', direction: 'BUY', p0: { price: 99, time: 0 }, p1: { price: 112, time: 5 }, p2: { price: 103, time: 7 }, wave1Len: 13, retracePct: 69.2, entry: 107.3, sl: 98.034, tps: [119.5, 124, 129], devs: [{ dev: 0.8, eff: 4 }], ...o });

test('syncHw: ilk çalıştırma sessiz; yeni ön kurulum bir kez; küçük kayma sessiz, büyük kayma ≤ 2 güncelleme; tetik bir kez', () => {
  const a = syncHw(null, [{ pre: [preG()], setups: [] }], { now: 1 });
  assert.equal(a.firstRun, true); assert.equal(a.messages.length, 0); assert.ok(a.next.pre['ABC|BUY|0|5']);
  const b = syncHw(a.next, [{ pre: [preG({ key: 'DEF|BUY|0|5', coin: 'DEF', candKey: 'DEF|BUY|0|5|7' })], setups: [] }], { now: 2 });
  assert.deepEqual(b.messages.map((m) => m.type), ['ready']);
  assert.equal(syncHw(b.next, [{ pre: [preG({ key: 'DEF|BUY|0|5', coin: 'DEF', candKey: 'DEF|BUY|0|5|7' })] }], { now: 3 }).messages.length, 0);
  // aday uzadı, tetik 107,12 → 106,5 (mesafe 9,09'un %7'si) → sessiz
  let s = syncHw(b.next, [{ pre: [preG({ candKey: 'ABC|BUY|0|5|8', p2: { price: 102.4, time: 8 }, devs: [{ dev: 0.8, eff: 4, trigger: 106.5 }] })] }], { now: 4 });
  assert.equal(s.messages.length, 0);
  // büyük kayma (≥ 1/3 × 9,09) → güncelleme; en fazla 2
  const big = (i, t) => preG({ candKey: `ABC|BUY|0|5|${10 + i}`, p2: { price: 100, time: 10 + i }, devs: [{ dev: 0.8, eff: 4, trigger: t }] });
  s = syncHw(s.next, [{ pre: [big(0, 103)] }], { now: 5 }); assert.deepEqual(s.messages.map((m) => m.type), ['update']);
  s = syncHw(s.next, [{ pre: [big(1, 100)] }], { now: 6 }); assert.equal(s.messages.length, 1);
  s = syncHw(s.next, [{ pre: [big(2, 96)] }], { now: 7 }); assert.equal(s.messages.length, 0);
  // tetik: önceden uyarılmış DEF (candKey eşleşir) → warned
  const t = syncHw(b.next, [{ setups: [trgG({ coin: 'DEF', key: 'DEF|BUY|0|5|7', preKey: 'DEF|BUY|0|5' })] }], { now: 8 });
  assert.deepEqual(t.messages.map((m) => m.type), ['trigger']); assert.match(t.messages[0].text, /Önceden ⏳ uyarısı gitmişti/);
  assert.equal(syncHw(t.next, [{ setups: [trgG({ coin: 'DEF', key: 'DEF|BUY|0|5|7', preKey: 'DEF|BUY|0|5' })] }], { now: 9 }).messages.length, 0);
  // ilk çalıştırmada sessiz kaydedilen ABC ön kurulumu → tetikte "uyarı yoktu"
  const u = syncHw(a.next, [{ setups: [trgG()] }], { now: 10 });
  assert.match(u.messages[0].text, /uyarısı yoktu/);
  // tur sınırı: fazlası kaydedilmez, sonraki tura kalır
  const many = Array.from({ length: 5 }, (_, i) => preG({ key: `C${i}|BUY|0|5`, coin: `C${i}`, candKey: `C${i}|BUY|0|5|7` }));
  const m = syncHw(a.next, [{ pre: many }], { now: 11, max: 3 });
  assert.equal(m.messages.length, 3); assert.equal(m.skipped, 2); assert.ok(!m.next.pre['C4|BUY|0|5']);
});

test('mesaj biçimi: Türkçe, kâğıt / bildirim vurgusu, tetik ve 3 TP', () => {
  const r = formatHwReady(preG());
  assert.match(r, /⏳ HW kurulum hazır/); assert.match(r, /dev 0\.8 → <code>107\.12<\/code>/); assert.match(r, /TP 1\.272/); assert.match(r, /2\.0 <code>129\.00<\/code>/);
  assert.match(r, /Kâğıt \/ bildirim, işlem değil/); assert.match(r, /rastgele/);
  const t = formatHwTrigger(trgG());
  assert.match(t, /▶ HW tetiklendi/); assert.match(t, /🛑 Stop <code>98\.0340<\/code>/);
});

test('bot/run.mjs: HW_ALERT kapalıyken HW adımı hiç çalışmaz ve dosya yazılmaz; açıkken ilk koşu yalnız kaydeder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hw-bot-'));
  const base = { ...process.env, FIXTURE: '1', AGENT: '0', MOMENTUM: '0', AUDIT: '0', FIB_ALERT: '0', FRIEND_WAVE: '0', BYBIT_DEMO: '', SIGNAL_CHART: '0', DRY: '', TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '', ANTHROPIC_API_KEY: '',
    STATE_FILE: path.join(dir, 'state.json'), HISTORY_FILE: path.join(dir, 'history.json'), AGENT_PUBLISH_DIR: path.join(dir, 'agent') };
  const items = () => JSON.parse(fs.readFileSync(path.join(dir, 'history.json'), 'utf8')).items.map((x) => [x.key, x.entry, x.stop, x.tp1]);
  const off = execFileSync('node', ['bot/run.mjs'], { env: { ...base, HW_ALERT: '' }, encoding: 'utf8' });
  assert.ok(!/HW uyarısı/.test(off));
  assert.ok(!fs.existsSync(path.join(dir, 'hasanwave.json')));
  const hOff = items();
  fs.rmSync(path.join(dir, 'state.json')); fs.rmSync(path.join(dir, 'history.json'));
  const on = execFileSync('node', ['bot/run.mjs'], { env: { ...base, HW_ALERT: '1' }, encoding: 'utf8' });
  assert.match(on, /HW uyarısı \(ilk 50 coin/); assert.match(on, /ilk çalıştırma: bildirim yok/);
  assert.ok(fs.existsSync(path.join(dir, 'hasanwave.json')));
  assert.deepEqual(items(), hOff); // sinyal kaydı aynı
  fs.rmSync(dir, { recursive: true, force: true });
});
