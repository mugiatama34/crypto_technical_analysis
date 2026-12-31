// İç içe sayımlar (src/scan/icice.js) ve sunucudaki gizli dilim taraması: bağ türleri, zincir, ters yön, `es`, listeye / bildirime sızmama.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { bagTuru, icIceBagla, icCanli, icZincir, icCumle, gizliTarayici } from '../src/scan/icice.js';
import { kurulumSirala, kurulumlarOf } from '../src/scan/setups.js';
import { kurulumBildirimi } from '../sunucu/cekirdek.mjs';
import { icRozet, icBolum, icKatmanlari } from '../src/ui/sahne/icice.js';
import { mumlar, SON } from './fixtures/fi-borsa.mjs';

const H = 3600e3, K = (tf, giris, bas, son, ek = {}) => ({ key: `A|${tf}|${ek.yon || 'long'}`, coin: 'A', instId: 'A-USDT-SWAP', tf, yon: 'long', giris, stop: giris - 4, h1: giris + 20, atr: { '1D': 8, '4H': 2, '1H': 1, '15m': 0.5 }[tf], uzak: 1, pts: [bas, [bas[0] + H, 130], [bas[0] + 2 * H, 110], son].map(([t, price]) => ({ time: t, price })), ...ek });
// 4H: giriş 100, son dönüş 100. saat. 1H: 110. saatte 101'den başlar. 15m: 1H'nin son dönüşünden sonra, girişinin yakınından başlar.
const dort = K('4H', 100, [0, 80], [100 * H, 120]), bir = K('1H', 104, [110 * H, 101], [120 * H, 112]), onbes = K('15m', 105.5, [125 * H, 104.5], [128 * H, 108]);

test('teyit: büyüğün son dönüşünden sonra ve girişine 1 ATR içinde başlayan küçük kurulum', () => {
  assert.equal(bagTuru(dort, bir), 'teyit');
  assert.equal(bagTuru(dort, K('1H', 104, [110 * H, 102.1], [120 * H, 112])), null);       // 1 ATR'den uzak
  assert.equal(bagTuru(dort, K('1H', 104, [100 * H, 101], [120 * H, 112])), null);          // son dönüşten sonra değil
  assert.equal(bagTuru(bir, dort), null); assert.equal(bagTuru(dort, { ...bir, coin: 'B' }), null); assert.equal(bagTuru(dort, { ...bir, tf: '4H' }), null);
});
test('aynı bölge: iki giriş arası en çok 0,5 büyük-ATR', () => {
  assert.equal(bagTuru(dort, K('1H', 101, [50 * H, 90], [90 * H, 112])), 'bolge');
  assert.equal(bagTuru(dort, K('1H', 101.1, [50 * H, 90], [90 * H, 112])), null);
});
test('ters yön ve aynı yapının iki dilimi (es) bağ sayılmaz; es mantığı değişmez', () => {
  assert.equal(bagTuru(dort, { ...bir, yon: 'short' }), null);
  assert.deepEqual(icIceBagla([dort, { ...bir, yon: 'short' }]).map((k) => k.ic), [undefined, undefined]);
  const ayni = { ...dort, key: 'A|1H|es', tf: '1H', atr: 1 }; assert.equal(bagTuru(dort, ayni), null);
  const l = kurulumSirala([dort, ayni]); assert.deepEqual([l.length, l[0].es.length], [1, 1]); assert.equal(icIceBagla(l)[0], l[0]);
  // Gizli dilimde görünen aynı yapı da
  assert.equal(icIceBagla([dort], [{ ...dort, key: 'A|15m|es', tf: '15m' }, { ...dort, key: 'A|1D|es', tf: '1D', atr: 8 }])[0].ic, undefined);
});
test('zincir: 4H › 1H › 15m her karttan aynı görünür; 1D üstte eklenir', () => {
  assert.equal(bagTuru(dort, onbes), null);                                                   // 15m yalnız 1H üzerinden bağlı
  const l = icIceBagla([dort, bir, onbes]); assert.deepEqual(l.map(icZincir), Array(3).fill('4H › 1H › 15m'));
  assert.deepEqual(l[0].ic.map((x) => [x.tf, x.tur, x.alt, x.anaTf, x.kart]), [['1H', 'teyit', true, '4H', true], ['15m', 'teyit', true, '1H', true]]);
  assert.match(icCumle(l[0].ic[1]), /^1H girişine yakın.*15m kurulumu/); assert.match(icCumle(l[1].ic[0]), /^4H girişine yakın.*1H kurulumu/);
  const g = icIceBagla([dort], [K('1D', 102, [-500 * H, 60], [-10 * H, 140]), bir, onbes])[0];
  assert.equal(icZincir(g), '1D › 4H › 1H › 15m'); assert.ok(g.ic.every((x) => !x.kart)); assert.equal(g.key, dort.key);
});
test('canlı fiyat: stopu geçilen halka ve ona tutunan düşer', () => {
  const k = icIceBagla([{ ...dort, stop: 90 }, bir, onbes])[0];
  assert.equal(icCanli(k, 105).length, 2);
  assert.deepEqual(icCanli(k, 101).map((x) => x.tf), ['1H']);                                 // 15m stopu 101,5
  assert.equal(icCanli(k, 99.9).length, 0); assert.equal(icCanli(k, 124.5).length, 0);
});
test('gösterim: bağ yoksa hiçbir şey; varsa rozet, satırlar ve kapalı çizim katmanı', () => {
  assert.equal(icRozet({ ic: [] }) + icBolum({}), ''); assert.deepEqual(icKatmanlari({}), []);
  const v = { ...icIceBagla([dort, bir], [onbes])[0], hane: 2 }, b = icBolum(v);
  assert.match(icRozet(v), /4H › 1H › 15m/); assert.match(b, /href="#ayrinti\/k\/A%7C1H%7Clong"/); assert.doesNotMatch(b, /15m%7C/); assert.match(b, /Listede kartı yok/); assert.match(b, /ölçülmedi/);
  const [a] = icKatmanlari(v); assert.deepEqual([a.kume, a.cizgi[0].p.length, a.seviye[0].f], ['cizim', 4, 104]); assert.equal(icKatmanlari({ ...icIceBagla([dort, bir])[1], hane: 2 }).length, 0);
});
test('bildirim: bağ varsa tek satır eklenir, yoksa metin aynı', () => {
  const a = { key: 'x', coin: 'A', tf: '4H', stage: 'zone', price: 100, sig: { direction: 'long', entry: 100, stop: 96, target: 120 } }, y = (k) => kurulumBildirimi(a, k).govde;
  assert.equal(y(icIceBagla([dort])[0]), y(dort)); const g = y(icIceBagla([dort], [bir])[0]).split('\n').filter((s) => !y(dort).split('\n').includes(s));
  assert.deepEqual(g, ['İç içe: 4H › 1H, aynı yönde']);
});

const kart = () => kurulumlarOf({ coin: 'A', instId: 'A-USDT-SWAP', tf: '4H', candles: mumlar('4H'), live: null });
test('gizli tarama: yalnız kartı olan coin; 15m sayımın mumundan, 1D saatte bir; hata ve yavaşlık bağı eksiltir', async () => {
  let t = SON + 30e3, istek = []; const cek = async (id, tf, n) => { istek.push(tf); return { candles: mumlar(tf).slice(-n), live: null }; }, T = gizliTarayici(cek, () => t), [k] = kart();
  assert.deepEqual(await T.ara([], ['1H', '4H']), []); assert.equal(istek.length, 0);
  await T.altMum(k.instId, '15m', 60); istek = [];
  const g = await T.ara([k], ['1H', '4H']); assert.deepEqual(istek, ['1D']); assert.equal(T.ek, 1);
  assert.deepEqual(icIceBagla([k], g)[0].ic.map((x) => [x.tf, x.tur]), [['15m', 'teyit']]);
  t += 15 * 60e3; istek = []; await T.ara([k], ['1H', '4H']); assert.deepEqual(istek, ['15m']);
  t += 50 * 60e3; istek = []; await T.ara([k], ['1H', '4H']); assert.deepEqual(istek.sort(), ['15m', '1D']);
  assert.deepEqual(await gizliTarayici(async () => { throw new Error('Bybit'); }).ara([k], ['1H', '4H']), []);
  assert.deepEqual(await gizliTarayici(() => new Promise(() => {})).ara([k], ['1H', '4H'], 20), []);
});

/** Gerçek servis, sentetik borsa: ilk tur sayılmasın diye tarama kaydı hazır verilir. */
async function servis(ayar, ek = {}) {
  const depo = mkdtempSync(join(tmpdir(), 'fi-icice-')), port = await new Promise((c) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => c(p)); }); });
  const yaz = (a, v) => writeFileSync(join(depo, a), JSON.stringify(v));
  yaz('ayar.json', ayar); yaz('tarama.json', { kaynak: 'bybit', baslangic: 1, fibAlerts: {} });
  yaz('abonelikler.json', [{ endpoint: 'https://web.push.apple.com/deneme', keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' } }]);
  const c = spawn(process.execPath, ['--import', new URL('./fixtures/fi-borsa.mjs', import.meta.url).href, new URL('../sunucu/servis.mjs', import.meta.url).pathname], { env: { ...process.env, FI_BORSA: '1', FI_DEPO: depo, FI_PORT: String(port), ...ek } }); let l = '';
  c.stdout.on('data', (x) => { l += x; }); c.stderr.on('data', (x) => { l += x; });
  try {
    for (let i = 0; i < 100 && !/tarama: /.test(l); i++) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, 300));
    const j = await (await fetch(`http://127.0.0.1:${port}/api/kurulumlar`)).json(), h = join(depo, 'hoca-kayit.jsonl');
    return { j, l, push: l.split('PUSH').length - 1, alarm: Object.keys(JSON.parse(readFileSync(join(depo, 'tarama.json'), 'utf8')).fibAlerts), hoca: existsSync(h) ? readFileSync(h, 'utf8') : '' };
  } finally { c.kill(); rmSync(depo, { recursive: true, force: true }); }
}
test('sunucu: gizli dilimin kartı listeye, bildirime ve hoca kaydına sızmaz; Bybit hatası taramayı bozmaz', async () => {
  const A = { takip: true, tarama: true, tfs: ['1H', '4H'], coinler: [] }, [s, b, u] = await Promise.all([servis(A), servis(A, { FI_BOZUK: '15m,1D' }), servis({ ...A, tfs: ['15m', '4H'] })]);
  assert.deepEqual(s.j.kurulumlar.map((k) => k.tf), ['4H'], s.l); assert.equal(s.j.uzakStop.length, 0);
  assert.deepEqual(s.j.kurulumlar[0].ic.map((x) => [x.tf, x.tur, !!x.kart]), [['15m', 'teyit', false]]);
  assert.deepEqual([s.alarm.length, s.push], [1, 1]); assert.ok(s.alarm[0].startsWith('A|4H|')); assert.doesNotMatch(s.hoca, /15m|1D/);
  assert.deepEqual([b.j.kurulumlar.length, b.j.kurulumlar[0].ic, b.j.hata, b.push], [1, undefined, null, 1]);
  assert.deepEqual(u.j.kurulumlar.map((k) => k.tf).sort(), ['15m', '4H']); assert.ok(u.j.kurulumlar.every((k) => k.ic[0].kart)); assert.equal(u.push, 2);   // açık dilim kartıyla bağlanır
});
test('aynı itkiyi iki dilimde saymak bağ değildir: baş ve uç aynı, A yarım saat kaymış (OP 30.12.2026)', async () => {
  const { bagTuru: b, ayniItki } = await import('../src/scan/icice.js'), H = 3600e3, p = (h, price) => ({ time: h * H, price });
  const ust = { coin: 'OP', yon: 'long', tf: '1H', atr: 0.0006, giris: 0.0628, pts: [p(0, 0.06043), p(8, 0.06656), p(10, 0.06403), p(12, 0.06615)] }, alt = { ...ust, tf: '15m', atr: 0.0003, giris: 0.0629, pts: [p(0, 0.06043), p(8, 0.06656), p(10.5, 0.06394), p(12, 0.06615)] };
  assert.equal(ayniItki(ust, alt), true); assert.equal(b(ust, alt), null);
  const baska = { ...alt, pts: [p(3, 0.0620), ...alt.pts.slice(1)] }; assert.equal(ayniItki(ust, baska), false); assert.equal(b(ust, baska), 'bolge');
});
