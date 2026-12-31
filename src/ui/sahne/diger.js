// Diğer: öteki sayfalara bağlantılar, telefon bildirimi ekranı, ekran görüntüsü yorumu.
import { D, yay, ayarla, sunucuVar, ayarDegisti } from './durum.js?v=1';
import { analyzeScreenshot } from '../screenshot.js';
import { bulutAc } from './takip.js?v=1';
import { loadCloud } from '../../sync/cloud.js';
import { hataMetni } from './bicim.js?v=1';
import { esc } from '../format.js';
import { $, $$, S, haber, satir, anahtar } from './ortak.js?v=1';

let F = null;                                                         // src/ui/fi.js (izin ve abonelik mantığı); önceden yüklenir ki izin sorusu dokunuşun içinde çıksın
const yukle = import('../fi.js?v=2').then((m) => { F = m; return m; });
yukle.catch((e) => console.warn('Fi bildirimi:', e.message));
/** Telefonun bildirim servisi yanıt vermezse ekran beklemez. */
const izinDurumu = (m) => Promise.race([m.durum().catch(() => 'okunamadi'), new Promise((r) => setTimeout(() => r('okunamadi'), 5000))]);
/** D.bildirim: bu telefona takip haberi gelir mi? 'acik' | 'kapali' | null (bilinmiyor). Süre sayacı ve takip ekranı söz vermeden önce buna bakar. */
export async function bildirimBak() {
  if (!await sunucuVar()) return; const m = await yukle, [d, a] = await Promise.all([izinDurumu(m), m.ayarOku().catch(() => null)]);
  const y = d === 'okunamadi' || !a ? null : d === 'acik' && a.takip ? 'acik' : 'kapali'; if (y !== D.bildirim) { D.bildirim = y; yay('bildirim'); }
}
const bakSessiz = () => bildirimBak().catch(() => {});
bakSessiz(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') bakSessiz(); });
const DURUM = { okunamadi: 'Durum okunamadı',  acik: 'Açık', kapali: 'Kapalı', engelli: 'İzin kapalı', anaEkran: 'Ana ekrana eklemek gerekiyor', yok: 'Bu tarayıcı desteklemiyor' };

export function diger() {
  $('#uyg').innerHTML = `<main class="sayfa"><header class="bas"><h1 tabindex="-1">Diğer</h1></header>
  <div data-bil hidden>${satir('Bildirimler', '<span data-d>Bakılıyor</span>', 'href="#bildirim"')}</div>${satir('Coin analizi', 'Tek coin, bütün dilimler', 'href="coin.html"')}${satir('Sinyal geçmişi', 'Botun gönderdikleri ve sonuçları', 'href="signals.html"')}${satir('Ekran görüntüsü yorumu', 'Grafiği Claude yorumlar', 'href="#gorsel"')}
  <p class="grup">Ölçüm ve deneme</p>${satir('Ajan', 'Kâğıt üstünde işlem yapan ajan', 'href="agent.html"')}${satir('Backtest', '', 'href="backtest.html"')}${satir('Strateji laboratuvarı', '', 'href="lab.html"')}${satir('Parametre taraması', '', 'href="sweep.html"')}${satir('Momentum portföyü', '', 'href="momentum.html"')}
  <p class="grup">Öğrenme</p>${satir('Price action eğitimi', '', 'href="egitim.html"')}${satir('Pratik defteri', '', 'href="pratik.html"')}
  <p class="grup">Veri ve görünüm</p>${satir('Bulut kaydı', loadCloud() ? 'Açık' : D.sunucu ? 'Kapalı, liste Fi sunucusunda' : 'Kapalı, liste yalnız bu cihazda', 'data-bulut')}${satir('Klasik görünüm', 'Eski ekran, aynı kayıtlar', 'href="klasik.html"')}${satir('GitHub', '', 'href="https://github.com/mugiatama34/crypto_technical_analysis" target="_blank" rel="noopener"')}
  <p class="metin">Veri: <span data-borsa>${D.borsa}</span> USDT vadeli, açık veri. Grafik: <a href="https://www.tradingview.com/lightweight-charts/" target="_blank" rel="noopener">TradingView Lightweight Charts</a> (Apache-2.0). Elliott kural motoru ve OKX istemcisi <a href="https://github.com/klonnist/ew-setup-scanner" target="_blank" rel="noopener">klonnist/ew-setup-scanner</a> (MIT) kaynaklı. Yatırım tavsiyesi değildir; otomatik tespit hatalı olabilir.</p></main>`;
  $('[data-bulut]').onclick = bulutAc;
  sunucuVar().then(async (v) => { const e = $('[data-bil]'); if (!v || !e) return; e.hidden = false; const m = await yukle, d = DURUM[await izinDurumu(m)], s = $('[data-d]', e); if (s) s.textContent = d; }).catch(() => { const s = $('[data-d]'); if (s) s.textContent = 'Durum okunamadı'; });
  return { ids: () => [], guncelle: () => {} };
}

const NEDEN = { engelli: 'Bildirim izni kapalı. Telefonun ayarlarında Bildirimler, Fi yolundan izin ver, sonra buraya dön.', yok: 'Bu tarayıcı bildirim desteklemiyor.', okunamadi: 'Bu cihazın bildirim durumu okunamadı. Fi\'yi kapatıp yeniden aç.' };
export function bildirim() {
  const kok = $('#uyg'); let birakildi = false;
  kok.innerHTML = `<main class="sayfa"><header class="bas geri"><button type="button" class="sim" data-geri aria-label="Geri">${S.geri}</button><h1 tabindex="-1">Bildirimler</h1></header><div data-ic><p class="metin">Bakılıyor</p></div><p class="metin hataM" role="alert" hidden></p></main>`;
  const ic = $('[data-ic]'), hata = (m) => { const h = $('.hataM', kok); if (h) { h.textContent = m; h.hidden = !m; } };
  const ciz = async () => {
    if (!await sunucuVar()) { ic.innerHTML = '<p class="metin">Telefon bildirimi yalnız Fi sunucusundan açılan uygulamada çalışır. Şu an sunucuya ulaşılamıyor.</p>'; return; }
    const m = await yukle, [d, a] = await Promise.all([izinDurumu(m), m.ayarOku().catch(() => null)]); if (birakildi) return;
    const ust = d === 'acik' || d === 'kapali' ? anahtar('Bu telefona bildirim', DURUM[d], 'data-izin', d === 'acik')
      : d === 'anaEkran' ? '<div class="metin adim"><b>Bildirim için Fi\'yi ana ekrana ekle</b><ol><li>Safari\'de Paylaş düğmesine dokun</li><li>Ana Ekrana Ekle\'yi seç</li><li>Fi\'yi ana ekrandaki simgesinden aç, buraya dön</li></ol></div>' : `<p class="metin">${NEDEN[d]}</p>`;
    ic.innerHTML = `${ust}${a ? `<div class="${d === 'acik' ? '' : 'soluk'}"><p class="grup">Sunucu neyi izlesin?</p>${d === 'acik' ? '' : '<p class="metin alt0">Bu telefona bildirim gelmez. Ayarlar yine değiştirilebilir ve bildirimi açık öbür cihazlarında geçerli olur.</p>'}${anahtar('Takip listem', 'Takibe aldığın işlemde giriş, erken hedef, hedef ve stop görülünce, düzeltme süresi dolunca haber verir', 'data-ayar="takip"', a.takip)}${anahtar('Yeni kurulumlar', 'Fiyat bir Fib bölgesine yaklaşınca haber verir; Kurulum ekranını da besler', 'data-ayar="tarama"', a.tarama)}
      ${a.tarama ? `<div class="dilim"><p class="kucuk">Zaman dilimleri, yalnız yeni kurulumlar için. Takip listeni etkilemez.</p><div class="cips">${['15m', '1H', '4H'].map((t) => `<button type="button" data-tf="${t}" aria-pressed="${a.tfs.includes(t)}">${t}</button>`).join('')}</div>${a.tfs.includes('15m') ? '<p class="kucuk">15m açıkken günde yaklaşık 40 bildirim gelir.</p>' : ''}</div>` : ''}</div>` : '<p class="metin">Ayarlar okunamadı.</p>'}${d === 'acik' ? satir('Deneme bildirimi gönder', '', 'data-dene') : ''}`;
    ic.dataset.a = JSON.stringify(a); bakSessiz();
  };
  const yaz = async (y) => { const a = { ...JSON.parse(ic.dataset.a || '{}'), ...y }; hata(''); try { await F.ayarYaz({ takip: a.takip, tarama: a.tarama, tfs: a.tfs }); ayarDegisti(); } catch (e) { hata(`Kaydedilemedi. ${hataMetni(e.message, 'Fi sunucusuna')}`); } await ciz(); };
  kok.firstChild.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.dataset.ayar) { await yaz({ [t.dataset.ayar]: t.checked }); $(`[data-ayar="${t.dataset.ayar}"]`)?.focus({ preventScroll: true }); return; }
    if (!('izin' in t.dataset)) return;
    // iPhone izin penceresini yalnız dokunuşun içinde açar: F.ac() ilk iş olarak izni sorar, önünde hiçbir şey beklenmez.
    const is = t.checked ? F.ac() : F.kapat(); t.disabled = true; hata('');
    try { await is; } catch (err) { hata(`Olmadı. ${hataMetni(err.message, 'Fi sunucusuna')}`); }
    await ciz();
  });
  kok.firstChild.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-tf]'), d = e.target.closest('[data-dene]');
    if (b) { const a = JSON.parse(ic.dataset.a), t = b.dataset.tf, tfs = a.tfs.includes(t) ? a.tfs.filter((x) => x !== t) : ['15m', '1H', '4H'].filter((x) => x === t || a.tfs.includes(x)); if (!tfs.length) { haber('En az bir zaman dilimi kalmalı'); return; } await yaz({ tfs }); }
    else if (d) { d.disabled = true; try { const r = await F.dene(); haber(r.ulasan ? `Gönderildi, ${r.ulasan} cihaz` : 'Hiçbir cihaza ulaşmadı'); } catch (err) { hata(`Gönderilemedi. ${hataMetni(err.message, 'Fi sunucusuna')}`); } d.disabled = false; }
  });
  const don = () => { if (document.visibilityState === 'visible') ciz().catch(() => {}); }; document.addEventListener('visibilitychange', don); // ayarlardan izin verip dönünce
  ciz().catch((e) => { ic.innerHTML = ''; hata(`Bildirim durumu okunamadı. ${hataMetni(e.message, 'Fi sunucusuna')}`); });
  return { ids: () => [], guncelle: () => {}, birak: () => { birakildi = true; document.removeEventListener('visibilitychange', don); } };
}

// ---- ekran görüntüsü yorumu: anahtar yalnız bu cihazda, istek doğrudan Anthropic'e
const G = { blob: null, url: null, metin: '', iptal: null };
export function gorselVer(b) { if (!b?.type?.startsWith('image/')) return false; if (G.url) URL.revokeObjectURL(G.url); G.blob = b; G.url = URL.createObjectURL(b); return true; }
export function gorsel() {
  const kok = $('#uyg');
  kok.innerHTML = `<main class="sayfa"><header class="bas geri"><button type="button" class="sim" data-geri aria-label="Geri">${S.geri}</button><h1 tabindex="-1">Ekran görüntüsü yorumu</h1></header>
  <form class="form"><label class="birak tam"><input type="file" accept="image/*" class="gizli" aria-label="Görsel seç"><span data-on></span></label><label class="tam">Odak<select name="focus">${[['all', 'Genel teknik analiz'], ['ict', 'ICT / SMC'], ['ew', 'Elliott Wave'], ['fib', 'Fibonacci + harmonik'], ['pattern', 'Klasik formasyonlar']].map(([v, a]) => `<option value="${v}">${a}</option>`).join('')}</select></label>
  <label class="tam">Ek soru (isteğe bağlı)<input name="question" autocomplete="off" placeholder="4H'de giriş ve stop nerede?"></label><label class="tam">Anthropic API anahtarı<input type="password" name="apiKey" autocomplete="off" placeholder="sk-ant-…" value="${esc(D.ayar.apiKey || '')}"><small>Yalnız bu cihazda saklanır, istek doğrudan Anthropic'e gider. Anahtar yoksa görseli Claude sohbetine yapıştırabilirsin.</small></label>
  <button class="dugme bir tam"></button></form><p class="metin yorum" role="status"></p></main>`;
  const f = $('form', kok), b = $('button.tam', f), y = $('.yorum', kok), on = () => { $('[data-on]', f).innerHTML = G.url ? `<img src="${G.url}" alt="Seçilen grafik">` : 'Görsel seç ya da yapıştır'; b.disabled = !G.blob; b.textContent = G.iptal ? 'Durdur' : 'Yorumla'; y.textContent = G.metin; };
  on();
  $('input[type=file]', f).onchange = (e) => { if (gorselVer(e.target.files[0])) on(); };
  $('[name=apiKey]', f).onchange = (e) => ayarla({ apiKey: e.target.value.trim() });
  f.addEventListener('dragover', (e) => e.preventDefault()); f.addEventListener('drop', (e) => { e.preventDefault(); if (gorselVer(e.dataTransfer.files[0])) on(); });
  f.onsubmit = async (e) => {
    e.preventDefault(); if (G.iptal) { G.iptal.abort(); return; }
    const v = Object.fromEntries(new FormData(f)), apiKey = v.apiKey.trim(); ayarla({ apiKey });
    if (!apiKey) { y.textContent = G.metin = 'API anahtarı gerekli.'; return; } if (!G.blob) return;
    G.iptal = new AbortController(); G.metin = 'Yorumlanıyor'; on(); const yazi = () => { const p = $('.yorum'); if (p) p.textContent = G.metin; };
    try { await analyzeScreenshot({ apiKey, blob: G.blob, focus: v.focus, question: v.question.trim(), signal: G.iptal.signal, onText: (t) => { G.metin = t; yazi(); } }); }
    catch (err) { G.metin = err.name === 'AbortError' ? `${G.metin}\n\nDurduruldu.` : `Hata: ${err.message}`; }
    finally { G.iptal = null; if (f.isConnected) on(); }
  };
  return { ids: () => [], guncelle: (tur) => { if (tur === 'gorsel') on(); } };
}
