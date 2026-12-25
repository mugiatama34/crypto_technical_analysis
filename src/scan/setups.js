// Fi açılış ekranının kurulumları: bildirimleri gönderen kuralın (bot/fibalert.js clustersOf, 0,618×1,272) fiyata yakın sonuçları.
// Sunucu (GET api/kurulumlar) ve sunucusuz sayfa aynı işlevi kullanır; ekrandaki sayılar takibe alınca dondurulanla aynıdır (makeWatch).
import { clustersOf, FIB_ALERT_DEFAULTS } from '../../bot/fibalert.js';
import { buildPlan, PLAN_DEFAULTS } from '../../bot/plan.js';

export const KURULUM_MUM = 130; // grafik için gönderilen mum sayısı

/** Kurulum → makeWatch / buildPlan / checklist'in beklediği satır (best: yalnız bu kesişim). */
export const satirOf = (k) => ({ coin: k.coin, instId: k.instId, tf: k.tf, price: k.fiyat, atr: k.atr, score: k.puan, direction: k.yon, mtf: null, trend: null, best: { zone: k.sig.zone, score: k.puan, direction: k.yon, groups: [k.sig.group], signals: [k.sig] } });

/** Tarama satırının { coin, instId, tf, candles, live } yakın kurulumları (planı kurulamayan atılır). */
export function kurulumlarOf(satir, o = FIB_ALERT_DEFAULTS) {
  return clustersOf(satir, o).filter((c) => c.dist <= o.nearAtr).flatMap((c) => {
    const s = c.sig, all = satir.live ? [...satir.candles, satir.live] : satir.candles;
    const k = {
      key: c.key, coin: satir.coin, instId: satir.instId, tf: satir.tf, yon: s.direction, fiyat: c.price, atr: c.atr, uzak: c.dist, puan: c.score,
      bolgede: c.dist <= o.zoneAtr, pts: c.pts,
      sig: { id: s.id, name: s.name, note: s.note, group: s.group, detector: 'fibonacci', strength: s.strength ?? 0, status: s.status, direction: s.direction, entry: s.entry, stop: s.stop, target: s.target, zone: s.zone, invalidation: s.invalidation, meta: { target2: s.meta.target2 } },
      mum: all.slice(-KURULUM_MUM).map((m) => [m.time, m.open, m.high, m.low, m.close]),
    };
    const p = buildPlan(satirOf(k), { minScore: 0, minRR: 0, minRR1: 0, maxDistAtr: 99, fibPlan: true });
    if (p.ok) return [{ ...k, giris: p.entry, stop: p.stop, h1: p.tp1, h2: p.tp2, rr1: p.rr1, rr2: p.rr, engel: null }];
    // Bildirim kuralında stop sınırı yok, planda var (maxRiskPct): kurulum görünür, ama takibe alınamaz ve nedeni yazılır.
    if (!/^risk %/.test(p.reason)) return [];
    const risk = Math.abs(s.entry - s.stop), R = (x) => +(Math.abs(x - s.entry) / risk).toFixed(2);
    return [{ ...k, giris: s.entry, stop: s.stop, h1: s.target, h2: s.meta.target2, rr1: R(s.target), rr2: R(s.meta.target2), engel: { stopYuzde: +((risk / s.entry) * 100).toFixed(1), sinir: PLAN_DEFAULTS.maxRiskPct } }];
  });
}
/** Yakın olan önce; aynı coin + dilim + yönde yalnız en yakını (benzer itkilerden çift kart olmasın). */
export function kurulumSirala(l) {
  const g = new Set();
  return [...l].sort((a, b) => a.uzak - b.uzak).filter((k) => { const a = `${k.coin}|${k.tf}|${k.yon}`; return !g.has(a) && g.add(a); });
}
