#!/usr/bin/env node
// Fi sunucu servisi: Bybit fiyatını canlı dinler (WebSocket), takip listesindeki olayları ve yeni Fib kesişimi kurulumlarını telefona
// Web Push ile bildirir. Yalnız 127.0.0.1'i dinler; dışarıya Caddy gizli adresin altında açar. Emir göndermez, borsa anahtarı yoktur.
// Ortam: FI_DEPO (durum klasörü), FI_PORT, FI_ILETISIM (VAPID iletişim adresi), FI_ILK (taranan coin sayısı, vars. 50).
//   GET  api/durum · api/acik-anahtar · api/ayar · api/kurulumlar     POST api/abone · api/abone-sil · api/ayar · api/takip · api/dene
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, appendFileSync, renameSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { igneBakici } from './igne.mjs';
import { yolla, vapidUret, abonelikTemizle } from './push.mjs';
import { AYAR0, ayarTemizle, belgeBirlestir, seviyeGecildi, takipAdimi, ilkMumGerek, ilkEkle, takipBildirimi, ozetle, bildirilenler, taranacaklar, hocaSatiri, bildirilecekler, tekBildirim } from './cekirdek.mjs';
import { TIMEFRAMES } from '../src/data/okx.js';
import { getCandles, getTopCoins, getSozlesmeler, sembolBul } from '../src/data/bybit.js';
import { barsFor } from '../src/scan/scanner.js';
import { watchGroups, dolumMumlari } from '../src/watch/refresh.js?v=1';
import { isOpen } from '../src/watch/watch.js?v=12';
import { fibAlerts, clustersOf, FIB_ALERT_DEFAULTS } from '../bot/fibalert.js';
import { hepsiAlt, kurulumSirala, ayir, FI_KURAL } from '../src/scan/setups.js';
import { icIceBagla, gizliTarayici } from '../src/scan/icice.js';

const env = process.env, DEPO = env.FI_DEPO || '/var/lib/fi', ILK = +(env.FI_ILK || 50), ILETISIM = env.FI_ILETISIM || 'https://example.com';
mkdirSync(DEPO, { recursive: true });
const oku = (ad, yoksa) => { try { return JSON.parse(readFileSync(join(DEPO, ad), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return yoksa; throw e; } };
const yaz = (ad, v) => { const y = join(DEPO, ad); writeFileSync(`${y}.tmp`, JSON.stringify(v), { mode: 0o600 }); renameSync(`${y}.tmp`, y); };
const log = (...a) => console.log(...a);

let vapid = oku('vapid.json', null);
if (!vapid) { vapid = vapidUret(); yaz('vapid.json', vapid); }      // bir kez; değişirse bütün abonelikler ölür
let aboneler = oku('abonelikler.json', []), belge = oku('takip.json', { items: [], deleted: [] }), defter = oku('defter.json', {});
let ayar = ayarTemizle(oku('ayar.json', AYAR0)), tarama = oku('tarama.json', null);
const canli = { son: 0, taramaBitti: 0, taramaSn: null, coin: 0, hata: null };

// ---------- bildirim ----------
async function bildir(veri) {
  const sonuc = await Promise.all([...aboneler].map(async (a) => {
    for (let i = 0; ; i++) {
      const r = await yolla(a, veri, { vapid, iletisim: ILETISIM });
      if (r.olu) { aboneler = aboneler.filter((x) => x.endpoint !== a.endpoint); yaz('abonelikler.json', aboneler); }
      if (r.ok || r.olu || i >= 3 || (typeof r.durum === 'number' && r.durum < 500 && r.durum !== 429)) { if (!r.ok) log(`bildirim: gitmedi (${r.durum})`); return r; }
      await new Promise((s) => setTimeout(s, 2000 * 3 ** i));
    }
  }));
  return { cihaz: sonuc.length, ulasan: sonuc.filter((r) => r.ok).length, durumlar: sonuc.map((r) => r.durum) };
}

// ---------- takip listesi ----------
let takipSuruyor = null;
function takip() { return (takipSuruyor ||= takipKos().catch((e) => { log(`takip: ${e.message}`); return 0; }).finally(() => { takipSuruyor = null; })); }
async function takipKos() {
  const mumlar = new Map();
  for (const g of watchGroups(belge.items, Date.now())) {
    try { const r = await getCandles(g.instId, TIMEFRAMES[g.tf], g.need); mumlar.set(g.key, r.live ? [...r.candles, r.live] : r.candles); } catch { /* sonraki turda */ }
  }
  const alt = new Map();
  for (const w of belge.items) {
    const t = Date.now(), g = ilkMumGerek(w, t);
    if (!g) continue;
    try { const ms = TIMEFRAMES[g.tf].ms, r = await getCandles(w.instId, TIMEFRAMES[g.tf], Math.min(600, Math.ceil((t - g.bas) / ms) + 2)); alt.set(w.id, r.live ? [...r.candles, r.live] : r.candles); } catch { /* sonraki turda */ }
  }
  // Girişin dolduğu mumda hedefe de değilmişse sıra dakikalık mumlardan okunur
  const dolum = new Map(), su = Date.now(), kayitlar = belge.items.map((w) => ilkEkle(w, alt, su));
  for (const [key, cs] of mumlar) for (const [id, l] of await dolumMumlari(kayitlar, key, cs, su, async (id2, tf, n) => { const r = await getCandles(id2, TIMEFRAMES[tf], n); return r.live ? [...r.candles, r.live] : r.candles; })) dolum.set(id, l);
  // Buradan sonrası eşzamanlı: telefondan gelen belge araya giremez.
  const r = takipAdimi(belge, defter, mumlar, Date.now(), alt, dolum);
  if (!r.degisti) return 0;
  belge = r.belge; defter = r.defter;
  yaz('defter.json', defter); yaz('takip.json', belge);               // önce defter: aynı olay iki kez gitmesin
  if (r.notlar.length) log(`takip: ${r.notlar.length} olay`);
  if (ayar.takip) for (const n of r.notlar) await bildir(takipBildirimi(n, belge.items.find((w) => w.id === n.id)));
  return r.notlar.length;
}
// Canlı fiyat bir seviyeye değince: Bybit mumuna işlenmesi birkaç saniye sürebilir, olay çıkana kadar üç kez bakılır.
let gecisSuruyor = false;
async function gecis() {
  if (gecisSuruyor) return;
  gecisSuruyor = true;
  try { for (const ms of [500, 3000, 6000]) { await new Promise((s) => setTimeout(s, ms)); if (await takip()) break; } } finally { gecisSuruyor = false; }
}

// ---------- yeni kurulumlar (Fib kesişimi 0,618×1,272; bot/fibalert.js ile aynı kural) ----------
let bolgeler = [], kurulumlar = [], uzakStop = [], gizli = [], coinler = [], taramaSuruyor = false;
const satir = async (c, tf) => { const r = await getCandles(c.instId, TIMEFRAMES[tf], barsFor(tf)); return { coin: c.coin, instId: c.instId, tf, candles: r.candles, live: r.live }; };
// Hoca kontrolünün ileriye dönük kaydı: kurulum bölgede ilk görüldüğünde işaretleri saklanır. Yalnız ölçüm için; bildirimi ve listeyi etkilemez.
let kayitli = null;
function hocaKaydet(l, now) {
  try {
    if (!kayitli) { let m = ''; try { m = readFileSync(join(DEPO, 'hoca-kayit.jsonl'), 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; } kayitli = new Set(m.split('\n').flatMap((x) => { try { return [JSON.parse(x).key]; } catch { return []; } })); }
    const y = l.filter((k) => k.bolgede && !kayitli.has(k.key)).map((k) => hocaSatiri(k, now));
    if (y.length) appendFileSync(join(DEPO, 'hoca-kayit.jsonl'), y.map((x) => `${JSON.stringify(x)}\n`).join(''), { mode: 0o600 });
    for (const x of y) kayitli.add(x.key);
  } catch (e) { log(`hoca kaydı: ${e.message}`); }
}
// Dalgaların içi alt dilimde sayılır (4H → 1H, 15m · 1H → 15m, 5m); yalnız kurulumu olan satır için çekilir.
const altli = (s, sure = 5000) => hepsiAlt(s, async (d, n) => { const r = await icice.altMum(s.instId, d, n); return r.live ? [...r.candles, r.live] : r.candles; }, FI_KURAL, sure);
// İç içe sayımlar: açık olmayan dilimler (1D, 15m) yalnız kartı olan coinlerde, yalnız bağ için bakılır. `gizli` listeye, bildirime ve hoca kaydına girmez.
const icice = gizliTarayici((instId, tf, n) => getCandles(instId, TIMEFRAMES[tf], n));
const bagli = () => icIceBagla(kurulumlar, gizli, kurulumSirala(kurulumlar));
const igne = igneBakici();
const arada = new Map();                                                 // tarama sürerken bolgeyeBak'ın yenilediği satırlar
async function tara() {
  if (taramaSuruyor || !ayar.tarama) return;
  taramaSuruyor = true;
  const t0 = Date.now();
  try {
    coinler = taranacaklar(await getTopCoins(Infinity), ILK, ayar.coinler);
    const isler = coinler.flatMap((c) => ayar.tfs.map((tf) => [c, tf])), satirlar = [];
    let hata = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { for (let j; (j = isler.shift());) { try { satirlar.push(await satir(...j)); } catch { hata++; } } }));
    const now = Date.now(), ilk = tarama?.kaynak !== 'bybit'; // ilk kurulum ya da kaynak değişti: birikmiş kurulumlar sessizce işaretlenir
    if (ilk) tarama = { kaynak: 'bybit', baslangic: now, fibAlerts: {} };
    const adaylar = fibAlerts(satirlar, tarama, now, { tfs: ayar.tfs, max: ilk ? 1e9 : 20, fib: FI_KURAL.fib });
    bolgeler = satirlar.flatMap((s) => clustersOf(s, FI_KURAL).map((k) => ({ key: k.key, instId: s.instId, coin: s.coin, tf: s.tf, entry: k.sig.entry, atr: k.atr })));
    const m = await getSozlesmeler().catch(() => null);          // fiyat hanesi Bybit'in fiyat adımından
    const yeni = [], son = Date.now() + 25e3; arada.clear();         // alt dilimler toplam en çok 25 sn bekletir
    for (let i = 0; i < satirlar.length; i += 6) yeni.push(...(await Promise.all(satirlar.slice(i, i + 6).map((s) => altli(s, Math.min(5000, son - Date.now()))))).flat());
    const gz = await icice.ara(ayir(yeni).kartlar, ayar.tfs), ekIstek = icice.ek;
    for (const [a, l] of arada) { const [c, tf] = a.split('|'); yeni.splice(0, yeni.length, ...yeni.filter((k) => k.coin !== c || k.tf !== tf), ...l); }
    // Stopu uzak olanlar ayrı listede: bildirime ve hoca kaydına girmez
    ({ kartlar: kurulumlar, uzakStop } = ayir(yeni.map((k) => ({ ...k, hane: m?.get(`${k.coin}USDT`)?.hane ?? null })))); gizli = gz;
    await igne.bak(kurulumlar); kurulumlar = igne.ekle(kurulumlar);   // Binance'te aynı yerde mi; en çok 4 sn bekletir
    const alarmlar = tekBildirim(bildirilecekler(adaylar, kurulumlar, tarama).filter((a) => a.stage === 'zone' || !tarama.fibAlerts[a.key]?.stages?.includes('zone')), kurulumlar, tarama);
    hocaKaydet(kurulumlar, now);
    yaz('tarama.json', tarama);
    Object.assign(canli, { taramaBitti: now, taramaSn: Math.round((now - t0) / 1000), coin: coinler.length, hata: hata || null });
    log(`tarama: ${satirlar.length} satır, ${hata} hata, ${canli.taramaSn} sn, bölge ${bolgeler.length}, iç içe ${ekIstek} ek istek, ${ilk ? `ilk tur, ${alarmlar.length} kurulum sessizce işaretlendi` : `${alarmlar.length} bildirim`}`);
    abonelikYenile();
    if (!ilk) for (const b of ozetle(alarmlar, 3, bagli())) await bildir(b);
  } catch (e) { canli.hata = e.message; log(`tarama: ${e.message}`); } finally { taramaSuruyor = false; }
}
const sonBakis = new Map();
async function bolgeyeBak(b) {                                          // canlı fiyat bölgeye girdi → o satır yeniden çekilir, aynı kuralla doğrulanır
  if (Date.now() - (sonBakis.get(b.key) || 0) < 60e3) return;
  sonBakis.set(b.key, Date.now());
  try {
    const s = await satir(b, b.tf);
    const hepsi = igne.ekle((await altli(s)).map((x) => ({ ...x, hane: [...kurulumlar, ...uzakStop].find((y) => y.coin === x.coin)?.hane ?? null }))), { kartlar: k, uzakStop: u } = ayir(hepsi), gz = k.length ? await icice.ara(k, ayar.tfs, 2000) : [];
    if (gz.length) gizli = [...gizli.filter((x) => x.coin !== b.coin), ...gz];
    arada.set(`${b.coin}|${b.tf}`, hepsi); uzakStop = [...uzakStop.filter((x) => x.coin !== b.coin || x.tf !== b.tf), ...u]; kurulumlar = [...kurulumlar.filter((x) => x.coin !== b.coin || x.tf !== b.tf), ...k]; hocaKaydet(k, Date.now());
    const adaylar = fibAlerts([s], tarama, Date.now(), { tfs: [b.tf], fib: FI_KURAL.fib }), alarmlar = tekBildirim(bildirilecekler(adaylar, k, tarama), kurulumlar, tarama);
    if (adaylar.length) yaz('tarama.json', tarama);
    if (!alarmlar.length) return;
    log('canlı: bölge bildirimi');
    for (const x of ozetle(alarmlar, 3, bagli())) await bildir(x);
  } catch (e) { log(`canlı: ${e.message}`); }
}

// ---------- canlı fiyat ----------
let ws = null, aboneInst = new Set(), bekleme = 1000, sozlesmeler = null;
const sembolden = new Map();                                            // Bybit sembolü → [{ instId, carpan }]
const fiyatlar = new Map();
const istenen = () => new Set([...belge.items.filter(isOpen).map((w) => w.instId), ...(ayar.tarama ? bolgeler.map((b) => b.instId) : [])]);
function abonelikYenile() {
  if (ws?.readyState !== 1) return;
  if (!sozlesmeler) { getSozlesmeler().then((m) => { sozlesmeler = m; abonelikYenile(); }).catch((e) => { log(`sözleşmeler: ${e.message}`); setTimeout(abonelikYenile, 30e3); }); return; }
  const yeni = istenen(), once = new Set(sembolden.keys());
  sembolden.clear();
  for (const instId of yeni) {
    const s = sembolBul(instId.replace(/-USDT-SWAP$/, ''), sozlesmeler);
    if (s) sembolden.set(s.sembol, [...(sembolden.get(s.sembol) || []), { instId, carpan: s.carpan }]);
  }
  // Her sembol ayrı istek: biri geçersizse Bybit bütün isteği reddeder.
  const yolla = (op, l) => l.forEach((s) => ws.send(JSON.stringify({ op, args: [`tickers.${s}`] })));
  yolla('subscribe', [...sembolden.keys()].filter((s) => !once.has(s)));
  yolla('unsubscribe', [...once].filter((s) => !sembolden.has(s)));
  for (const x of aboneInst) if (!yeni.has(x)) fiyatlar.delete(x);
  aboneInst = yeni;
}
function fiyatGeldi(instId, p) {
  const once = fiyatlar.get(instId); fiyatlar.set(instId, p); canli.son = Date.now();
  if (seviyeGecildi(belge.items, instId, once, p)) gecis();
  if (ayar.tarama && tarama) for (const b of bolgeler) {
    if (b.instId === instId && Math.abs(p - b.entry) <= FIB_ALERT_DEFAULTS.zoneAtr * b.atr && !tarama.fibAlerts[b.key]?.stages.includes('zone')) bolgeyeBak(b);
  }
}
function baglan() {
  const s = ws = new WebSocket('wss://stream.bybit.com/v5/public/linear');
  let sonMesaj = Date.now(), bitti = false;
  const nabiz = setInterval(() => { if (Date.now() - sonMesaj > 45e3) return bitir(); if (s.readyState === 1) s.send('{"op":"ping"}'); }, 20e3);
  const bitir = () => {
    if (bitti) return;
    bitti = true; clearInterval(nabiz); aboneInst = new Set(); sembolden.clear(); fiyatlar.clear();
    try { s.close(); } catch { /* zaten kapalı */ }
    log(`canlı fiyat: bağlantı koptu, ${bekleme / 1000} sn sonra yeniden`);
    setTimeout(baglan, bekleme); bekleme = Math.min(bekleme * 2, 60e3);
  };
  s.addEventListener('open', () => { log('canlı fiyat: bağlandı'); abonelikYenile(); takip(); });
  s.addEventListener('message', (e) => {
    sonMesaj = Date.now(); bekleme = 1000;
    try {
      const m = JSON.parse(e.data);
      if (m.success === false) return log(`canlı fiyat: ${m.ret_msg}`);
      const p = +m.data?.lastPrice;                                        // değişmediyse mesajda yok
      if (p > 0) for (const x of sembolden.get(m.data.symbol) || []) fiyatGeldi(x.instId, p / x.carpan);
    } catch { /* bozuk mesaj */ }
  });
  s.addEventListener('close', bitir); s.addEventListener('error', bitir);
}

// ---------- HTTP ----------
const EN_COK = 2 * 1024 * 1024;
const govde = async (q) => { let n = 0; const p = []; for await (const c of q) { n += c.length; if (n > EN_COK) throw Object.assign(new Error('çok büyük'), { kod: 413 }); p.push(c); } return JSON.parse(Buffer.concat(p).toString() || '{}'); };
async function yanitla(q) {
  const yol = `${q.method} ${q.url.split('?')[0]}`;
  if (yol === 'GET /api/durum') return { fi: 1, cihaz: aboneler.length, takip: belge.items.filter(isOpen).length, canliFiyatSnOnce: canli.son ? Math.round((Date.now() - canli.son) / 1000) : null, izlenen: aboneInst.size, bolge: bolgeler.length, tarama: { bitti: canli.taramaBitti || null, sn: canli.taramaSn, coin: canli.coin, hata: canli.hata } };
  if (yol === 'GET /api/acik-anahtar') return { anahtar: vapid.acik };
  if (yol === 'GET /api/ayar') return ayar;
  if (yol === 'GET /api/kurulumlar') return { acik: ayar.tarama, tfs: ayar.tfs, coin: canli.coin, bitti: canli.taramaBitti || null, hata: canli.hata, kurulumlar: ayar.tarama ? icIceBagla(kurulumSirala(kurulumlar.filter((k) => ayar.tfs.includes(k.tf))), gizli) : [], uzakStop: ayar.tarama ? kurulumSirala(uzakStop.filter((k) => ayar.tfs.includes(k.tf))) : [], bildirilen: bildirilenler(tarama, Date.now()) };
  if (q.method !== 'POST') return null;
  // Başka bir sitenin formu bu uçlara yazamasın: JSON başlığı ön kontrol (CORS) gerektirir.
  if (!String(q.headers['content-type'] || '').startsWith('application/json')) throw Object.assign(new Error('JSON bekleniyor'), { kod: 415 });
  const v = await govde(q);
  if (yol === 'POST /api/abone') {
    const a = abonelikTemizle(v.abonelik);
    if (!a) throw Object.assign(new Error('abonelik geçersiz'), { kod: 400 });
    aboneler = [...aboneler.filter((x) => x.endpoint !== a.endpoint && x.endpoint !== v.eski), a].slice(-10); yaz('abonelikler.json', aboneler);
    return { tamam: true };
  }
  if (yol === 'POST /api/abone-sil') { aboneler = aboneler.filter((x) => x.endpoint !== v.endpoint); yaz('abonelikler.json', aboneler); return { tamam: true }; }
  if (yol === 'POST /api/ayar') {
    const once = JSON.stringify(ayar); ayar = ayarTemizle(v, ayar); yaz('ayar.json', ayar);
    if (JSON.stringify(ayar) !== once) { bolgeler = bolgeler.filter((b) => ayar.tfs.includes(b.tf)); abonelikYenile(); tara(); }
    return ayar;
  }
  if (yol === 'POST /api/takip') { belge = belgeBirlestir(v, belge); yaz('takip.json', belge); abonelikYenile(); setTimeout(takip, 100); return belge; }
  if (yol === 'POST /api/dene') return bildir({ baslik: 'Fi: deneme bildirimi', govde: 'Bildirimler çalışıyor.', etiket: 'dene', adres: 'index.html' });
  return null;
}
createServer(async (q, y) => {
  let kod = 200, v;
  try { v = await yanitla(q); if (v == null) { kod = 404; v = { hata: 'yok' }; } } catch (e) { kod = e.kod || (e instanceof SyntaxError ? 400 : 500); v = { hata: e.message }; if (kod === 500) log(`api: ${e.message}`); }
  y.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); y.end(JSON.stringify(v));
}).listen(+(env.FI_PORT || 8792), '127.0.0.1');

// ---------- zamanlama ----------
baglan();
setInterval(takip, 60e3);                                               // güvenlik ağı + süreye bağlı olaylar
const CEYREK = 15 * 60e3;
(function sonraki() { setTimeout(() => { tara(); sonraki(); }, CEYREK - (Date.now() % CEYREK) + 4000); })();
tara();
