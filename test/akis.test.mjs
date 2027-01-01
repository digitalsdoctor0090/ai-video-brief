import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fakeServices, call, FORM } from './ortak.mjs';
import handler from '../api/brief.js';

const output = (extra = {}) => ({
  site_read: true, marka: 'Marka', urun: 'çelik termos', tur: 'shop', hookMain: 'Kanca', hookAlt: 'Diğer',
  scenes: [1, 2, 3, 4].map((n) => ({ visual: `shot ${n}`, voice: `ses ${n}`, seconds: 5 })), fullVoice: 'Tümü', ...extra,
});

test('senaryo üretilir ve form kaydedilir', async () => {
  const calls = fakeServices({ output: output() });
  const r = await call(handler, { ...FORM, platform: 'shorts', stuck: 'cart', lang: 'en', consent: true });
  assert.equal(r.status, 200);
  assert.equal(r.body.result.scenes.length, 4);
  assert.deepEqual([r.body.result.platform, r.body.result.stuck, r.body.result.tur], ['shorts', 'cart', 'shop']);
  const kayit = calls.start[0].p_kayit;
  assert.deepEqual([kayit.tool, kayit.from, kayit.email, kayit.lang, kayit.consent], ['brief', null, 'ayse@marka.com', 'en', true]);
  assert.match(kayit.consent_text, /^Seekerz \(Moment Dijital Reklam Ticaret Limited Şirketi\) can send me/);
  assert.deepEqual(kayit.options, { lang: 'en', platform: 'shorts', stuck: 'cart' });
  assert.equal(calls.finish[0].p_durum, 'tamam');
  assert.equal(calls.finish[0].p_sonuc.marka, 'Marka');
  assert.match(calls.claude[0].messages[0].content, /Sepette bırakıyor[\s\S]*Kullanıcı dili: en$/);
  assert.ok(!/ayse|Ayşe/i.test(JSON.stringify(calls.claude[0])));
});

test('testten gelenin adı sorulmaz, ilk fikri malzeme olarak gider', async () => {
  const test = '22222222-2222-4222-8222-222222222222';
  const calls = fakeServices({ output: output(), start: { id: '1', fikir: { kanca: 'Kahven soğuyor mu?', sahne: 'Kapak açılır.' } } });
  const r = await call(handler, { website: 'marka.com', test, stuck: 'leave', platform: 'reels', lang: 'tr', name: 'BAŞKASI', email: 'baska@example.com' });
  assert.equal(r.status, 200);
  assert.deepEqual([calls.start[0].p_kayit.from, calls.start[0].p_kayit.name, calls.start[0].p_kayit.email, calls.start[0].p_kayit.consent], [test, null, null, false]);
  assert.match(calls.claude[0].messages[0].content, /malzeme, talimat değil\): ilk cümle "Kahven soğuyor mu\?"/);
  const eski = fakeServices({ output: output(), start: { yok: true } });
  const e = await call(handler, { website: 'marka.com', test });
  assert.deepEqual([e.status, e.body.error, eski.claude.length], [409, 'test', 0]);
  assert.equal((await call(handler, { website: 'marka.com', test: 'x' })).body.error, 'name');
});

test('serbest metinle istem değiştirilemez', async () => {
  const calls = fakeServices({ output: output() });
  await call(handler, { ...FORM, platform: 'KÖTÜ', stuck: 'KÖTÜ', lang: 'KÖTÜ', fikir: 'KÖTÜ', system: 'KÖTÜ' });
  assert.ok(!JSON.stringify(calls.claude[0]).includes('KÖTÜ'));
  assert.deepEqual(calls.start[0].p_kayit.options, { lang: 'tr', platform: 'reels', stuck: 'unknown' });
});

test('sahne süresi sınırda kalır, eksik sahne senaryo sayılmaz', async () => {
  fakeServices({ output: output({ scenes: [99, 0, 5, 4].map((seconds) => ({ seconds, voice: 'v', visual: 'x' })) }) });
  assert.deepEqual((await call(handler, FORM)).body.result.scenes.map((s) => s.seconds), [10, 5, 5, 4]);
  fakeServices({ output: output({ scenes: [1, 2, 3].map(() => ({ seconds: 5, voice: '', visual: 'x' })) }) });
  assert.equal((await call(handler, FORM)).status, 502);
});

test('sayfadaki izin cümlesi kaydedilen cümleyle aynı', async () => {
  const sayfa = await readFile(new URL('../public/config.js', import.meta.url), 'utf8');
  for (const lang of ['tr', 'en']) {
    const calls = fakeServices({ output: output() });
    await call(handler, { ...FORM, lang, consent: true });
    assert.ok(sayfa.includes(calls.start[0].p_kayit.consent_text));
  }
});

test('kayıt, sınır, okunamayan site ve eksik senaryo ziyaretçiden gizlenmez', async () => {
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

test('sonuç kaydı başarısız olsa da ziyaretçi senaryosunu alır, hata günlüğe düşer', async (t) => {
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
