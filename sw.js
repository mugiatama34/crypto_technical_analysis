// Fi: telefon bildirimi. Önbellek yok; sayfa her zaman ağdan gelir. Yük: { baslik, govde, etiket, adres }.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const adres = (a) => new URL(/^(index|coin|signals)\.html(#[\w%/.-]*)?$/.test(a || '') ? a : 'index.html', self.registration.scope).href;
// iPhone, gösterilmeyen bildirimde aboneliği iptal eder: yük bozuksa da bir şey gösterilir.
self.addEventListener('push', (e) => {
  let b = {};
  try { b = e.data.json() || {}; } catch { /* boş ya da bozuk */ }
  e.waitUntil(self.registration.showNotification(b.baslik || 'Fi', { body: b.govde || 'Yeni kayıt var.', icon: 'fi/simge-192.png', tag: b.etiket || 'fi', lang: 'tr', data: { adres: b.adres } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const h = adres(e.notification.data?.adres);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    const c = l.find((x) => x.url.startsWith(self.registration.scope));
    if (!c) return self.clients.openWindow(h);
    c.postMessage({ tur: 'git', adres: h });
    return c.focus();
  }));
});
self.addEventListener('pushsubscriptionchange', (e) => e.waitUntil((async () => {
  const eski = e.oldSubscription, k = eski?.options?.applicationServerKey;
  const yeni = e.newSubscription || (k && await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }));
  if (yeni) await fetch(new URL('api/abone', self.registration.scope), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ abonelik: yeni.toJSON(), eski: eski?.endpoint }) });
})().catch(() => {})));
