// Fi uygulaması: yönlendirme (#kurulum, #takip, #tara, #diger, #bildirim, #gorsel, #ayrinti/tür/kimlik), gezinme ve yenileme ritmi.
import { D, dinle, yay, kaynagiSec, kurulumYukle, fiyatTazele, takipYenile, takipEsitle, isOpen } from './durum.js?v=1';
import { acilis } from './acilis.js?v=1';
import { ayrinti } from './ayrinti.js?v=1';
import { takip, bulutDurumu } from './takip.js?v=1';
import { tara, taraBagla } from './tara.js?v=1';
import { diger, bildirim, gorsel, gorselVer } from './diger.js?v=1';
import { bugunAc } from './bugun.js?v=1';
import { uzakStopAc } from './uzakstop.js?v=1';
import { kurulumHali } from './bicim.js?v=1';
import { $, S, fi, haber, yaprakBagla, yaprakKapat } from './ortak.js?v=1';

const EKRAN = { kurulum: () => acilis(git), takip: () => takip(git), tara, diger, bildirim, gorsel };
const MENU = [['kurulum', 'Kurulum', fi(24)], ['takip', 'Takip', S.takip], ['tara', 'Tara', S.tara], ['diger', 'Diğer', S.diger]];
let ekran = null, suAn = '', dokundu = false, sira = 0, geriMi = false, yerine = false; const yerler = new Map();
const coz = (x) => { try { return decodeURIComponent(x); } catch { return x; } };

function git() {
  const h = location.hash.slice(1), [ilk, tip, ...kalan] = (h === 'screenshot' ? 'gorsel' : h || 'kurulum').split('/'), ad = ilk === 'ayrinti' && 'kts'.includes(tip || '-') ? 'ayrinti' : EKRAN[ilk] ? ilk : 'kurulum', yeni = h !== suAn;
  if (yeni) { yerler.set(suAn, scrollY); yaprakKapat(); }
  ekran?.birak?.(); ekran = null; suAn = h; dokundu = false;
  const menu = ad === 'ayrinti' ? { t: 'takip', s: 'tara', k: 'kurulum' }[tip] : ad === 'bildirim' || ad === 'gorsel' ? 'diger' : ad;
  $('#gez').innerHTML = MENU.map(([a, y, i]) => `<a href="#${a}" ${a === menu ? 'aria-current="page"' : ''}>${i}${y}</a>`).join('');
  ekran = ad === 'ayrinti' ? ayrinti(git, tip, coz(kalan.join('/'))) : EKRAN[ad]();
  if (ad === 'kurulum' || !yeni) return fiyatlar();
  // Geri dönünce liste kaldığı yerde, yeni ekranda başta. iOS Safari adres değişince eski kaydırmayı geri koyabiliyor: bir kare sonra da yazılır.
  const y = geriMi ? yerler.get(h) || 0 : 0, koy = () => { if (!dokundu && suAn === h) scrollTo(0, y); }; geriMi = false;
  koy(); requestAnimationFrame(koy); setTimeout(koy, 60); fiyatlar();
}
function geri() {
  const ust = suAn.startsWith('ayrinti/t') ? 'takip' : suAn.startsWith('ayrinti/s') ? 'tara' : suAn.startsWith('ayrinti') ? 'kurulum' : 'diger';
  if (sira > 0) history.back(); else { yerine = true; location.replace(`#${ust}`); }   // bildirimden ya da başka sayfadan gelindiyse üst ekrana
}
// Her adımın sırası history.state'te: geri mi gelindi ve uygulama içinde geri var mı, sayfa yenilense de bilinir.
function adim() {
  const i = history.state?.i;
  if (Number.isInteger(i)) { geriMi = i < sira; sira = i; } else { geriMi = false; if (!yerine) sira++; history.replaceState({ i: sira }, ''); }
  yerine = false;
}
addEventListener('hashchange', () => { adim(); git(); });
document.addEventListener('click', (e) => {
  const c = (s) => e.target.closest(s); let x;
  if ((x = c('[data-kopya]'))) { const m = x.dataset.kopya; navigator.clipboard ? navigator.clipboard.writeText(m).then(() => haber(`Kopyalandı: ${m.replace('.', ',')}`), () => haber('Kopyalanamadı')) : haber('Kopyalama için https gerekir'); }
  else if (c('[data-geri]')) geri();
  else if (c('[data-bugun]')) bugunAc();
  else if (c('[data-uzakstop]')) uzakStopAc();
});
document.addEventListener('paste', (e) => { const i = [...(e.clipboardData?.items || [])].find((x) => x.type.startsWith('image/')); if (i && gorselVer(i.getAsFile())) { if (suAn === 'gorsel') yay('gorsel'); else location.hash = 'gorsel'; } });
addEventListener('touchmove', () => { dokundu = true; }, { passive: true }); addEventListener('wheel', () => { dokundu = true; }, { passive: true });

dinle((tur, veri) => { if (tur === 'olay') haber(veri); else if (tur === 'bulut') bulutDurumu(veri); ekran?.guncelle(tur, veri); });
taraBagla(() => ekran?.guncelle('ayar'));

// ---- yenileme: yalnız sayfa görünürken. Fiyat 20 sn, kurulum listesi 60 sn, takip 5 dk; öne gelince hepsi hemen.
const gorunur = () => document.visibilityState === 'visible', fiyatlar = () => { const l = ekran?.ids() || []; if (l.length && gorunur()) fiyatTazele(l); };
const hemen = () => { if (!gorunur()) return; fiyatlar(); kurulumYukle(); takipEsitle().then(() => takipYenile()); };
setInterval(fiyatlar, 20e3);
setInterval(() => { if (gorunur() && (D.kur.kaynak !== 'istemci' || !D.kur.bitti || Date.now() - D.kur.bitti > 15 * 60e3)) kurulumYukle(); }, 60e3);
setInterval(() => { if (gorunur() && D.kur.kaynak === 'sunucu' && kurulumHali(D.kur) === 'ilk') kurulumYukle(); }, 6e3);   // ilk tarama ya da ayar değişikliği sonrası
setInterval(() => { if (gorunur() && !D.tara.suruyor && D.watch.some(isOpen)) takipYenile(); }, 5 * 60e3);
document.addEventListener('visibilitychange', hemen); addEventListener('online', hemen);

history.scrollRestoration = 'manual'; sira = history.state?.i ?? 0; if (!Number.isInteger(history.state?.i)) history.replaceState({ i: 0 }, ''); yaprakBagla(); kaynagiSec(); git(); hemen();
