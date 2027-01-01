// Formdan gelen isteği denetler. İki araçta da aynı dosya kullanılır.
import { isIP } from 'node:net';

export class FormError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

// Yalnızca aracın kendi sayfasından gelen istekler kabul edilir.
export function assertSameSite(req) {
  const host = String(req.headers.host || '').toLowerCase();
  let origin;
  try {
    origin = new URL(String(req.headers.origin || '')).host.toLowerCase();
  } catch {
    throw new FormError('forbidden', 403);
  }
  if (!host || origin !== host) throw new FormError('forbidden', 403);
  if (!/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) {
    throw new FormError('forbidden', 415);
  }
}

export function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
}

export function readName(value) {
  const name = cleanText(value, 80);
  if (!name) throw new FormError('name');
  return name;
}

export function readEmail(value) {
  const email = cleanText(value, 254).toLowerCase();
  if (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z\u00c0-\uffff0-9-]{2,}$/i.test(email)) throw new FormError('email');
  return email;
}

const PRIVATE_SUFFIX = /(^|\.)(localhost|local|localdomain|internal|intranet|lan|home|corp|private|test|invalid|example|onion|arpa)$/;
const TRACKING = /^(utm_|fbclid$|gclid$|gbraid$|wbraid$|ttclid$|msclkid$|mc_eid$|igsh)/i;

// Yalnızca herkese açık bir site adresi geçer: iç ağ adresi, IP, port ve şifreli link geçmez.
export function readLink(value) {
  let raw = cleanText(value, 2000);
  if (!raw) throw new FormError('link');
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new FormError('link');
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const ok =
    (url.protocol === 'https:' || url.protocol === 'http:') &&
    !url.username && !url.password && !url.port &&
    host.includes('.') && !isIP(host.replace(/^\[|\]$/g, '')) &&
    /[a-z]/.test(host.split('.').pop()) &&
    !PRIVATE_SUFFIX.test(host);
  if (!ok) throw new FormError('link');
  url.hostname = host;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
  // Sayfa okuma aracı 250 karakterden uzun adresi açamıyor.
  if (url.href.length > 250) throw new FormError('link_long');
  return { href: url.href, domain: host.replace(/^www\./, '') };
}

export function readId(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value) ? value : null;
}

export function pick(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export function visitorIp(req) {
  const first = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return String(req.headers['x-real-ip'] || '').trim() || first || 'bilinmiyor';
}
