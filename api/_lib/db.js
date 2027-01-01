// Form kaydı ve kullanım sınırı. İkisi de db/kurulum.sql ile kurulan iki fonksiyondan geçer.
import { createHash } from 'node:crypto';

const { env } = process;

export function dbReady() {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.TOOL_DB_TOKEN);
}

async function rpc(name, body) {
  const headers = { 'Content-Type': 'application/json', apikey: env.SUPABASE_ANON_KEY };
  // Eski tip anahtar aynı zamanda oturum belirteci, yeni tip (sb_publishable_) değil.
  if (env.SUPABASE_ANON_KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${env.SUPABASE_ANON_KEY}`;
  const res = await fetch(`${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ p_token: env.TOOL_DB_TOKEN, ...body }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// Kişiyi ve isteği kaydeder. Dönen: { id, fikir } ya da { limit: 'kisi' | 'gun' } ya da { yok: true } (from ile gösterilen test bulunamadı).
export function startRun({ tool, from, name, email, link, domain, lang, consent, consentText, options, ip }) {
  const ipHash = createHash('sha256').update(`${env.TOOL_DB_TOKEN}:${ip}`).digest('hex');
  return rpc('arac_baslat', {
    p_kayit: {
      tool, from: from ?? null, name, email, link, domain, lang,
      consent, consent_text: consent ? consentText : null,
      options: options || {}, ip_hash: ipHash,
    },
  });
}

export function finishRun(id, status, result, usage) {
  return rpc('arac_bitir', { p_id: id, p_durum: status, p_sonuc: result ?? null, p_kullanim: usage ?? null });
}
