// Ekran akışı: giriş, tek tek sorular, iletişim, bekleme, sonuç, hata. İki araçta da aynı dosya; sorular ve sonuç sayfa.js içinde.
// Yapay zekadan ve formdan gelen her yazı textContent ile basılır, sayfaya HTML olarak girmez.
(() => {
  const lang = document.documentElement.lang === 'en' ? 'en' : 'tr';
  const t = (tr, en) => (lang === 'tr' ? tr : en);
  const SVG = 'http://www.w3.org/2000/svg';

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
    return el;
  }
  function svg(w, hh, parts, cls) {
    const el = document.createElementNS(SVG, 'svg');
    el.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    el.setAttribute('aria-hidden', 'true');
    if (cls) el.setAttribute('class', cls);
    for (const [tag, attrs] of parts) {
      const p = document.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v);
      el.append(p);
    }
    return el;
  }

  // Halka: 0-1 arası doluluk, 'ok' tamam işareti, 'er' kesik halka.
  function ring(p, cls, label) {
    const r = 29.5, C = 2 * Math.PI * r, w = 7, base = { cx: 33, cy: 33, r, fill: 'none', 'stroke-width': w };
    const parts = p === 'ok'
      ? [['circle', { cx: 33, cy: 33, r: 31, fill: '#f2b632' }], ['path', { d: 'M21 34l8.5 8.5 16-18', fill: 'none', stroke: '#12153d', 'stroke-width': 5.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]]
      : p === 'er'
        ? [['circle', { ...base, stroke: '#b84a00', 'stroke-dasharray': `${C / 16} ${C / 16}` }]]
        : [['circle', { ...base, stroke: p >= 1 ? '#e8196a' : '#d9d4f5' }], ...(p > 0 && p < 1 ? [['circle', { ...base, stroke: '#e8196a', 'stroke-dasharray': `${C * p} ${C}`, transform: 'rotate(-90 33 33)' }]] : [])];
    return h('span', { class: `ring ${cls}` }, svg(66, 66, parts), label ? h('b', {}, label) : null);
  }
  const line = (mark, head, text) => h('div', { class: 'ln' }, mark, h('div', { class: 'g' }, h('h3', {}, head), text ? h('p', { class: 'sm' }, text) : null));
  const field = (id, label, hint, more = {}) => h('label', { class: 'fld' }, h('span', {}, label), h('input', { id, placeholder: hint || '', maxlength: 2000, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', ...more }));

  function copy(text, label) {
    const b = h('button', { type: 'button', class: 'btn gh s yazma' }, label);
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        b.textContent = t('kopyalandı', 'copied');
      } catch {
        b.textContent = t('kopyalanamadı, yazıyı seç', 'couldn’t copy, select the text');
      }
      setTimeout(() => { b.textContent = label; }, 2500);
    });
    return b;
  }
  const save = (label) => h('button', { type: 'button', class: 'tx', onclick: () => window.print() }, label);

  // Sonuç yalnız bu sekmede durur, sekme kapanınca silinir.
  const KEY = 'seekerz-arac';
  const remember = (x) => { try { sessionStorage.setItem(KEY, JSON.stringify(x)); } catch { /* kapalıysa sorun değil */ } };
  const recall = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };

  function start(A) {
    const app = document.getElementById('ekran');
    const intro = app.firstElementChild;
    const input = intro.querySelector('input');
    const S = { link: '', test: '', cevap: {}, name: '', email: '', consent: false };
    let busy = false, last = null;

    const steps = () => A.sorular.map((_, i) => `s${i}`).concat(S.test ? [] : ['kim']);
    const other = lang === 'tr' ? 'en' : 'tr';
    const toggle = (hash = '') => h('nav', { class: 'lang', 'aria-label': t('dil', 'language') },
      ['tr', 'en'].map((l) => h('a', { href: `/?lang=${l}${hash}`, lang: l, 'aria-current': l === lang ? 'true' : undefined }, l.toUpperCase())));
    const back = () => h('button', { type: 'button', class: 'back', onclick: () => history.back() },
      svg(11, 18, [['path', { d: 'M9 2L2 9l7 7', fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]]), t('geri', 'back'));
    const head = (right) => document.getElementById('sag').replaceChildren(...(right ? [right] : []));

    function paint(node, right, focus = true) {
      head(right);
      app.replaceChildren(node);
      node.classList.add('belir');
      window.scrollTo(0, 0);
      const title = node.querySelector('h1');
      if (title && focus) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    }
    // Tarayıcının geri düğmesi bir önceki soruya döner.
    function go(e, replace) {
      history[replace ? 'replaceState' : 'pushState']({ e }, '', e === 'sonuc' ? '#sonuc' : e.startsWith('ornek') ? `#${e}` : location.pathname + location.search);
      show(e);
    }
    window.addEventListener('popstate', (ev) => show(ev.state?.e || 'giris', ev));
    window.addEventListener('hashchange', () => { if (/^#ornek/.test(location.hash)) show(location.hash.slice(1)); });

    const count = (n, N) => h('div', { class: 'row' }, ring(n / N, 'r46', String(n)), h('p', {}, n === N && N > 1 ? t('son soru', 'last question') : t(`${N} sorudan ${n}.`, `Question ${n} of ${N}.`)));
    const host = () => S.link.replace(/^[a-z]+:\/\//i, '').replace(/^www\./, '').split(/[/?#]/)[0];
    function side(now) {
      const rows = [[t('linkin', 'your link'), host(), true], ...A.sorular.map((q, i) => {
        const o = q.ops.find((x) => x.v === S.cevap[q.k]), done = S.cevap[q.k] !== undefined && now !== `s${i}`;
        return [q.yan, now === `s${i}` ? t('şimdi', 'now') : done ? (o ? o.h : q.bos.h).toLocaleLowerCase(lang) : t('sırada', 'next'), done];
      }), ...(S.test ? [] : [[t('sen', 'you'), now === 'kim' ? t('şimdi', 'now') : t('sırada', 'next'), false]])];
      return h('aside', { class: 'card yan' }, h('h2', {}, A.yan), rows.map(([a, b, ok]) => line(ring(ok ? 'ok' : 0, 'r24'), a, b)));
    }

    function question(i) {
      const q = A.sorular[i], N = steps().length, final = i === A.sorular.length - 1 && S.test;
      const pick = (v) => {
        S.cevap[q.k] = v;
        if (!final) return go(steps()[i + 1]);
        for (const b of box.querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
      };
      const card = (o) => h('button', { type: 'button', class: 'cb', 'data-v': o.v, 'aria-pressed': String(S.cevap[q.k] === o.v), onclick: () => pick(o.v) },
        h('span', { class: 'g' }, h('b', {}, o.h), h('small', {}, o.d), o.yol ? path(o.yol) : null), h('i', { class: 'pk' }));
      const err = h('p', { class: 'err', role: 'alert' });
      const box = h('div', { class: 'soru' }, h('div', {},
        count(i + 1, N), h('h1', { class: 'm20' }, q.h), h('p', { class: 'big' }, q.p), h('div', { class: 'm20' }, q.ops.map(card)),
        q.bos ? h('p', { class: 'ctr m8' }, h('button', { type: 'button', class: 'tx', 'data-v': q.bos.v, 'aria-pressed': String(S.cevap[q.k] === q.bos.v), onclick: () => pick(q.bos.v) }, q.bos.h)) : null,
        final
          ? [err, h('p', { class: 'sm m14' }, t('Testte yazdığın ad ve e-postayı kullanırız. Yapay zekaya yalnız linkin ve cevapların gider. ', 'We use the name and email you gave in the test. Only your link and answers go to the AI. '), notice()), h('button', { type: 'button', class: 'btn m14', onclick: () => (S.cevap[q.k] === undefined ? (err.textContent = t('Birini seç.', 'Pick one.')) : send()) }, A.kim.btn)]
          : h('p', { class: 'sm ctr m20' }, t('Dokununca sonraki soru gelir.', 'Tap one and the next question comes.'))), side(`s${i}`));
      return box;
    }
    // Müşterinin nerede durduğunu gösteren küçük yol.
    function path(n) {
      const x = [7, 87, 167, 247], parts = [];
      for (let i = 0; i < 3; i++) parts.push(['path', { d: `M${x[i] + 9} 8h62`, stroke: i + 1 < n ? '#12153d' : '#d9d4f5', 'stroke-width': 3, 'stroke-linecap': 'round', ...(i + 1 === n ? { 'stroke-dasharray': '0.1 7', stroke: '#8f8bbd' } : {}) }]);
      for (let i = 1; i <= 4; i++) parts.push(['circle', i <= n ? { cx: x[i - 1], cy: 8, r: 6.5, fill: '#12153d' } : { cx: x[i - 1], cy: 8, r: 5, fill: '#fff', stroke: i === n + 1 ? '#e8196a' : '#d9d4f5', 'stroke-width': 3.5 }]);
      const s = svg(256, 16, parts, 'yol');
      s.setAttribute('width', 256);
      return s;
    }
    const notice = () => h('a', { href: window.AYAR.kvkk, target: '_blank', rel: 'noopener' }, t('Aydınlatma metni', 'Privacy notice'));

    function who(code) {
      const n = steps().length;
      const name = field('ad', t('Adın', 'Your name'), '', { autocomplete: 'given-name', autocapitalize: 'words', maxlength: 80, value: S.name });
      const mail = field('eposta', t('E-postan', 'Your email'), t('adın@markan.com', 'you@yourbrand.com'), { type: 'email', inputmode: 'email', autocomplete: 'email', maxlength: 254, value: S.email });
      const ok = h('input', { type: 'checkbox', id: 'izin', checked: S.consent });
      const err = h('p', { class: 'err', role: 'alert' });
      const bad = (c) => {
        err.textContent = { name: t('Adını yaz.', 'Write your name.'), email: t('E-posta adresin eksik görünüyor.', 'Your email looks incomplete.'), test: t('Testinin üstünden 24 saat geçmiş. Adını ve e-postanı bir kez daha yaz.', 'It’s been more than 24 hours since your test. Please write your name and email again.') }[c] || '';
        const i = { name, email: mail }[c]?.querySelector('input');
        if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); }
      };
      const form = h('form', { novalidate: true, class: 'm20', onsubmit: (ev) => {
        ev.preventDefault();
        for (const f of [name, mail]) f.querySelector('input').removeAttribute('aria-invalid');
        S.name = name.querySelector('input').value.trim();
        S.email = mail.querySelector('input').value.trim();
        S.consent = ok.checked;
        if (!S.name) return bad('name');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(S.email)) return bad('email');
        send();
      } }, name, mail, err, h('label', { class: 'box' }, ok, h('i'), h('span', {}, window.AYAR.izin[lang])),
      h('p', { class: 'sm m8' }, A.kim.saklar, ' ', t('Yapay zekaya yalnız linkin ve cevapların gider. ', 'Only your link and answers go to the AI. '), notice()),
      h('button', { class: 'btn m20' }, A.kim.btn));
      const box = h('div', { class: 'soru' }, h('div', {}, count(n, n), h('h1', { class: 'm20' }, A.kim.h), h('p', { class: 'big' }, A.kim.p), form), side('kim'));
      if (code) setTimeout(() => bad(code));
      return box;
    }

    const spin = (words) => h('div', { class: 'don' }, svg(214, 214, [['circle', { cx: 107, cy: 107, r: 100, fill: '#fff', stroke: '#d9d4f5', 'stroke-width': 12 }], ['circle', { cx: 107, cy: 107, r: 100, fill: 'none', stroke: '#e8196a', 'stroke-width': 12, 'stroke-linecap': 'round', 'stroke-dasharray': '188 700' }]]), h('b', {}, h('span', {}, words[0], h('br'), words[1])));
    const waiting = () => h('div', { class: 'bekle', role: 'status' }, spin(A.bekle.halka), h('div', {}, h('h1', { class: 'ctr' }, A.bekle.h), h('p', { class: 'big ctr' }, t('Bir iki dakika sürer. Sayfayı kapatma.', 'It takes a minute or two. Keep this page open.')), h('div', { class: 'card m20' }, h('h3', {}, A.bekle.baslik), A.bekle.liste.map((x) => line(ring(0, 'r24'), x)))));

    const sample = () => h('p', { class: 'ctr m8' }, h('button', { type: 'button', class: 'tx', onclick: () => go('ornek') }, A.ornekYazi));
    function problem(code) {
      if (code === 'limit_person' || code === 'limit_day') return A.sinir(code, sample);
      const links = { link: [t('bu linki açamıyoruz.', 'we can’t open this link.'), t('Herkese açık bir sayfa gerekiyor.', 'It has to be a public page.')], link_long: [t('link çok uzun.', 'the link is too long.'), t('Ana sayfanın ya da ürünün kısa linkini dene.', 'Try your home page or a shorter product link.')], unreadable: [t('sayfanı okuyamadık.', 'we couldn’t read your page.'), A.okunamadi] }[code];
      if (links) {
        const f = field('yeni', t('Başka bir link dene', 'Try another link'), t('markan.com/urun', 'yourbrand.com/product'), { inputmode: 'url', 'aria-invalid': 'true' });
        return h('div', { class: 'dar' }, ring('er', 'r84'), h('h1', { class: 'm20' }, links[0]), h('p', { class: 'big' }, links[1]),
          h('form', { class: 'm20', novalidate: true, onsubmit: (ev) => { ev.preventDefault(); const v = f.querySelector('input').value.trim(); if (!v) return f.querySelector('input').focus(); S.link = v; send(); } }, f,
            h('p', { class: 'sm err' }, t('Ana sayfan ya da tek bir ürün sayfan olur.', 'Your home page or a single product page works.')), h('button', { class: 'btn m14' }, t('bu linki dene', 'try this link'))), sample());
      }
      const [a, b] = { setup: [t('burası şu an kapalı.', 'we’re closed right now.'), t('Kısa süre sonra yeniden dene. Yazdıkların bu sayfada duruyor.', 'Please try again soon. What you wrote is still on this page.')], save: [t('bilgilerini kaydedemedik.', 'we couldn’t save your details.'), t('Bu yüzden başlatmadık. Biraz sonra yeniden dene.', 'So we didn’t start. Please try again in a little while.')], net: [t('bağlantı koptu.', 'the connection dropped.'), t('İnternetini kontrol et, kaldığın yerden sürer.', 'Check your internet, you can carry on from here.')] }[code] || [t('yarıda kaldı.', 'it stopped halfway.'), t('Bizde bir sorun oldu. Bu deneme hakkından düşmedi.', 'Something went wrong on our side. This try didn’t count.')];
      return h('div', { class: 'dar' }, ring('er', 'r84'), h('h1', { class: 'm20' }, a), h('p', { class: 'big' }, b), h('button', { type: 'button', class: 'btn m20', onclick: () => send() }, t('yeniden dene', 'try again')), sample());
    }

    async function send() {
      if (busy) return go('bekle', true);
      busy = true;
      go('bekle', history.state?.e === 'hata');
      const body = { website: S.link, lang, ...S.cevap, ...(S.test ? { test: S.test } : { name: S.name, email: S.email, consent: S.consent }) };
      let code = 'net', data = {};
      try {
        const res = await fetch(A.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        data = await res.json().catch(() => ({}));
        code = res.ok && data.result ? '' : data.error || 'ai';
      } catch { /* bağlantı koptu */ }
      busy = false;
      if (!code) {
        last = { id: data.id, result: data.result, link: S.link, lang };
        remember(last);
        return go('sonuc', true);
      }
      // Testten gelen kaydın süresi dolmuşsa ad ve e-posta yeniden sorulur.
      if (code === 'test') S.test = '';
      S.code = code;
      go(['name', 'email', 'test'].includes(code) ? 'kim' : 'hata', true);
    }

    async function example(name) {
      const res = await fetch(`/${name}-${lang}.json`);
      const x = await res.json();
      paint(A.sonuc(x.result, { ornek: true, go }), toggle(`#${name}`));
    }
    function show(e) {
      const code = S.code;
      S.code = undefined;
      if (/^ornek(-hayir)?$/.test(e)) return example(e).catch(() => go('giris', true));
      if (e === 'sonuc' && (last ||= recall()) && last.lang === lang) return paint(A.sonuc(last.result, { id: last.id, link: last.link, go }), null);
      if (e === 'giris' || !S.link) { paint(intro, toggle(), false); return; }
      if (e === 'bekle') return busy ? paint(waiting(), null) : go('kim', true);
      if (e === 'hata') return code ? paint(problem(code), toggle()) : go(steps().at(-1), true);
      if (e === 'kim' && S.test) return paint(question(A.sorular.length - 1), back());
      if (e === 'kim') return paint(who(code), back());
      paint(question(Number(e.slice(1))), back());
    }

    const begin = intro.querySelector('form');
    begin.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = input.value.trim(), ok = /^\S+\.\S{2,}$/.test(v);
      input.setAttribute('aria-invalid', String(!ok));
      intro.querySelector('.err').textContent = ok ? '' : t('Link eksik görünüyor. Tarayıcıdaki adresi kopyalayıp yapıştır.', 'That link looks incomplete. Copy the address from your browser.');
      if (!ok) return input.focus();
      S.link = v;
      go('s0');
    });
    intro.querySelector('[data-ornek]').addEventListener('click', () => go('ornek'));

    // Testten gelen: link ve testin numarası # işaretinden sonra durur, sunucuya adres olarak gitmez; okununca adresten silinir.
    const from = new URLSearchParams(location.hash.slice(1)), hash = location.hash.slice(1);
    if (from.get('link')) {
      S.link = from.get('link').slice(0, 2000);
      if (/^[0-9a-f-]{36}$/.test(from.get('test') || '')) S.test = from.get('test');
      input.value = S.link;
      history.replaceState({ e: 'giris' }, '', location.pathname + location.search);
      return go('s0');
    }
    if (hash === 'sonuc' || /^ornek/.test(hash)) { history.replaceState({ e: hash }, '', location.href); return show(hash); }
    history.replaceState({ e: 'giris' }, '', location.href);
    head(toggle());
  }

  window.Arac = { lang, t, h, svg, ring, line, copy, save, start };
})();
