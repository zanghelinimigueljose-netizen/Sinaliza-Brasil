/* Herrmann Haus — tudo aqui é melhoria: sem JavaScript os links continuam funcionando. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var ROOMS = { chale: '758696895550044772', cabana: '1058596623381532518', tiny: '1756827584524169141' };
  var MIN_NIGHTS = { chale: 1, cabana: 1, tiny: 2 };
  var TXT = {
    pt: {
      see: 'Ver preço no Airbnb',
      hint: 'As datas são opcionais. O pagamento é feito no Airbnb.',
      tiny: 'A Tiny House tem mínimo de 2 diárias.',
      nights: function (n) { return n + (n === 1 ? ' noite' : ' noites') + '. O Airbnb já abre com as suas datas.'; }
    },
    en: {
      see: 'See price on Airbnb',
      hint: 'Dates are optional. You pay on Airbnb.',
      tiny: 'The Tiny House has a 2-night minimum.',
      nights: function (n) { return n + (n === 1 ? ' night' : ' nights') + '. Airbnb opens with your dates.'; }
    }
  };
  var lang = 'pt';

  /* Menu do celular */
  var menuBtn = $('#menuBtn'), menu = $('#menu');
  if (menuBtn && menu) {
    var setMenu = function (open) {
      menu.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    };
    menuBtn.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
    });
  }

  /* Datas: vão junto no link do Airbnb */
  var DAY = 864e5;
  var iso = function (d) { return d.toISOString().slice(0, 10); };
  var parse = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T00:00:00Z') : null; };
  var now = new Date();
  var today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  var box = $('[data-book]'), inEl = $('[data-in]'), outEl = $('[data-out]'), hint = $('[data-hint]');

  function selected() {
    var r = box && $('input[name=stay]:checked', box);
    return r ? r.value : (box ? box.dataset.book : 'chale');
  }
  function nights() {
    var a = inEl && parse(inEl.value), b = outEl && parse(outEl.value);
    return a && b && a >= today && b > a ? Math.round((b - a) / DAY) : 0;
  }
  function airbnb(stay) {
    var url = 'https://www.airbnb.com.br/rooms/' + ROOMS[stay], n = nights();
    if (n && n >= MIN_NIGHTS[stay]) url += '?check_in=' + inEl.value + '&check_out=' + outEl.value + '&adults=2';
    return url;
  }
  function refresh() {
    var stay = selected(), n = nights();
    $$('a[data-air]').forEach(function (a) { a.href = airbnb(a.dataset.air === 'sel' ? stay : a.dataset.air); });
    if (hint) hint.textContent = n ? TXT[lang].nights(n) : (stay === 'tiny' ? TXT[lang].tiny + ' ' : '') + TXT[lang].hint;
  }
  function fixOut() {
    var a = parse(inEl.value);
    if (!a) { outEl.min = iso(new Date(+today + DAY)); return; }
    var min = new Date(+a + MIN_NIGHTS[selected()] * DAY), b = parse(outEl.value);
    outEl.min = iso(min);
    if (!b || b < min) outEl.value = iso(min);
  }
  if (box && inEl && outEl) {
    inEl.min = iso(today);
    outEl.min = iso(new Date(+today + DAY));
    inEl.addEventListener('change', function () { fixOut(); refresh(); });
    outEl.addEventListener('change', function () { if (inEl.value) fixOut(); refresh(); });
    [inEl, outEl].forEach(function (el) {
      el.addEventListener('click', function () { if (el.showPicker) { try { el.showPicker(); } catch (e) { /* o navegador já abriu */ } } });
    });
    box.addEventListener('change', function (e) {
      if (e.target.name !== 'stay') return;
      if (inEl.value) fixOut();
      refresh();
      swapHero(e.target.value);
    });
    refresh();
  }

  /* A foto da abertura acompanha a hospedagem escolhida */
  var turn = 0;
  function swapHero(stay) {
    var media = $('.hero-media'), tpl = $('#hero-' + stay);
    if (!media || !tpl) return;
    var pic = tpl.content.firstElementChild.cloneNode(true), img = $('img', pic);
    var mine = ++turn; // só a última troca vale
    media.appendChild(pic);
    var show = function () {
      if (mine !== turn) { pic.remove(); return; }
      void pic.offsetWidth;
      pic.classList.add('on');
      setTimeout(function () {
        if (mine !== turn) return;
        $$('picture', media).forEach(function (p) { if (p !== pic) p.remove(); });
      }, 500);
    };
    if (img.decode) img.decode().then(show, show); else show();
  }

  /* Rodízio: mostra as três hospedagens até a pessoa mexer na reserva ou pausar */
  var hero = $('.hero'), radios = box ? $$('input[name=stay]', box) : [];
  if (hero && radios.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var timer, over = false, inView = false, stopped = false;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hero-pause';
    hero.appendChild(btn);
    var arm = function () {
      clearTimeout(timer);
      if (!stopped && !over && inView && !document.hidden) timer = setTimeout(next, 6000);
    };
    var labelPause = function () {
      btn.setAttribute('aria-label', lang === 'en' ? (stopped ? 'Play photo slideshow' : 'Pause photo slideshow') : (stopped ? 'Retomar troca de fotos' : 'Pausar troca de fotos'));
    };
    var setStopped = function (v) {
      stopped = v;
      btn.classList.toggle('paused', v);
      if (hint) hint.setAttribute('aria-live', v ? 'polite' : 'off'); // o rodízio não interrompe leitores de tela
      labelPause();
      arm();
    };
    var next = function () {
      var i = radios.findIndex(function (r) { return r.checked; }), r = radios[(i + 1) % radios.length];
      r.checked = true;
      refresh();
      swapHero(r.value);
      arm();
    };
    btn.addEventListener('click', function () { setStopped(!stopped); });
    btn.addEventListener('focus', labelPause);
    btn.addEventListener('pointerenter', labelPause);
    ['pointerdown', 'focusin', 'change'].forEach(function (t) { box.addEventListener(t, function () { if (!stopped) setStopped(true); }); });
    box.addEventListener('pointerenter', function () { over = true; arm(); });
    box.addEventListener('pointerleave', function () { over = false; arm(); });
    document.addEventListener('visibilitychange', arm);
    new IntersectionObserver(function (es) { inView = es[0].isIntersecting; arm(); }, { threshold: 0.6 }).observe($('.hero-media'));
    setStopped(false);
  }

  /* Barra do celular: aparece quando a caixa de reserva sai da tela */
  var bar = $('.bar'), watch = box || $('[data-bar-after]');
  if (bar && watch && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { bar.classList.toggle('off', es[0].isIntersecting); }).observe(watch);
  }

  /* Janelas (vídeo e fotos) */
  function closable(dlg) {
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('.dlg-x') || e.target.tagName === 'PICTURE') dlg.close();
    });
  }
  var vd = $('#videoDlg');
  if (vd && vd.showModal) {
    closable(vd);
    var v = $('video', vd);
    $$('[data-video]').forEach(function (b) {
      b.addEventListener('click', function () {
        v.poster = '/images/' + b.dataset.video + '_video.webp';
        v.src = '/videos/' + b.dataset.video + '.mp4';
        vd.showModal();
        v.play().catch(function () {});
      });
    });
    vd.addEventListener('close', function () { v.pause(); v.removeAttribute('src'); v.load(); });
  }
  var pd = $('#picsDlg'), shots = $$('.shots button');
  if (pd && pd.showModal && shots.length) {
    closable(pd);
    var strip = $('.pics', pd);
    var go = function (d) {
      var i = Math.round(strip.scrollLeft / strip.clientWidth) + d, n = shots.length;
      strip.scrollTo({ left: ((i + n) % n) * strip.clientWidth });
    };
    shots.forEach(function (b, i) {
      b.addEventListener('click', function () {
        if (!strip.children.length) shots.forEach(function (s) {
          var p = $('picture', s).cloneNode(true);
          $$('source,img', p).forEach(function (x) { x.sizes = '100vw'; });
          strip.appendChild(p);
        });
        pd.showModal();
        strip.scrollLeft = i * strip.clientWidth;
      });
    });
    $('[data-prev]', pd).addEventListener('click', function () { go(-1); });
    $('[data-next]', pd).addEventListener('click', function () { go(1); });
    pd.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    });
  }

  /* Mapa: o Google só é chamado quando a pessoa pede */
  var map = $('[data-map]');
  $$('[data-place]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = $('iframe', map);
      if (!f) {
        f = document.createElement('iframe');
        f.title = 'Mapa do Google';
        f.referrerPolicy = 'no-referrer-when-downgrade';
        map.textContent = '';
        map.appendChild(f);
      }
      f.src = 'https://www.google.com/maps?q=' + encodeURIComponent(b.dataset.place) + '&hl=pt-BR&output=embed';
      $$('.places [data-place]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.place === b.dataset.place)); });
    });
  });

  /* Contagem de cliques que valem dinheiro (Vercel Analytics, sem cookies) */
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var room = /airbnb\.com\.br\/rooms\/(\d+)/.exec(a.href);
    if (room) {
      var stay = Object.keys(ROOMS).filter(function (k) { return ROOMS[k] === room[1]; })[0];
      window.va('event', { name: 'Clique Airbnb', data: { hospedagem: stay, comDatas: a.href.indexOf('check_in') > 0, pagina: location.pathname } });
    } else if (a.href.indexOf('https://wa.me/') === 0) {
      window.va('event', { name: 'Clique WhatsApp', data: { pagina: location.pathname } });
    }
  });

  /* Português / inglês (só na página inicial) */
  var lb = $('#lang');
  if (lb) {
    var pt = {};
    $$('[data-t]').forEach(function (el) { pt[el.dataset.t] = el.innerHTML; });
    var apply = function (l) {
      var d = l === 'en' ? window.HH_EN : pt;
      lang = l;
      $$('[data-t]').forEach(function (el) { if (d[el.dataset.t] !== undefined) el.innerHTML = d[el.dataset.t]; });
      document.documentElement.lang = l === 'en' ? 'en' : 'pt-BR';
      $$('[data-lang]', lb).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === l)); });
      refresh();
      try { localStorage.setItem('hh_lang', l); } catch (e) { /* armazenamento bloqueado */ }
    };
    var load = function () {
      if (window.HH_EN) { apply('en'); return; }
      var s = document.createElement('script');
      s.src = '/js/en.js';
      s.onload = function () { apply('en'); };
      document.head.appendChild(s);
    };
    lb.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lang]');
      if (!b || b.dataset.lang === lang) return;
      if (b.dataset.lang === 'en') load(); else apply('pt');
    });
    try { if (localStorage.getItem('hh_lang') === 'en') load(); } catch (e) { /* armazenamento bloqueado */ }
  }
})();
