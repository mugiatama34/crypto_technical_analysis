// Tara ekranının süzgeç ve sıralaması (saf; src/ui/app.js filteredRows ile aynı kural). kontrol(r) → check list özeti ya da undefined.
import { compareByScore } from '../../scan/scanner.js';
import { passesMinCheck } from '../../scan/checklist.js?v=12';
import { TIMEFRAMES } from '../../data/okx.js';

export function suzSirala(satirlar, s, ara = '', kontrol = () => undefined) {
  const q = ara.trim().toLowerCase();
  const mtf = (r) => (r.mtf?.direction === r.direction ? r.mtf.score : 0);
  const sira = {
    mtf: (a, b) => mtf(b) - mtf(a) || compareByScore(a, b),
    signals: (a, b) => b.best.signals.length - a.best.signals.length || compareByScore(a, b),
    symbol: (a, b) => a.coin.localeCompare(b.coin) || TIMEFRAMES[a.tf].rank - TIMEFRAMES[b.tf].rank,
  }[s.sortBy] || compareByScore;
  return satirlar.filter((r) => !r.error && r.best
    && (!(s.minCheck > 0) || passesMinCheck(kontrol(r), s.minCheck))
    && r.score >= s.minScore
    && (s.dirFilter === 'all' || r.direction === s.dirFilter)
    && (!q || r.coin.toLowerCase().includes(q) || r.best.signals.some((x) => x.name.toLowerCase().includes(q)))).sort(sira);
}
