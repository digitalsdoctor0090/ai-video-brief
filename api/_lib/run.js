// Ortak akış: denetle, kaydet, sınırı yokla, Claude'a sor, sonucu kaydet.
import { FormError, assertSameSite, readName, readEmail, readLink, readId, visitorIp } from './form.js';
import { dbReady, startRun, finishRun } from './db.js';
import { askClaude } from './claude.js';

async function saveResult(tool, id, status, result, usage) {
  try {
    if ((await finishRun(id, status, result, usage)) !== true) throw new Error('kayıt bulunamadı');
  } catch (e) {
    console.error(`[${tool}] SONUÇ KAYDEDİLEMEDİ id=${id} durum=${status}: ${e.message}`);
  }
}

export function createHandler({ tool, consentText, readOptions, buildRequest, shape }) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return res.status(405).json({ error: 'method' });
    }

    let form;
    try {
      assertSameSite(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const link = readLink(body.website);
      const options = readOptions(body);
      // Testten gelen ziyaretçinin adı ve e-postası yeniden sorulmaz, testin kaydından alınır.
      const from = tool === 'brief' ? readId(body.test) : null;
      form = {
        tool,
        from,
        name: from ? null : readName(body.name),
        email: from ? null : readEmail(body.email),
        link: link.href,
        domain: link.domain,
        lang: options.lang,
        consent: body.consent === true,
        consentText: consentText[options.lang],
        options,
        ip: visitorIp(req),
      };
    } catch (e) {
      if (e instanceof FormError) return res.status(e.status).json({ error: e.code });
      console.error(`[${tool}] form: ${e.message}`);
      return res.status(400).json({ error: 'form' });
    }

    if (!process.env.ANTHROPIC_API_KEY || !dbReady()) {
      console.error(`[${tool}] AYAR EKSİK: ANTHROPIC_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY ya da TOOL_DB_TOKEN`);
      return res.status(503).json({ error: 'setup' });
    }

    // Kayıt önce gelir: kaydedemezsek ücretli çağrıyı yapmayız ve ziyaretçiye söyleriz.
    let run;
    try {
      run = await startRun(form);
      if (!run?.id && !run?.limit && !run?.yok) throw new Error('beklenmeyen yanıt');
    } catch (e) {
      console.error(`[${tool}] FORM KAYDEDİLEMEDİ: ${e.message}`);
      return res.status(503).json({ error: 'save' });
    }
    if (run.yok) return res.status(409).json({ error: 'test' });
    if (run.limit) return res.status(429).json({ error: run.limit === 'gun' ? 'limit_day' : 'limit_person' });

    try {
      const { output, usage } = await askClaude(buildRequest(form, run.fikir));
      if (output.site_read !== true) {
        await saveResult(tool, run.id, 'okunamadi', null, usage);
        return res.status(422).json({ error: 'unreadable' });
      }
      const result = shape(output, form);
      await saveResult(tool, run.id, 'tamam', result, usage);
      return res.status(200).json({ id: run.id, result });
    } catch (e) {
      console.error(`[${tool}] ANALİZ BAŞARISIZ id=${run.id}: ${e.message}`);
      await saveResult(tool, run.id, 'hata', null, e.usage || null);
      return res.status(502).json({ error: 'ai' });
    }
  };
}
