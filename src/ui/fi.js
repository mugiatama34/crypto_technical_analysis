// Fi telefon bildirimi (Web Push): izin, abonelik ve neyin bildirileceği. Yalnız sayfa Fi sunucusundan açıldığında görünür.
// #fiBildirim varsa kutuyu kendisi çizer (klasik, coin, sinyaller); yeni uygulama yalnız dışa aktarılan işlevleri kullanır (sahne/diger.js).
import { sunucuVar, sunucuyaYaz } from '../sync/server.js';

const METIN = {
  acik: ['Bildirimler açık', 'Kapat'],
  kapali: ['Bildirimler kapalı', 'Bildirimleri aç'],
  engelli: ['Bildirim izni kapalı. Telefonun ya da tarayıcının bildirim ayarlarından Fi\'ye izin ver.'],
  anaEkran: ['Bildirim için Paylaş, Ana Ekrana Ekle de ve Fi\'yi ana ekrandaki simgesinden aç.'],
  yok: ['Bu tarayıcı bildirim desteklemiyor.'],
};
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const destek = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bayt = (m) => Uint8Array.from(atob(m.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const ayni = (a, b) => a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);
let anahtar = null, kayit = null;

export async function durum() {
  if (!destek) return iphone && navigator.standalone !== true ? 'anaEkran' : 'yok';
  if (Notification.permission === 'denied') return 'engelli';
  const a = await (await kayit).pushManager.getSubscription();
  return a && Notification.permission === 'granted' && ayni(a.options.applicationServerKey, anahtar) ? 'acik' : 'kapali';
}
// iPhone izin penceresini yalnız dokunuşun içinde açar: requestPermission'dan önce hiçbir şey beklenmez.
export async function ac() {
  if (await Notification.requestPermission() !== 'granted') return;
  const pm = (await kayit).pushManager;
  let a = await pm.getSubscription();
  if (a && !ayni(a.options.applicationServerKey, anahtar)) { await a.unsubscribe(); a = null; }
  a ||= await pm.subscribe({ userVisibleOnly: true, applicationServerKey: anahtar });
  try { await sunucuyaYaz('abone', { abonelik: a.toJSON() }); } catch (e) { await a.unsubscribe(); throw e; } // sunucu bilmiyorsa "açık" görünmesin
  await sunucuyaYaz('dene', {});
}
export async function kapat() {
  const a = await (await kayit).pushManager.getSubscription();
  if (a) { await a.unsubscribe(); await sunucuyaYaz('abone-sil', { endpoint: a.endpoint }); }
}

export const ayarOku = () => fetch('api/ayar', { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`Fi sunucusu ${r.status}`); return r.json(); });
export const ayarYaz = (a) => sunucuyaYaz('ayar', a);
export const dene = () => sunucuyaYaz('dene', {});

async function ciz(el, not = '') {
  const d = await durum(), [metin, dugme] = METIN[d];
  const ayar = d === 'acik' ? await fetch('api/ayar', { cache: 'no-store' }).then((r) => r.json()).catch(() => null) : null;
  const kutu = (ad, isaret, yazi) => `<label><input type="checkbox" data-ayar="${ad}" ${isaret ? 'checked' : ''}> ${yazi}</label>`;
  el.innerHTML = `<div class="fi-kutu"><div class="fi-ust"><p role="status"></p>${dugme ? `<button type="button" class="btn ${d === 'kapali' ? 'ac' : ''}">${dugme}</button>` : ''}</div>
    ${ayar ? `<div class="fi-ayar">${kutu('takip', ayar.takip, 'Takip listem')}${kutu('tarama', ayar.tarama, 'Yeni Fib kesişimleri')}${ayar.tarama ? ['15m', '1H', '4H'].map((t) => kutu(t, ayar.tfs.includes(t), t)).join('') : ''}</div>` : ''}</div>`;
  el.querySelector('p').textContent = not || metin;
  el.querySelector('button')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    let hata = '';
    try { await (d === 'acik' ? kapat() : ac()); } catch (err) { hata = `Olmadı: ${err.message}`; }
    ciz(el, hata);
  });
  for (const k of el.querySelectorAll('[data-ayar]')) k.addEventListener('change', async () => {
    const x = (a) => el.querySelector(`[data-ayar="${a}"]`)?.checked;
    const tfs = ['15m', '1H', '4H'].filter(x);
    let hata = '';
    if (ayar.tarama && !tfs.length) hata = 'En az bir zaman dilimi seçili kalmalı.';
    else try { await sunucuyaYaz('ayar', { takip: x('takip'), tarama: x('tarama'), ...(tfs.length ? { tfs } : {}) }); } catch (err) { hata = `Kaydedilemedi: ${err.message}`; }
    ciz(el, hata);
  });
}

if (await sunucuVar()) {
  try {
    if (destek) {
      navigator.serviceWorker.addEventListener('message', (e) => {
        if (e.data?.tur !== 'git' || !String(e.data.adres).startsWith(new URL('./', location.href).href)) return;
        const once = location.href.split('#')[0]; location.href = e.data.adres;
        if (e.data.adres.split('#')[0] === once) location.reload();      // aynı sayfa, yalnız coin değişti
      });
      kayit = navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
      anahtar = bayt((await (await fetch('api/acik-anahtar', { cache: 'no-store' })).json()).anahtar);
    }
    const el = document.querySelector('#fiBildirim');
    if (el) await ciz(el);
    // Açılışta sessiz eşitleme: sunucu kaydı kaybettiyse yeniden bildirilir. Beklenmez: bildirim servisi yanıt vermezse modül asılı kalmasın.
    if (destek) (async () => { if (await durum() === 'acik') await sunucuyaYaz('abone', { abonelik: (await (await kayit).pushManager.getSubscription()).toJSON() }); })().catch((e) => console.warn('Fi bildirimi:', e.message));
  } catch (e) { console.warn('Fi bildirimi:', e.message); }
}
