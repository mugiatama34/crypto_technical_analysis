// Tara: hazır aramalar, süzgeçler, tarama ve sonuç listesi. Ayarlar klasik görünümle ortak (settings.js).
import { D, ayarla, tara as taramaBaslat, taramayiDurdur, planOf, kontrolOzeti, kontrolIlerleme, kontrolHepsi, konumR } from './durum.js?v=1';
import { yuzde, zaman, adBoy, adKisa } from './bicim.js?v=1';
import { suzSirala } from './suzgec.js?v=1';
import { esc } from '../format.js';
import { DETECTORS } from '../../scan/registry.js';
import { PRESETS, PRESET_MAP } from '../../scan/presets.js';
import { TF_ORDER } from '../../data/okx.js';
import { fillChance } from '../../scan/fillchance.js?v=1';
import { effectiveDetectors } from '../settings.js';
import { renderSettingsPanel, EW_UI_DEFAULTS } from '../settingsPanel.js';
import { $, $$, S, yon, haber, satir, yaprakAc, yaprakKapat } from './ortak.js?v=1';

const SAYFA = 40; let ara = '', goster = SAYFA;
const EVREN = { 50: 'Hacim ilk 50', 100: 'Hacim ilk 100', 200: 'Hacim ilk 200', manual: 'Elle liste' }, YON = { all: 'Hepsi', long: 'Long', short: 'Short' }, SIRA = [['score', 'Puan'], ['mtf', 'Uyumlu dilim'], ['signals', 'Sinyal sayısı'], ['symbol', 'Coin adı']];
const secili = () => suzSirala(D.tara.satirlar, D.ayar, ara, kontrolOzeti);
const evrenAd = () => (D.ayar.universe === 'manual' ? `${D.ayar.manualCoins.split(/[\s,;]+/).filter(Boolean).length} coin, elle` : EVREN[D.ayar.universe] || EVREN[50]);

function satirHtml(r) {
  const p = planOf(r), c = kontrolOzeti(r), f = p && !p.inZone ? fillChance(p.d, r.price, p.entry, p.tp1) : null, m = r.mtf && r.mtf.direction === r.direction && r.mtf.tfs.length > 1;
  const alt = [konumR(r), c && !c.error && `kontrol ${c.n}/${c.of}`, f != null && f < 1 && `dolma şansı ${yuzde(f * 100, 0)}`].filter(Boolean).join(' · ');
  return `<a class="sonuc" href="#ayrinti/s/${encodeURIComponent(`${r.coin}|${r.tf}`)}"><span class="g"><b class="${adBoy(adKisa(r.coin))}">${esc(adKisa(r.coin))}</b><small>${m ? r.mtf.tfs.join(' + ') : r.tf} ${yon(r.direction)}</small></span><b class="p" aria-label="puan ${r.score}">${r.score}</b><small class="ad">${r.best.signals.map((s) => esc(s.name)).join(', ')}</small><small class="ek">${alt}</small></a>`;
}
function listeHtml() {
  const T = D.tara, mc = D.ayar.minCheck, [n, top] = kontrolIlerleme(), surer = mc > 0 && n < top;
  if (T.hata && !T.satirlar.some((r) => !r.error)) return `<p class="metin hataM" role="alert">${esc(T.hata)}</p>`;
  if (!T.satirlar.length) return `<p class="metin">${T.suruyor ? 'Taranıyor.' : 'Henüz tarama yok. Her coin ve dilimde bulunan yapılar aynı fiyat bölgesinde kümelenip puanlanır.'}</p>`;
  const l = secili();
  if (!l.length) return `<p class="metin">${surer ? `Kontrol listesi hesaplanıyor, ${n} / ${top}` : T.suruyor ? 'Taranıyor, henüz süzgece uyan yok.' : mc > 0 ? `Kontrol listesinde en az ${mc} maddesi tamam olan sonuç yok.` : 'Süzgece uyan sonuç yok. En az puanı düşür ya da yönü "Hepsi" yap.'}</p>`;
  return `${T.hata ? `<p class="metin hataM" role="alert">${esc(T.hata)}</p>` : ''}${l.slice(0, goster).map(satirHtml).join('')}${l.length > goster ? `<button type="button" class="dugme dahasi" data-daha>${Math.min(SAYFA, l.length - goster)} sonuç daha</button>` : ''}`;
}
const ozet = () => { const o = D.tara.ozet; return !o ? '' : `${o.iptal ? 'Durduruldu, gelenler listede · ' : ''}${o.coin} coin, ${o.tfs.join(', ')} · ${zaman(o.at)} · ${o.sn} sn${o.hata ? ` · ${o.hata} grafik okunamadı` : ''}. Puan 0 ile 100 arası; aynı bölgede ne kadar çok ve güçlü sinyal varsa o kadar yüksek.`; };

export function tara() {
  const s = D.ayar, kok = $('#uyg'), p = PRESET_MAP[s.preset];
  kok.innerHTML = `<main class="sayfa"><header class="bas"><h1 tabindex="-1">Tara</h1></header>
  <form class="ara" data-coin>${S.tara}<input type="search" placeholder="Tek coin analizi, ör. SOL" aria-label="Tek coin analizi" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go"></form>
  <section class="blok"><button type="button" class="sat" data-ac="preset"><span>${esc(p?.name || 'Özel')}<small>Neyi arasın</small></span><span>${S.ileri}</span></button><button type="button" class="sat" data-ac="suz"><span>${s.timeframes.join(', ')} · ${evrenAd()}<small>Yön ${YON[s.dirFilter].toLowerCase()} · en az ${s.minScore} puan${s.minCheck ? ` · liste en az ${s.minCheck}` : ''}</small></span><span>${S.ileri}</span></button>
  <button type="button" class="dugme bir" id="taraDugme"></button><div id="ilerle" hidden><div class="cizgi"><i></i></div><small></small></div></section>
  <div class="ortabas"><h2>Sonuçlar<span id="adet"></span></h2><select id="sirala" aria-label="Sırala">${SIRA.map(([v, a]) => `<option value="${v}" ${v === s.sortBy ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
  <p class="aciklama" id="ozet"></p><form class="ara" data-sonuc hidden>${S.tara}<input type="search" placeholder="Coin ya da yapı ara" aria-label="Sonuçlarda ara" autocomplete="off" value="${esc(ara)}"></form><div id="sonuclar"></div></main>`;
  const liste = () => { const n = secili().length; $('#adet').textContent = D.tara.satirlar.length ? n : ''; $('#sonuclar').innerHTML = listeHtml(); $('[data-sonuc]').hidden = !D.tara.satirlar.length; };
  const ilerle = () => { const T = D.tara, i = T.ilerleme; $('#taraDugme').textContent = T.suruyor ? 'Durdur' : 'Tara'; $('#taraDugme').classList.toggle('bir', !T.suruyor); $('#ilerle').hidden = !T.suruyor; if (i) { $('#ilerle i').style.transform = `scaleX(${i[1] ? i[0] / i[1] : 0})`; $('#ilerle small').textContent = i[1] ? `${i[0]} / ${i[1]}${i[2] ? ` · ${i[2]}` : ''}` : 'Coin listesi alınıyor'; } };
  const cizBas = () => { ilerle(); $('#ozet').textContent = ozet(); $('#ozet').hidden = !ozet(); liste(); };
  cizBas();
  $('#taraDugme').onclick = () => { if (D.tara.suruyor) taramayiDurdur(); else { goster = SAYFA; taramaBaslat(); } };
  $('#sirala').onchange = (e) => { ayarla({ sortBy: e.target.value }); liste(); };
  $('[data-coin]').onsubmit = (e) => { e.preventDefault(); const c = $('input', e.target).value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/USDT(P)?$/, ''); if (c) location.href = `coin.html#${c}`; };
  $('[data-sonuc]').onsubmit = (e) => { e.preventDefault(); $('input', e.target).blur(); };
  $('[data-sonuc] input').oninput = (e) => { ara = e.target.value; goster = SAYFA; liste(); };
  kok.firstChild.addEventListener('click', (e) => { const a = e.target.closest('[data-ac]')?.dataset.ac; if (a) YAPRAK[a](); else if (e.target.closest('[data-daha]')) { goster += SAYFA; liste(); } });
  // Görünen satırların fiyatı da canlı: konum metni ayrıntıdakiyle ayrışmaz. Yalnız değişen satır yenilenir.
  const canliYaz = () => { const t = document.createElement('template'); t.innerHTML = listeHtml(); const y = $$('.sonuc', t.content), e = $$('#sonuclar .sonuc'); if (y.length === e.length) e.forEach((x, i) => { const a = $('.ek', x), b = $('.ek', y[i]); if (a && b && a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML; }); };
  return { ids: () => (D.tara.suruyor ? [] : [...new Set(secili().slice(0, 60).map((r) => r.instId))]), guncelle: (tur) => { if (tur === 'fiyat') canliYaz(); else if (tur === 'ilerleme') ilerle(); else if (tur === 'tara') cizBas(); else if (tur === 'tara-satir' || tur === 'kontrol') liste(); else if (tur === 'ayar') { const y = scrollY; tara(); scrollTo(0, y); } } };
}

// ---- süzgeç ve ayar sayfaları; kapanınca Tara ekranı yenilenir
let yenidenCiz = () => {};
export const taraBagla = (f) => { yenidenCiz = f; };
const kapan = () => { if (location.hash === '#tara') yenidenCiz(); if (D.ayar.minCheck > 0) kontrolHepsi(); };
const cip = (l, s, ek) => `<div class="cips">${l.map(([v, a]) => `<button type="button" ${ek}="${v}" aria-pressed="${[].concat(s).includes(v)}">${a}</button>`).join('')}</div>`;
const YAPRAK = {
  preset() {
    const s = D.ayar.preset;
    yaprakAc('Neyi arasın?', `${s === 'custom' ? satir('Özel', 'Elle seçilen detektörler', 'data-p="custom" aria-pressed="true"', '<b class="secili">Seçili</b>') : ''}${PRESETS.map((p) => `<button type="button" class="sat" data-p="${p.id}" aria-pressed="${p.id === s}"><span>${esc(p.name)}<small>${esc(p.desc)}</small></span><span>${p.id === s ? '<b class="secili">Seçili</b>' : ''}</span></button>`).join('')}`, {
      kapan, kur: (k) => k.addEventListener('click', (e) => { const id = e.target.closest('[data-p]')?.dataset.p; if (!id) return; if (id !== 'custom') ayarla({ preset: id, detectors: null, weights: {}, minScore: PRESET_MAP[id].minScore }); yaprakKapat(); }),
    });
  },
  suz() {
    const s = D.ayar;
    yaprakAc('Süz', `<div class="form"><div class="alan tam">Zaman dilimleri${cip(TF_ORDER.map((t) => [t, t]), s.timeframes, 'data-tf')}</div><div class="alan tam">Yön${cip(Object.entries(YON), s.dirFilter, 'data-y')}</div><label class="tam">Coinler<select data-evren>${Object.entries(EVREN).sort((a, b) => (+a[0] || 999) - (+b[0] || 999)).map(([v, a]) => `<option value="${v}" ${v === String(s.universe) ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label class="tam" data-elle ${s.universe === 'manual' ? '' : 'hidden'}>Coinler (virgülle)<input data-coinler autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="BTC, ETH, SOL" value="${esc(s.manualCoins)}"></label>
      <label>En az puan (0-100)<input type="number" inputmode="numeric" min="0" max="100" step="5" value="${+s.minScore}" data-puan></label><label>Kontrol listesi<select data-liste>${[[0, 'Hepsi'], [4, 'en az 4'], [5, 'en az 5'], [6, 'en az 6'], [7, 'en az 7'], [8, '8 / 8']].map(([v, a]) => `<option value="${v}" ${v === +(s.minCheck ?? 0) ? 'selected' : ''}>${a}</option>`).join('')}</select></label></div><p class="metin alt0">Dilim ve coin seçimi bir sonraki taramada, kalanlar hemen uygulanır.</p>
      <p class="grup">Gelişmiş</p>${satir('Detektörler ve ağırlıklar', '', 'data-is="det"', effectiveDetectors(s).ids.length)}${satir('Elliott ve SMT ayarları', '', 'data-is="ew"')}<div style="padding:16px 20px 0"><button type="button" class="dugme bir" data-kapat>Tamam</button></div>`, {
      kapan, kur: (k) => {
        k.addEventListener('click', (e) => {
          const c = (q) => e.target.closest(q); let b;
          if ((b = c('[data-tf]'))) { const t = new Set(D.ayar.timeframes), x = b.dataset.tf; if (t.has(x)) { if (t.size === 1) { haber('En az bir zaman dilimi kalmalı'); return; } t.delete(x); } else t.add(x); ayarla({ timeframes: TF_ORDER.filter((y) => t.has(y)) }); b.setAttribute('aria-pressed', t.has(x)); }
          else if ((b = c('[data-y]'))) { ayarla({ dirFilter: b.dataset.y }); for (const x of $$('[data-y]', k)) x.setAttribute('aria-pressed', x === b); }
          else if ((b = c('[data-is]'))) YAPRAK[b.dataset.is]();
        });
        k.addEventListener('change', (e) => { const t = e.target, d = t.dataset; if ('evren' in d) { ayarla({ universe: t.value }); $('[data-elle]', k).hidden = t.value !== 'manual'; } else if ('coinler' in d) ayarla({ manualCoins: t.value }); else if ('puan' in d) ayarla({ minScore: Math.max(0, Math.min(100, +t.value || 0)) }); else if ('liste' in d) ayarla({ minCheck: +t.value || 0 }); });
      },
    });
  },
  det() {
    const { ids, weights } = effectiveDetectors(D.ayar);
    yaprakAc('Detektörler', `<p class="metin">Hazır arama seçince sıfırlanır; elle değiştirince "Özel" olur.</p>${DETECTORS.map((d) => `<div class="det"><span><b>${esc(d.label)}</b><small>${esc(d.desc)}</small></span><input type="number" inputmode="decimal" step="0.1" min="0" max="3" data-w="${d.id}" value="${(weights[d.id] ?? d.weight).toFixed(1)}" aria-label="${esc(d.label)} ağırlığı"><label class="tik"><input type="checkbox" role="switch" data-det="${d.id}" ${ids.includes(d.id) ? 'checked' : ''} aria-label="${esc(d.label)}"></label></div>`).join('')}`, {
      kapan, kur: (k) => k.addEventListener('change', () => ayarla({ preset: 'custom', detectors: $$('[data-det]', k).filter((x) => x.checked).map((x) => x.dataset.det), weights: Object.fromEntries($$('[data-w]', k).map((x) => [x.dataset.w, +x.value || 0])) })),
    });
  },
  ew() {
    const ciz = (el) => renderSettingsPanel(el, D.ayar.ew, (y) => { ayarla({ ew: y ? { ...D.ayar.ew, ...y } : { ...EW_UI_DEFAULTS } }); if (!y) { ciz(el); haber('Varsayılanlara dönüldü'); } });
    yaprakAc('Elliott ve SMT', '<div class="ew"></div>', { kapan, kur: (k) => ciz($('.ew', k)) });
  },
};
