// Kişiye özel Fi adresi (/k-…/): aynı tarayıcıda iki adres açılsa da kayıtlar karışmaz; bu adresin bütün yerel kayıtları ayrı adla tutulur.
// Ana adres ve GitHub Pages etkilenmez. Sayfanın ilk betiğidir (modüllerden önce çalışır).
(() => {
  const m = /^\/(k-[0-9a-f]{32})\//.exec(location.pathname); if (!m) return;
  const P = Storage.prototype, on = `${m[1].slice(0, 14)}:`;
  for (const ad of ['getItem', 'setItem', 'removeItem']) { const asil = P[ad]; P[ad] = function (k, ...x) { return asil.call(this, on + k, ...x); }; }
})();
