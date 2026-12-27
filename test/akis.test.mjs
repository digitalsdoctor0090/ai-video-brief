import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeServices, call, FORM } from './ortak.mjs';
import handler from '../api/brief.js';

const output = (extra = {}) => ({
  site_read: true, framework: 'Hook → Problem → CTA', title: 'Başlık', duration: '20 sn', hookMain: 'Kanca', hookAlt: 'Diğer',
  scenes: [1, 2, 3, 4].map((n) => ({ visual: `shot ${n}`, voice: `ses ${n}`, duration: '5s' })), ctaMain: 'Al', ctaAlt: 'Bak', fullVoice: 'Tümü', ...extra,
});

test('script üretilir ve form kaydedilir (eskiden kayıt hiç yapılmıyordu)', async () => {
  const calls = fakeServices({ output: output() });
  const r = await call(handler, { ...FORM, platform: 'shorts', goal: 'guven', lang: 'en', consent: true });
  assert.equal(r.status, 200);
  assert.equal(r.body.result.scenes.length, 4);
  assert.equal(r.body.result.platform, 'shorts');
  const kayit = calls.start[0].p_kayit;
  assert.deepEqual([kayit.tool, kayit.email, kayit.lang, kayit.consent], ['brief', 'ayse@marka.com', 'en', true]);
  assert.match(kayit.consent_text, /^I want to receive/);
  assert.deepEqual(kayit.options, { lang: 'en', platform: 'shorts', goal: 'guven' });
  assert.equal(calls.finish[0].p_durum, 'tamam');
  assert.equal(calls.finish[0].p_sonuc.title, 'Başlık');
  assert.match(calls.claude[0].messages[0].content, /Kullanıcı dili: en/);
  assert.ok(!/ayse|Ayşe/i.test(JSON.stringify(calls.claude[0])));
});

test('serbest metinle istem değiştirilemez', async () => {
  const calls = fakeServices({ output: output() });
  await call(handler, { ...FORM, platform: 'KÖTÜ', goal: 'KÖTÜ', lang: 'KÖTÜ', exampleUrl: 'KÖTÜ', system: 'KÖTÜ' });
  assert.ok(!JSON.stringify(calls.claude[0]).includes('KÖTÜ'));
  assert.deepEqual(calls.start[0].p_kayit.options, { lang: 'tr', platform: 'reels', goal: 'satis' });
});

test('kayıt, sınır, okunamayan site ve eksik script ziyaretçiden gizlenmez', async () => {
  for (const [setup, status, error, paid] of [
    [{ startStatus: 500 }, 503, 'save', 0],
    [{ start: { limit: 'kisi' } }, 429, 'limit_person', 0],
    [{ start: { limit: 'gun' } }, 429, 'limit_day', 0],
    [{ output: { site_read: false } }, 422, 'unreadable', 1],
    [{ output: output({ scenes: [] }) }, 502, 'ai', 1],
  ]) {
    const calls = fakeServices({ output: output(), ...setup });
    const r = await call(handler, FORM);
    assert.deepEqual([r.status, r.body.error, calls.claude.length], [status, error, paid]);
  }
});

test('sonuç kaydı başarısız olsa da ziyaretçi scriptini alır, hata günlüğe düşer', async (t) => {
  fakeServices({ output: output(), finishStatus: 500 });
  const log = t.mock.method(console, 'error', () => {});
  const r = await call(handler, FORM);
  assert.equal(r.status, 200);
  assert.match(log.mock.calls[0].arguments[0], /SONUÇ KAYDEDİLEMEDİ/);
});

test('başka siteden istek geri çevrilir', async () => {
  const calls = fakeServices({ output: output() });
  assert.equal((await call(handler, FORM, { headers: { origin: 'https://baska.com' } })).status, 403);
  assert.equal((await call(handler, null, { method: 'GET' })).status, 405);
  assert.equal(calls.start.length + calls.claude.length, 0);
});
