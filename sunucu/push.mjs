// Web Push (bağımlılıksız): RFC 8291 yük şifreleme (aes128gcm) + RFC 8292 VAPID (ES256). Test: tests/sunucu.test.js (RFC 8291 örneği).
import { createECDH, createCipheriv, hkdfSync, randomBytes, createPrivateKey, sign, generateKeyPairSync } from 'node:crypto';

const b = (s) => Buffer.from(s, 'base64url');
const u = (x) => Buffer.from(x).toString('base64url');
// Sunucu yalnız bilinen bildirim servislerine istek atar (uydurma uç nokta onu başka yere yönlendiremesin).
const SERVISLER = ['push.apple.com', 'fcm.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com'];

/** Tarayıcı aboneliğinin yalnız gereken alanları; geçersizse null. */
export function abonelikTemizle(a) {
  try {
    const { endpoint, keys: { p256dh, auth } } = a;
    if (![endpoint, p256dh, auth].every((x) => typeof x === 'string') || endpoint.length > 2000) return null;
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.port || url.username) return null;
    if (!SERVISLER.some((s) => url.hostname === s || url.hostname.endsWith(`.${s}`))) return null;
    if (b(p256dh).length !== 65 || b(auth).length !== 16) return null;
    return { endpoint, keys: { p256dh, auth } };
  } catch { return null; }
}

/** Yeni VAPID anahtarı: { ozel: JWK, acik: base64url (65 bayt) }. */
export function vapidUret() {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const ozel = privateKey.export({ format: 'jwk' });
  return { ozel, acik: u(Buffer.concat([Buffer.from([4]), b(ozel.x), b(ozel.y)])) };
}

/** Yükü abonenin anahtarıyla şifreler. test: { tuz, ozel } yalnız RFC örneği için. */
export function sifrele(yuk, keys, test = {}) {
  const alici = b(keys.p256dh), dh = createECDH('prime256v1');
  if (test.ozel) dh.setPrivateKey(b(test.ozel)); else dh.generateKeys();
  const gonderen = dh.getPublicKey(), tuz = test.tuz ? b(test.tuz) : randomBytes(16);
  const ikm = hkdfSync('sha256', dh.computeSecret(alici), b(keys.auth), Buffer.concat([Buffer.from('WebPush: info\0'), alici, gonderen]), 32);
  const cek = hkdfSync('sha256', ikm, tuz, 'Content-Encoding: aes128gcm\0', 16);
  const nonce = hkdfSync('sha256', ikm, tuz, 'Content-Encoding: nonce\0', 12);
  const c = createCipheriv('aes-128-gcm', Buffer.from(cek), Buffer.from(nonce));
  const govde = Buffer.concat([c.update(Buffer.concat([Buffer.from(yuk), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([tuz, rs, Buffer.from([gonderen.length]), gonderen, govde]);
}

export function vapidBaslik(endpoint, vapid, iletisim, now = Date.now()) {
  const bas = u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const ic = u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: iletisim }));
  const imza = sign('sha256', Buffer.from(`${bas}.${ic}`), { key: createPrivateKey({ key: vapid.ozel, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${bas}.${ic}.${u(imza)}, k=${vapid.acik}`;
}

/** Tek gönderim → { ok, durum, olu (abonelik bitmiş) }. */
export async function yolla(abone, veri, { vapid, iletisim, fetchImpl = fetch }) {
  try {
    const r = await fetchImpl(abone.endpoint, {
      method: 'POST', signal: AbortSignal.timeout(15000), body: sifrele(JSON.stringify(veri), abone.keys),
      headers: { Authorization: vapidBaslik(abone.endpoint, vapid, iletisim), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '21600', Urgency: 'high' },
    });
    return { ok: r.ok, durum: r.status, olu: r.status === 404 || r.status === 410 };
  } catch (e) { return { ok: false, durum: e.name, olu: false }; }
}
