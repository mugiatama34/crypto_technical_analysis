// Fi ekranlarının ortak parçaları: seçiciler, simgeler, kısa haber, alttan açılan sayfa (dialog).
export const $ = (s, k = document) => k.querySelector(s), $$ = (s, k = document) => [...k.querySelectorAll(s)];
const svg = (d, b = 24, k = 2) => `<svg width="${b}" height="${b}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const S = {
  geri: svg('<path d="m15 5-7 7 7 7"/>'), ileri: svg('<path d="m9 5 7 7-7 7"/>'), kopya: svg('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4V6a2 2 0 0 1 2-2h9v1"/>'),
  takip: svg('<path d="M6 4h12v16l-6-4.5L6 20z"/>'), tara: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.500 4.500"/>'), diger: svg('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  arti: svg('<path d="M12 5v14M5 12h14"/>'), nokta: svg('<path d="M5 12h.01M12 12h.01M19 12h.01"/>', 24, 3.4), kapat: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
};
export const fi = (b) => `<svg width="${b}" height="${b}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="30" fill="none" stroke="#a78bfa" stroke-width="11"/><path d="M50 4V96" stroke="#f5f0ff" stroke-width="7" stroke-linecap="round"/><rect x="40" y="29" width="20" height="42" rx="4" fill="#f5f0ff"/></svg>`;
export const yon = (y) => (y === 'long' || y === 'short' ? `<span class="yon ${y}">${y === 'long' ? 'Long' : 'Short'}<svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="${y === 'long' ? 'M3 11 11 3M5 3h6v6' : 'M3 3l8 8M11 5v6H5'}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>` : '<span class="yon">Nötr</span>');

let hz;
/** Kısa haber; uzun metin daha uzun kalır. */
export function haber(m) {
  const h = $('#haber'); h.textContent = m; h.className = 'var'; clearTimeout(hz);
  hz = setTimeout(() => { h.className = ''; }, Math.min(6000, 1500 + String(m).length * 45));
}
export const satir = (ad, alt, ek, sag = '') => { const t = ek.startsWith('href') ? 'a' : 'button'; return `<${t} class="sat" ${t === 'button' ? 'type="button" ' : ''}${ek}><span>${ad}${alt ? `<small>${alt}</small>` : ''}</span><span>${sag} ${S.ileri}</span></${t}>`; };
export const anahtar = (ad, alt, ek, acik) => `<label class="anahtar"><span>${ad}${alt ? `<small>${alt}</small>` : ''}</span><input type="checkbox" role="switch" ${ek} ${acik ? 'checked' : ''}></label>`;

// ---- alttan açılan sayfa
let kapaninca = null;
const yap = () => $('#yaprak');
/** Sayfayı açar. icerik: HTML; kur(kök): dinleyiciler; kapan: kapanınca bir kez. */
export function yaprakAc(baslik, icerik, { kur, kapan, sinif = '' } = {}) {
  const y = yap(), once = kapaninca; kapaninca = null; once?.();
  y.className = sinif; y.setAttribute('aria-label', baslik);
  y.innerHTML = `<header class="bas"><h2 style="flex:1" tabindex="-1" autofocus></h2><button type="button" class="sim" data-kapat aria-label="Kapat">${S.kapat}</button></header><div class="yic">${icerik}</div>`;
  $('h2', y).textContent = baslik;
  if (y.open) $('h2', y).focus(); else y.showModal();
  y.scrollTop = 0; kapaninca = kapan || null; kur?.($('.yic', y));
}
export const yaprakKapat = () => { if (yap().open) yap().close(); };
export function yaprakBagla() {
  const y = yap();
  y.addEventListener('close', () => { if (y.open) return; const k = kapaninca; kapaninca = null; k?.(); y.innerHTML = ''; });
  y.addEventListener('click', (e) => { if (e.target === y || e.target.closest('[data-kapat]')) y.close(); });
}
/** Onay sorusu → true / false. */
export const onayla = (baslik, metin, dugme) => new Promise((coz) => {
  let sonuc = false;
  yaprakAc(baslik, `<p class="metin"></p><div class="ikili" style="padding:8px 20px 0"><button type="button" class="dugme" data-kapat>Vazgeç</button><button type="button" class="dugme bir" id="onay"></button></div>`, {
    kapan: () => coz(sonuc),
    kur: (k) => { $('.metin', k).textContent = metin; const b = $('#onay', k); b.textContent = dugme; b.onclick = () => { sonuc = true; yaprakKapat(); }; },
  });
});
