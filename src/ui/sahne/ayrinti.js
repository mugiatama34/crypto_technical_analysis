// Ayrıntı: fiyat, saydam pozisyon alanlı grafik, seviyeler; altında açılan ölçüler, check list ve sinyaller. Gelişmiş grafik üç noktada.
// tür: 'k' açılış kurulumu · 't' takip kaydı · 's' tarama sonucu.
import { D, gorunumK, gorunumW, gorunumR, kurulumuTakibeAl, takibeAl, takiptenCikar, notYaz, ayrintiMumu, mumDizi, kurulumYukle, kontrolListesi, kontrolYaz, kurulumSatiri, katmanlar, ayarla, satirPaylas, takipPaylas, tvAdres, planOf } from './durum.js?v=1';
import { sayi, R, imzali, yuzde, konum, paylar, kurulumBul, renk, zaman, kurulumHali, cevir, eskiMi, adBoy, hataMetni } from './bicim.js?v=1';
import { grafik, dalgaVar } from './grafik.js?v=1';
import { takipDugmesi, nedenHtml, takibeAlDokun } from './acilis.js?v=1';
import { esc, fmtTime } from '../format.js';
import { satirOf } from '../../scan/setups.js';
import { CHECKS } from '../../scan/checklist.js?v=12';
import { GROUPS } from '../../scan/registry.js';
import { drawRow, destroyChart } from '../chart.js';
import { $, $$, S, yon, haber, satir, anahtar, yaprakAc, yaprakKapat, onayla } from './ortak.js?v=1';

const bul = (tip, id) => { try {
  if (tip === 'k') { const k = kurulumBul(D.kur.liste, id); return k && gorunumK(k); }
  if (tip === 't') { const w = D.watch.find((x) => x.id === id); return w && gorunumW(w); }
  const r = D.tara.satirlar.find((x) => `${x.coin}|${x.tf}` === id); return r?.best ? gorunumR(r) : null;
} catch (e) { console.warn(e); return null; } };
const DURUM = { active: 'aktif', forming: 'oluşuyor', triggered: 'tetiklendi', mitigated: 'dokunulmuş', done: 'eski', invalid: 'geçersiz' };
const sinyal = (s, v, mum, notsuz) => {
  const f = (p) => sayi(p, v.hane), l = [s.zone && `bölge ${f(s.zone[0])} – ${f(s.zone[1])}`, Number.isFinite(s.entry) && `giriş ${f(s.entry)}`, Number.isFinite(s.stop) && `stop ${f(s.stop)}`, Number.isFinite(s.invalidation) && `geçersiz ${f(s.invalidation)}`, Number.isFinite(s.target) && `hedef ${f(s.target)}`, s.index != null && mum?.[s.index] && fmtTime(mum[s.index].time)].filter(Boolean).join(' · ');
  return `<li class="sny"><p><b>${esc(s.name)}</b><small>güç ${Math.round((s.strength || 0) * 100)}</small></p><small>${s.direction === 'neutral' ? 'Nötr' : s.direction === 'long' ? 'Long' : 'Short'} · ${esc(GROUPS[s.group]?.label || '')} · ${DURUM[s.status] || esc(s.status)}${s.meta?.wave ? ` · ${esc(s.meta.wave.text)}` : ''}</small>${s.note && !notsuz ? `<p>${esc(cevir(s.note))}</p>` : ''}${l ? `<small>${esc(l)}</small>` : ''}</li>`;
};
const engeller = (po, v) => (po?.items?.length ? `<ul class="yol">${po.items.map((x) => `<li><b>${R(x.r)}</b><span>${esc(cevir(x.name))}<small>${x.kind === 'engel' ? 'engel' : 'likidite, olası dönüş'} · ${sayi(x.zone[0], v.hane)} – ${sayi(x.zone[1], v.hane)}${x.beforeTp1 ? '' : ' · Hedef 1 sonrası'}</small></span></li>`).join('')}</ul>` : '') + (po?.warnings?.length ? `<small>${po.warnings.map((x) => esc(cevir(x))).join(' · ')}</small>` : '');
const maddeler = (l, v) => `<ul class="metin kl">${l.map((x) => `<li><b class="${x.ok === true ? '' : 'sol'}">${x.ok === true ? 'Tamam' : x.ok === false ? 'Eksik' : 'Veri yok'}</b><div>${esc(cevir(x.label))}<small>${[x.ev && `ölçüm: ${x.ev}`, x.detail].filter(Boolean).map((y) => esc(cevir(y))).join(' · ')}</small>${engeller(x.obstacles, v)}</div></li>`).join('')}</ul>`;
const bolum = (ad, sag, ic, d) => `<details data-d="${d}"><summary class="sat">${ad}<span>${sag} ${S.ileri}</span></summary>${ic}</details>`;
const olcu = (l) => `<dl class="olcu">${l.filter((x) => x && x[1] != null && x[1] !== '').map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

let aranan = null;                                                     // listede aranıp bulunamayan son bildirim anahtarı
const acikD = new Set(); let sonId = '', tum = false; const gizli = new Set();
export function ayrinti(git, tip, id) {
  let v = bul(tip, id), mum = null, kl = null, birakildi = false; const kok = $('#uyg');
  if (sonId !== tip + id) { sonId = tip + id; acikD.clear(); gizli.clear(); tum = false; }
  const geri = `<button type="button" class="sim" data-geri aria-label="Geri">${S.geri}</button>`;
  if (!v) {
    // Bildirimden gelinmiş olabilir: eldeki liste eskiyse önce yenisi alınır, "artık yok" ancak ondan sonra denir.
    const hal = kurulumHali(D.kur), [coin, tf] = String(id).split('|'), taze = tip !== 'k' || aranan === id, bekle = !taze || ['yukleniyor', 'ilk'].includes(hal), bilinmez = ['ag', 'hata', 'eski'].includes(hal) || D.kur.ag, ad = /^[A-Z0-9]{1,20}$/i.test(coin) ? coin.toUpperCase() : '';
    if (!taze) kurulumYukle().finally(() => { aranan = id; if (!birakildi) git(); });
    const [bas, acik] = tip !== 'k' ? ['Kayıt bulunamadı', { t: 'Bu kayıt listede yok; silinmiş olabilir.', s: 'Tarama sonuçları sayfa yenilenince silinir. Yeniden tara.' }[tip] || ''] : bekle ? ['Yükleniyor', 'Kurulumlar alınıyor.'] : bilinmez ? ['Kurulum okunamadı', 'Güncel kurulum listesi alınamadı. Bağlantı gelince yeniden denenir.'] : ['Bu kurulum artık listede yok', `${ad ? `${ad} ${esc(tf || '')}: fiyat` : 'Fiyat'} bölgeden uzaklaşmış ya da kurulum geçersiz olmuş. Takibe aldıysan Takip ekranında durur.`];
    kok.innerHTML = `<main class="sayfa"><header class="bas geri">${geri}<h1 tabindex="-1">${bas}</h1></header><p class="metin" role="status">${acik}</p>${tip === 'k' && ad && !bekle ? satir(`${ad} coin analizi`, 'Bütün dilimler', `href="coin.html#${encodeURIComponent(ad)}"`) : ''}</main>`;
    return { ids: () => [], birak: () => { birakildi = true; }, guncelle: (tur) => { if ((tur === 'kurulum' && tip === 'k' && taze) || (tur === 'takip' && tip === 't' && bul(tip, id))) git(); } };
  }
  id = v.id;                                                           // bildirimdeki anahtar değişmişse bulunan kurulumunki
  const t = tip === 't', W = () => kok.clientWidth || 390, GH = () => Math.max(296, Math.min(400, innerHeight - 562));
  const yuzR = (p, r) => `${imzali((p / v.giris - 1) * 100, 1, '%')} · ${R(r)}`, P = () => paylar(v), pk = (x) => (x ? `%${x} kapanır` : '');
  const seviyeler = () => { if (v.giris == null) return []; const p = P(); return [['Giriş', v.giris, '', '', ''], ['Stop', v.stop, 'eksi', yuzR(v.stop, -1), ''], ...(v.erken ? [['Erken', v.erken, 'arti', yuzR(v.erken, v.erkenR), pk(p.erken)]] : []), ...(v.h2 !== v.h1 ? [['Hedef 1', v.h1, 'arti', yuzR(v.h1, v.rr1), pk(p.h1)], ['Hedef 2', v.h2, 'arti', yuzR(v.h2, v.rr2), pk(p.h2)]] : [['Hedef', v.h1, 'arti', yuzR(v.h1, v.rr1), pk(p.h1)]])]; };
  const ozetSag = () => (t ? (v.bekliyor && Number.isFinite(v.fiyat) ? `${konum(v)}<small>${esc(v.durum)}</small>` : `<b class="${v.bekliyor ? '' : renk(v.R)}">${R(v.R)}</b><small>${esc(v.durum)}</small>`)
    : `${v.giris == null ? `Puan ${v.puan} / 100` : konum(v)}<small>${eskiMi(v.fiyatAt, Date.now(), 120e3) ? 'son fiyat ' : ''}${zaman(v.fiyatAt)}</small>`);
  const fibNot = () => v.not || v.fib?.note || '';
  const dayanak = () => { const f = v.fib; if (!f || !Number.isFinite(f.invalidation)) return ''; const y = v.yon === 'long' ? 'altı' : 'üstü';
    return `<p class="metin alt0">Stop ${sayi(f.stop, v.hane)}: itkinin %88,6 geri çekilmesinin 0,2 ATR ${y}. Oraya varan fiyat bölgeyi geçip gitmiş sayılır ve işlem kapanır.</p>${f.invalidation !== f.stop ? `<p class="metin alt0">Geçersiz ${sayi(f.invalidation, v.hane)}: itkinin başladığı yer. Oraya varan fiyat itkiyi bütünüyle geri almış olur ve kurulumun dayanağı kalmaz; stop bundan önce gelir.</p>` : ''}`; };
  const cikis = () => (!v.erken ? (v.h2 === v.h1 ? 'Çıkış: hedefte tamamı kapanır.' : 'Çıkış: hedef 1\'de yarısı kapanır ve stop girişe çekilir, kalan hedef 2\'ye gider.') : `Çıkış: erken hedefte ${yuzde(v.pay * 100, 0)} kapanır ve stop girişe çekilir${v.uc ? `; hedef 1'de ${yuzde(v.uc * 100, 0)} daha kapanır, stop erken hedefe çekilir` : ''}; kalan hedef ${v.h2 !== v.h1 ? '2\'ye' : 'e'} gider.`);
  const klBolum = () => {
    if (t) { const l = v.ham.checklist?.items?.map((x) => ({ ...CHECKS.find((c) => c.id === x.id), ok: x.ok })).filter((x) => x.label); return l?.length ? bolum('Kontrol listesi', `${l.filter((x) => x.ok === true).length} / ${l.length}`, `<p class="metin alt0">Takibe alındığı andaki hâli.</p>${maddeler(l, v)}`, 'kl') : ''; }
    if (!kl) return '<div class="sat durgun">Kontrol listesi<span>hesaplanıyor</span></div>';
    if (kl.error) return `<div class="sat durgun"><span>Kontrol listesi yok<small>${esc(hataMetni(kl.error))}</small></span></div>`;
    return bolum('Kontrol listesi', `${kl.n} / ${kl.of}`, `<p class="metin alt0">12 aylık ölçümde madde sayısı iyi ile kötüyü ayırt etmedi.${kl.known < kl.of ? ` ${kl.of - kl.known} madde verisiz.` : ''}</p>${maddeler(kl.items, v)}`, 'kl');
  };
  const govde = () => {
    const w = v.ham, r = tip === 's' ? w : null, m = r?.mtf, tr = r?.trend, diger = r ? r.clusters.slice(1).filter((c) => c.score >= D.ayar.minScore).sort((a, b) => b.score - a.score).slice(0, 3) : [];
    const olculer = t ? [['Eklendi', zaman(w.addedAt)], ['Girildi', w.activeAt && zaman(w.activeAt)], ['Erken hedef', w.earlyAt && zaman(w.earlyAt)], ['Hedef 1', w.tp1At && zaman(w.tp1At)], ['Kapandı', w.closedAt && zaman(w.closedAt)], ['Eklenince fiyat', w.priceAtAdd && sayi(w.priceAtAdd, v.hane)], ['Etiket', w.label && esc(w.label)], ['Güncellendi', zaman(w.updatedAt)]]
      : [['ATR', sayi(v.atr, v.hane)], ['Puan', v.puan != null ? `${v.puan} / 100` : null], ['Dolma şansı', v.dolma != null && v.dolma < 1 ? `yaklaşık ${yuzde(v.dolma * 100, 0)}` : null], ['Uyumlu dilimler', m ? (m.direction === r.direction ? `${m.tfs.join(', ')} · ${m.score}` : 'çelişkili') : null], ['BTC\'ye göre', tr?.rsBtc != null ? `${imzali(tr.rsBtc, 1, '%')} · ${tr.rsSide > 0 ? 'güçlü' : 'zayıf'}` : null]];
    return `<div class="ozet"><div class="fiyat" data-f>${sayi(v.fiyat, v.hane)}</div><p data-oz>${ozetSag()}</p></div><div class="gk">${grafik(v, { w: W(), h: GH(), n: 66 })}</div>
    ${v.giris == null ? `<section class="cam"><p class="planyok"><b>Plan kurulamadı</b><small>${esc(v.planYok || '')}</small></p></section>` : `<section class="cam"><ul class="sev">${seviyeler().map(([a, p, c, r1, pay]) => `<li><button type="button" data-kopya="${p.toFixed(v.hane)}" aria-label="${a} ${sayi(p, v.hane)}, kopyala"><small>${a}</small><b class="${c}">${sayi(p, v.hane)}</b><small class="r">${r1}${pay ? `<span>${pay}</span>` : ''}</small>${S.kopya}</button></li>`).join('')}</ul>
    ${t ? `<input class="not" data-not aria-label="Not" autocomplete="off" placeholder="Not (ör. Bybit'te açtım, 0,5 risk)" value="${esc(w.note || '')}"><button type="button" class="dugme" data-cikar>${v.acik ? 'Takipten çıkar' : 'Kaydı sil'}</button>` : `<div class="alt">${takipDugmesi(v)}</div><div class="nd">${nedenHtml(v)}</div>`}</section>`}
    ${t ? '' : `<p class="metin uyari">${v.fib ? 'Bakılacak yer, sinyal değil. Bu kural geçmiş ölçümde kazandırmadı.' : 'Bakılacak yer, sinyal değil.'}</p>`}
    <div class="bolumler">${fibNot() ? bolum('Bölge neden burada?', '', `<p class="metin">${esc(cevir(fibNot()))}</p>${dayanak()}`, 'not') : ''}${(v.giris != null && !v.engel) || t ? klBolum() : ''}
    ${bolum(t ? 'Kayıt' : 'Ölçüler', '', `${olcu(olculer)}${v.giris == null || v.engel ? '' : `<p class="metin alt0">${cikis()}</p>`}`, 'olcu')}
    ${t ? ((w.signals || []).length ? bolum('Sinyaller', `${w.signals.length}`, `<p class="metin">${esc(w.signals.join(' · '))}</p>`, 'sin') : '') : r ? bolum('Sinyaller', `${r.best.signals.length}`, `<ul class="snl">${r.best.signals.map((s) => sinyal(s, v, r.candles, s === v.fib)).join('')}</ul>${r.signals.length > r.best.signals.length ? bolum('Kümenin dışındakiler', `${r.signals.length - r.best.signals.length}`, `<ul class="snl">${r.signals.filter((s) => !r.best.signals.includes(s)).map((s) => sinyal(s, v, r.candles)).join('')}</ul>`, 'sin2') : ''}`, 'sin') : bolum('Sinyal', '1', `<ul class="snl">${sinyal(w.sig, v, null, 1)}</ul>`, 'sin')}
    ${diger.length ? bolum('Diğer kümeler', `${diger.length}`, `<ul class="snl">${diger.map((c) => `<li class="sny"><p>${yon(c.direction)}<small>puan ${c.score}</small></p><small>${sayi(c.zone[0], v.hane)} – ${sayi(c.zone[1], v.hane)}</small><p>${c.signals.map((s) => esc(s.name)).join(' · ')}</p></li>`).join('')}</ul>`, 'kume') : ''}
    ${satir(`${esc(v.coin)} coin analizi`, '', `href="coin.html#${encodeURIComponent(v.coin)}"`)}</div>
    ${t ? '<p class="metin">Kâğıt üstünde izleme; emir göndermez.</p>' : ''}`;
  };
  kok.innerHTML = `<main class="sayfa ayr"><header class="bas geri">${geri}<h1 tabindex="-1" class="${adBoy(v.coin)}">${esc(v.coin)}<span>${v.tf}</span></h1>${yon(v.yon)}<button type="button" class="sim" data-menu aria-label="Grafik seçenekleri ve paylaş">${S.nokta}</button></header><div data-govde></div></main>`;
  const g = $('[data-govde]'), main = kok.firstChild;
  const ciz = () => { const y = scrollY; g.innerHTML = govde(); for (const d of $$('details[data-d]', g)) if (acikD.has(d.dataset.d)) d.open = true; if (y) scrollTo(0, y); };
  const al = (tur) => {
    const y = bul(tip, id); if (!y) { if (tur === 'takip' || tur === 'kurulum') git(); return; }
    const once = v; if (y.id !== v.id) { git(); return; } v = y; if (mum) v.mum = mum;
    if (tur === 'fiyat') { $('[data-f]', g).textContent = sayi(v.fiyat, v.hane); $('[data-oz]', g).innerHTML = ozetSag(); $('.gk', g).innerHTML = grafik(v, { w: W(), h: GH(), n: 66 }); const a = $('.alt', g), h = v.giris != null && !t && takipDugmesi(v); if (a && h && !a.querySelector('[data-al]:disabled') && once.yer !== v.yer) { a.innerHTML = h; $('.nd', g).innerHTML = nedenHtml(v); } return; }
    if (document.activeElement?.matches('.not')) return;             // not yazılırken yeniden çizme
    ciz();
  };
  g.addEventListener('toggle', (e) => { const d = e.target.dataset?.d; if (d) acikD[e.target.open ? 'add' : 'delete'](d); }, true);
  main.addEventListener('change', (e) => { if (e.target.matches('[data-not]')) { notYaz(id, e.target.value); haber('Not kaydedildi'); } });
  main.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-not]')) e.target.blur(); });
  main.addEventListener('click', async (e) => {
    const c = (s) => e.target.closest(s), b = c('[data-al]');
    if (b) { const r = await takibeAlDokun(b, () => (tip === 'k' ? kurulumuTakibeAl(id) : takibeAl(v.ham))); if (!r?.error && !birakildi) ciz(); }
    else if (c('[data-menu]')) menu();
    else if (c('[data-cikar]') && await onayla(v.acik ? 'Takipten çıkarılsın mı?' : 'Kayıt silinsin mi?', `${v.coin} ${v.tf} bütün cihazlarından silinir. Geri alınamaz.`, v.acik ? 'Çıkar' : 'Sil')) { birakildi = true; takiptenCikar(id); haber(`${v.coin} listeden çıkarıldı`); location.hash = 'takip'; }
  });

  const paylas = () => (t ? takipPaylas(v.ham, haber) : satirPaylas(tip === 's' ? v.ham : { ...satirOf({ ...v.ham, fiyat: v.fiyat }), candles: D.cache.get(`${v.instId}|${v.tf}`)?.candles || [], live: D.cache.get(`${v.instId}|${v.tf}`)?.live || null }, haber));
  function menu() {
    yaprakAc(`${v.coin} ${v.tf}`, `${satir('Gelişmiş grafik', 'Yakınlaştırma, yapı, yol engelleri', 'data-is="gelismis"')}${dalgaVar(v, 66) ? anahtar('Dalga çizgisi', 'İtki, A ve B noktaları', 'data-dalga', !document.body.classList.contains('dalgasiz')) : ''}${satir('Kart olarak paylaş', '', 'data-is="paylas"')}${satir('TradingView\'da aç', '', `href="${esc(tvAdres(v.coin))}" target="_blank" rel="noopener"`)}`, {
      kur: (k) => { k.addEventListener('click', (e) => { const is = e.target.closest('[data-is]')?.dataset.is; if (is === 'paylas') { paylas(); yaprakKapat(); } else if (is === 'gelismis') gelismis(); }); const dl = $('[data-dalga]', k); if (dl) dl.onchange = (e) => document.body.classList.toggle('dalgasiz', !e.target.checked); },
    });
  }
  /** Bugünkü lightweight-charts grafiği ve katmanları. */
  async function gelismis() {
    const s = D.ayar;
    yaprakAc(`${v.coin} ${v.tf} grafiği`, `<div class="lw"><p class="metin">Grafik yükleniyor</p></div>${anahtar('Yapı', 'Tepe dip etiketleri, BOS', 'data-k="showStructure"', s.showStructure)}${t ? '' : `${anahtar('Senaryo okları', 'Ana ve alternatif yol; tahmin değil', 'data-k="showScenario"', s.showScenario !== false)}${anahtar('Yol engelleri', 'Ters FVG, OB ve likidite', 'data-k="showPath"', s.showPath !== false)}`}${tip === 's' ? anahtar('Tüm sinyaller', 'Kümenin dışındakiler de', 'data-tum', tum) : ''}<div class="sgn"></div>`, { sinif: 'genis', kapan: destroyChart, kur: (k) => bagla(k) });
    async function bagla(k) {
      const el = $('.lw', k); let r;
      try { await kutuphane(); r = t ? await takipSatiri() : tip === 'k' ? await kurulumSatiri(v.ham) : v.ham; } catch (e) { el.innerHTML = `<p class="metin">Grafik açılamadı. ${esc(hataMetni(e.message))}</p>`; return; }
      const liste = () => (t ? r.sigs : tum ? r.signals : r.best.signals);
      const cizL = () => { if (!el.isConnected) return; el.innerHTML = ''; drawRow(el, r.candles, r.live, katmanlar(liste().filter((x) => !gizli.has(x.id)), r), t ? (r.live || r.candles.at(-1)).close : r.price); };
      const dugmeler = () => { $('.sgn', k).innerHTML = t || liste().length < 2 ? '' : `<p class="grup">Çizilen sinyaller</p>${liste().map((x) => anahtar(esc(x.name), '', `data-s="${esc(x.id)}"`, !gizli.has(x.id))).join('')}`; };
      if (!el.isConnected) return;
      dugmeler(); cizL();
      k.addEventListener('change', (e) => { const d = e.target.dataset; if (d.k) ayarla({ [d.k]: e.target.checked }); else if ('tum' in d) { tum = e.target.checked; dugmeler(); } else if (d.s) gizli[e.target.checked ? 'delete' : 'add'](d.s); cizL(); });
    }
  }
  async function takipSatiri() {
    const w = v.ham, m = await ayrintiMumu(v), all = m.live ? [...m.candles, m.live] : m.candles, A = '#3ddc97', K = '#ff8291', M = '#a78bfa';
    const c = (p, renk1, label, style) => ({ kind: 'hline', price: p, color: renk1, label, style }), isaret = (ts, text, color, alt) => { const i = all.findLastIndex((x) => x.time <= ts); return ts && i >= 0 ? [{ kind: 'marker', i, price: all[i].close, position: alt ? 'belowBar' : 'aboveBar', shape: alt ? 'arrowUp' : 'arrowDown', color, text }] : []; };
    return { coin: w.coin, tf: w.tf, candles: m.candles, live: m.live, sigs: [{ id: 'watch', name: 'Takip', type: 'watch', group: 'smc', direction: w.direction, strength: 1, draw: [c(w.entry, M, 'Giriş', 'solid'), c(w.stop, K, 'Stop', 'dashed'), ...(v.erken ? [c(v.erken, A, 'Erken', 'dotted')] : []), c(w.tp1, A, 'Hedef 1', 'dashed'), ...(w.tp2 !== w.tp1 ? [c(w.tp2, A, 'Hedef 2', 'dashed')] : []),
      ...isaret(w.addedAt, 'eklendi', M), ...isaret(w.activeAt, 'giriş', M, w.d === 1), ...isaret(w.earlyAt, 'erken', A), ...isaret(w.tp1At, 'hedef 1', A), ...isaret(w.closedAt, v.durum, (v.R ?? 0) < 0 ? K : A)] }] };
  }

  ciz();
  const mumAl = () => ayrintiMumu(v).then((m) => { if (birakildi) return; mum = mumDizi(m, t ? 1400 : 400); v.mum = mum; $('.gk', g).innerHTML = grafik(v, { w: W(), h: GH(), n: 66 }); }).catch(() => { if (birakildi || v.mum) return; v.mumHata = true; $('.gk', g).innerHTML = grafik(v, { w: W(), h: GH(), n: 66 }); });
  mumAl(); const sz = setInterval(() => { if (document.visibilityState === 'visible' && (!t || v.acik)) mumAl(); }, 60e3);
  if (!t && v.giris != null) { const r = tip === 's' ? v.ham : satirOf(v.ham); kontrolListesi(r).catch((e) => ({ error: e.message })).then((c) => { kl = c; if (tip === 's') kontrolYaz(r, c); if (!birakildi) ciz(); }); }
  const boy = () => { $('.gk', g).innerHTML = grafik(v, { w: W(), h: GH(), n: 66 }); }; addEventListener('resize', boy);
  return { ids: () => (t && !v.acik ? [] : [v.instId]), guncelle: (tur) => { if (!birakildi && ['fiyat', 'takip', 'hane', ...(tip === 'k' ? ['kurulum'] : [])].includes(tur)) al(tur); }, birak: () => { birakildi = true; clearInterval(sz); removeEventListener('resize', boy); } };
}
let kut = null;
const kutuphane = () => (window.LightweightCharts ? Promise.resolve() : (kut ||= new Promise((coz, at) => { const s = document.createElement('script'); s.src = 'lib/lightweight-charts.standalone.production.js'; s.onload = coz; s.onerror = () => { kut = null; at(new Error('dosya yüklenemedi')); }; document.head.append(s); })));
