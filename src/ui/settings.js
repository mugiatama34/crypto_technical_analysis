// Ayarlar: localStorage (try/catch), preset → detektör seti + ağırlıklar.
import { DETECTORS } from '../scan/registry.js';
import { PRESET_MAP } from '../scan/presets.js';
import { TF_ORDER } from '../data/okx.js';
import { EW_UI_DEFAULTS } from './settingsPanel.js';

const KEY = 'cta-settings-v1';
export const UI_DEFAULTS = {
  timeframes: ['15m', '4H'],
  universe: '50',
  manualCoins: '',
  preset: 'ict',
  detectors: null, // null = preset'e göre
  weights: {},
  minScore: 30,
  minCheck: 0, // check list en az ✓ sayısı (0 = hepsi)
  dirFilter: 'all',
  sortBy: 'score',
  apiKey: '',
  stopYeri: 'fi', // Fib kartlarında stop: 'fi' | 'tepe' (src/scan/tepestop.js)
  showStructure: false, // grafikte HH/HL/LH/LL ve BOS/CHoCH katmanı
  showScenario: true, // grafikte plan senaryosu okları (ana / alternatif)
  showPath: true, // grafikte giriş→TP2 yolundaki engeller (FVG / OB) ve likidite
  ew: { ...EW_UI_DEFAULTS }, // Ayarlar bölmesi (Elliott dalga-3 + SMT)
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...UI_DEFAULTS };
    const s = { ...UI_DEFAULTS, ...JSON.parse(raw) };
    s.timeframes = (s.timeframes || []).filter((t) => TF_ORDER.includes(t));
    if (!s.timeframes.length) s.timeframes = [...UI_DEFAULTS.timeframes];
    s.ew = { ...EW_UI_DEFAULTS, ...(s.ew || {}) };
    return s;
  } catch { return { ...UI_DEFAULTS }; }
}

export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* özel pencere vb. */ }
}

/** Ayarlar bölmesindeki Elliott/dalga-3 seçenekleri detektör seçeneklerine eklenir (preset'in elliott ayarları korunur).
 *  ucgenYon: tamamlanmamış üçgenin yönü sıradaki bacağa göre (B'de → C); botta eski, ters yön ölçülmeden değiştirilmez.
 *  dropBroken: geçersizlik seviyesi aşılmış sayım listelenmez, puana da girmez (kullanıcı kararı, 25.12.2026; bot ve ölçümler hariç). */
export function withEw(detectorOpts, ew) {
  if (!ew) return detectorOpts;
  const { ruleSet, ...w3 } = { ...EW_UI_DEFAULTS, ...ew };
  // Hocanın ayarı (ders 1-2): bütün Fib'lerde log ölçek ve −0,236; biten ABC'de 1,272 giriş, 0,886 stop. Bot ve ölçümler hariç.
  const fib = { fibonacci: { ...(detectorOpts.fibonacci || {}), log: true, tp2Ext: 0.236 } };
  return { ...detectorOpts, ...fib, elliott: { ...(detectorOpts.elliott || {}), dropBroken: true, hocaSeviye: true, ucgenYon: true, ruleSet, w3: { ...w3, ruleSet } } };
}

/** Etkin detektör listesi ve ağırlıklar (preset ya da özel). */
export function effectiveDetectors(s) {
  const p = PRESET_MAP[s.preset];
  if (s.preset === 'custom' || !p) {
    const ids = s.detectors || DETECTORS.map((d) => d.id);
    return { ids, weights: s.weights || {}, detectorOpts: withEw({}, s.ew) };
  }
  return { ids: p.detectors || DETECTORS.map((d) => d.id), weights: p.weights || {}, detectorOpts: withEw(p.detectorOpts || {}, s.ew) };
}
