import test from 'node:test';
import assert from 'node:assert/strict';
import { readLink, readEmail } from '../api/_lib/form.js';

test('herkese açık link temizlenerek geçer', () => {
  assert.deepEqual(readLink('marka.com/urun?utm_source=x&id=4#ust'), { href: 'https://marka.com/urun?id=4', domain: 'marka.com' });
  assert.match(readLink('https://www.çiçekçi.com').domain, /^xn--.+\.com$/);
});

test('iç ağ adresi, IP, port, şifre ve başka protokol geçmez', () => {
  for (const bad of ['http://localhost', 'http://localhost:3000', 'http://127.0.0.1', 'http://2130706433', 'http://0x7f.1', 'http://[::1]/', 'http://10.0.0.5/a',
    'http://169.254.169.254/latest/meta-data', 'http://metadata.google.internal', 'http://db.local', 'http://sunucu', 'https://a.com:8080', 'https://u:p@a.com',
    'file:///etc/passwd', 'ftp://a.com', 'javascript:alert(1)', 'http://127.0.0.1.', 'http://a.test', '', '   ', null, {}, 'x'.repeat(5000)]) {
    assert.throws(() => readLink(bad), /link/, String(bad));
  }
});

test('250 karakterden uzun link ayrı hata verir', () => {
  assert.throws(() => readLink(`https://a.com/${'b'.repeat(300)}`), /link_long/);
});

test('e-posta', () => {
  assert.equal(readEmail(' Ayse@Marka.com '), 'ayse@marka.com');
  for (const bad of ['', 'a', 'a@b', 'a b@c.com', 'a@b.com,c@d.com', '<a@b.com>', 7]) assert.throws(() => readEmail(bad), /email/);
});
