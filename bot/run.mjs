#!/usr/bin/env node
// Düzenli tarama → aday planlar → Claude değerlendirmesi → Telegram. GitHub Actions'ta 15 dakikada bir koşar.
//
// Ortam değişkenleri:
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID   bildirim (yoksa yalnızca log)
//   ANTHROPIC_API_KEY                       beyin (yoksa Claude atlanır, yalnızca kural motoru planı gönderilir)
//   ACCOUNT_USDT                            isteğe bağlı: pozisyon büyüklüğü hesabı
//   SCAN_TFS=15m,1H,4H  TOP_N=100  MIN_SCORE=70  REQUIRE_MTF=1  MIN_RR=2  RISK_PCT=1  MAX_RISK_PCT=5
//   SEND_CLAUDE=0|1 (sinyal botunda Claude; vars. 0)  MAX_EVAL=8 (tur başına değerlendirilen aday)  MAX_ALERTS=3 (tur başına mesaj)
//   SEND_WAIT=high|medium|none (yalnız SEND_CLAUDE=1)  COOLDOWN_H=6
//   SUMMARY_HOUR_UTC=6  STATE_FILE=bot/state.json  DRY=1 (ağa yazma: Telegram/Claude yok, konsola yaz; durum kaydedilmez)
//   RESET_STATE=1 (koşu başında durum dosyasını sil: takip ve cooldown sıfırlanır)
//   MOMENTUM=1 MOMENTUM_VARIANT=ls|short|long  haftalık momentum kâğıt portföyü (docs/agent/momentum.json)
//   REGIME_DONCHIAN=1  BTC 'G↑ · şok↑ devam' rejiminde Donchian long kâğıt kuralı (docs/agent/regime.json)
//   TF_RULES / SHORT_RULE (JSON): TF ve yön kurallarını ezer (README)
//   MAX_OPEN_SAME=10 (aynı yönde açık plan sayısı sınıra ulaştıysa yeni sinyal gönderilmez; boş / 0 = sınır yok)
//   DEDUP_WAITING=1 (aynı coin + yönde bekleyen planla aynı girişli yeni plan gönderilmez; tolerans DEDUP_PCT=0.1)
//   LIMIT_ONLY=1 (gönderimde bölgedeyse gönderme)  SKIP_WEEKEND=1 (Cmt/Paz UTC yeni sinyal yok)  TF kapatma: TF_RULES={"15m":{"off":true}}
//   AUDIT=1 AUDIT_MODEL=...: denetçi ajan (günlük rapor + araştırma kuyruğu; bot/review)
//   HTF_TREND=with|notAgainst: coin'in kendi üst TF eğilimi (15m→1H, 1H→4H, 4H→1D) aynı yön / ters değil
//   EARLY_TP={"pct":1.2,"portion":0.8,"tfs":["4H"]}: erken hedefte %80 kapat, stop girişe (sinyal + ajan)
//     3 kademe (yalnız sinyal takibi): {"pct":1.2,"portion":0.5,"tfs":["4H"],"mid":0.25,"midStop":"early"} → TP1'de %25, sonra stop erken hedefe
//   TIME_STOP=8 (ya da JSON {"bars":8,"minMfeR":0.5}): dolumdan N mum içinde TP1 yoksa kapat (sinyal + ajan)
//   KNIFE_GUARD=1 (ya da JSON): bölgeye hızlı gelen limit girişlerde teyit mumu bekle (sinyal takibi + ajan limitleri)
//   MOMENTUM_RESET=<etiket> (varsayılan 2026-11-14): etiket değişince momentum kaydı arşivlenir (docs/agent/archive/momentum-<eski>/) ve 300 USDT'ye sıfırlanır
//   AGENT_RESET=<etiket> (ör. 2026-11-13): etiket değişince ajan hesapları arşivlenir (docs/agent/archive/<etiket>/) ve 300 $'a sıfırlanır; dersler/parametreler korunur
//   AGENT_EXIT=1: ajanlar çıkışı kendisi seçer (erken hedef %/pay, TP1 payı, TP1 sonrası stop, iz süren stop, kısmi kapatma); botun EARLY_TP'si onlara uygulanmaz
//   AGENT_SOURCE=all|measured|signals (measured: yalnız ölçülmüş kural adayları; signals: Telegram'ın canlı kurallarından geçen planlar, long + short, + ölçülmüş adaylar)
//   HW_ALERT=1 HW_ALERT_TOP=50 HW_ALERT_MAX=8: arkadaşın EW botunun (Hasanwavebot) 4H girişleri için GİRİŞTEN ÖNCE uyarı (bot/hwalert.js; yalnız bildirim, kayıt docs/signals/hasanwave.json) · mesajlar kişisel sohbete (TELEGRAM_CHAT_ID), ortak kanala değil (08.12)
//   BYBIT_DEMO=1 BYBIT_DEMO_KEY/SECRET BYBIT_DEMO_RISK=10: 4H planlarını Bybit DEMO hesabına emir olarak yansıt (docs/signals/demo.json)
//   AGENT=1  AGENT_MODEL=claude-opus-5-5  AGENT_EVERY_MIN=15  AGENT_MIN_SCORE=60  AGENT_STATE_FILE=bot/agent-state.json
import fs from 'node:fs';
import path from 'node:path';
import { runScan } from '../src/scan/scanner.js';
import { buildPlan, positionSize, trackPlan, onCooldown, sameWaiting, sameOpen, signalWindowPending, CLOSED, PLAN_DEFAULTS, mergeRule, knifeGuardOf, isWeekendUtc, timeStopOf, earlyTpOf, earlyPriceOf, orphansOf, catchUpTf, needsOwnCandles, mergeAgentCands } from './plan.js';
import { askBrain, validateDecision } from './brain.js';
import { sendTelegramEx, sendTelegramPhotoEx, formatSetup, formatUpdate, formatUpdates, formatSummary } from './telegram.js';
import { recordRun, recordOkx, recordTelegram, recordAgent, recordError, healthAlerts, healthLine, windowSum, dailySummaryOf } from './health.js';
import { PROFILES } from './agent/profiles.js';
import { runAgents } from './agent/run.js';
import { apiHealth, creditAlert } from './agent/manager.js';
import { runAudit } from './review/run.js';
import { runMomentum } from './momentum/run.js';
import { runRegimeDonchian, regimeCandidates } from './regime/donchian.js';
import { cfgLabel, weeklyReport } from './review/periods.js';
import { finalR } from './review/metrics.js';
import { applyRescore } from '../src/ui/signals-lib.js';
import { signalChartSvg, setupDrawOf, stopContext, resultOf, renderPng, scenarioOf, panelOf } from './chart.js';
import { fibAlerts, fibDigest } from './fibalert.js';
import { FRIEND_SOURCES, FRIEND_SOURCE_DEFAULT, syncFriend, syncFriendLegacy, formatFriendOpen, formatFriendClose } from './friend.js';
import { scanHasanWave, HW_LIMIT, HW_HTF_LIMIT } from '../src/scan/hasanwave.js';
import { syncHw } from './hwalert.js';
import { setBybitOverrides } from '../src/data/bybit-symbols.js';
setBybitOverrides(process.env.BYBIT_MULT || ''); // Bybit çarpanlı sözleşme düzeltmeleri (JSON)
import { featuresOf, modelProb } from '../backtest/features.js';
import { getCandles, instIdOf, TIMEFRAMES, okxGet } from '../src/data/okx.js';
import { shadowBase, safeShadow, collectShadowNet, applyShadowNet, openCapHit } from './shadow.js';
import { dailyTrendAt } from '../src/scan/regime.js';
import { regimeNow, marketRead, regimeFor, horizonTrend, htfOk, UP_TF } from '../src/scan/regime.js';
import { atr as atrOf } from '../src/data/indicators.js';

// Öğrenilen puan modeli (backtest/learn.mjs kabul ettiyse src/scan/learned.json vardır). Yalnız MODEL_MIN_PROB > 0 verilirse
// uygulanır (tanımsız / 0 = kapalı; modelin önerdiği eşik logda yazar).
const MODEL = (() => { try { return JSON.parse(fs.readFileSync('src/scan/learned.json', 'utf8')); } catch { return null; } })();

const env = (k, d) => (process.env[k] != null && process.env[k] !== '' ? process.env[k] : d);
const CFG = {
  tfs: env('SCAN_TFS', '15m,1H,4H').split(',').map((s) => s.trim()).filter(Boolean),
  topN: +env('TOP_N', 100),
  minScore: +env('MIN_SCORE', 70),
  requireMtf: env('REQUIRE_MTF', '1') === '1',
  maxEval: +env('MAX_EVAL', 8),
  sendWait: env('SEND_WAIT', 'high'),
  sendClaude: env('SEND_CLAUDE', '0') === '1', // sinyal botunda Claude değerlendirmesi (örneklemde değer katmadı; vars. kapalı)
  minRR: +env('MIN_RR', 2),
  riskPct: +env('RISK_PCT', 1),
  maxRiskPct: +env('MAX_RISK_PCT', 5),
  maxAlerts: +env('MAX_ALERTS', 3),
  cooldownHours: +env('COOLDOWN_H', 6),
  summaryHour: +env('SUMMARY_HOUR_UTC', 6),
  signalChart: env('SIGNAL_CHART', '0') === '1', // sinyalde kurulum grafiği, kapanışta sonuç grafiği (Telegram fotoğrafı)
  weeklyReport: env('WEEKLY_REPORT', '1') === '1', // Pazartesi özet saatinde geçen haftanın sinyal kalitesi raporu
  stateFile: env('STATE_FILE', 'bot/state.json'),
  dry: env('DRY', '') === '1' || process.argv.includes('--dry'),
  account: +env('ACCOUNT_USDT', 0),
  tg: { token: env('TELEGRAM_BOT_TOKEN', ''), chatId: env('TELEGRAM_CHAT_ID', '') },
  // Sinyal kanalı (17.11): TELEGRAM_SIGNAL_CHAT_ID doluysa kurulum / takip güncellemesi / sonuç grafiği YALNIZ oraya gider (arkadaşlarla
  // paylaşılan kanal); özet, denetçi, momentum, fib uyarısı, sağlık uyarıları ana sohbette kalır. Boşsa her şey eskisi gibi ana sohbete.
  tgSignal: { token: env('TELEGRAM_BOT_TOKEN', ''), chatId: env('TELEGRAM_SIGNAL_CHAT_ID', '') || env('TELEGRAM_CHAT_ID', '') },
  signalShared: !!env('TELEGRAM_SIGNAL_CHAT_ID', ''),
  // Fib kesişimi izleme uyarısı (0,618×1,272; işlem sinyali değil). FIB_ALERT=1 açar; TF'ler SCAN_TFS içinde olmalı.
  // Arkadaşın Elliott dalga botunun (Hasanwavebot) 4H kâğıt hesabındaki yeni SHORT'ları ayrı etiketle aktar (bot/friend.js). Varsayılan kapalı.
  friendWave: env('FRIEND_WAVE', '0') === '1',
  // Aktarım kaynağı (bot/friend.js FRIEND_SOURCES anahtarı); boş / bilinmeyen → varsayılan
  friendSource: Object.hasOwn(FRIEND_SOURCES, env('FRIEND_SOURCE', '')) ? env('FRIEND_SOURCE', '') : FRIEND_SOURCE_DEFAULT,
  // HW ön kurulum uyarısı (src/scan/hasanwave.js + bot/hwalert.js). Varsayılan kapalı: kapalıyken hiçbir davranış değişmez.
  hwAlert: env('HW_ALERT', '0') === '1',
  hwAlertTop: +env('HW_ALERT_TOP', 50), // hacme göre ilk N coin (arkadaşın r50 evreni)
  hwAlertMax: +env('HW_ALERT_MAX', 8), // tur başına en fazla mesaj
  fibAlert: env('FIB_ALERT', '0') === '1',
  fibAlertTfs: env('FIB_ALERT_TFS', '15m,1H,4H').split(',').map((s) => s.trim()).filter(Boolean),
  fibAlertMax: +env('FIB_ALERT_MAX', 6),
  fibAlertTop: +env('FIB_ALERT_TOP', 30), // hacme göre ilk N coin (gürültü sınırı)
  fibAlertMinScore: +env('FIB_ALERT_MIN_SCORE', 10), // tarayıcı puanı bu değerin üstünde (yalnız "bölgede" aşaması; preset "yalnız 0,618×1,272")
  fibAlertNearAtr: +env('FIB_ALERT_NEAR_ATR', 4), // "yaklaşıyor" mesajı: fiyat bölgeye bu × ATR içindeyken
  apiKey: env('ANTHROPIC_API_KEY', ''),
  agent: env('AGENT', '1') === '1',
  agentModel: env('AGENT_MODEL', 'claude-opus-5-5'),
  agentEveryMin: +env('AGENT_EVERY_MIN', 15),
  // Ajan aday kaynağı: all (bot kural motoru adayları, eski) | measured (yalnız ölçülmüş kenarlı kurallar: rejim-Donchian). measured'da
  // aday yoksa ve açık pozisyon yoksa Claude çağrılmaz (maliyet ≈ 0).
  agentSource: env('AGENT_SOURCE', 'all'),
  agentReset: env('AGENT_RESET', ''),
  agentExit: env('AGENT_EXIT', '0') === '1',
  agentMinScore: +env('AGENT_MIN_SCORE', 60),
  agentStateFile: env('AGENT_STATE_FILE', 'bot/agent-state.json'),
  momentum: env('MOMENTUM', '0') === '1', // haftalık kesitsel momentum kâğıt portföyü (bot/momentum)
  momentumVariant: env('MOMENTUM_VARIANT', 'ls'), // ls | short | long
  momentumRank: env('MOMENTUM_RANK', 'abs'), // abs | rel (BTC'ye göre fazla getiri)
  limitOnly: env('LIMIT_ONLY', '0') === '1', // gönderimde fiyat zaten bölgedeyse gönderme (yalnız limit giriş)
  skipWeekend: env('SKIP_WEEKEND', '0') === '1', // UTC Cumartesi/Pazar yeni sinyal yok
  dedupWaiting: env('DEDUP_WAITING', '0') === '1', // aynı coin + yönde bekleyen planla aynı girişli yeni plan gönderilmez
  dedupPct: +env('DEDUP_PCT', 0.1) || 0.1, // "aynı giriş" toleransı (%)
  maxOpenSame: Math.max(0, Math.floor(+env('MAX_OPEN_SAME', 0) || 0)), // aynı yönde açık (bekleyen + dolmuş) plan sınırı; 0 = yok (ölçüm: on-kayit-ters-gun.md, kenar değil kuyruk sınırı)
  knifeGuard: knifeGuardOf(env('KNIFE_GUARD', '0')), // düşen bıçak koruması: 1 ya da JSON {maxApproachAtr,maxFillBarAtr,confirmBars,skip}
  htfTrend: ['with', 'notAgainst'].includes(env('HTF_TREND', '')) ? env('HTF_TREND', '') : null, // coin'in üst TF eğilimi: with | notAgainst
  audit: env('AUDIT', '0') === '1', // denetçi ajan: günlük özet anında sistem denetimi (öneri üretir, kural değiştirmez)
  auditModel: env('AUDIT_MODEL', 'claude-opus-5-5'),
  forceAudit: env('FORCE_AUDIT', '') === '1', // elle: denetçiyi bu turda çalıştır
  earlyTp: earlyTpOf(env('EARLY_TP', '')), // erken kâr al: {"pct":1.2,"portion":0.8,"tfs":["4H"]}
  timeStop: timeStopOf(env('TIME_STOP', '')), // zaman stopu: N mum (ya da JSON {bars,minMfeR}) içinde TP1 yoksa kapat
  momentumHedge: env('MOMENTUM_HEDGE', '0') === '1', // alt net maruziyete eşit ters BTC bacağı (piyasa-nötr)
  momentumStateFile: env('MOMENTUM_STATE_FILE', 'bot/momentum-state.json'),
  // Momentum kaydı sıfırlama etiketi (AGENT_RESET mantığı): portföyün etiketi farklıysa yayın arşivlenir (docs/agent/archive/
  // momentum-<eski etiket|ilk>/), 300 USDT'ye sıfırlanır, ilk dengeleme sonraki pazartesi 00:00 UTC. Boş Variable → kod varsayılanı.
  momentumReset: env('MOMENTUM_RESET', '2026-11-14'),
  // Rejim kuralı (kâğıt): BTC 'G↑ · şok↑ devam' iken Donchian 20 long, 2 ATR izleyen (bot/regime/donchian.js). Varsayılan kapalı.
  regimeDonchian: env('REGIME_DONCHIAN', '0') === '1',
  regimeStateFile: env('REGIME_STATE_FILE', 'bot/regime-state.json'),
  agentPublishDir: env('AGENT_PUBLISH_DIR', 'docs/agent'),
  historyFile: env('HISTORY_FILE', 'docs/signals/history.json'),
  // Yalnız açıkça verilirse uygulanır (13.11): eskiden boşken modelin kendi eşiği devreye giriyordu → backtest bir model kabul edip
  // learned.json'u commit'lerse bot Variables bayrağı olmadan sinyal elemeye başlardı ("canlı değişiklik = bayrak, varsayılan kapalı").
  modelMinProb: +env('MODEL_MIN_PROB', 0) || 0,
};
/** Plana model olasılığı ekler; eşik altındaysa false döner. */
function modelGate(plan, row, allRows) {
  if (!MODEL) return true;
  const up = { '15m': '1H', '1H': '4H' }[plan.tf];
  const upRow = up ? allRows.get(`${plan.coin}|${up}`) : null;
  const mtf = !!(upRow && !upRow.error && upRow.direction === plan.direction);
  plan.modelProb = +modelProb(MODEL, featuresOf({ ...plan, time: row.trend?.time }, { ...row.trend, price: row.price, mtf })).toFixed(3);
  return !(CFG.modelMinProb > 0) || plan.modelProb >= CFG.modelMinProb;
}
// Zaman dilimine göre kurallar (TF_RULES ile JSON olarak ezilebilir). 15m sıkı: yüksek puan, MTF, güçlü trend, EMA200
// tarafı, 12 saat cooldown ve tur başına en fazla 1 mesaj.
// Kurallar: genel ← TF ← yön (TF_RULES[tf].long / .short) ← SHORT_RULE (tüm TF'lerde short için, TF'nin short'u ezer).
// Laboratuvar (5 tur): short her ailede negatif, 15m en kötü TF → kapatılmadı, ama girişler sıkı.
// btcRegime 'with': long yalnız BTC günlük kapanışı > günlük EMA50, short yalnız altında.
const TF_RULES_DEFAULT = {
  '15m': { minScore: 80, requireMtf: true, trendAdxMin: 35, trendEma: true, btcRegime: 'with', cooldownHours: 12, maxPerRun: 1 },
  '1H': { minScore: 70, requireMtf: true, trendAdxMin: 25, trendEma: true },
  '4H': { minScore: 65, requireMtf: false },
};
const SHORT_RULE_DEFAULT = { scoreAdd: 10, requireMtf: true, trendAdxMin: 30, trendEma: true, btcRegime: 'with', cooldownHours: 12 };
const TF_RULES = (() => { try { return { ...TF_RULES_DEFAULT, ...JSON.parse(env('TF_RULES', '{}')) }; } catch { return TF_RULES_DEFAULT; } })();
const SHORT_RULE = (() => { try { return { ...SHORT_RULE_DEFAULT, ...JSON.parse(env('SHORT_RULE', '{}')) }; } catch { return SHORT_RULE_DEFAULT; } })();
const ruleFor = (tf, direction) => mergeRule(tf, direction, TF_RULES, SHORT_RULE, { minScore: CFG.minScore, requireMtf: CFG.requireMtf, cooldownHours: CFG.cooldownHours, ...(CFG.limitOnly ? { limitOnly: true } : {}), ...(CFG.skipWeekend ? { skipWeekend: true } : {}), ...(CFG.htfTrend ? { htfTrend: CFG.htfTrend } : {}) });
const fmtRule = (r) => r.off ? 'kapalı (sinyal gönderilmez)' : `puan ≥ ${r.minScore}, MTF ${r.requireMtf ? 'zorunlu' : 'serbest'}${r.trendAdxMin ? `, ADX ≥ ${r.trendAdxMin} yön uyumlu` : ''}${r.trendEma ? ', EMA200 tarafı' : ''}${r.btcRegime === 'with' ? ', BTC rejimiyle aynı yön' : ''}${r.rsBtc === 'with' ? ', BTC\'ye göre göreli güç yönünde' : ''}, cooldown ${r.cooldownHours}s${r.maxPerRun ? `, tur başına ≤ ${r.maxPerRun}` : ''}${r.limitOnly ? ', yalnız limit giriş' : ''}${r.skipWeekend ? ', hafta sonu yok' : ''}${r.htfTrend ? (r.htfTrend === 'with' ? ', üst TF eğilimi aynı yön' : ', üst TF eğilimi ters değil') : ''}`;
// Rejim TF'ye göre: 15m/1H → BTC 4H eğilimi, 4H → günlük (regimeFor); read yoksa günlük rejim
const planOpts = (rule, read, tf) => ({ trendAdxMin: rule.trendAdxMin, trendEma: rule.trendEma, btcRegime: rule.btcRegime, rsBtc: rule.rsBtc, regime: read ? regimeFor(tf, read) : null });

const log = (...a) => console.log(new Date().toISOString(), ...a);

function loadState(file) {
  try { return { sent: [], stats: {}, lastSummary: 0, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; }
  catch { return { sent: [], stats: {}, lastSummary: 0 }; }
}
function saveState(file, st) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Kapalı planlardan 7 günden eskileri at
  const cutoff = Date.now() - 7 * 86400e3;
  st.sent = st.sent.filter((p) => !CLOSED.has(p.status) || p.sentAt >= cutoff);
  fs.writeFileSync(file, JSON.stringify(st, null, 1));
}

// ---- Sinyal geçmişi (sayfa için; append-only, en fazla 3000 kayıt)
function loadHistory(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { items: [] }; } }
function readRescore() { try { return JSON.parse(fs.readFileSync(path.join(path.dirname(CFG.historyFile), 'rescored.json'), 'utf8')); } catch { return null; } }
function saveHistory(file, h) { fs.mkdirSync(path.dirname(file), { recursive: true }); h.items = h.items.slice(-3000); h.updatedAt = Date.now(); fs.writeFileSync(file, JSON.stringify(h)); }
const histId = (p) => `${p.key}|${p.sentAt}`;
function historyAdd(h, p, extra = {}) { const { chart, ...q } = p; if (!h.items.some((x) => x.id === histId(q))) h.items.push({ id: histId(q), ...q, ...extra }); } // grafik çizimleri yalnız state.json'da
// Takip zaman damgaları (mum zamanı) ve dolum sırası da yazılır: önbellek kaybında geçmişten geri alınan plan (orphansOf)
// dolum öncesi mumları atlayabilsin (trackPlan → filledBarsOf). Tanımsız alan yazılmaz.
const TRACK_FIELDS = ['filledAt', 'earlyAt', 'knifeAt', 'confirmedAt', 'fillRes', 'earlyPlanned', 'closedBar'];
const trackFieldsOf = (p) => Object.fromEntries(TRACK_FIELDS.filter((k) => p[k] != null).map((k) => [k, p[k]]));
function historyUpdate(h, p) { const x = h.items.find((i) => i.id === histId(p)); if (x) Object.assign(x, { ...trackFieldsOf(p), status: p.status, updatedAt: p.updatedAt, activeAt: p.activeAt, tp1At: p.tp1At, closedAt: p.closedAt, entry: p.entry, rr1: p.rr1, rr: p.rr, ...(p.approachAtr != null ? { approachAtr: p.approachAtr, fillBarAtr: p.fillBarAtr } : {}), ...(p.entryPlanned ? { entryPlanned: p.entryPlanned, confirmedAt: p.confirmedAt } : {}), ...(p.exitPrice != null ? { exitPrice: p.exitPrice, exitR: p.exitR } : {}), ...(p.early ? { early: p.early, earlyPortion: p.earlyPortion, ...(p.midPortion ? { midPortion: p.midPortion, midStop: p.midStop, midAt: p.midAt ?? null } : {}) } : {}), ...(p.btcAtClose ? { btcAtClose: p.btcAtClose } : {}), ...(p.orphan ? { orphan: true } : {}), ...(p.lateClose ? { lateClose: p.lateClose } : {}) }); }

let healthState = null; // sağlık sayaçları (state.health; main'de bağlanır) — grafik gönderimi de sayılsın diye modül düzeyinde
// Gölge etiketlerin ağ kaynağı (bot/shadow.js; yalnız kayıt). Canlıda OKX; fixture'da ağ yok, ancak test için SHADOW_FIXTURE
// = yanıt dosyası ({"funding":{"BTC":[...]},"oi":[...]}) ya da 'throw' (gölge toplayıcı hata fırlatır) verilebilir.
function shadowGetter(provider) {
  if (!provider) return okxGet;
  const f = env('SHADOW_FIXTURE', '');
  if (!f) return null;
  if (f === 'throw') return () => { throw new Error('test: gölge ağ hatası'); };
  const fx = JSON.parse(fs.readFileSync(f, 'utf8'));
  return async (p, params) => (p.endsWith('funding-rate') ? fx.funding?.[String(params.instId).split('-')[0]] : fx.oi);
}

async function notify(text, state = healthState, creds = CFG.tg) {
  if (CFG.dry) { console.log(`\n----- TELEGRAM (dry${creds === CFG.tgSignal && CFG.signalShared ? ', sinyal kanalı' : ''}) -----\n` + text.replace(/<[^>]+>/g, '') + '\n'); return true; }
  const r = await sendTelegramEx(text, creds);
  if (!r.noCreds && state) recordTelegram(state, r, Date.now()); // kimlik yoksa (yerel koşu) hata sayılmaz
  if (!r.ok) log(`Telegram gönderilemedi (${r.error})`);
  return r.ok;
}
/** İşlem sinyali mesajı (kurulum, takip güncellemesi): sinyal kanalı ayarlıysa oraya, değilse ana sohbete. */
const notifySignal = (text, state = healthState) => notify(text, state, CFG.tgSignal);

/** Grafik fotoğrafı gönderir (SIGNAL_CHART=1). Hata/tarayıcı yoksa sessizce atlar; metin mesajı zaten gitmiştir. */
async function sendChart(candles, plan, o, caption, creds = CFG.tg) {
  if (!CFG.signalChart || !candles?.length) return false;
  try {
    const svg = signalChartSvg(candles, plan, o);
    if (CFG.dry) { const f = `bot/chart-${plan.coin}-${o.result ? 'sonuc' : 'kurulum'}.svg`; fs.writeFileSync(f, svg); log(`DRY: grafik ${f}`); return true; }
    const png = renderPng(svg);
    if (!png) { log('Grafik: Chrome/Chromium bulunamadı, yalnız metin'); return false; }
    const r = await sendTelegramPhotoEx(png, caption, creds);
    if (!r.noCreds && healthState) recordTelegram(healthState, r, Date.now());
    return r.ok;
  } catch (err) { log(`Grafik hatası ${plan.coin}: ${err.message}`); return false; }
}

async function main() {
  const now = Date.now();
  if (env('RESET_STATE', '') === '1') { try { fs.unlinkSync(CFG.stateFile); } catch { /* yok */ } log('Durum sıfırlandı (RESET_STATE=1)'); }
  const state = loadState(CFG.stateFile);
  // Elle bağlantı testi (scan.yml signal_test): sinyal kanalına tek satır gönderir, sonucu loga yazar; tarama normal sürer.
  if (env('SIGNAL_TEST', '') === '1') {
    const ok = await notifySignal('🔧 Bağlantı testi: işlem sinyalleri bundan sonra bu kanala gelecek.', null);
    log(`Sinyal kanalı testi: ${CFG.signalShared ? 'ayrı kanal ayarlı' : 'TELEGRAM_SIGNAL_CHAT_ID boş → ana sohbet'} · ${ok ? 'gönderildi' : 'GÖNDERİLEMEDİ'}`);
  }
  healthState = state; recordRun(state, now);
  const history = loadHistory(CFG.historyFile);
  // Durumdaki her plan geçmişte de olmalı (historyAdd kimliğe göre tekrarsız): ilk koşu aktarımı + yayını başarısız olmuş bir
  // turun kaydı (state.sent'te var, depodaki history.json'da yok) sonraki turda kendiliğinden geri gelir.
  { const n0 = history.items.length; for (const p of state.sent) historyAdd(history, p); if (history.items.length > n0 && n0) { log(`Geçmişe geri eklendi: ${history.items.length - n0} kayıt (önceki yayın eksik kalmış)`); recordError(state, 'eksik yayın', now); } }
  log(`Tarama: ${CFG.tfs.join(',')} × ilk ${CFG.topN}; minRR ${CFG.minRR}, eval ${CFG.maxEval}, mesaj ${CFG.maxAlerts}, wait=${CFG.sendWait}${CFG.dry ? ' [DRY]' : ''}`);
  for (const tf of CFG.tfs) log(`  ${tf} long: ${fmtRule(ruleFor(tf, 'long'))}\n  ${tf} short: ${fmtRule(ruleFor(tf, 'short'))}`);
  const provider = env('FIXTURE', '') === '1' ? (await import('../src/data/fixture.js')).fixtureProvider : undefined; // test: OKX yerine sentetik
  // BTC günlük mumları (rejim: günlük kapanış vs EMA50); 4H/1H eğilimi tarama sonrası byKey'den okunur (marketRead)
  let btcDaily = null, okxRetries = 0;
  try { btcDaily = provider ? (await provider.candles(instIdOf('BTC'), '1D', 120)).candles : (await getCandles(instIdOf('BTC'), TIMEFRAMES['1D'], 120)).candles; }
  catch (err) { log(`BTC günlük mumları alınamadı: ${err.message}`); }
  const res = await runScan({ timeframes: CFG.tfs, topN: CFG.topN }, {
    provider,
    onProgress: ({ done, total }) => { if (done % 50 === 0 || done === total) log(`  ${done}/${total}`); },
    onRetry: ({ path: p, attempt, wait }) => { okxRetries++; log(`  retry ${p} #${attempt} ${wait}ms`); },
  });
  const errs = res.rows.filter((r) => r.error && r.error !== 'Yetersiz mum');
  const young = res.rows.filter((r) => r.error === 'Yetersiz mum');
  log(`Tamam: ${res.rows.length} satır, ${errs.length} hata, ${young.length} yetersiz mum (yeni listelenen), ${res.errors.length} detektör hatası`);
  if (errs.length) log('  ilk hata:', errs[0].coin, errs[0].tf, errs[0].error);
  // Sağlık: tarama satırı başına bir istek (+ BTC günlük); 'Yetersiz mum' hata değil
  const okx = { req: res.rows.length + 1, err: errs.length + (btcDaily ? 0 : 1), retry: okxRetries };
  const okxRate = recordOkx(state, okx, now);
  const byKey = new Map(res.rows.map((r) => [`${r.coin}|${r.tf}`, r]));
  const btcPrice = (() => { for (const tf of CFG.tfs) { const b = byKey.get(`BTC|${tf}`); if (b && !b.error && b.price) return b.price; } return null; })();
  // Çok ufuklu BTC okuması: günlük (EMA50), 4H ve 1H eğilimi (EMA50 + eğim + ADX/DI), 4s/24s getiri
  const btcRow = (tf) => { const b = byKey.get(`BTC|${tf}`); return b && !b.error ? b.candles : null; };
  const read = marketRead({ daily: btcDaily, h4: btcRow('4H'), h1: btcRow('1H'), now });
  const regime = read.daily; // günlük rejim (geriye uyumlu alan)
  log(read.summary + ` → 15m/1H rejimi: ${regimeFor('1H', read) || 'yok (yatay)'}, 4H rejimi: ${regimeFor('4H', read) || 'yok'}`);

  // 0) Fib kesişimi izleme uyarısı (ana sinyal kurallarından bağımsız; hafta sonu da çalışır)
  if (CFG.fibAlert) {
    try {
      const missing = CFG.fibAlertTfs.filter((tf) => !CFG.tfs.includes(tf));
      if (missing.length) log(`Fib uyarısı: ${missing.join(',')} SCAN_TFS içinde değil, atlanıyor`);
      const top = new Set((res.coins || []).slice(0, CFG.fibAlertTop).map((c) => c.coin));
      const bt = btcDaily ? dailyTrendAt(btcDaily, now) : null;
      const alerts = fibAlerts(res.rows.filter((r) => !top.size || top.has(r.coin)), state, now, { tfs: CFG.fibAlertTfs, max: CFG.fibAlertMax, minScore: CFG.fibAlertMinScore, nearAtr: CFG.fibAlertNearAtr, btcTrend: bt ? (bt.up ? 'up' : 'down') : null });
      log(`Fib uyarısı (ilk ${CFG.fibAlertTop} coin): ${alerts.length} kurulum${alerts.length ? ' (' + alerts.map((a) => `${a.coin} ${a.tf} ${a.stage}`).join(', ') + ')' : ''}`);
      const msg = fibDigest(alerts);
      if (msg) await notify(msg, state);
      // Grafik (SIGNAL_CHART=1): tur başına en fazla 3 kurulum; itki ve A-B çizgisi + bölge/stop/H1/H2 + senaryo okları
      for (const a of alerts.slice(0, 3)) {
        const plan = { coin: a.coin, tf: a.tf, direction: a.sig.direction, entry: a.sig.entry, stop: a.sig.stop, tp1: a.sig.target, tp2: a.sig.meta.target2, zone: a.sig.zone, sentAt: now };
        const setup = [{ kind: 'line', points: a.pts.map((q) => ({ t: q.time, price: q.price })), color: '#f0c75e' },
          ...a.pts.map((q, k) => ({ kind: 'marker', t: q.time, price: q.price, text: ['İtki başı', 'İtki ucu', 'A', 'B'][k], color: '#f0c75e', above: k % 2 === (a.sig.direction === 'long' ? 1 : 0) }))];
        const scen = scenarioOf(a.row.candles, plan, {});
        await sendChart(a.row.candles, plan, { setup, scenario: scen, panel: panelOf(plan, {}, scen, [`Fib kesişimi 0,618×1,272 · puan ${a.score}`]), note: `fib kesişimi · ${a.stage === 'zone' ? 'bölgede' : 'yeni'}` }, `📐 <b>${a.coin}</b> ${a.tf} fib kesişimi`);
      }
    } catch (err) { log(`Fib uyarısı hatası: ${err.message}`); console.error(err); recordError(state, 'fib', now); }
  }

  // 0b) Arkadaş sistemi aktarımı (bizim sinyal kaydına / demoya / ajanlara karışmaz; kayıt docs/signals/friend.json)
  if (CFG.friendWave) {
    try {
      const ff = path.join(path.dirname(CFG.historyFile), 'friend.json');
      let prev = null; try { prev = JSON.parse(fs.readFileSync(ff, 'utf8')); } catch { /* ilk çalıştırma */ }
      const r = await fetch(FRIEND_SOURCES[CFG.friendSource].url, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const sync = syncFriend(prev, await r.json(), { now, src: CFG.friendSource });
      let { next } = sync;
      const { opened, legacy } = sync;
      const closed = [...sync.closed];
      // Eski kaynaklardan açılmış, hâlâ açık kayıtlar kapanana kadar kendi dosyalarından izlenir (hata ana akışı bozmaz)
      for (const lsrc of legacy) {
        try {
          const lr = await fetch(FRIEND_SOURCES[lsrc].url, { signal: AbortSignal.timeout(10000) });
          if (!lr.ok) throw new Error(`HTTP ${lr.status}`);
          const l = syncFriendLegacy(next, await lr.json(), { now, src: lsrc });
          if (l.next) next = l.next;
          closed.push(...l.closed);
        } catch (err) { log(`Arkadaş sistemi (${lsrc}) eski kaynak hatası: ${err.message}`); }
      }
      for (const it of opened) await notifySignal(formatFriendOpen(it, { price: res.rows.find((x) => x.coin === it.coin && !x.error)?.price }), state);
      for (const it of closed) await notifySignal(formatFriendClose(it), state);
      log(`Arkadaş sistemi [${CFG.friendSource}]: ${opened.length} yeni short, ${closed.length} kapanış, izlenen ${next.items.filter((x) => x.status === 'open').length}${prev ? '' : ' (ilk çalıştırma: mevcut pozisyonlar bildirilmedi)'}`);
      if (CFG.dry) log('DRY: friend.json yazılmadı'); else { fs.mkdirSync(path.dirname(ff), { recursive: true }); fs.writeFileSync(ff, JSON.stringify(next, null, 1)); }
    } catch (err) { log(`Arkadaş sistemi hatası: ${err.message}`); }
  }

  // 0c) HW ön kurulum uyarısı: arkadaşın EW botunun 4H girişleri, girişten ÖNCE (yalnız bildirim; kayıt docs/signals/hasanwave.json)
  if (CFG.hwAlert) {
    try {
      const hf = path.join(path.dirname(CFG.historyFile), 'hasanwave.json');
      let prev = null; try { prev = JSON.parse(fs.readFileSync(hf, 'utf8')); } catch { /* ilk çalıştırma */ }
      const getC = async (coin, tf, n) => { const x = provider ? await provider.candles(instIdOf(coin), tf, n) : await getCandles(instIdOf(coin), TIMEFRAMES[tf], n); return (x.live ? [...x.candles, x.live] : x.candles).slice(-n); };
      const results = []; let fetched = 0;
      for (const c of (res.coins || []).slice(0, CFG.hwAlertTop)) {
        try {
          const row = byKey.get(`${c.coin}|4H`);
          // Arkadaşın botu gibi son 300 mum (oluşan dahil); tarama satırı yoksa kendimiz çekeriz
          const cs = row && !row.error && row.candles?.length ? (row.live ? [...row.candles, row.live] : row.candles).slice(-HW_LIMIT) : (fetched++, await getC(c.coin, '4H', HW_LIMIT));
          if (cs.length < 30) continue;
          const loose = scanHasanWave(c.coin, cs, null, { htfTrend: null });
          if (!loose.pre.length && !loose.setups.length) continue;
          fetched++;
          results.push(scanHasanWave(c.coin, cs, await getC(c.coin, '1D', HW_HTF_LIMIT))); // üst TF: 1D, oluşan mum dahil son 60
        } catch (err) { log(`HW ${c.coin}: ${err.message}`); }
      }
      const { next, messages, firstRun, skipped } = syncHw(prev, results, { now, max: CFG.hwAlertMax });
      for (const m of messages) await notify(m.text, state); // 08.12: kişisel sohbete (sabah özetiyle aynı TELEGRAM_CHAT_ID), ortak sinyal kanalına değil
      const cnt = (t) => messages.filter((m) => m.type === t).length;
      log(`HW uyarısı (ilk ${CFG.hwAlertTop} coin, ${fetched} ek istek): ${results.reduce((a, r) => a + r.pre.length, 0)} ön kurulum, ${results.reduce((a, r) => a + r.setups.length, 0)} tetiklenmiş; mesaj hazır ${cnt('ready')} / güncel ${cnt('update')} / tetik ${cnt('trigger')}${skipped ? `, sınır yüzünden ${skipped} ertelendi` : ''}${firstRun ? ' (ilk çalıştırma: bildirim yok)' : ''}`);
      if (CFG.dry) log('DRY: hasanwave.json yazılmadı'); else { fs.mkdirSync(path.dirname(hf), { recursive: true }); fs.writeFileSync(hf, JSON.stringify(next, null, 1)); }
    } catch (err) { log(`HW uyarısı hatası: ${err.message}`); }
  }

  // 1) Açık planları güncelle. Durumda olmayan açık geçmiş kayıtları (önbellek kaybı) sessizce yeniden takibe alınır.
  const orphans = orphansOf(history.items, state.sent);
  if (orphans.length) { state.sent.push(...orphans); log(`Sahipsiz ${orphans.length} açık kayıt yeniden takibe alındı (bildirim yok)`); }
  // Dolum mumunda sıra için alt TF (15m) mumları: taramada varsa oradan, yoksa açık plan başına indir (tur başına ≤ 12)
  const lowerCache = new Map(); let lowerFetches = 0;
  const lowerOf = async (p) => {
    // + sinyal mumunun kalanında dolmuş / bıçağa düşmüş, penceresi yeni kapanmış plan (signalWindowPending, 19.11)
    if (p.tf === '15m' || !((['waiting', 'active'].includes(p.status) && !p.fillRes) || signalWindowPending(p, now))) return null;
    const r15 = byKey.get(`${p.coin}|15m`);
    if (r15 && !r15.error) return r15.live ? [...r15.candles, r15.live] : r15.candles;
    if (!lowerCache.has(p.coin)) {
      if (lowerFetches >= 12) return null;
      lowerFetches++;
      try { const x = provider ? await provider.candles(instIdOf(p.coin), '15m', 200) : await getCandles(instIdOf(p.coin), TIMEFRAMES['15m'], 200); lowerCache.set(p.coin, x.live ? [...x.candles, x.live] : x.candles); } catch { lowerCache.set(p.coin, null); }
    }
    return lowerCache.get(p.coin);
  };
  // Taranmayan TF/coin'deki açık planlar: mumları ayrıca indirilir (tur başına ≤ 8); gönderimden bu yana mum sayısı
  // fazlaysa üst TF'ye geçilir (catchUpTf). Böylece 15m/1H kapatıldıktan ya da coin listeden düştükten sonra da kapanırlar.
  let catchUps = 0;
  const ownCandles = async (p, row) => {
    // Geçici tarama hatası (satır var ama hatalı) için değil: TF kapalıysa, plan 2 günden eskiyse ya da coin bu tur evrende hiç yoksa
    // (hacim sırasında ilk N'den düştü → satır yok). 17.11: bekleyen planlar da izlenir; yoksa listeden düşen coinde dolan plan
    // 24 saat sonra yanlışlıkla "süresi doldu" yazılıyordu (KAITO 4H short, dolum 14:04 UTC, kayıtta "bekliyor").
    const tfOff = !CFG.tfs.includes(p.tf) || (ruleFor(p.tf, 'long').off && ruleFor(p.tf, 'short').off);
    if (catchUps >= 8 || !needsOwnCandles({ hasRow: !!row, tfOff, ageMs: now - p.sentAt, status: p.status })) return { candles: [] };
    const pick = catchUpTf(p.tf, p.sentAt, now); if (!pick) return { candles: [] };
    catchUps++;
    try { const x = provider ? await provider.candles(instIdOf(p.coin), pick.tf, pick.count) : await getCandles(instIdOf(p.coin), TIMEFRAMES[pick.tf], pick.count); return { candles: x.live ? [...x.candles, x.live] : x.candles, tf: pick.tf }; } catch { return { candles: [] }; }
  };
  for (const p of state.sent) {
    if (CLOSED.has(p.status)) continue;
    const row = byKey.get(`${p.coin}|${p.tf}`);
    const scanned = row && !row.error;
    const own = scanned ? null : await ownCandles(p, row);
    const candles = scanned ? (row.live ? [...row.candles, row.live] : row.candles) : own.candles;
    // 3 günden eski, taranmayan planın kapanışı sessizdir (Telegram'a eski sinyal yağmuru olmasın); geçmişe yazılır
    const quiet = p.orphan || (!scanned && now - p.sentAt > 3 * 864e5);
    const { status, events, patch } = trackPlan(p, candles, now, { expireHours: PLAN_DEFAULTS.expireHours, knifeGuard: CFG.knifeGuard, timeStop: CFG.timeStop, lower: (scanned || own?.tf === p.tf) && candles.length ? await lowerOf(p) : null });
    if (events.length) {
      Object.assign(p, patch); p.status = status; p.updatedAt = now;
      if (!scanned) p.lateClose = own?.tf || true; // geç takip: ayrı indirilen mumla (hangi TF)
      for (const ev of events) {
        if (!quiet) state.stats[ev] = (state.stats[ev] || 0) + 1;
        if (ev === 'active') p.activeAt = now; else if (ev === 'tp1' || ev === 'early') p.tp1At = now; else if (ev === 'mid') p.midAt = p.midAt ?? now; else if (ev !== 'confirming') p.closedAt = !scanned && p.closedBar ? p.closedBar : now;
      }
      // Aynı turda birden çok olay (ör. giriş + erken hedef) → tek mesaj
      if (!quiet) await notifySignal(events.length > 1 ? formatUpdates(p, events, row?.price) : formatUpdate(p, events[0], row?.price), state);
      if (!quiet && ['done', 'stopped', 'be', 'timeout'].includes(p.status) && candles.length) {
        const res = resultOf(p, finalR(p));
        await sendChart(candles, p, { setup: p.chart?.setup, context: p.chart?.context, result: res, bars: 80 }, `📈 Sonuç: <b>${p.coin}</b> ${p.tf} ${p.direction === 'long' ? 'LONG' : 'SHORT'} · ${res.label} ${res.R >= 0 ? '+' : ''}${res.R.toFixed(2)}R`, CFG.tgSignal);
      }
      if (CLOSED.has(p.status) && btcPrice && scanned) p.btcAtClose = btcPrice; // geç kapanışta anlık BTC yanıltır
      historyUpdate(history, p);
      log(`  takip ${p.coin} ${p.tf} → ${events.join(',')}${scanned ? '' : ` (ayrı mum ${own?.tf || '-'}${quiet ? ', sessiz' : ''})`}`);
    }
  }

  // Üst TF eğilimi: 15m→1H ve 1H→4H taramadan (kapanmış mumlar); 4H→1D adaylar için günlük indirilir (tur başına ≤ 10)
  const dailyCache = new Map(); let dailyFetches = 0;
  const htfDirOf = async (r) => {
    const up = UP_TF[r.tf]; if (!up) return null;
    const row = byKey.get(`${r.coin}|${up}`);
    if (row && !row.error) return horizonTrend(row.candles)?.dir ?? null;
    if (up !== '1D') return null;
    if (!dailyCache.has(r.coin)) {
      if (dailyFetches >= 10) return null;
      dailyFetches++;
      try { dailyCache.set(r.coin, (provider ? await provider.candles(instIdOf(r.coin), '1D', 120) : await getCandles(instIdOf(r.coin), TIMEFRAMES['1D'], 120)).candles); } catch { dailyCache.set(r.coin, null); }
    }
    return horizonTrend(dailyCache.get(r.coin))?.dir ?? null;
  };

  // 2) Adaylar
  const cands = [];
  const liveEligible = []; // canlı kuralların tümünden geçenler (bekleme süresi hariç) → AGENT_SOURCE=signals
  const rejects = {};
  for (const r of res.rows) {
    if (r.error) continue;
    const rule = ruleFor(r.tf, r.direction);
    const reject = (k) => { rejects[k] = (rejects[k] || 0) + 1; };
    if (rule.off) { reject('TF kapalı'); continue; }
    if (rule.skipWeekend && isWeekendUtc(now)) { reject('hafta sonu'); continue; }
    const plan = buildPlan(r, { minScore: rule.minScore, minRR: CFG.minRR, riskPct: CFG.riskPct, cooldownHours: rule.cooldownHours, maxRiskPct: CFG.maxRiskPct, requireMtf: rule.requireMtf, ...planOpts(rule, read, r.tf) });
    if (!plan.ok) { const k = plan.reason.replace(/[\d.,–-]+/g, '#'); rejects[k] = (rejects[k] || 0) + 1; continue; }
    if (rule.limitOnly && plan.inZone) { reject('bölgede (yalnız limit)'); continue; }
    if (rule.htfTrend) { // coin'in kendi üst TF eğilimi (15m→1H, 1H→4H, 4H→1D), kapanmış mumlarla
      const dir = await htfDirOf(r);
      plan.htfTrend = dir;
      if (!htfOk(rule.htfTrend, dir, plan.d)) { reject(dir ? 'üst TF eğilimi ters/yatay' : 'üst TF verisi yok'); continue; }
    }
    if (!modelGate(plan, r, byKey)) { rejects['model olasılığı düşük'] = (rejects['model olasılığı düşük'] || 0) + 1; continue; }
    plan.rule = rule;
    liveEligible.push(plan);
    if (onCooldown(plan, state.sent, now, rule.cooldownHours)) continue;
    if (CFG.dedupWaiting && sameWaiting(plan, state.sent, CFG.dedupPct)) { reject('aynı girişli plan bekliyor'); continue; }
    if (CFG.dedupWaiting && sameOpen(plan, state.sent, CFG.dedupPct)) { reject('aynı girişli plan açık'); continue; } // active / confirming
    cands.push(plan);
  }
  if (MODEL) log(`Öğrenilen model ${CFG.modelMinProb > 0 ? `aktif (eşik ${CFG.modelMinProb})` : `var ama KAPALI (önerilen eşik ${MODEL.threshold ?? '–'}; açmak için MODEL_MIN_PROB)`}, kabul ${new Date(MODEL.acceptedAt).toISOString().slice(0, 10)}`);
  state.lastRejects = rejects; // denetçi için
  // Aktif kural imzası: değişince zaman damgası (denetçi eski/yeni rejimi ayırır)
  const ruleSig = JSON.stringify({ tfs: CFG.tfs, rules: CFG.tfs.map((tf) => fmtRule(ruleFor(tf, 'long')) + '|' + fmtRule(ruleFor(tf, 'short'))), earlyTp: CFG.earlyTp, knifeGuard: CFG.knifeGuard, timeStop: CFG.timeStop, ...(CFG.maxOpenSame > 0 ? { maxOpenSame: CFG.maxOpenSame } : {}) });
  const cfgTag = cfgLabel({ tfs: CFG.tfs.filter((tf) => !ruleFor(tf, 'long').off || !ruleFor(tf, 'short').off), knife: !!CFG.knifeGuard, limitOnly: CFG.limitOnly, skipWeekend: CFG.skipWeekend, earlyTp: CFG.earlyTp, htfTrend: CFG.htfTrend, timeStop: CFG.timeStop });
  if (state.ruleSig !== ruleSig) { state.ruleSig = ruleSig; state.ruleSince = now; log('Kural seti değişti; denetçi için zaman damgası güncellendi'); }
  log(`Elenme nedenleri: ${Object.entries(rejects).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(' | ')}`);
  cands.sort((a, b) => (b.mtf ? 1 : 0) - (a.mtf ? 1 : 0) || b.score - a.score);
  log(`Aday: ${cands.length}` + (cands.length ? ' → ' + cands.slice(0, 10).map((p) => `${p.coin} ${p.tf} ${p.direction} ${p.score} r%${p.riskPct}`).join(' | ') : ''));

  // 3) Beyin + gönderim
  let sentNow = 0, evaluated = 0;
  const usedCoins = new Set(), sentPerTf = {};
  const shadowItems = []; // gölge etiketler (yalnız kayıt; hiçbir kararda kullanılmaz)
  const shadowFail = !!provider && env('SHADOW_FIXTURE', '') === 'throw';
  for (const plan of cands) {
    if (sentNow >= CFG.maxAlerts || evaluated >= CFG.maxEval) break;
    if (usedCoins.has(plan.coin)) continue; // aynı turda aynı coin için tek plan
    const cap = plan.rule?.maxPerRun;
    if (cap && (sentPerTf[plan.tf] || 0) >= cap) continue;
    if (openCapHit(state.sent, plan.d, CFG.maxOpenSame)) { rejects['aynı yönde açık sınırı'] = (rejects['aynı yönde açık sınırı'] || 0) + 1; continue; } // bu turda gönderilenler de sayılır (state.sent büyür)
    usedCoins.add(plan.coin); evaluated++;
    const htf = CFG.tfs.filter((t) => t !== plan.tf).map((t) => byKey.get(`${plan.coin}|${t}`)).filter((r) => r && !r.error && r.best)
      .map((r) => ({ tf: r.tf, direction: r.direction, score: r.score, top: r.best.signals.slice(0, 5).map((s) => s.name) }));
    const row = byKey.get(`${plan.coin}|${plan.tf}`);
    const others = row.clusters.slice(1, 3).map((c) => ({ direction: c.direction, score: c.score, zone: c.zone, top: c.signals.slice(0, 4).map((s) => s.name) }));
    let dec;
    if (CFG.sendClaude && CFG.apiKey && !CFG.dry) {
      try { dec = await askBrain(plan, { minRR: CFG.minRR, riskPct: CFG.riskPct, htf, others }, { apiKey: CFG.apiKey }); }
      catch (err) { log(`  Claude hatası ${plan.coin}: ${err.message}`); continue; }
      dec.source = 'claude';
      log(`  Claude ${plan.coin} ${plan.tf}: ${dec.trade} / ${dec.confidence} (${dec._usage?.input_tokens}+${dec._usage?.output_tokens} tok)`);
    } else {
      // Kural motoru kararı: güven = MTF + trend uyumu; gerekçe = yapılar + trend özeti
      const tr = plan.trend || {};
      const strong = plan.mtf && tr.aligned;
      const htfTxt = htf.length ? ` Üst/alt TF: ${htf.map((h) => `${h.tf} ${h.direction || '–'} ${h.score}`).join(', ')}.` : '';
      dec = { source: 'rules', trade: 'take', direction: plan.direction, entry_low: plan.zone[0], entry_high: plan.zone[1], stop: plan.stop, tp1: plan.tp1, tp2: plan.tp2,
        confidence: strong ? 'orta' : 'düşük',
        reason: `Kural motoru planı: ${plan.signals.slice(0, 4).map((s) => s.name).join(', ')} aynı bölgede${plan.mtf ? `; ${plan.mtf.tfs.join('+')} aynı yön` : ''}${tr.adx != null ? `; ADX ${tr.adx}${tr.aligned ? ' yön uyumlu' : ''}` : ''}${tr.emaSide != null ? `; fiyat EMA200'ün ${tr.emaSide ? 'doğru' : 'ters'} tarafında` : ''}; ${read.summary}${tr.rsBtc != null ? `; BTC'ye göre 20 bar: ${tr.rsBtc > 0 ? '+' : ''}${tr.rsBtc}%${tr.rsSide != null ? (tr.rsSide > 0 ? ' (güçlü)' : ' (zayıf)') : ''}` : ''}.${htfTxt}`,
        invalidation: `${plan.direction === 'long' ? 'Stop altı' : 'Stop üstü'} kapanış planı iptal eder.`, evidence: [] };
    }
    const v = validateDecision(dec, plan, { minRR: CFG.minRR, sendWait: CFG.sendWait });
    if (!v.sendable) { log(`  ${plan.coin} ${plan.tf}: ${v.trade} (${v.confidence}) — gönderilmedi`); continue; }
    const size = positionSize({ ...plan, entry: v.entry, risk: Math.abs(v.entry - v.stop) }, CFG.account, CFG.riskPct);
    const early = earlyPriceOf(plan, v.entry, CFG.earlyTp);
    const three = early && CFG.earlyTp.mid > 0 && plan.d * (v.tp1 - early) > 0 && plan.d * (v.tp2 - v.tp1) > 0;
    const exitLine = early ? `\n<b>Çıkış:</b> erken hedefte %${Math.round(CFG.earlyTp.portion * 100)} kapat, stopu girişe çek → ${three ? `TP1'de %${Math.round(CFG.earlyTp.mid * 100)} daha kapat${CFG.earlyTp.midStop === 'early' ? ', stopu erken hedefe çek' : ''} → kalan TP2` : 'kalan TP2'}` : '';
    await notifySignal(formatSetup(early ? { ...plan, early, earlyPortion: CFG.earlyTp.portion } : plan, v, CFG.signalShared ? null : size) + exitLine, state);
    const rec = { key: plan.key, coin: plan.coin, tf: plan.tf, direction: plan.direction, d: plan.d, entry: v.entry, stop: v.stop, tp1: v.tp1, tp2: v.tp2, rr1: v.rr1, rr: v.rr, score: plan.score, mtf: plan.mtf?.tfs || null, trade: v.trade, confidence: v.confidence, atr: plan.atr, zone: [v.entry_low, v.entry_high], ...(early ? { early, earlyPortion: CFG.earlyTp.portion, ...(CFG.earlyTp.mid > 0 ? { midPortion: CFG.earlyTp.mid, midStop: CFG.earlyTp.midStop === 'early' ? 'early' : 'entry' } : {}) } : {}), htfTrend: plan.htfTrend ?? null, cfg: cfgTag, sentAt: now, status: plan.inZone ? 'active' : 'waiting', activeAt: plan.inZone ? now : null };
    if (CFG.signalChart && row && !row.error) {
      try {
        const cl = row.clusters.find((c) => c.direction === plan.direction) || row.best;
        rec.chart = { setup: setupDrawOf(cl?.signals, row.candles), context: stopContext(row.candles, plan.tf, rec) }; // yalnız state'te (history'ye girmez)
        const names = [...new Set(plan.signals.filter((s) => !['candle', 'indicator'].includes(s.group)).map((s) => s.name))];
        const scen = scenarioOf(row.live ? [...row.candles, row.live] : row.candles, rec, rec.chart.context);
        await sendChart(row.candles, rec, { ...rec.chart, note: `${names.slice(0, 3).join(' · ')} · puan ${plan.score}`, scenario: scen, panel: panelOf(rec, rec.chart.context, scen, names) }, `📊 <b>${plan.coin}</b> ${plan.tf} ${plan.direction === 'long' ? 'LONG' : 'SHORT'} kurulumu`, CFG.tgSignal);
      } catch (err) { log(`Kurulum grafiği ${plan.coin}: ${err.message}`); }
    }
    const shadow = safeShadow(() => { if (shadowFail) throw new Error('test: gölge hatası'); return shadowBase({ now, tfMs: TIMEFRAMES[plan.tf]?.ms, row, rec, sent: state.sent, rows: res.rows }); }, (err) => log(`Gölge etiket hatası (yerel): ${err.message}`));
    shadowItems.push({ coin: plan.coin, shadow });
    state.sent.push(rec);
    historyAdd(history, rec, { shadow, bd: plan.bd ?? null, zone: [v.entry_low, v.entry_high], signals: plan.signals.slice(0, 10).map((s) => s.name), reason: v.reason, adx: plan.trend?.adx ?? null, modelProb: plan.modelProb ?? null, btcAtSend: btcPrice, rsBtc: plan.trend?.rsBtc ?? null, regime: plan.regime ?? null, btcRead: { daily: read.daily, h4: read.h4, h1: read.h1, ret24h: read.ret24h } });
    state.stats.sent = (state.stats.sent || 0) + 1;
    sentNow++; sentPerTf[plan.tf] = (sentPerTf[plan.tf] || 0) + 1;
  }
  log(`Değerlendirilen: ${evaluated}, gönderilen: ${sentNow}`);
  // Gölge etiketlerin ağ kısmı: gönderimlerden SONRA (mesajı geciktirmez), toplam ≤ 4 sn, hata → yalnız log + alanlar null
  try {
    const get = shadowGetter(provider);
    if (!get) log(`Gölge etiket: ${shadowItems.length} kayıt · ağ atlandı (fixture)`);
    else {
      const scanned = new Set(res.rows.filter((r) => !r.error).map((r) => r.coin));
      const net = await collectShadowNet({ get, sigCoins: shadowItems.map((x) => x.coin), scanned, snaps: state.oiSnap, now, budgetMs: 4000 });
      state.oiSnap = net.snaps;
      applyShadowNet(shadowItems, net, now);
      log(net.line);
    }
    for (const x of shadowItems) log(`  gölge ${x.coin}: ${JSON.stringify(x.shadow)}`);
  } catch (err) { log(`Gölge etiket hatası: ${err.message}`); }

  // 3b) Bybit DEMO emirleri (BYBIT_DEMO=1; varsayılan kapalı). Yalnız api-demo.bybit.com (sahte para); kâğıt kayıt ve Telegram
  // sinyalleri bundan etkilenmez: tüm adım tek try/catch, hata ana sohbete tekrarsız tek satır (bot/exchange/demo.js).
  if (env('BYBIT_DEMO', '') === '1') {
    if (CFG.dry || provider) log('Bybit demo: kuru koşu / test → emir gönderilmez');
    else if (!env('BYBIT_DEMO_KEY', '') || !env('BYBIT_DEMO_SECRET', '')) log('Bybit demo: anahtar yok, atlandı');
    else {
      try {
        const { createBybitDemo } = await import('./exchange/bybit.js');
        const { runDemo } = await import('./exchange/demo.js');
        const client = createBybitDemo({ key: env('BYBIT_DEMO_KEY', ''), secret: env('BYBIT_DEMO_SECRET', '') });
        await runDemo({ client, plans: state.sent, file: env('BYBIT_DEMO_FILE', 'docs/signals/demo.json'), now, cfg: { riskUsd: +env('BYBIT_DEMO_RISK', 10) || 10 }, notify: (t) => notify(t, null), log });
      } catch (err) { log(`Bybit demo hatası: ${err.message}`); }
    }
  }

  // 4) Günlük özet
  const h = new Date(now).getUTCHours();
  const summaryDue = h === CFG.summaryHour && now - (state.lastSummary || 0) > 20 * 3600e3;
  // 5) Kâğıt-işlem ajanları (kendi, daha gevşek aday eşiği; MTF zorunlu değil)
  if (CFG.agent) {
    try {
      const agentCands = [];
      for (const r of res.rows) {
        if (r.error) continue;
        const rule = ruleFor(r.tf, r.direction);
        const plan = buildPlan(r, { minScore: Math.min(CFG.agentMinScore, rule.minScore - 10), minRR: 1.5, riskPct: CFG.riskPct, maxRiskPct: CFG.maxRiskPct, requireMtf: false, ...planOpts(rule, read, r.tf) });
        if (!plan.ok) continue;
        plan.htf = CFG.tfs.filter((t) => t !== plan.tf).map((t) => byKey.get(`${plan.coin}|${t}`)).filter((x) => x && !x.error && x.best).map((x) => ({ tf: x.tf, direction: x.direction, score: x.score }));
        agentCands.push(plan);
      }
      agentCands.sort((a, b) => (b.mtf ? 1 : 0) - (a.mtf ? 1 : 0) || b.score - a.score);
      const seenCoin = new Set();
      const uniq = agentCands.filter((p) => !seenCoin.has(p.coin) && seenCoin.add(p.coin)).slice(0, 10);
      // BTC trend adayı: yalnız 4H eğilimi ile günlük rejim AYNI yöndeyken (laboratuvar: BTC 1H/4H trend takibi tek başına
      // kenar vermedi; çelişkili ufuklarda aday sunulmaz). BTC'nin kendisinde pozisyon: stop 2 ATR, hedef yok, izleyen.
      for (const tf of ['4H']) {
        const dir = read.h4;
        const b = byKey.get(`BTC|${tf}`);
        if (!b || b.error || !(dir === 'up' || dir === 'down') || dir !== read.daily || uniq.some((p) => p.coin === 'BTC')) continue;
        const cs = b.candles, a = atrOf(cs.map((c) => c.high), cs.map((c) => c.low), cs.map((c) => c.close), 14).at(-1);
        if (!a || !b.price) continue;
        const d = dir === 'up' ? 1 : -1, stop = +(b.price - d * 2 * a).toPrecision(8);
        uniq.push({ coin: 'BTC', tf, direction: d === 1 ? 'long' : 'short', d, source: 'btc_trend', score: null, mtf: null, price: b.price, atr: +a.toPrecision(6), zone: [b.price, b.price], inZone: true, entry: b.price, stop, tp1: null, tp2: null, rr: null, rr1: null, riskPct: +((2 * a / b.price) * 100).toFixed(2), trend: { rsBtc: null, rsSide: null, adx: tf === '4H' ? read.adx4h : read.adx1h }, signals: [{ name: `BTC ${tf} trend ${d === 1 ? '↑' : '↓'} (EMA50 eğimi + ADX ${tf === '4H' ? read.adx4h : read.adx1h} DI uyumlu)`, group: 'trend', direction: d === 1 ? 'long' : 'short', strength: 1 }], htf: [] });
        break; // tek BTC adayı: 4H öncelikli
      }
      let agentList = uniq;
      if (CFG.agentSource === 'measured' || CFG.agentSource === 'signals') {
        const m = await regimeCandidates({ now, provider, log });
        agentList = m.cands;
        log(`Ajan adayları (ölçülmüş kurallar): BTC rejimi ${m.label || '–'} → ${m.cands.length} aday${m.cands.length ? ' (' + m.cands.map((c) => `${c.coin} ${c.tf}`).join(', ') + ')' : ''}`);
        if (CFG.agentSource === 'signals') {
          // Telegram'ın canlı kurallarından geçen 4H planları (long + short) + ölçülmüş kural adayları
          for (const p of liveEligible) p.htf = CFG.tfs.filter((t) => t !== p.tf).map((t) => byKey.get(`${p.coin}|${t}`)).filter((x) => x && !x.error && x.best).map((x) => ({ tf: x.tf, direction: x.direction, score: x.score }));
          agentList = mergeAgentCands(liveEligible, m.cands, 10);
          log(`Ajan adayları (canlı sinyal kuralları + ölçülmüş): ${agentList.map((c) => `${c.coin} ${c.tf} ${c.direction}`).join(', ') || 'yok'}`);
        }
      }
      const prices = {};
      for (const r of res.rows) if (!r.error && r.price) prices[r.coin] = r.price;
      const trackTf = CFG.tfs.includes('15m') ? '15m' : CFG.tfs[0];
      await runAgents({ rows: res.rows, trackTf, candidates: agentList, prices, now, market: { regime, btcPrice, read }, history: history.items, cfg: { dry: CFG.dry, reset: CFG.agentReset, agentExit: CFG.agentExit, agentEveryMin: CFG.agentEveryMin, liveTfs: CFG.tfs.filter((tf) => !ruleFor(tf, 'long').off || !ruleFor(tf, 'short').off), knifeGuard: CFG.knifeGuard, timeStop: CFG.timeStop, earlyTp: CFG.earlyTp }, notify: (t) => notify(t, state), log, llm: { apiKey: CFG.apiKey, model: CFG.agentModel }, stateFile: CFG.agentStateFile, publishDir: CFG.agentPublishDir, summaryDue, health: (id, ok, o) => recordAgent(state, id, ok, now, o) });
    } catch (err) { log(`Ajan hatası: ${err.message}`); console.error(err); recordError(state, 'ajan turu', now); }
  }
  // 6) Momentum kâğıt portföyü (haftalık yeniden dengeleme; her turda stop/fonlama)
  if (CFG.momentum) {
    try { await runMomentum({ now, cfg: { dry: CFG.dry, variant: CFG.momentumVariant, rank: CFG.momentumRank, hedge: CFG.momentumHedge, reset: CFG.momentumReset }, notify: (t) => notify(t, state), log, stateFile: CFG.momentumStateFile, publishDir: CFG.agentPublishDir, provider, summaryDue }); }
    catch (err) { log(`Momentum hatası: ${err.message}`); console.error(err); recordError(state, 'momentum', now); }
  }
  // 7) Rejim kuralı: BTC yukarı şok devam ederken Donchian long (kâğıt)
  if (CFG.regimeDonchian) {
    try { await runRegimeDonchian({ now, cfg: { dry: CFG.dry }, notify: (t) => notify(t, state), log, stateFile: CFG.regimeStateFile, publishDir: CFG.agentPublishDir, provider }); }
    catch (err) { log(`Rejim-Donchian hatası: ${err.message}`); console.error(err); recordError(state, 'rejim', now); }
  }
  if ((summaryDue || CFG.forceAudit) && CFG.audit) {
    try {
      const config = { tfs: CFG.tfs, rules: Object.fromEntries(CFG.tfs.map((tf) => [tf, fmtRule(ruleFor(tf, 'long'))])), knifeGuard: CFG.knifeGuard, limitOnly: CFG.limitOnly, skipWeekend: CFG.skipWeekend, earlyTp: CFG.earlyTp, htfTrend: CFG.htfTrend, timeStop: CFG.timeStop, momentum: CFG.momentum ? { variant: CFG.momentumVariant, rank: CFG.momentumRank, hedge: CFG.momentumHedge } : null, agent: CFG.agent };
      await runAudit({ now, cfg: { dry: CFG.dry, model: CFG.auditModel, config }, llm: { apiKey: CFG.apiKey }, notify: (t) => notify(t, state), log, historyFile: CFG.historyFile, publishDir: CFG.agentPublishDir, sweepFile: 'docs/backtest/sweep.json', lastRejects: state.lastRejects || null, ruleSince: state.ruleSince || null, ruleLabel: CFG.tfs.map((tf) => `${tf}: ${fmtRule(ruleFor(tf, 'long'))}`).join(' · '), flagFile: 'bot/research-request.flag' });
    } catch (err) { log(`Denetçi hatası: ${err.message}`); console.error(err); recordError(state, 'denetçi', now); }
  }
  if (summaryDue) {
    const since = now - 24 * 3600e3;
    // Durum sayıları durumdaki planlardan; gün içinde kapananların toplam R'si geçmişten (düzeltilmiş kayıtlar: applyRescore)
    const { stats, dayR } = dailySummaryOf(state.sent, applyRescore(history.items, readRescore()), since);
    const health = healthLine(windowSum(state, now), CFG.agent ? PROFILES : {});
    // Piyasa durum satırı (yalnız gösterim; hata / zaman aşımında boş kalır, özet yine gider)
    let status = '';
    try {
      // Dinamik içe aktarma: status.js tanımları araştırma kodundan (backtest/regime-map.js zinciri) alır; o zincirde bir hata olursa
      // yalnız durum satırı boş kalsın, bot yüklenirken düşmesin.
      const { statusLine, trendState, shortState, volState, fundingState, fundingRowsOf } = await import('./status.js');
      let timer; const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('zaman aşımı (6 sn)')), 6000); });
      const fetchAll = async () => {
        const [daily, h4, fund] = provider
          ? [(await provider.candles(instIdOf('BTC'), '1D', 400)).candles, (await provider.candles(instIdOf('BTC'), '4H', 60)).candles, []]
          : await Promise.all([
            getCandles(instIdOf('BTC'), TIMEFRAMES['1D'], 400).then((x) => x.candles), // getCandles 300'lük sayfalar; en az 396 kapanmış mum
            getCandles(instIdOf('BTC'), TIMEFRAMES['4H'], 60).then((x) => x.candles),
            okxGet('/api/v5/public/funding-rate-history', { instId: instIdOf('BTC'), limit: 100 }).then(fundingRowsOf),
          ]);
        return statusLine({ trend: trendState(daily), short: shortState(h4), vol: volState(daily), funding: fundingState(fund, now) });
      };
      try { status = await Promise.race([fetchAll(), timeout]); } finally { clearTimeout(timer); }
      log(`Durum satırı: ${status || '(boş)'}`);
    } catch (err) { status = ''; log(`Durum satırı: ${err.message}`); }
    await notify(formatSummary(stats, state.sent.filter((p) => !CLOSED.has(p.status)), since, { dayR, health, status }), state);
    state.lastSummary = now;
    // Haftalık sinyal kalitesi (Pazartesi): geçen 7 günün sinyalleri bugünkü sonuçlarıyla, önceki hafta ve dönemle kıyas
    if (CFG.weeklyReport && new Date(now).getUTCDay() === 1 && now - (state.lastWeekly || 0) > 6 * 24 * 3600e3) {
      try { await notify(weeklyReport(applyRescore(history.items, readRescore()), now).text, state); state.lastWeekly = now; } catch (err) { log(`Haftalık rapor hatası: ${err.message}`); recordError(state, 'haftalık rapor', now); }
    }
  }
  // API kredisi uyarısı: kredi hatası görülünce Telegram'a bir kez (24 saatte en fazla bir), başarılı çağrı gelince "düzeldi"
  const credit = creditAlert(state, apiHealth, now);
  if (credit) await notify(credit, state);
  // Sağlık uyarısı: ajan art arda hata / bu turda OKX hata oranı / 24 saatte az koşu (her biri 6 saatte en fazla bir)
  const alert = healthAlerts(state, now, { okxRate, okxReq: okx.req, okxErr: okx.err, profiles: CFG.agent ? PROFILES : {} });
  if (alert) { log(alert.replace(/<[^>]+>/g, '')); await notify(alert, state); }
  if (CFG.dry) log('DRY: durum kaydedilmedi'); else { saveState(CFG.stateFile, state); saveHistory(CFG.historyFile, history); }
}

main().catch((err) => { console.error(err); process.exit(1); });
