import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const kod = readFileSync(new URL('../kisi.js', import.meta.url), 'utf8');
function ac(pathname, depo) {
  class Storage { getItem(k) { return depo.has(k) ? depo.get(k) : null; } setItem(k, v) { depo.set(k, String(v)); } removeItem(k) { depo.delete(k); } }
  vm.runInNewContext(kod, { Storage, location: { pathname } }); return new Storage();
}
test('kişi adresi: aynı tarayıcıda listeler karışmaz, ana adresin kayıtları aynen kalır', () => {
  const d = new Map([['liste', 'benim']]), a = `/k-${'a'.repeat(32)}/`, b = `/k-${'b'.repeat(32)}/index.html`;
  const ana = ac('/0123456789abcdef0123456789abcdef/', d), bir = ac(a, d), iki = ac(b, d);
  assert.equal(ana.getItem('liste'), 'benim'); assert.equal(bir.getItem('liste'), null);
  bir.setItem('liste', '1'); iki.setItem('liste', '2');
  assert.deepEqual([ana.getItem('liste'), bir.getItem('liste'), iki.getItem('liste')], ['benim', '1', '2']);
  bir.removeItem('liste'); assert.equal(ana.getItem('liste'), 'benim'); assert.equal(iki.getItem('liste'), '2');
});
test('kisi.js her sayfada bütün betiklerden önce', () => {
  const kok = new URL('../', import.meta.url);
  for (const f of readdirSync(kok).filter((x) => x.endsWith('.html'))) { const s = readFileSync(new URL(f, kok), 'utf8').replace(/<!--[\s\S]*?-->/g, ''); assert.equal(s.match(/<script[^>]*>/)?.[0], '<script src="kisi.js">', f); }
});
