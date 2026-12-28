// Sayfa mantığı: araç çubuğu, tarama, sonuç listesi, ayrıntı paneli (grafik + sinyaller), screenshot paneli.
import { runScan, compareByScore, okxProvider, barsFor } from '../scan/scanner.js';
import { checklistOf, CHECKS, pathObstacles, pathOverlay, passesMinCheck } from '../scan/checklist.js?v=12';
import { structureOverlay } from '../detectors/structure.js';
import { makeContext } from '../scan/context.js';
import { runDetectors } from '../scan/registry.js';
import { UP_TF } from '../scan/regime.js';
import { buildPlan } from '../../bot/plan.js';
import { GEVSEK } from '../scan/gevsek.js';
import { scenarioSignal } from '../scan/scenario.js';
import { makeWatch, makeManualWatch, WATCH_TAGS, updateWatch, watchR, isOpen, loadWatch, saveWatch, mergeImport, syncWatchCloud, onWatchCloud, watchEarlyOf, watchEarlyR, watchThree, watchStatusText, watchEventText } from '../watch/watch.js?v=12'; // sürüm: yeni dışa aktarım eklenince artır (eski önbellekle sayfa açılmaz)
import { watchGroups, applyWatchCandles, watchEventLine, dolumMumlari } from '../watch/refresh.js?v=1';
import { mountCloudForm } from '../sync/cloud-ui.js';
import { DETECTORS, GROUPS } from '../scan/registry.js';
import { PRESETS, PRESET_MAP } from '../scan/presets.js';
import { TF_ORDER, TIMEFRAMES, setKaynak } from '../data/okx.js';
import { kaynakSec } from '../sync/server.js';
import { fixtureProvider } from '../data/fixture.js';
import { loadSettings, saveSettings, effectiveDetectors, UI_DEFAULTS } from './settings.js';
import { renderSettingsPanel, EW_UI_DEFAULTS } from './settingsPanel.js';
import { drawRow, destroyChart } from './chart.js';
import { analyzeScreenshot } from './screenshot.js';
import { fmtPrice, fmtTime, esc } from './format.js';
import { shareCardModel, shareCard } from './share-card.js?v=1';
import { fillChance, fillChanceClass } from '../scan/fillchance.js?v=1';

const $ = (s) => document.querySelector(s);
let BORSA = 'OKX';
kaynakSec(setKaynak).then((b) => { BORSA = b; });
const PAGE = 40;
const FIXTURE = new URLSearchParams(location.search).get('fixture') === '1';

const state = {
  settings: loadSettings(),
  scan: null, rows: [], selected: null, busy: false, abort: null, page: 0,
  cache: new Map(), hiddenSignals: new Set(), showAllSignals: false,
  watch: loadWatch(),
};

// ------------------------------------------------------------------ araç çubuğu
function renderToolbar() {
  const s = state.settings;
  $('#tfChips').innerHTML = TF_ORDER.map((tf) => `<button type="button" class="chip" data-tf="${tf}" aria-pressed="${s.timeframes.includes(tf)}">${tf}</button>`).join('');
  $('#universe').value = s.universe;
  $('#manualCoins').value = s.manualCoins;
  $('#manualField').hidden = s.universe !== 'manual';
  $('#preset').innerHTML = [...PRESETS.map((p) => `<option value="${p.id}" title="${esc(p.desc)}">${esc(p.name)}</option>`), '<option value="custom">Özel</option>'].join('');
  $('#preset').value = s.preset;
  $('#dirFilter').value = s.dirFilter;
  $('#minScore').value = s.minScore;
  $('#minCheck').value = String(s.minCheck ?? 0);
  $('#sortBy').value = s.sortBy;
  $('#apiKey').value = s.apiKey || '';
  renderDetectors();
  renderSettings();
}

function renderSettings() {
  renderSettingsPanel($('#settings'), state.settings.ew, (patch) => {
    update({ ew: patch ? { ...state.settings.ew, ...patch } : { ...EW_UI_DEFAULTS } });
    if (!patch) renderSettings();
  });
}

function renderDetectors() {
  const { ids, weights } = effectiveDetectors(state.settings);
  $('#detGrid').innerHTML = DETECTORS.map((d) => `
    <label class="det">
      <input type="checkbox" data-det="${d.id}" ${ids.includes(d.id) ? 'checked' : ''}>
      <div><div class="lbl"><i class="gdot" style="background:${GROUPS[d.group].color}"></i>${esc(d.label)}</div><div class="desc">${esc(d.desc)}</div></div>
      <input class="w" type="number" step="0.1" min="0" max="3" data-w="${d.id}" value="${(weights[d.id] ?? d.weight).toFixed(1)}" aria-label="${esc(d.label)} ağırlığı">
    </label>`).join('');
}

function update(patch) {
  state.settings = { ...state.settings, ...patch };
  saveSettings(state.settings);
}

function customize() {
  // Detektör panelinden elle değişiklik → preset 'custom'
  const ids = [...document.querySelectorAll('[data-det]')].filter((x) => x.checked).map((x) => x.dataset.det);
  const weights = {};
  for (const w of document.querySelectorAll('[data-w]')) weights[w.dataset.w] = +w.value || 0;
  update({ preset: 'custom', detectors: ids, weights });
  $('#preset').value = 'custom';
}

function bindToolbar() {
  $('#tfChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tf]'); if (!b) return;
    const tfs = new Set(state.settings.timeframes);
    if (tfs.has(b.dataset.tf)) { if (tfs.size > 1) tfs.delete(b.dataset.tf); } else tfs.add(b.dataset.tf);
    update({ timeframes: TF_ORDER.filter((t) => tfs.has(t)) });
    renderToolbar();
  });
  $('#universe').addEventListener('change', (e) => { update({ universe: e.target.value }); $('#manualField').hidden = e.target.value !== 'manual'; });
  $('#manualCoins').addEventListener('change', (e) => update({ manualCoins: e.target.value }));
  $('#preset').addEventListener('change', (e) => { update({ preset: e.target.value, detectors: null, weights: {} }); if (e.target.value !== 'custom') { const p = PRESET_MAP[e.target.value]; if (p) { update({ minScore: p.minScore }); $('#minScore').value = p.minScore; } } renderDetectors(); });
  $('#detGrid').addEventListener('change', customize);
  $('#dirFilter').addEventListener('change', (e) => { update({ dirFilter: e.target.value }); renderRows(); });
  $('#minScore').addEventListener('change', (e) => { update({ minScore: +e.target.value || 0 }); renderRows(); });
  $('#minCheck').addEventListener('change', (e) => { update({ minCheck: +e.target.value || 0 }); state.page = 0; renderRows(); if (state.settings.minCheck > 0) computeChecklists(); });
  $('#sortBy').addEventListener('change', (e) => { update({ sortBy: e.target.value }); renderRows(); });
  $('#search').addEventListener('input', () => { state.page = 0; renderRows(); });
  $('#scanBtn').addEventListener('click', scan);
  $('#cancelBtn').addEventListener('click', () => state.abort?.abort());
  $('#prevPage').addEventListener('click', () => { state.page = Math.max(0, state.page - 1); renderRows(); });
  $('#nextPage').addEventListener('click', () => { state.page++; renderRows(); });
  $('#apiKey').addEventListener('change', (e) => update({ apiKey: e.target.value.trim() }));
}

// ------------------------------------------------------------------ tarama
function banner(msg, kind = '') {
  const el = $('#banner');
  el.hidden = !msg; el.className = `banner ${kind}`; el.textContent = msg || '';
}

async function scan() {
  if (state.busy) return;
  const s = state.settings;
  const { ids, weights, detectorOpts } = effectiveDetectors(s);
  const manual = s.universe === 'manual' ? s.manualCoins.split(/[\s,;]+/).filter(Boolean) : null;
  if (s.universe === 'manual' && !manual?.length) { banner('Elle liste boş: en az bir sembol yaz (örn. BTC, ETH).', 'err'); return; }
  state.busy = true; state.abort = new AbortController(); state.rows = []; state.selected = null;
  $('#scanBtn').disabled = true; $('#cancelBtn').hidden = false; $('#progress').hidden = false;
  banner('');
  $('#rows').innerHTML = '<p class="empty">Taranıyor…</p>';
  const t0 = Date.now();
  let retries = 0;
  try {
    const res = await runScan(
      { timeframes: s.timeframes, topN: s.universe === 'manual' ? 0 : +s.universe, manualCoins: manual, detectors: ids, weights, detectorOpts },
      {
        signal: state.abort.signal, cache: state.cache,
        provider: FIXTURE ? fixtureProvider : undefined,
        onProgress: ({ done, total, symbol, tf }) => {
          $('#progressBar').style.width = `${total ? (100 * done) / total : 0}%`;
          $('#progressText').textContent = `${done}/${total}${symbol ? ` · ${symbol} ${tf}` : ''}`;
        },
        onRetry: () => { retries++; },
        onResult: (row) => { state.rows.push(row); if (state.rows.length % 10 === 0) renderRows(); },
      },
    );
    state.scan = res; state.rows = res.rows;
    const errs = res.rows.filter((r) => r.error);
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    $('#summary').innerHTML = [
      `<span class="pill">Taranan <b>${res.coins.length}</b> sembol × <b>${res.tfs.length}</b> TF</span>`,
      `<span class="pill">Süre <b>${secs} sn</b></span>`,
      `<span class="pill">Sinyal <b>${res.rows.reduce((n, r) => n + r.signals.length, 0)}</b></span>`,
      `<span class="pill">MTF uyumu <b>${new Set(res.rows.filter((r) => r.mtf?.tfs?.length > 1).map((r) => r.coin)).size}</b> sembol</span>`,
      errs.length ? `<span class="pill" style="color:var(--warning)">Hata <b>${errs.length}</b> (${esc(errs[0].error)})</span>` : '',
      retries ? `<span class="pill">Yeniden deneme <b>${retries}</b></span>` : '',
      `<span class="pill">${fmtTime(res.at)}</span>`,
      FIXTURE ? '<span class="pill" style="color:var(--warning)">FIXTURE verisi</span>' : '',
    ].join('');
    if (res.errors.length) console.warn('Detektör hataları', res.errors);
    if (errs.length === res.rows.length && res.rows.length) banner(`Hiç veri alınamadı: ${errs[0].error}. ${BORSA}'e erişim (CORS / bölge / internet) olmayabilir.`, 'err');
  } catch (err) {
    if (err.name === 'AbortError') banner('Tarama iptal edildi; alınan sonuçlar listelendi.');
    else { banner(`Tarama hatası: ${err.message}`, 'err'); console.error(err); }
  } finally {
    state.busy = false; state.abort = null;
    $('#scanBtn').disabled = false; $('#cancelBtn').hidden = true; $('#progress').hidden = true;
    refreshWatch();
    state.page = 0;
    renderRows();
    computeChecklists(); // arka planda; await edilmez
  }
}

// ------------------------------------------------------------------ toplu check list (rozet + süzgeç)
const checkCache = new WeakMap(); // satır nesnesi -> { n, of, known } | { error: true }
let checkRun = false;
function cacheChecklist(r, cl) { checkCache.set(r, !cl || cl.error ? { error: true } : { n: cl.n, of: cl.of, known: cl.known }); }

async function computeChecklists() {
  if (checkRun) return;
  const rowsRef = state.rows;
  const todo = rowsRef.filter((r) => !r.error && r.best && !checkCache.has(r));
  if (!todo.length) return;
  checkRun = true;
  let next = 0, sinceDraw = 0;
  const worker = async () => {
    while (next < todo.length && state.rows === rowsRef) {
      const r = todo[next++];
      let cl;
      try { cl = await checklistFor(r); } catch { cl = { error: true }; }
      if (state.rows !== rowsRef) return; // yeni tarama başladı
      cacheChecklist(r, cl);
      if (++sinceDraw >= 10) { sinceDraw = 0; renderRows(); }
    }
  };
  try { await Promise.all([worker(), worker(), worker(), worker()]); } finally { checkRun = false; }
  if (state.rows === rowsRef) renderRows();
  else computeChecklists(); // satırlar değiştiyse yeni kümeyi hesapla
}

/** Süzgeç açıkken hesabı bitmemiş satır sayısı: [k, N]. */
function checkProgress() {
  const all = state.rows.filter((r) => !r.error && r.best);
  return [all.filter((r) => checkCache.has(r)).length, all.length];
}

// ------------------------------------------------------------------ sonuç listesi
function filteredRows() {
  const s = state.settings;
  const q = $('#search').value.trim().toLowerCase();
  let rows = state.rows.filter((r) => !r.error && r.best);
  if (s.minCheck > 0) rows = rows.filter((r) => passesMinCheck(checkCache.get(r), s.minCheck));
  rows = rows.filter((r) => r.score >= s.minScore); // kartta görünen küme puanı (MTF puanı süzmeyi aşmaz)
  if (s.dirFilter !== 'all') rows = rows.filter((r) => r.direction === s.dirFilter);
  if (q) rows = rows.filter((r) => r.coin.toLowerCase().includes(q) || r.best.signals.some((x) => x.name.toLowerCase().includes(q)));
  const cmp = {
    score: compareByScore,
    mtf: (a, b) => ((b.mtf?.direction === b.direction ? b.mtf.score : 0) - (a.mtf?.direction === a.direction ? a.mtf.score : 0)) || compareByScore(a, b),
    signals: (a, b) => (b.best.signals.length - a.best.signals.length) || compareByScore(a, b),
    symbol: (a, b) => a.coin.localeCompare(b.coin) || TIMEFRAMES[a.tf].rank - TIMEFRAMES[b.tf].rank,
  }[s.sortBy] || compareByScore;
  return [...rows].sort(cmp);
}

const scoreClass = (x) => (x >= 60 ? 'hi' : x >= 40 ? 'mid' : 'lo');
const rowKey = (r) => `${r.coin}|${r.tf}`;

function badge(sig) {
  const g = GROUPS[sig.group] || GROUPS.indicator;
  return `<span class="badge ${sig.status === 'forming' || sig.status === 'mitigated' ? 'dim' : ''}" title="${esc(sig.note || '')}"><i style="background:${g.color}"></i>${esc(sig.name)}${sig.meta?.wave ? ` · ${esc(sig.meta.wave.text)}` : ''}</span>`; // fib kesişimi iç sayımı (bilgi)
}

function ckBadge(r) {
  const c = checkCache.get(r);
  return c && !c.error ? `<span class="badge" title="Check list: 8 maddeden kaç ✓">✓ ${c.n}/${c.of}</span>` : '';
}

/** "Dolma şansı" rozeti: fiyat TP1'den önce girişe dokunur mu (yönsüz piyasa varsayımı). Fiyat bölgedeyse gösterilmez. */
function fcBadge(r, pl) {
  if (!pl || pl.inZone) return '';
  const p = fillChance(pl.d, r.price, pl.entry, pl.tp1);
  if (p == null || p >= 1) return '';
  return `<span class="mtf fc fc-${fillChanceClass(p)}" title="Dolma şansı: fiyatın TP1'den önce girişe gelme olasılığı (TP1'e uzaklık ÷ toplam uzaklık; yönsüz piyasa varsayımı, trend TP1 yönündeyse daha düşük). %30'un altı: takip kaydında bugüne dek hiç dolmadı. Kural değil, bilgi.">Dolma ~%${Math.round(p * 100)}</span>`;
}

function renderRows() {
  const rows = filteredRows();
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  state.page = Math.min(state.page, pages - 1);
  const slice = rows.slice(state.page * PAGE, (state.page + 1) * PAGE);
  const mc = state.settings.minCheck, [ckDone, ckAll] = checkProgress(), ckBusy = mc > 0 && ckDone < ckAll;
  $('#listTitle').textContent = `Sonuçlar (${total})${ckBusy ? ` · Check list hesaplanıyor… ${ckDone}/${ckAll}` : ''}`;
  if (!state.rows.length) { $('#rows').innerHTML = `<p class="empty">${state.busy ? 'Taranıyor…' : 'Henüz tarama yok.'}</p>`; $('#pager').hidden = true; return; }
  if (!total) { $('#rows').innerHTML = `<p class="empty">${ckBusy ? `Check list hesaplanıyor… ${ckDone}/${ckAll}` : mc > 0 ? `Check list ≥ ${mc} ✓ olan sonuç yok.` : 'Filtreye uyan sonuç yok. Min puanı düşür ya da yön filtresini kaldır.'}</p>`; $('#pager').hidden = true; return; }
  $('#rows').innerHTML = slice.map((r) => {
    const b = r.best, pl = planOf(r);
    const mtf = r.mtf && r.mtf.direction === r.direction && r.mtf.tfs.length > 1 ? `<span class="mtf" title="Aynı yön: ${r.mtf.tfs.join(', ')}${r.mtf.conflicting.length ? ` · çelişen: ${r.mtf.conflicting.join(', ')}` : ''}">MTF ${r.mtf.tfs.join('+')} · ${r.mtf.score}</span>` : '';
    const inv = b.signals.map((x) => x.invalidation).filter(Number.isFinite);
    const tgt = b.signals.map((x) => x.target).filter(Number.isFinite);
    const invP = inv.length ? (r.direction === 'long' ? Math.min(...inv) : Math.max(...inv)) : null;
    const tgtP = tgt.length ? (r.direction === 'long' ? Math.min(...tgt.filter((t) => t > r.price)) : Math.max(...tgt.filter((t) => t < r.price))) : null;
    const rs = r.trend?.rsBtc != null ? `<span class="mtf rs ${r.trend.rsSide > 0 ? 'rs-up' : 'rs-down'}" title="BTC'ye göre göreli güç: coin/BTC oranının son 20 bardaki değişimi; ${r.trend.rsSide > 0 ? 'oran EMA50 üstünde (güçlü)' : 'oran EMA50 altında (zayıf)'}">vs BTC ${r.trend.rsBtc > 0 ? '+' : ''}${r.trend.rsBtc}%</span>` : '';
    return `<article class="row ${state.selected === rowKey(r) ? 'sel' : ''}" data-key="${rowKey(r)}" tabindex="0">
      <div class="row-top"><span class="row-sym">${esc(r.coin)}</span><span class="row-tf">${r.tf}</span><span class="dir ${r.direction}">${r.direction.toUpperCase()}</span>${mtf}${rs}${ckBadge(r)}${fcBadge(r, pl)}<span class="score ${scoreClass(r.score)}">${r.score}</span>${shareBtn(`data-share="${esc(rowKey(r))}"`)}</div>
      <div class="badges">${b.signals.slice(0, 8).map(badge).join('')}${b.signals.length > 8 ? `<span class="badge dim">+${b.signals.length - 8}</span>` : ''}</div>
      <div class="row-grid">
        <div><span>Fiyat</span> <b>${fmtPrice(r.price)}</b></div>
        <div><span>Bölge</span> <b>${fmtPrice(b.zone[0], r.price)} – ${fmtPrice(b.zone[1], r.price)}</b></div>
        <div><span>Geçersiz</span> <b>${invP != null && Number.isFinite(invP) ? fmtPrice(invP, r.price) : '–'}</b></div>
        <div><span>Hedef</span> <b>${tgtP != null && Number.isFinite(tgtP) ? fmtPrice(tgtP, r.price) : '–'}</b></div>
        ${pl ? `<div title="Takibe alınca dondurulacak plan"><span>Giriş</span> <b>${fmtPrice(pl.entry, r.price)}</b></div>
        <div><span>Stop</span> <b>${fmtPrice(pl.stop, r.price)}</b></div>
        ${earlyCell(pl, r.price, true)}<div><span>TP1</span> <b>${fmtPrice(pl.tp1, r.price)}</b> <small>${pl.rr1}R</small></div>
        <div><span>TP2</span> <b>${fmtPrice(pl.tp2, r.price)}</b> <small>${pl.rr}R</small></div>` : ''}
      </div>
    </article>`;
  }).join('');
  $('#pager').hidden = pages <= 1;
  $('#pageInfo').textContent = `${state.page + 1} / ${pages}`;
  $('#prevPage').disabled = state.page === 0; $('#nextPage').disabled = state.page >= pages - 1;
}

function bindRows() {
  const pick = (el) => { const r = state.rows.find((x) => rowKey(x) === el.dataset.key); if (r) select(r); };
  $('#rows').addEventListener('click', (e) => {
    const sh = e.target.closest('[data-share]'); // Paylaş: satırı seçmez (yayılım burada kesilir)
    if (sh) { e.stopPropagation(); const r = state.rows.find((x) => rowKey(x) === sh.dataset.share); if (r) shareRow(r); return; }
    const el = e.target.closest('.row'); if (el) pick(el);
  });
  $('#rows').addEventListener('keydown', (e) => { if (e.target.closest('button')) return; /* düğme kendi Enter/Boşluk tıklamasını alır */ if (e.key === 'Enter' || e.key === ' ') { const el = e.target.closest('.row'); if (el) { e.preventDefault(); pick(el); } } });
}

// ------------------------------------------------------------------ resim olarak paylaş (src/ui/share-card.js)
const shareBtn = (attrs, cls = 'small') => `<button type="button" class="btn ${cls} share-btn" ${attrs} aria-label="Resim olarak paylaş" title="Sinyal kartını resim olarak paylaş (WhatsApp, Telegram…; yoksa panoya / indir)">⤴ Paylaş</button>`;
/** Tarama satırı → kart → paylaş. Tıklama işleyicisinden senkron çağrılır (iOS kullanıcı hareketi). */
function shareRow(r) {
  const pl = planOf(r);
  let reason = '';
  if (!pl) { try { reason = buildPlan(r, GEVSEK).reason || ''; } catch { /* */ } }
  const c = checkCache.get(r);
  shareCard(shareCardModel(r, pl, { checklist: c && !c.error ? c : null, now: state.scan?.at ?? Date.now(), noPlanReason: reason }), banner);
}
/** ★ takip kaydı → kart (dondurulmuş seviyeler; mumlar önbellekte varsa grafik). Not / etiket yazılmaz. */
function shareWatch(w) {
  const data = state.cache.get(`${w.instId}|${w.tf}`);
  const row = { coin: w.coin, tf: w.tf, direction: w.direction, score: w.score, price: Number.isFinite(w.lastPrice) ? w.lastPrice : null, candles: data?.candles || [], live: data?.live || null, signalNames: w.signals || [] };
  shareCard(shareCardModel(row, w, { checklist: w.checklist || null, now: w.updatedAt || Date.now(), computeEarly: false }), banner);
}

// ------------------------------------------------------------------ ayrıntı
function select(r) {
  state.selected = rowKey(r); state.hiddenSignals = new Set();
  for (const el of document.querySelectorAll('.row')) el.classList.toggle('sel', el.dataset.key === state.selected);
  renderDetail(r);
  if (window.innerWidth < 1100) $('#detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Erken hedef (takip listesinin 3 kademeli çıkışı, watch.js WATCH_EARLY) → { price, R, pay, text } ya da null.
 * compute: taramadaki plan için kuraldan hesapla (takibe alınca dondurulacak olan); takip kaydında yalnız kayıttaki alan
 * (eski kayıtlar erken hedefsiz kalır).
 */
function earlyOf(p, compute = false) {
  const e = p.early != null ? p : compute ? watchEarlyOf(p) : {}; if (e.early == null) return null;
  const R = watchEarlyR({ ...p, ...e }), three = watchThree({ ...p, ...e });
  const pay = `%${Math.round(e.earlyPortion * 100)}${three ? ` · TP1 %${Math.round(e.midPortion * 100)}` : ''}`;
  return { price: e.early, R, pay, text: `erken ${fmtPrice(e.early)} (${R.toFixed(2)}R) %${Math.round(e.earlyPortion * 100)} kapat + stop girişe${three ? `, TP1'de %${Math.round(e.midPortion * 100)} + stop erken hedefe` : ''}, kalan TP2` };
}
const earlyCell = (p, ref, compute = false) => { const e = earlyOf(p, compute); return e ? `<div title="Erken hedef: ${esc(e.text)}"><span>Erken</span> <b>${fmtPrice(e.price, ref)}</b> <small>${e.R.toFixed(2)}R · ${e.pay}</small></div>` : ''; };

/** Satırın planı (takibe alınca dondurulacak olanla aynı: makeWatch'taki gevşek buildPlan); satır başına bir kez hesaplanır. */
const planCache = new WeakMap();
function planOf(r) {
  if (!planCache.has(r)) { let p = null; try { const x = buildPlan(r, GEVSEK); p = x.ok ? x : null; } catch { /* plan kurulamadı */ } planCache.set(r, p); }
  return planCache.get(r);
}

function renderDetail(r) {
  const b = r.best;
  const shown = (state.showAllSignals ? r.signals : b.signals).filter((s) => !state.hiddenSignals.has(s.id));
  const others = r.clusters.slice(1).filter((c) => c.score >= state.settings.minScore).sort((a, b) => b.score - a.score).slice(0, 3);
  const tv = `https://www.tradingview.com/chart/?symbol=${BORSA.toUpperCase()}:${encodeURIComponent(r.coin + 'USDT.P')}`;
  const stats = [
    ['Fiyat', fmtPrice(r.price)], ['ATR', fmtPrice(r.atr, r.price)], ['Küme puanı', `${r.score}`],
    ['MTF', r.mtf ? `${r.mtf.direction === r.direction ? r.mtf.tfs.join('+') : 'çelişkili'} · ${r.mtf.score}` : '–'],
    ['vs BTC (20 bar)', r.trend?.rsBtc != null ? `${r.trend.rsBtc > 0 ? '+' : ''}${r.trend.rsBtc}% · ${r.trend.rsSide > 0 ? 'güçlü' : 'zayıf'}` : '–'],
    ...(planOf(r) ? ((pl) => [['Giriş', fmtPrice(pl.entry, r.price)], ['Stop', fmtPrice(pl.stop, r.price)], ...((eo) => (eo ? [['Erken', `${fmtPrice(eo.price, r.price)} · ${eo.R.toFixed(2)}R · ${eo.pay}`]] : []))(earlyOf(pl, true)), ['TP1', `${fmtPrice(pl.tp1, r.price)} · ${pl.rr1}R`], ['TP2', `${fmtPrice(pl.tp2, r.price)} · ${pl.rr}R`]])(planOf(r)) : []),
  ];
  $('#detail').innerHTML = `
    <div class="detail-head"><h3>${esc(r.coin)} <small class="row-tf">${r.tf}</small></h3><span class="dir ${r.direction}">${r.direction.toUpperCase()}</span>
      <button type="button" class="btn" id="watchBtn" title="Giriş / stop / hedefleri dondur ve sonraki mumlarla izle">${state.watch.some((w) => w.coin === r.coin && w.tf === r.tf && w.direction === r.direction && isOpen(w)) ? '★ Takipte' : '☆ Takibe al'}</button>
      <a class="btn" href="${tv}" target="_blank" rel="noopener">TradingView ↗</a>
      ${shareBtn('id="shareBtn"', '')}
      <label class="chip small" style="margin-left:auto"><input type="checkbox" id="showAll" ${state.showAllSignals ? 'checked' : ''}> tüm sinyaller</label>
      <label class="chip small" title="Son 8 swing (HH/HL/LH/LL) ve son 4 yapı kırılımı (BOS/CHoCH)"><input type="checkbox" id="showStruct" ${state.settings.showStructure ? 'checked' : ''}> Yapı HH/HL · BOS</label>
      <label class="chip small" title="Plana göre ana (yeşil) ve alternatif (kırmızı) yol; tahmin değil"><input type="checkbox" id="showScen" ${state.settings.showScenario !== false ? 'checked' : ''}> Senaryo okları</label>
      <label class="chip small" title="Giriş→TP2 yolundaki ters FVG / OB (turuncu kutu; açık turuncu = TP1 sonrası) ve alınmamış likidite (camgöbeği kesikli çizgi)"><input type="checkbox" id="showPath" ${state.settings.showPath !== false ? 'checked' : ''}> Yol engelleri</label></div>
    <div class="chart" id="chart"></div>
    <div class="legend">${[...new Set(shown.map((s) => s.group))].map((g) => `<span><i style="background:${GROUPS[g].color}"></i>${esc(GROUPS[g].label)}</span>`).join('')}</div>
    <div class="stat-strip">${stats.map(([k, v]) => `<div class="stat"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join('')}</div>
    <div id="checklist" class="checklist"><p class="note">Check list hesaplanıyor…</p></div>
    <h2>${state.showAllSignals ? `Tüm sinyaller (${r.signals.length})` : `En iyi küme (${b.signals.length} sinyal, bölge ${fmtPrice(b.zone[0], r.price)} – ${fmtPrice(b.zone[1], r.price)})`}</h2>
    <div class="sig-list">${(state.showAllSignals ? r.signals : b.signals).map((s) => sigCard(s, r)).join('')}</div>
    ${others.length ? `<h2 style="margin-top:12px">Diğer kümeler</h2><div class="sig-list">${others.map((c) => `<div class="sig"><div class="sig-head"><span class="dir ${c.direction}">${c.direction.toUpperCase()}</span><span class="sig-name">Puan ${c.score}</span><span class="sig-str">${fmtPrice(c.zone[0], r.price)} – ${fmtPrice(c.zone[1], r.price)}</span></div><div class="sig-note">${c.signals.map((s) => esc(s.name)).join(' · ')}</div></div>`).join('')}</div>` : ''}
  `;
  drawRow($('#chart'), r.candles, r.live, withStruct(shown, r), r.price);
  $('#showStruct').addEventListener('change', (e) => { update({ showStructure: e.target.checked }); renderDetail(r); });
  $('#showScen').addEventListener('change', (e) => { update({ showScenario: e.target.checked }); renderDetail(r); });
  $('#showPath').addEventListener('change', (e) => { update({ showPath: e.target.checked }); renderDetail(r); });
  $('#showAll').addEventListener('change', (e) => { state.showAllSignals = e.target.checked; renderDetail(r); });
  $('#watchBtn').addEventListener('click', () => addWatch(r));
  $('#shareBtn').addEventListener('click', () => shareRow(r));
  checklistFor(r).then((cl) => { cacheChecklist(r, cl); if (state.selected === rowKey(r)) renderChecklist(cl); });
  $('#detail').querySelectorAll('[data-sig]').forEach((cb) => cb.addEventListener('change', (e) => {
    if (e.target.checked) state.hiddenSignals.delete(e.target.dataset.sig); else state.hiddenSignals.add(e.target.dataset.sig);
    const show = (state.showAllSignals ? r.signals : b.signals).filter((s) => !state.hiddenSignals.has(s.id));
    drawRow($('#chart'), r.candles, r.live, withStruct(show, r), r.price);
    e.target.closest('.sig').classList.toggle('off', !e.target.checked);
  }));
}

/** "Yapı" açıksa çizilecek sinyallere HH/HL · BOS katmanı eklenir. */
function withStruct(sigs, r) {
  let out = sigs;
  if (state.settings.showStructure && r.candles?.length) { try { out = [...out, structureOverlay(makeContext({ candles: r.candles, live: r.live, tf: r.tf, symbol: r.coin, opts: {} }))]; } catch { /* yapı çizilemedi */ } }
  // Senaryo okları: botun planı (gevşek eşikle) → ana (yeşil) / alternatif (kırmızı) yol
  if (state.settings.showScenario !== false && r.best && r.candles?.length) {
    try { const plan = buildPlan(r, GEVSEK); if (plan.ok) out = [...out, scenarioSignal(plan, r.candles.length - (r.live ? 0 : 1), r.price)]; } catch { /* plan yok */ }
  }
  // Yol engelleri: giriş→TP2 şeridindeki ters FVG / OB (kutu) ve alınmamış likidite (kesikli çizgi); check list madde 8 ile aynı hesap
  if (state.settings.showPath !== false && r.best && r.candles?.length) {
    try {
      const plan = buildPlan(r, GEVSEK);
      if (plan.ok) {
        const smc = runDetectors(makeContext({ candles: r.candles, live: r.live, tf: r.tf, symbol: r.coin, opts: {} }), ['fvg', 'orderblock', 'liquidity']);
        const po = pathObstacles(plan, smc);
        if (po.items.length) out = [...out, pathOverlay(po, r.candles.length - (r.live ? 0 : 1))];
      }
    } catch { /* engel çizilemedi */ }
  }
  return out;
}

function sigCard(s, r) {
  const g = GROUPS[s.group] || GROUPS.indicator;
  const lv = [
    s.zone ? `bölge ${fmtPrice(s.zone[0], r.price)}–${fmtPrice(s.zone[1], r.price)}` : '',
    Number.isFinite(s.entry) ? `giriş ${fmtPrice(s.entry, r.price)}` : '',
    Number.isFinite(s.stop) ? `stop ${fmtPrice(s.stop, r.price)}` : '',
    Number.isFinite(s.invalidation) ? `geçersiz ${fmtPrice(s.invalidation, r.price)}` : '',
    Number.isFinite(s.target) ? `hedef ${fmtPrice(s.target, r.price)}` : '',
    s.index != null && r.candles[s.index] ? fmtTime(r.candles[s.index].time) : '',
  ].filter(Boolean).join(' · ');
  const st = { active: 'aktif', forming: 'oluşuyor', triggered: 'tetiklendi', mitigated: 'dokunulmuş', done: 'eski', invalid: 'geçersiz' }[s.status] || s.status;
  return `<div class="sig ${state.hiddenSignals.has(s.id) ? 'off' : ''}">
    <div class="sig-head"><label><input type="checkbox" data-sig="${esc(s.id)}" ${state.hiddenSignals.has(s.id) ? '' : 'checked'}> <i class="gdot" style="background:${g.color}"></i><span class="sig-name">${esc(s.name)}</span>${s.meta?.wave ? ` <span class="badge dim" title="İç dalga sayımı (yalnız bilgi; ölçüm ön kayıtlı, sonuç bekleniyor)">${esc(s.meta.wave.text)}</span>` : ''}</label>
      <span class="dir ${s.direction}">${s.direction === 'neutral' ? 'NÖTR' : s.direction.toUpperCase()}</span><span class="badge dim">${st}</span><span class="sig-str">güç ${(s.strength * 100).toFixed(0)}</span></div>
    ${s.note ? `<div class="sig-note">${esc(s.note)}</div>` : ''}
    ${lv ? `<div class="sig-lv">${esc(lv)}</div>` : ''}
  </div>`;
}

// ------------------------------------------------------------------ screenshot
function bindScreenshot() {
  const drop = $('#drop'), file = $('#file'), out = $('#ssOut'), btn = $('#ssBtn');
  let blob = null, abort = null;
  const setImage = (b) => {
    if (!b || !b.type.startsWith('image/')) return;
    blob = b;
    const url = URL.createObjectURL(b);
    drop.innerHTML = `<img src="${url}" alt="Yüklenen grafik"><span>Başka görsel için tıkla / yapıştır</span>`;
    btn.disabled = false;
  };
  drop.addEventListener('click', () => file.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
  file.addEventListener('change', () => setImage(file.files[0]));
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); setImage(e.dataTransfer.files[0]); });
  document.addEventListener('paste', (e) => {
    const it = [...(e.clipboardData?.items || [])].find((x) => x.type.startsWith('image/'));
    if (it) { setImage(it.getAsFile()); $('#screenshot').scrollIntoView({ behavior: 'smooth' }); }
  });
  btn.addEventListener('click', async () => {
    if (abort) { abort.abort(); return; }
    const apiKey = $('#apiKey').value.trim();
    update({ apiKey });
    if (!apiKey) { out.hidden = false; out.textContent = 'API anahtarı gerekli. Anahtar yoksa görseli Claude sohbetine yapıştırabilirsin.'; return; }
    if (!blob) return;
    abort = new AbortController(); btn.textContent = 'Durdur'; out.hidden = false; out.textContent = 'Yorumlanıyor…';
    try {
      await analyzeScreenshot({ apiKey, blob, focus: $('#ssFocus').value, question: $('#ssQuestion').value.trim(), signal: abort.signal, onText: (t) => { out.textContent = t; } });
    } catch (err) {
      out.textContent = err.name === 'AbortError' ? `${out.textContent}\n\n[Durduruldu]` : `Hata: ${err.message}`;
    } finally { abort = null; btn.textContent = 'Yorumla'; }
  });
}

// ------------------------------------------------------------------ check list
/** Mumlar (tarama önbelleği tazeyse ondan, değilse indir). */
async function candlesOf(instId, tf, count) {
  const key = `${instId}|${tf}`, now = Date.now();
  let data = state.cache.get(key);
  if (!data || now - data.at > TIMEFRAMES[tf].ms / 4) {
    const provider = FIXTURE ? fixtureProvider : okxProvider;
    const r = await provider.candles(instId, tf, count || barsFor(tf)); data = { candles: r.candles, live: r.live, at: now }; state.cache.set(key, data);
  }
  return data;
}

/** Satırın check list'i: plan (botun buildPlan'ı, gevşek), BTC 1D, coin'in üst TF'si, FVG/OB/likidite (preset'ten bağımsız). */
async function checklistFor(r) {
  const plan = buildPlan(r, GEVSEK);
  if (!plan.ok) return { error: plan.reason };
  const safe = (p) => p.catch(() => null);
  const up = UP_TF[r.tf];
  const [btc, upData] = await Promise.all([safe(candlesOf('BTC-USDT-SWAP', '1D', 120)), up ? safe(candlesOf(r.instId, up, up === '1D' ? 120 : barsFor(up))) : null]);
  const ctx = makeContext({ candles: r.candles, live: r.live, tf: r.tf, symbol: r.coin, opts: {} });
  let smc = [];
  try { smc = runDetectors(ctx, ['fvg', 'orderblock', 'liquidity']); } catch { smc = []; }
  return checklistOf({ plan, candles: r.live ? [...r.candles, r.live] : r.candles, btcDaily: btc?.candles || null, upCandles: upData?.candles || null, smc, coin: r.coin });
}

function renderChecklist(cl) {
  const el = $('#checklist'); if (!el) return;
  if (cl.error) { el.innerHTML = `<p class="note">Check list yok: ${esc(cl.error)}</p>`; return; }
  el.innerHTML = `<h2>Check list <b>${cl.n}/${cl.of}</b>${cl.known < cl.of ? ` <small>(${cl.of - cl.known} madde verisiz)</small>` : ''}</h2>
    <p class="note">Ölçüm (12 ay, 1H/4H): madde sayısı ve ağırlıklı puan doğrulamada ayırt etmedi. Etiket = maddenin kendi ölçümü (sağlam / zayıf + / tutarsız / olumsuz / etkisiz); ayrıntı için maddeye uzun bas.</p>
    <ul class="cl">${cl.items.map((x) => `<li class="${x.ok === true ? 'ok' : x.ok === false ? 'no' : 'na'}" title="${esc(x.hint)}"><span class="mk">${x.ok === true ? '✓' : x.ok === false ? '✗' : '?'}</span><span class="lb">${esc(x.label)} <small class="ev ${x.ev === 'sağlam' ? 'm' : x.ev === 'zayıf +' ? 'w' : x.ev === 'olumsuz' ? 'n' : ''}">${esc(x.ev)}</small><br><small>${esc(x.detail || '')}</small>${x.obstacles?.items?.length ? obstacleList(x.obstacles) : ''}</span></li>`).join('')}</ul>`;
}

/** Madde 8 altında yol listesi: engel (✗ kararına giren TP1 öncesi koyu) ve likidite (olası dönüş noktası, karara girmez). */
function obstacleList(po) {
  const r = (v) => `${v.toFixed(1).replace('.', ',')}R`;
  return `<ul class="path-obs">${po.items.map((x) => `<li class="${x.kind === 'engel' ? (x.beforeTp1 ? 'eng' : 'eng2') : 'liq'}"><b>${r(x.r)}</b> ${esc(x.name)} <small>${x.kind === 'engel' ? 'engel' : 'likidite · olası dönüş'} · ${fmtPrice(x.zone[0])}–${fmtPrice(x.zone[1])}${x.beforeTp1 ? '' : ' · TP1 sonrası'}</small></li>`).join('')}</ul>${po.warnings.length ? `<small class="path-warn">⚠ ${po.warnings.map(esc).join(' · ')}</small>` : ''}`;
}

// ------------------------------------------------------------------ ★ takip listesi
async function addWatch(r) {
  const w = makeWatch(r);
  if (w.error) { banner(`Takibe alınamadı: ${w.error}`, 'err'); return; }
  try { const cl = await checklistFor(r); if (!cl.error) w.checklist = { n: cl.n, of: cl.of, items: cl.items.map((x) => ({ id: x.id, ok: x.ok })) }; } catch { /* check list'siz */ }
  state.watch = saveWatch([w, ...state.watch]); $('#watchPanel').open = true;
  const eo = earlyOf(w);
  banner(`★ ${r.coin} ${r.tf} ${r.direction.toUpperCase()} takipte: giriş ${fmtPrice(w.entry)}, stop ${fmtPrice(w.stop)}, ${eo ? `${eo.text}; ` : ''}TP1 ${fmtPrice(w.tp1)}, TP2 ${fmtPrice(w.tp2)}.`);
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch { /* yok */ }
  renderWatch(); renderDetail(r);
}

function notifyWatch(msg) {
  banner(msg);
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Takip listesi', { body: msg }); } catch { /* yok */ }
}

/** Açık kayıtları güncel mumlarla günceller (tarama önbelleği tazeyse ondan, değilse indirir). */
async function refreshWatch() {
  const open = state.watch.filter(isOpen);
  if (!open.length) { renderWatch(); return; }
  const provider = FIXTURE ? fixtureProvider : okxProvider;
  const now = Date.now(), msgs = [];
  // Grup / mum sayısı ve güncelleme src/watch/refresh.js'te (takip bildirimi botu bot/watch/ de aynısını kullanır)
  for (const { key, instId, tf, since, need } of watchGroups(open, now)) {
    let data = state.cache.get(key);
    if (!data || now - data.at > TIMEFRAMES[tf].ms / 4 || (data.candles[0]?.time ?? Infinity) > since) {
      try { const r = await provider.candles(instId, tf, need); data = { candles: r.candles, live: r.live, at: now }; state.cache.set(key, data); } catch { continue; }
    }
    const cs = data.live ? [...data.candles, data.live] : data.candles;
    const alt = await dolumMumlari(state.watch, key, cs, now, altGetir);
    const prev = new Map(state.watch.map((w) => [w.id, w]));
    const res = applyWatchCandles(state.watch, key, cs, now, alt);
    state.watch = res.list;
    for (const { id, ev, item } of res.events) msgs.push(watchEventLine(prev.get(id), ev, item));
  }
  state.watch = saveWatch(state.watch);
  if (msgs.length) notifyWatch(`★ ${msgs.join(' · ')}`);
  renderWatch();
  const sel = state.selected?.startsWith('watch|') && state.watch.find((x) => `watch|${x.id}` === state.selected);
  if (sel) renderWatchDetail(sel);
}

function renderWatch() {
  const list = state.watch;
  $('#watchTitle').textContent = `★ Takip listem (${list.filter(isOpen).length} açık / ${list.length})`;
  if (!list.length) { $('#watchList').innerHTML = '<p class="empty">Henüz takip yok. Bir satır seçip ayrıntıda "☆ Takibe al"a bas.</p>'; return; }
  $('#watchList').innerHTML = list.map((w) => {
    const R = watchR(w);
    const st = watchStatusText(w);
    return `<article class="watch ${isOpen(w) ? '' : 'closed'}${state.selected === `watch|${w.id}` ? ' sel' : ''}" data-id="${esc(w.id)}" role="button" tabindex="0" title="Ayrıntı ve grafik için dokun">
      <div class="row-top"><span class="row-sym">${esc(w.coin)}</span><span class="row-tf">${w.tf}</span><span class="dir ${w.direction}">${w.direction.toUpperCase()}</span>
        <span class="badge">${esc(st)}</span>${w.label ? `<span class="badge tag">${esc(w.label)}</span>` : ''}${w.checklist ? `<span class="badge" title="Takibe alındığı andaki check list">✓ ${w.checklist.n}/${w.checklist.of}</span>` : ''}${R != null ? `<span class="score ${R >= 0 ? 'hi' : 'lo'}">${R >= 0 ? '+' : ''}${R.toFixed(2)}R${isOpen(w) ? ' anlık' : ''}</span>` : ''}
        ${shareBtn(`data-share-w="${esc(w.id)}"${R != null ? '' : ' style="margin-left:auto"'}`)}<button type="button" class="btn small" data-del="${esc(w.id)}" aria-label="Takipten çıkar">✕</button></div>
      <div class="row-grid">
        <div><span>Giriş</span> <b>${fmtPrice(w.entry)}</b></div><div><span>Stop</span> <b>${fmtPrice(w.stop)}</b></div>
        ${earlyCell(w)}<div><span>TP1</span> <b>${fmtPrice(w.tp1)}</b> <small>${w.rr1}R</small></div><div><span>TP2</span> <b>${fmtPrice(w.tp2)}</b> <small>${w.rr}R</small></div>
        <div><span>Son fiyat</span> <b>${fmtPrice(w.lastPrice)}</b> <small>${fmtTime(w.updatedAt)}</small></div><div><span>Eklendi</span> <b>${fmtTime(w.addedAt)}</b></div>
      </div>
      <div class="sig-note">${esc((w.signals || []).join(' · '))}</div>
      <input type="text" class="watch-note" data-note="${esc(w.id)}" value="${esc(w.note || '')}" placeholder="Not (ör. Bybit'te açtım, 0,5 risk)">
    </article>`;
  }).join('');
}

/** Mum dizisinde ts anını içeren (ya da ondan önceki son) mumun indeksi. */
const idxAt = (cs, ts) => { let k = -1; for (let i = 0; i < cs.length; i++) { if (cs[i].time <= ts) k = i; else break; } return k; };

/** Takip kaydının ayrıntısı: grafik (giriş/stop/TP çizgileri, eklendi/girildi/TP1/kapanış işaretleri), dondurulan check list, not. */
async function renderWatchDetail(w) {
  state.selected = `watch|${w.id}`;
  for (const el of document.querySelectorAll('.row')) el.classList.remove('sel');
  for (const el of document.querySelectorAll('.watch')) el.classList.toggle('sel', el.dataset.id === w.id);
  const R = watchR(w), st = watchStatusText(w), eo = earlyOf(w);
  const tv = `https://www.tradingview.com/chart/?symbol=${BORSA.toUpperCase()}:${encodeURIComponent(w.coin + 'USDT.P')}`;
  const cl = w.checklist?.items ? w.checklist.items.map((x) => ({ ...CHECKS.find((c) => c.id === x.id), ok: x.ok })).filter((x) => x.label) : null;
  const when = [['Eklendi', w.addedAt], ['Girildi', w.activeAt], ['Erken', w.earlyAt], ['TP1', w.tp1At], ['Kapandı', w.closedAt]].filter(([, t]) => t);
  $('#detail').innerHTML = `
    <div class="detail-head"><h3>★ ${esc(w.coin)} <small class="row-tf">${w.tf}</small></h3><span class="dir ${w.direction}">${w.direction.toUpperCase()}</span>
      <span class="badge">${esc(st)}</span>${R != null ? `<span class="score ${R >= 0 ? 'hi' : 'lo'}">${R >= 0 ? '+' : ''}${R.toFixed(2)}R${isOpen(w) ? ' anlık' : ''}</span>` : ''}
      <a class="btn" href="${tv}" target="_blank" rel="noopener">TradingView ↗</a>
      ${shareBtn('id="shareBtnW"', '')}
      <label class="chip small" style="margin-left:auto"><input type="checkbox" id="showStructW" ${state.settings.showStructure ? 'checked' : ''}> Yapı HH/HL · BOS</label></div>
    <div class="chart" id="chart"><p class="empty">Mumlar yükleniyor…</p></div>
    <div class="stat-strip">${[['Giriş', fmtPrice(w.entry)], ['Stop', fmtPrice(w.stop)], ...(eo ? [['Erken', `${fmtPrice(eo.price)} · ${eo.R.toFixed(2)}R · ${eo.pay}`]] : []), ['TP1', `${fmtPrice(w.tp1)} · ${w.rr1}R`], ['TP2', `${fmtPrice(w.tp2)} · ${w.rr}R`], ['Son fiyat', fmtPrice(w.lastPrice)]].map(([k, v]) => `<div class="stat"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join('')}</div>
    <p class="note">${when.map(([k, t]) => `${k} ${fmtTime(t)}`).join(' · ')}${w.priceAtAdd ? ` · eklendiğinde fiyat ${fmtPrice(w.priceAtAdd)}` : ''}</p>
    <p class="note">Çıkış: ${eo ? esc(eo.text) + ' (canlı botun 3 kademesi)' : 'TP1\'de yarı + stop girişe, kalan TP2 (erken hedefsiz kayıt)'}</p>
    ${cl ? `<div class="checklist"><h2>Check list (takibe alındığı an) <b>${cl.filter((x) => x.ok === true).length}/${cl.length}</b></h2><ul class="cl">${cl.map((x) => `<li class="${x.ok === true ? 'ok' : x.ok === false ? 'no' : 'na'}" title="${esc(x.hint)}"><span class="mk">${x.ok === true ? '✓' : x.ok === false ? '✗' : '?'}</span><span class="lb">${esc(x.label)} <small class="ev">${esc(x.ev)}</small></span></li>`).join('')}</ul></div>` : '<p class="note">Bu kayıtta check list yok (check list eklenmeden önce takibe alınmış).</p>'}
    <h2>Sinyaller (takibe alındığı an)</h2><div class="sig-note">${esc((w.signals || []).join(' · ')) || '–'}</div>
    ${w.note ? `<h2>Not</h2><div class="sig-note">${esc(w.note)}</div>` : ''}`;
  $('#showStructW').addEventListener('change', (e) => { update({ showStructure: e.target.checked }); renderWatchDetail(w); });
  $('#shareBtnW').addEventListener('click', () => shareWatch(state.watch.find((x) => x.id === w.id) || w));
  if (window.innerWidth < 1100) $('#detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  let data;
  try { data = await candlesOf(w.instId, w.tf); } catch (err) { $('#chart').innerHTML = `<p class="empty">Mumlar alınamadı: ${esc(err.message)}</p>`; return; }
  if (state.selected !== `watch|${w.id}`) return;
  const cs = data.candles, all = data.live ? [...cs, data.live] : cs;
  // Grafikteki mumlarla kaydı da güncelle (kart ile grafik aynı veriyi göstersin)
  if (isOpen(w)) {
    const t = Date.now(), alt = await dolumMumlari([w], `${w.instId}|${w.tf}`, all, t, altGetir);
    if (state.selected !== `watch|${w.id}`) return;
    const { item, events } = updateWatch(w, all, t, alt.get(w.id) ?? null);
    if (events.length || item.lastPrice !== w.lastPrice) {
      state.watch = state.watch.map((x) => (x.id === w.id ? item : x)); state.watch = saveWatch(state.watch); renderWatch();
      if (events.length) notifyWatch(`★ ${w.coin} ${w.tf} ${w.direction.toUpperCase()}: ${events.map((ev) => watchEventText(ev, item)).join(' · ')}`);
      return renderWatchDetail(item);
    }
  }
  const mk = (ts, text, color, pos = 'aboveBar', shape = 'arrowDown') => { const i = idxAt(all, ts); return i >= 0 ? [{ kind: 'marker', i, price: all[i].close, position: pos, shape, color, text }] : []; };
  const sig = { id: 'watch', name: 'Takip', type: 'watch', group: 'smc', direction: w.direction, strength: 1, draw: [
    { kind: 'hline', price: w.entry, color: '#3987e5', label: 'Giriş', style: 'solid' },
    { kind: 'hline', price: w.stop, color: '#ef5350', label: 'Stop', style: 'dashed' },
    ...(eo ? [{ kind: 'hline', price: eo.price, color: '#f0c75e', label: 'Erken', style: 'dotted' }] : []),
    { kind: 'hline', price: w.tp1, color: '#7cc4a8', label: 'TP1', style: 'dashed' },
    { kind: 'hline', price: w.tp2, color: '#7cc4a8', label: 'TP2', style: 'dashed' },
    ...mk(w.addedAt, '★ eklendi', '#f0c75e'),
    ...(w.activeAt ? mk(w.activeAt, 'giriş', '#3987e5', w.d === 1 ? 'belowBar' : 'aboveBar', w.d === 1 ? 'arrowUp' : 'arrowDown') : []),
    ...(w.earlyAt ? mk(w.earlyAt, 'Erken', '#f0c75e') : []),
    ...(w.tp1At ? mk(w.tp1At, 'TP1', '#7cc4a8') : []),
    ...(w.closedAt ? mk(w.closedAt, st, w.status === 'done' || (w.status === 'be' && w.earlyAt) ? '#7cc4a8' : '#ef5350') : []),
  ] };
  $('#chart').innerHTML = '';
  drawRow($('#chart'), cs, data.live, withStruct([sig], { candles: cs, live: data.live, tf: w.tf, coin: w.coin }), all[all.length - 1]?.close);
}

const altGetir = async (id, tf, n) => { const r = await (FIXTURE ? fixtureProvider : okxProvider).candles(id, tf, n); return r.live ? [...r.candles, r.live] : r.candles; };
function bindWatch() {
  $('#watchList').addEventListener('click', (e) => {
    const sw = e.target.closest('[data-share-w]')?.dataset.shareW;
    if (sw) { e.stopPropagation(); const w = state.watch.find((x) => x.id === sw); if (w) shareWatch(w); return; }
    const id = e.target.closest('[data-del]')?.dataset.del;
    if (id) { state.watch = state.watch.filter((w) => w.id !== id); state.watch = saveWatch(state.watch); renderWatch(); return; }
    if (e.target.closest('input')) return;
    const card = e.target.closest('.watch'); const w = card && state.watch.find((x) => x.id === card.dataset.id);
    if (w) renderWatchDetail(w);
  });
  $('#watchList').addEventListener('change', (e) => {
    const id = e.target.dataset.note; if (!id) return;
    state.watch = state.watch.map((w) => (w.id === id ? { ...w, note: e.target.value } : w)); state.watch = saveWatch(state.watch);
  });
  $('#watchRefresh').addEventListener('click', refreshWatch);
  $('#watchClear').addEventListener('click', () => { state.watch = state.watch.filter(isOpen); state.watch = saveWatch(state.watch); renderWatch(); });
  $('#watchExport').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state.watch, null, 1)], { type: 'application/json' }));
    a.download = `takip-listesi-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
  });
  // ＋ Elle işlem ekle (arkadaşın / kendi PA işlemin): bot kurallarıyla izlenir, etiketli
  $('#mTime').value = new Date(Date.now() - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
  $('#mAdd').addEventListener('click', () => {
    const v = (id) => $(id).value;
    const t = Date.parse(v('#mTime')); // datetime-local = cihazın yerel saati
    const w = makeManualWatch({ coin: v('#mCoin'), tf: v('#mTf'), direction: v('#mDir'), entry: v('#mEntry'), stop: v('#mStop'), tp1: v('#mTp1'), tp2: v('#mTp2'), early: v('#mEarly'), label: v('#mTag'), expireHours: v('#mExp'), note: v('#mNote'), sentAt: Number.isFinite(t) ? t : Date.now() });
    if (w.error) { $('#mMsg').textContent = w.error; return; }
    state.watch = saveWatch([w, ...state.watch]); $('#mMsg').textContent = `${w.coin} ${w.tf} ${w.direction} eklendi (${w.rr1}R / ${w.rr}R${w.early != null ? ` · erken ${watchEarlyR(w).toFixed(2)}R` : ''}).`;
    for (const id of ['#mEntry', '#mStop', '#mEarly', '#mTp1', '#mTp2', '#mNote']) $(id).value = '';
    renderWatch(); refreshWatch();
  });
  $('#watchImport').addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { state.watch = mergeImport(state.watch, await f.text()); state.watch = saveWatch(state.watch); renderWatch(); banner('Takip listesi içe aktarıldı.'); }
    catch (err) { banner(`İçe aktarılamadı: ${err.message}`, 'err'); }
    e.target.value = '';
  });
  setInterval(() => { if (!state.busy && state.watch.some(isOpen) && document.visibilityState === 'visible') refreshWatch(); }, 5 * 60e3);
  // Sekmeye dönünce hemen güncelle (arka plandayken aralık atlanır; kart eski kalmasın)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !state.busy && state.watch.some(isOpen)) refreshWatch(); });
}

// ------------------------------------------------------------------ başlat
renderToolbar();
bindToolbar();
bindRows();
bindScreenshot();
bindWatch();
if (state.watch.length) $('#watchPanel').open = true;
refreshWatch();
// ☁ bulut: açılışta ve sekmeye dönünce eşitle (başka cihazda eklenen/silinen kayıtlar gelsin)
const cloudForm = mountCloudForm($('#watchCloud'), () => cloudSync());
onWatchCloud((m) => cloudForm.status(m));
async function cloudSync() {
  try { const l = await syncWatchCloud(); if (l) { state.watch = l; renderWatch(); if (l.length) $('#watchPanel').open = true; } }
  catch (e) { cloudForm.status(`☁ eşitlenemedi: ${e.message}`); }
}
cloudSync();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cloudSync(); });
if (FIXTURE) banner('Fixture modu: OKX yerine sentetik veri kullanılıyor.');
window.addEventListener('beforeunload', destroyChart);
window.__cta = { state, scan, UI_DEFAULTS };
