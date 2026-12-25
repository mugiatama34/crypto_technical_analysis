// Fi sunucusu (sunucu/servis.mjs): sayfa sunucudan açıldıysa takip listesi oraya da yazılır (uygulama kapalıyken anlık bildirim için).
// GitHub Pages'te api/ yoktur → sessizce kapalı kalır.
let varMi = null;
export function sunucuVar(f = globalThis.fetch) {
  if (typeof document === 'undefined') return Promise.resolve(false);
  return (varMi ||= f('api/durum', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => j?.fi === 1).catch(() => { varMi = null; return false; }));
}
export async function sunucuyaYaz(yol, veri, f = globalThis.fetch) {
  const r = await f(`api/${yol}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(veri), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Fi sunucusu ${r.status}`);
  return r.json();
}
/** Sayfa Fi sunucusundansa veri kaynağı Bybit olur (kullanıcı Bybit'te işlem yapıyor); değilse OKX kalır. → 'Bybit' | 'OKX' */
export async function kaynakSec(setKaynak) {
  const p = sunucuVar().then((v) => (v ? import('../data/bybit.js') : null));
  setKaynak(p);
  const ad = (await p) ? 'Bybit' : 'OKX';
  if (ad === 'Bybit') for (const el of document.querySelectorAll('[data-borsa]')) el.textContent = ad;
  return ad;
}
