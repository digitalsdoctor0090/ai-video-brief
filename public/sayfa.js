// Brief aracının soruları, metinleri ve senaryo ekranı.
(() => {
  const { lang, t, h, svg, ring, copy, save, start } = window.Arac;

  const SORULAR = [
    {
      k: 'stuck', yan: t('müşterinin durduğu yer', 'where people drop off'), h: t('müşterin nerede vazgeçiyor?', 'where do people drop off?'), p: t('Senaryoyu tam oraya yazarız.', 'We write the script for exactly that spot.'),
      ops: [
        { v: 'click', yol: 1, h: t('Görüyor, tıklamıyor', 'They see it, don’t click'), d: t('Reklam çıkıyor ama parmak durmuyor.', 'The ad runs but nobody stops.') },
        { v: 'leave', yol: 2, h: t('Tıklıyor, çıkıyor', 'They click, then leave'), d: t('Sayfaya geliyor, almadan gidiyor.', 'They land on the page and go.') },
        { v: 'cart', yol: 3, h: t('Sepette bırakıyor', 'They leave the cart'), d: t('Ürünü seçiyor, ödemede vazgeçiyor.', 'They pick the product and stop at payment.') },
      ],
      bos: { v: 'unknown', h: t('Bilmiyorum, siz bakın', 'I don’t know, you take a look') },
    },
    {
      k: 'platform', yan: t('videonun yeri', 'where the video runs'), h: t('video nerede dönecek?', 'where will the video run?'), p: t('İlk saniyeyi ve süreyi buna göre kurarız.', 'The first second and the length depend on it.'),
      ops: [
        { v: 'reels', h: t('TikTok ve Reels', 'TikTok and Reels'), d: t('Akışta gezerken karşısına çıkar.', 'People meet it while scrolling.') },
        { v: 'shorts', h: 'YouTube Shorts', d: t('Kısa dikey video.', 'Short vertical video.') },
        { v: 'meta', h: t('Meta reklamı', 'Meta ad'), d: t('Facebook ve Instagram’da ücretli reklam.', 'A paid ad on Facebook and Instagram.') },
      ],
    },
  ];
  const YER = Object.fromEntries(SORULAR[1].ops.map((o) => [o.v, o.h]));
  const KIME = {
    click: t('reklamı görüp geçen müşteriye yazıldı.', 'written for people who scroll past your ad.'),
    leave: t('tıklayıp çıkan müşteriye yazıldı.', 'written for people who click and leave.'),
    cart: t('sepette bırakan müşteriye yazıldı.', 'written for people who leave the cart.'),
    unknown: t('duraksayan müşteriye yazıldı.', 'written for people who hesitate.'),
  };

  // Örnek senaryodaki ürün çizimi. Gerçek senaryoda sahnenin numarası durur.
  function bottle(n) {
    const ek = [
      [['circle', { cx: 57, cy: 40, r: 12, fill: 'none', stroke: '#f2b632', 'stroke-width': 4 }], ['path', { d: 'M57 33v8l5 3', fill: 'none', stroke: '#f2b632', 'stroke-width': 3.5, 'stroke-linecap': 'round' }]],
      [],
      [['path', { d: 'M31 22q-5-6 0-11t0-9M45 22q-5-6 0-11t0-9', fill: 'none', stroke: '#fff', 'stroke-width': 3.5, 'stroke-linecap': 'round' }]],
      [['circle', { cx: 17, cy: 34, r: 6, fill: '#cf0f59' }], ['circle', { cx: 59, cy: 30, r: 6, fill: '#cf0f59' }], ['circle', { cx: 62, cy: 52, r: 6, fill: '#cf0f59' }]],
    ][n % 4];
    return svg(76, 104, [['rect', { x: 26, y: 26, width: 24, height: 17, rx: 5, fill: '#12153d' }], ['path', { d: 'M21 104V52q0-10 10-10h14q10 0 10 10v52z', fill: '#fff' }], ['path', { d: 'M21 104V52q0-10 10-10v62z', fill: '#d9d4f5' }], ['rect', { x: 21, y: 78, width: 34, height: 7, fill: '#12153d' }], ...ek]);
  }

  // Seekerz'e geçiş. Kayıt numarası (b) kapıdaki formu kısaltır; adreste kişisel bilgi yoktur, site numarayı okuyunca adresten siler.
  const door = (id) => `${window.AYAR.davet}&lang=${lang}${id ? `&b=${encodeURIComponent(id)}` : ''}`;
  function night(id, ornek) {
    return h('section', { class: 'gece yazma' },
      h('div', { class: 'sahne', 'aria-hidden': 'true' },
        h('i', { class: 'a' }, t('video ajansı fiyatları', 'video agency prices')), h('i', { class: 'b' }, t('ugc çeken var mı', 'ugc creator anyone')), h('i', { class: 'c' }, t('kreatör nereden bulunur', 'where to find creators')),
        h('div', { class: 'd ic' }, h('span', {}, t('bunu kim', 'who’s going'), h('br'), t('yapacak?', 'to make it?')))),
      h('h2', {}, t('senaryon hazır. çekecek kişi içeride.', 'your script is ready. the person to make it is inside.')),
      h('p', { class: 'big' }, t('Seekerz’de yapay zekayla reklam videosu yapan kreatörler var. Markalar davetle giriyor.', 'Seekerz has creators who make video ads with AI. Brands come in by invite.'), id ? t(' Senaryon da seninle gelir, baştan anlatmazsın.', ' Your script comes with you, so you don’t start over.') : ''),
      h('a', { class: 'btn m20', href: door(id) }, t('davet iste', 'ask for an invite')),
      ornek ? null : h('p', { class: 'ctr m8' }, save(t('senaryoyu PDF olarak kaydet', 'save the script as a PDF'))));
  }

  function script(r, { ornek, id, go }) {
    let at = 0;
    const total = r.scenes.reduce((n, s) => n + s.seconds, 0);
    const scenes = r.scenes.map((s, i) => {
      const from = at;
      at += s.seconds;
      return h('div', { class: 'fikir' }, h('div', { class: `kare k${i % 4}` }, ornek ? bottle(i) : h('b', {}, String(i + 1))),
        h('div', { class: 'g' }, h('p', { class: 'sm t3' }, t(`sahne ${i + 1}, ${from}-${at} sn`, `scene ${i + 1}, ${from}-${at} s`)), h('h3', {}, s.voice), h('p', { class: 'sm m8', lang: 'en' }, s.visual), h('div', { class: 'm8' }, copy(s.visual, t('görsel tarifi kopyala', 'copy the visual prompt')))));
    });
    return h('div', { class: 'iki br' }, h('div', {},
      h('div', { class: 'row' }, ring('ok', 'r84'), h('div', { class: 'g' }, ornek ? h('span', { class: 'tag' }, t('örnek senaryo', 'sample script')) : null, h('p', { class: 'sm' }, `${YER[r.platform]}, ${t(`${total} saniye`, `${total} seconds`)}`))),
      h('h1', { class: 'm20' }, t('senaryon hazır.', 'your script is ready.')), h('p', { class: 'big' }, t(`${r.marka} için, `, `For ${r.marka}, `), KIME[r.stuck]),
      h('div', { class: 'card m20' }, h('p', { class: 'sm t3' }, t('ilk 3 saniye', 'the first 3 seconds')), h('h2', { class: 'm8' }, `“${r.hookMain}”`), h('p', { class: 'm8' }, t('Tutmazsa bunu dene: ', 'If it doesn’t work, try this: '), `“${r.hookAlt}”`), h('div', { class: 'm14' }, copy(`${r.hookMain}\n${r.hookAlt}`, t('ikisini de kopyala', 'copy both')))),
      h('div', { class: 'card m14' }, h('h2', {}, t(`${scenes.length} sahne`, `${scenes.length} scenes`)), h('div', { class: 'sahneler' }, scenes)),
      h('div', { class: 'card m14' }, h('h2', {}, t('seslendirme, tek parça', 'the voice-over in one piece')), h('p', { class: 'm8' }, r.fullVoice), h('div', { class: 'm14' }, copy(r.fullVoice, t('metni kopyala', 'copy the text')))),
      h('p', { class: 'sm m14' }, ornek ? t('Örnek Termos gerçek bir marka değil.', 'Sample Flask isn’t a real brand.') : t('Bunu yapay zeka yazdı. Yayınlamadan önce fiyatı ve bilgileri kontrol et.', 'AI wrote this. Check the price and the facts before you publish.')),
      ornek ? h('button', { type: 'button', class: 'btn gh m14 yazma', onclick: () => go('giris') }, t('kendi linkimle dene', 'try it with my link')) : null),
    night(id, ornek));
  }

  start({
    api: '/api/brief', sorular: SORULAR, yan: t('senaryon için', 'for your script'), ornekYazi: t('örnek senaryoya bak', 'see a sample script'),
    kim: { h: t('senaryoyu kime yazalım?', 'who is the script for?'), p: t('Senaryon bu ekranda açılır, üyelik yok.', 'Your script opens on this screen. No sign-up.'), saklar: t('Adını, e-postanı ve linkini senaryonu yazmak için saklarız.', 'We keep your name, email and link to write your script.'), btn: t('senaryomu göster', 'show my script') },
    bekle: { halka: [t('ilk cümleni', 'looking for'), t('arıyoruz', 'your first line')], h: t('senaryon yazılıyor.', 'your script is being written.'), baslik: t('sırayla ne yapıyoruz', 'what we’re doing, in order'), liste: [t('Ne sattığını sayfandan okuruz', 'We read what you sell on your page'), t('Müşterinin durduğu anı buluruz', 'We find the moment people stop'), t('İlk saniyeyi iki ayrı yoldan yazarız', 'We write the first second in two ways'), t('4 sahneyi ve sesini kurarız', 'We build 4 scenes and the voice-over')] },
    okunamadi: t('Bilmeden senaryo uydurmak istemedik. Bu deneme hakkından düşmedi.', 'We didn’t want to make up a script without knowing. This try didn’t count.'),
    sonuc: script,
    sinir: (code, sample) => h('div', { class: 'dar' }, ring(1, 'r84', code === 'limit_person' ? '3/3' : ''), h('h1', { class: 'm20' }, t('bugünlük bu kadar.', 'that’s all for today.')),
      h('p', { class: 'big' }, code === 'limit_person' ? t('Günde 3 senaryo yazıyoruz. 24 saat sonra yenisini yazabilirsin. Öncekini PDF olarak kaydettiysen duruyor.', 'We write 3 scripts a day for each person. You can write a new one in 24 hours. If you saved the last one as a PDF, you still have it.') : t('Bugünün ücretsiz senaryoları doldu. Yarın yeniden açılır.', 'Today’s free scripts are gone. They’re back tomorrow.')),
      h('div', { class: 'card m20' }, h('h3', {}, t('beklemek istemezsen', 'if you’d rather not wait')), h('p', { class: 'm8' }, t('Videonu çekecek kreatörler Seekerz’in içinde.', 'The creators who can make your video are inside Seekerz.'))),
      h('a', { class: 'btn m20', href: door() }, t('davet iste', 'ask for an invite')), sample()),
  });
})();
