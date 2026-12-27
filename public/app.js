(() => {
  const $ = (id) => document.getElementById(id);
  const lang = document.documentElement.lang === 'en' ? 'en' : 'tr';
  const HATA = {
    tr: {
      link: 'Bu linki açamıyoruz. Herkese açık bir adres gir, örneğin markaadi.com.',
      link_long: 'Link çok uzun. Ana sayfanın ya da ürünün kısa linkini dene.',
      name: 'Adını yazar mısın?',
      email: 'E-posta adresini kontrol eder misin?',
      unreadable: 'Siteni okuyamadık, bu yüzden tahminle script yazmak istemedik. Başka bir sayfanın linkini dener misin? Bu deneme hakkından düşmedi.',
      limit_person: 'Bugünkü script hakkın doldu. 24 saat sonra tekrar deneyebilirsin.',
      limit_day: 'Bugünkü ücretsiz scriptler doldu. Yarın tekrar bekleriz.',
      save: 'Bilgilerini şu an kaydedemedik, bu yüzden scripti başlatmadık. Biraz sonra tekrar dene.',
      setup: 'Bu araç şu an kapalı. Kısa süre sonra tekrar dene.',
      ai: 'Script yarıda kaldı. Biraz sonra tekrar dene, bu deneme hakkından düşmedi.',
      ag: 'Bağlantı koptu. İnternetini kontrol edip tekrar dene.',
    },
    en: {
      link: "We can't open this link. Enter a public address, for example yourbrand.com.",
      link_long: 'The link is too long. Try your home page or a shorter product link.',
      name: 'Please enter your name.',
      email: 'Please check your email address.',
      unreadable: "We couldn't read your site, so we didn't want to guess a script. Can you try another page? This try didn't count.",
      limit_person: "You've used today's scripts. You can try again in 24 hours.",
      limit_day: "Today's free scripts are gone. Please come back tomorrow.",
      save: "We couldn't save your details just now, so we didn't start. Please try again in a little while.",
      setup: 'This tool is closed right now. Please try again soon.',
      ai: "The script didn't finish. Please try again in a little while. This try didn't count.",
      ag: 'The connection dropped. Check your internet and try again.',
    },
  }[lang];
  const ALAN = { link: 'websiteUrl', link_long: 'websiteUrl', unreadable: 'websiteUrl', name: 'userName', email: 'userEmail' };
  const FIELDS = ['userName', 'userEmail', 'websiteUrl'];

  $('kvkk').href = window.AYAR.kvkk;

  for (const id of ['platformPills', 'goalPills']) {
    $(id).addEventListener('click', (e) => {
      const chosen = e.target.closest('.pill-btn');
      if (!chosen) return;
      for (const b of $(id).querySelectorAll('.pill-btn')) {
        b.classList.toggle('active', b === chosen);
        b.setAttribute('aria-pressed', String(b === chosen));
      }
    });
  }
  const chosen = (id) => $(id).querySelector('.active').dataset.value;

  function loading(on) {
    $('briefForm').hidden = on;
    $('loadingState').hidden = !on;
    if (on) $('loadingState').focus();
  }

  function fail(code) {
    loading(false);
    $('errorMsg').textContent = HATA[code] || HATA.ai;
    $('errorMsg').hidden = false;
    const field = ALAN[code] && $(ALAN[code]);
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    } else $('errorMsg').scrollIntoView({ block: 'center' });
  }

  $('briefForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('errorMsg').hidden = true;
    for (const id of FIELDS) $(id).removeAttribute('aria-invalid');
    const body = {
      name: $('userName').value.trim(),
      email: $('userEmail').value.trim(),
      website: $('websiteUrl').value.trim(),
      platform: chosen('platformPills'),
      goal: chosen('goalPills'),
      consent: $('consent').checked,
      lang,
    };
    if (!body.name) return fail('name');
    if (!body.email.includes('@')) return fail('email');
    if (!body.website) return fail('link');
    loading(true);
    let res;
    try {
      res = await fetch('/api/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
      return fail('ag');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.result) return fail(data.error || 'ai');
    sessionStorage.setItem('briefResult', JSON.stringify(data.result));
    sessionStorage.setItem('briefLang', lang);
    location.href = '/result.html';
  });

  // Geri tuşuyla dönülünce bekleme ekranı açık kalmasın.
  window.addEventListener('pageshow', () => loading(false));
})();
