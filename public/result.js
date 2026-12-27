(async () => {
  const $ = (id) => document.getElementById(id);
  const sample = new URLSearchParams(location.search).get('ornek');
  const lang = (sample || sessionStorage.getItem('briefLang')) === 'en' ? 'en' : 'tr';
  const T = {
    tr: {
      copied: '✓ Kopyalandı', copy: 'Kopyala', failed: 'Kopyalanamadı', pageTitle: 'Scriptin Hazır 🎬', docTitle: 'Scriptin hazır | Seekerz',
      hook: '🎯 Hook', alt: 'Alternatif:', scenes: '🎬 Sahneler', scene: 'SAHNE',
      visualLabel: "Görsel prompt (Veo, Runway ya da Kling'e yapıştır)", voiceLabel: 'Voiceover', cta: '📣 CTA',
      voiceFull: "🎙️ Tam voiceover (ElevenLabs'e yapıştır)", copyAll: "Tüm voiceover'ı kopyala",
      platform: { reels: 'TikTok / Reels', shorts: 'YouTube Shorts', meta: 'Meta reklamı' },
      nextStep: 'Bir sonraki adım', otoTitle: 'Scriptin hazır. Şimdi kim üretecek?',
      otoBody: "Bu scripti bugün bir AI video üreticisine ver. Seekerz'daki üreticiler bu formatı biliyor.",
      otoF1: 'AI video üreticisi topluluğuna erişim', otoF2: 'İstediğin zaman ilan aç, teklif al', otoF3: 'Üreticilerle birebir çalış',
      disclaimer: 'Bu ödeme yalnızca platform erişimi içindir. Üreticilerin hazırladığı videolar için marka tarafından belirlenen bütçe üzerinden ayrıca ödeme yapılır.',
      skip: 'Hayır teşekkürler, scripti kaydet (PDF)',
      note: 'Bu scripti yapay zeka yazdı. Yayınlamadan önce fiyat ve bilgileri kontrol et.',
      empty: 'Burada henüz bir script yok.', back: 'Yeni script çıkar', home: '/',
    },
    en: {
      copied: '✓ Copied', copy: 'Copy', failed: 'Could not copy', pageTitle: 'Your Script is Ready 🎬', docTitle: 'Your script is ready | Seekerz',
      hook: '🎯 Hook', alt: 'Alternative:', scenes: '🎬 Scenes', scene: 'SCENE',
      visualLabel: 'Visual prompt (paste into Veo, Runway or Kling)', voiceLabel: 'Voiceover', cta: '📣 CTA',
      voiceFull: '🎙️ Full voiceover (paste into ElevenLabs)', copyAll: 'Copy all voiceover',
      platform: { reels: 'TikTok / Reels', shorts: 'YouTube Shorts', meta: 'Meta ad' },
      nextStep: 'Next step', otoTitle: 'Your script is ready. Who will produce this video?',
      otoBody: 'Hand this script to an AI video creator today. Creators on Seekerz know this format.',
      otoF1: 'Access to the AI video creator community', otoF2: 'Post a listing anytime, receive offers', otoF3: 'Work directly with creators',
      disclaimer: 'Video production is paid separately, from a budget the brand sets.',
      skip: 'No thanks, save my script (PDF)',
      note: 'AI wrote this script. Check prices and facts before you publish it.',
      empty: 'There is no script here yet.', back: 'Create a new script', home: '/en',
    },
  }[lang];

  // Her metin textContent ile girer; okunan siteden gelen HTML çalışmaz.
  function el(tag, className, ...kids) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...kids);
    return node;
  }

  function copyButton(value, label = T.copy, className = 'copy-btn') {
    const btn = el('button', className, label);
    btn.type = 'button';
    btn.addEventListener('click', async () => {
      let ok = true;
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        ok = false;
      }
      btn.textContent = ok ? T.copied : T.failed;
      btn.classList.toggle('copied', ok);
      setTimeout(() => { btn.textContent = label; btn.classList.remove('copied'); }, 2000);
    });
    return btn;
  }

  function mainAndAlt(className, main, alt) {
    return el('div', className,
      el('div', 'copy-row', el('p', '', main), copyButton(main)),
      el('div', 'copy-row', el('small', '', `${T.alt} ${alt}`), copyButton(alt)));
  }

  function renderScript(s) {
    const full = el('div', 'voice-box', el('div', 'voice-text', s.fullVoice), copyButton(s.fullVoice, T.copyAll, 'copy-full-btn'));
    $('scriptContainer').append(el('div', 'script-card',
      el('div', 'script-meta', el('span', 'pill pill-pink', T.platform[s.platform] || ''), el('span', 'pill pill-navy', s.duration), el('span', 'pill', s.framework)),
      el('h2', 'script-title', s.title),
      el('h3', 'section-title', T.hook), mainAndAlt('hook-box', s.hookMain, s.hookAlt),
      el('h3', 'section-title', T.scenes),
      ...s.scenes.map((c, i) => el('div', 'scene',
        el('div', 'scene-num', `${T.scene} ${i + 1} · ${c.duration}`),
        el('div', 'scene-row', el('div', 'scene-label', T.visualLabel), el('div', 'scene-visual', c.visual), copyButton(c.visual)),
        el('div', 'scene-row', el('div', 'scene-label', T.voiceLabel), el('div', 'scene-text', c.voice)))),
      el('h3', 'section-title', T.cta), mainAndAlt('cta-box', s.ctaMain, s.ctaAlt),
      el('h3', 'section-title', T.voiceFull), full,
      el('p', 'script-note', T.note)));
  }

  document.documentElement.lang = lang;
  document.title = T.docTitle;
  for (const [id, key] of Object.entries({ pageTitle: 'pageTitle', otoNextStep: 'nextStep', otoTitle: 'otoTitle', otoBody: 'otoBody', otoF1: 'otoF1', otoF2: 'otoF2', otoF3: 'otoF3', otoDisclaimer: 'disclaimer', skipLink: 'skip' })) {
    $(id).textContent = T[key];
  }
  $('otoCta').textContent = window.AYAR[lang].buton;
  $('otoCta').href = window.AYAR[lang].link;
  $('skipLink').addEventListener('click', () => window.print());

  let script = null;
  try {
    script = sample ? (await (await fetch('/ornek.json')).json())[lang] : JSON.parse(sessionStorage.getItem('briefResult'));
  } catch { /* bozuk kayıt boş sayılır */ }
  if (script?.scenes?.length) return renderScript(script);

  const back = el('a', '', T.back);
  back.href = T.home;
  $('scriptContainer').append(el('div', 'script-card empty', el('p', '', T.empty), back));
  $('pageTitle').textContent = 'Seekerz';
  $('oto').hidden = true;
})();
