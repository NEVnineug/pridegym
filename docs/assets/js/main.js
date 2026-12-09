/* Pride Elite Gym — interactions. Vanilla JS, no dependencies. */
(function () {
  'use strict';

  var CFG = window.PRIDE_CONFIG || {};
  var DATA = window.PRIDE_DATA || { plans: {}, clubs: {}, team: {} };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
  var termLabel = function (t) { t = +t; return t === 1 ? '1 місяць' : t < 5 ? t + ' місяці' : t + ' місяців'; };

  function track(event, params) {
    window.dataLayer = window.dataLayer || [];
    var o = { event: event };
    for (var k in params) o[k] = params[k];
    window.dataLayer.push(o);
  }

  /* ---------- UTM / attribution ---------- */
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'];
  (function captureUtm() {
    try {
      var q = new URLSearchParams(location.search);
      var found = {};
      UTM_KEYS.forEach(function (k) { if (q.get(k)) found[k] = q.get(k).slice(0, 200); });
      if (Object.keys(found).length) sessionStorage.setItem('pride_utm', JSON.stringify(found));
      if (!sessionStorage.getItem('pride_landing')) sessionStorage.setItem('pride_landing', location.pathname);
    } catch (e) { /* storage disabled */ }
  })();
  function getUtm() { try { return JSON.parse(sessionStorage.getItem('pride_utm') || '{}'); } catch (e) { return {}; } }

  /* ---------- GTM (lazy, after first interaction or idle) ---------- */
  (function loadGtm() {
    if (!CFG.gtmId) return;
    var loaded = false;
    function go() {
      if (loaded) return; loaded = true;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      var s = document.createElement('script');
      s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(CFG.gtmId);
      document.head.appendChild(s);
    }
    ['scroll', 'pointerdown', 'keydown', 'touchstart'].forEach(function (e) { window.addEventListener(e, go, { once: true, passive: true }); });
    setTimeout(go, 4000);
  })();

  /* ---------- Header ---------- */
  var header = $('[data-header]');
  var mbar = $('[data-mbar]');
  var hero = $('.hero, .page-hero');
  function onScroll() {
    var y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 24);
    if (mbar) {
      var limit = hero ? hero.offsetHeight * 0.6 : 300;
      var nearFooter = (window.innerHeight + y) > (document.body.scrollHeight - 40);
      mbar.classList.toggle('is-visible', y > limit && !nearFooter && !document.body.classList.contains('menu-open'));
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var burger = $('[data-burger]');
  var mnav = $('[data-mnav]');
  function setMenu(open) {
    if (!burger || !mnav) return;
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Закрити меню' : 'Меню');
    mnav.classList.toggle('is-open', open);
    mnav.setAttribute('aria-hidden', open ? 'false' : 'true');
    document.body.classList.toggle('menu-open', open);
    if (header) header.classList.toggle('header--solid', open);
    if (open) { var f = $('a', mnav); if (f) f.focus({ preventScroll: true }); }
    onScroll();
  }
  if (burger) burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
  if (mnav) mnav.addEventListener('click', function (e) { if (e.target.closest('a, [data-modal]')) setMenu(false); });
  window.addEventListener('resize', function () { if (window.innerWidth > 900 && mnav && mnav.classList.contains('is-open')) setMenu(false); });

  /* ---------- Reveal on scroll ---------- */
  document.documentElement.classList.add('is-ready');
  requestAnimationFrame(function () { document.body.classList.add('is-loaded'); });
  var revealEls = $$('[data-reveal], .step');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Hero slider ---------- */
  var slider = $('[data-hero-slider]');
  if (slider) {
    var slides = $$('.hero__slide', slider);
    var dots = $$('.hero__dots button', slider);
    var caption = $('[data-hero-caption]', slider);
    var cur = 0, timer;
    var show = function (i) {
      slides[cur].classList.remove('is-active'); dots[cur].setAttribute('aria-current', 'false');
      cur = (i + slides.length) % slides.length;
      slides[cur].classList.add('is-active'); dots[cur].setAttribute('aria-current', 'true');
      if (caption) caption.textContent = slides[cur].getAttribute('data-caption');
    };
    var play = function () { if (reduceMotion) return; clearInterval(timer); timer = setInterval(function () { show(cur + 1); }, 5000); };
    var hydrate = function () {
      $$('img[data-src]', slider).forEach(function (im) {
        if (im.dataset.srcset) im.srcset = im.dataset.srcset;
        im.src = im.dataset.src;
        delete im.dataset.src; delete im.dataset.srcset;
      });
    };
    if (document.readyState === 'complete') setTimeout(hydrate, 300); else window.addEventListener('load', function () { setTimeout(hydrate, 300); });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { show(i); play(); }); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) clearInterval(timer); else play(); });
    play();
  }

  /* ---------- Clubs hover preview ---------- */
  var rows = $$('[data-club-row]');
  if (rows.length) {
    var tag = $('[data-preview-tag]');
    var activate = function (row) {
      var slug = row.getAttribute('data-club-row');
      rows.forEach(function (r) { r.classList.toggle('is-active', r === row); });
      $$('[data-preview]').forEach(function (im) { im.classList.toggle('is-active', im.getAttribute('data-preview') === slug); });
      if (tag && DATA.clubs[slug]) tag.textContent = DATA.clubs[slug].name;
    };
    rows.forEach(function (row) {
      row.addEventListener('mouseenter', function () { activate(row); });
      row.addEventListener('focusin', function () { activate(row); });
    });
  }

  /* ---------- Pricing: term switcher ---------- */
  var currentTerm = 1;
  $$('[data-terms]').forEach(function (group) {
    var section = group.closest('section');
    var btns = $$('[data-term]', group);
    var pill = $('.segmented__pill', group);
    var movePill = function (b) { if (!pill || !b) return; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = 'translateX(' + (b.offsetLeft - 4) + 'px)'; };
    var apply = function (t, animate) {
      currentTerm = +t;
      btns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-term') === String(t) ? 'true' : 'false'); });
      movePill(btns.filter(function (b) { return b.getAttribute('data-term') === String(t); })[0]);
      $$('[data-plan]', section).forEach(function (card) {
        if (!card.classList.contains('plan')) return;
        var p = DATA.plans[card.getAttribute('data-plan')];
        if (!p) return;
        var total = p.prices[t], base = p.prices[1] * t;
        var amount = $('[data-amount]', card);
        amount.textContent = fmt(total);
        if (animate && !reduceMotion) { amount.classList.remove('is-changing'); void amount.offsetWidth; amount.classList.add('is-changing'); }
        var per = $('[data-per]', card);
        per.innerHTML = +t === 1 ? 'за 1 місяць' : 'за ' + termLabel(t) + ' · <b>≈ ' + fmt(Math.round(total / t)) + ' грн/міс</b>' + (base > total ? '<span class="save">−' + fmt(base - total) + ' грн</span>' : '');
        $$('[data-row]', card).forEach(function (li) { li.classList.toggle('is-active', li.getAttribute('data-row') === String(t)); });
        var buy = $('[data-buy-btn]', card); if (buy) buy.setAttribute('data-term', t);
      });
    };
    btns.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-term'), true); track('select_term', { term: b.getAttribute('data-term') }); }); });
    window.addEventListener('resize', function () { movePill(btns.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0]); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { apply(currentTerm, false); });
    apply(1, false);
  });

  /* ---------- Accordion ---------- */
  $$('.acc__q').forEach(function (q) {
    q.addEventListener('click', function () {
      var open = q.getAttribute('aria-expanded') === 'true';
      q.setAttribute('aria-expanded', open ? 'false' : 'true');
      q.closest('.acc__item').classList.toggle('is-open', !open);
    });
  });

  /* ---------- Horizontal scroller ---------- */
  $$('[data-scroller]').forEach(function (sc) {
    var id = sc.getAttribute('data-scroller');
    var prev = $('[data-scroll-prev="' + id + '"]'), next = $('[data-scroll-next="' + id + '"]');
    var step = function () { var c = sc.firstElementChild; return c ? c.getBoundingClientRect().width + 16 : 300; };
    var update = function () {
      if (prev) prev.disabled = sc.scrollLeft < 8;
      if (next) next.disabled = sc.scrollLeft + sc.clientWidth > sc.scrollWidth - 8;
    };
    if (prev) prev.addEventListener('click', function () { sc.scrollBy({ left: -step() * 2, behavior: reduceMotion ? 'auto' : 'smooth' }); });
    if (next) next.addEventListener('click', function () { sc.scrollBy({ left: step() * 2, behavior: reduceMotion ? 'auto' : 'smooth' }); });
    sc.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });

  /* ---------- Team filter ---------- */
  var filters = $('[data-filters]');
  if (filters) {
    var chips = $$('[data-filter]', filters);
    var cards = $$('[data-team-grid] .coach');
    var applyFilter = function (val, push) {
      chips.forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-filter') === val ? 'true' : 'false'); });
      cards.forEach(function (card) { card.classList.toggle('is-hidden', val !== 'all' && card.getAttribute('data-club') !== val); });
      if (push && history.replaceState) history.replaceState(null, '', val === 'all' ? location.pathname : '#zal-' + val);
    };
    chips.forEach(function (c) { c.addEventListener('click', function () { applyFilter(c.getAttribute('data-filter'), true); }); });
    var h = location.hash.replace('#', '');
    if (h.indexOf('zal-') === 0 && DATA.clubs[h.slice(4)]) applyFilter(h.slice(4), false);
    else if (h && DATA.team[h]) {
      var el = document.getElementById(h);
      if (el) { el.classList.add('is-in'); setTimeout(function () { el.scrollIntoView({ block: 'center' }); }, 60); }
    }
  }

  /* ---------- Video ---------- */
  $$('[data-video]').forEach(function (box) {
    var btnPlay = $('[data-video-play]', box);
    if (!btnPlay) return;
    btnPlay.addEventListener('click', function () {
      var v = document.createElement('video');
      v.src = btnPlay.getAttribute('data-src');
      v.controls = true; v.playsInline = true; v.setAttribute('playsinline', '');
      v.poster = $('img', box).src;
      box.appendChild(v);
      box.classList.add('is-playing');
      var p = v.play(); if (p && p.catch) p.catch(function () {});
      v.focus();
      track('video_play', {});
    });
  });

  /* ---------- Lightbox ---------- */
  var lb = $('[data-lightbox]');
  var galleryItems = $$('[data-lb-item]');
  if (lb && galleryItems.length) {
    var lbImg = $('[data-lb-img]', lb), lbCount = $('[data-lb-count]', lb);
    var idx = 0, lastFocus = null;
    var render = function () {
      var a = galleryItems[idx];
      lbImg.src = a.getAttribute('href');
      lbImg.alt = ($('img', a) || {}).alt || '';
      lbCount.textContent = (idx + 1) + ' / ' + galleryItems.length;
      var n = galleryItems[(idx + 1) % galleryItems.length]; if (n) { var pre = new Image(); pre.src = n.getAttribute('href'); }
    };
    var openLb = function (i) { idx = i; lastFocus = document.activeElement; render(); lb.classList.add('is-open'); lb.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; $('[data-lb-close]', lb).focus(); };
    var closeLb = function () { lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; if (lastFocus) lastFocus.focus(); };
    var go = function (d) { idx = (idx + d + galleryItems.length) % galleryItems.length; render(); };
    galleryItems.forEach(function (a, i) { a.addEventListener('click', function (e) { e.preventDefault(); openLb(i); }); });
    $('[data-lb-close]', lb).addEventListener('click', closeLb);
    $('[data-lb-prev]', lb).addEventListener('click', function () { go(-1); });
    $('[data-lb-next]', lb).addEventListener('click', function () { go(1); });
    lb.addEventListener('click', function (e) { if (e.target.classList.contains('lightbox__stage')) closeLb(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    });
    var sx = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); sx = null; });
  }

  /* ---------- Modals ---------- */
  var openModal = null, modalReturn = null;
  function focusables(el) { return $$('a[href], button:not([disabled]), input:not([type=hidden]):not([tabindex="-1"]), select, textarea', el).filter(function (x) { return x.offsetParent !== null; }); }
  function showModal(name, trigger) {
    var m = $('[data-modal-root="' + name + '"]');
    if (!m) return;
    if (openModal) hideModal(true);
    modalReturn = trigger || document.activeElement;
    resetForm(m);
    if (name === 'lead') prepareLead(m, trigger);
    if (name === 'buy') prepareBuy(m, trigger);
    m.classList.add('is-open'); m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    openModal = m;
    setTimeout(function () {
      var dlg = $('.modal__dialog', m);
      if (window.matchMedia('(pointer: coarse)').matches) { dlg.focus({ preventScroll: true }); return; }
      var f = focusables(dlg).filter(function (x) { return !x.hasAttribute('data-close'); })[0]; if (f) f.focus({ preventScroll: true });
    }, 60);
    track('open_form', { form: name, source: trigger && trigger.getAttribute('data-source') || '' });
  }
  function hideModal(silent) {
    if (!openModal) return;
    openModal.classList.remove('is-open'); openModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    openModal = null;
    if (!silent && modalReturn && modalReturn.focus) modalReturn.focus({ preventScroll: true });
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-modal]');
    if (t) { e.preventDefault(); showModal(t.getAttribute('data-modal'), t); return; }
    if (e.target.closest('[data-close]')) hideModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (openModal) hideModal(); else if (mnav && mnav.classList.contains('is-open')) { setMenu(false); burger.focus(); } }
    if (e.key === 'Tab' && openModal) {
      var f = focusables($('.modal__dialog', openModal));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  function prepareLead(m, trigger) {
    var d = trigger ? trigger.dataset : {};
    var form = $('form', m);
    form.elements.source.value = d.source || 'button';
    form.elements.trainer.value = d.trainer || '';
    form.elements.plan.value = d.plan || '';
    if (d.club) form.elements.club.value = d.club;
    var title = $('[data-lead-title]', m), sub = $('[data-lead-sub]', m);
    if (d.trainer && DATA.team[d.trainer]) {
      title.textContent = 'Запис до тренера';
      sub.textContent = DATA.team[d.trainer].name + ' · ' + (DATA.clubs[DATA.team[d.trainer].club] || {}).name + '. Залиште контакти — підберемо зручний час тренування.';
    } else if (d.club && DATA.clubs[d.club]) {
      title.textContent = 'Записатися в зал на ' + DATA.clubs[d.club].name;
      sub.textContent = 'Залиште контакти — адміністратор зателефонує та відповість на всі запитання.';
    } else {
      title.textContent = 'Записатися на тренування';
      sub.textContent = 'Залиште контакти — адміністратор зателефонує, відповість на запитання та допоможе обрати зал і абонемент.';
    }
  }

  function prepareBuy(m, trigger) {
    var d = trigger ? trigger.dataset : {};
    var form = $('form', m);
    if (d.plan) form.elements.plan.value = d.plan;
    form.elements.term.value = d.term || currentTerm || 1;
    var pageClub = document.body.getAttribute('data-club');
    if (d.club) form.elements.club.value = d.club;
    else if (pageClub) form.elements.club.value = pageClub;
    updateSummary(form);
  }
  function updateSummary(form) {
    var p = DATA.plans[form.elements.plan.value]; var t = form.elements.term.value;
    if (!p) return;
    var root = form.closest('.form-card');
    $('[data-sum-plan]', root).textContent = p.name + ' (' + p.time + ')';
    $('[data-sum-term]', root).textContent = termLabel(t);
    $('[data-sum-total]', root).textContent = fmt(p.prices[t]) + ' грн';
  }
  $$('form[data-form="buy"]').forEach(function (form) {
    ['plan', 'term'].forEach(function (n) { form.elements[n].addEventListener('change', function () { updateSummary(form); }); });
  });

  function resetForm(scope) {
    var card = $('.form-card', scope) || scope;
    card.classList.remove('is-sent');
    var form = $('form', card); if (!form) return;
    form.reset();
    $$('.field', form).forEach(function (f) { f.classList.remove('is-invalid'); });
    var st = $('[data-status]', form); if (st) { st.className = 'form__status'; st.innerHTML = ''; }
  }

  /* ---------- Phone mask ---------- */
  function formatPhone(v) {
    var d = v.replace(/\D/g, '');
    if (d.indexOf('380') === 0) d = d.slice(2);
    else if (d.indexOf('38') === 0 && d.length > 2) d = d.slice(2);
    else if (d.indexOf('80') === 0) d = d.slice(1);
    if (d && d[0] !== '0') d = '0' + d;
    d = d.slice(0, 10);
    var out = '+38';
    if (d.length) out += ' (' + d.slice(0, 3);
    if (d.length >= 3) out += ')';
    if (d.length > 3) out += ' ' + d.slice(3, 6);
    if (d.length > 6) out += '-' + d.slice(6, 8);
    if (d.length > 8) out += '-' + d.slice(8, 10);
    return out;
  }
  $$('[data-phone]').forEach(function (inp) {
    inp.addEventListener('focus', function () { if (!inp.value) inp.value = '+38 (0'; });
    inp.addEventListener('blur', function () { if (inp.value.replace(/\D/g, '').length <= 3) inp.value = ''; });
    inp.addEventListener('input', function (e) {
      if (e.inputType && e.inputType.indexOf('delete') === 0) return;
      inp.value = formatPhone(inp.value);
    });
  });
  var phoneDigits = function (v) { var d = v.replace(/\D/g, ''); if (d.indexOf('38') === 0) d = d.slice(2); return d; };

  /* ---------- Validation ---------- */
  function validate(form) {
    var ok = true;
    $$('.field', form).forEach(function (field) {
      var el = $('.field__control', field); if (!el) return;
      var v = (el.value || '').trim(), bad = false;
      if (el.required && !v) bad = true;
      else if (el.hasAttribute('data-phone') && v) bad = !/^0\d{9}$/.test(phoneDigits(v));
      else if (el.type === 'email' && v) bad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      else if (el.minLength > 0 && v && v.length < el.minLength) bad = true;
      field.classList.toggle('is-invalid', bad);
      el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad && ok) { ok = false; el.focus(); }
    });
    return ok;
  }
  document.addEventListener('input', function (e) {
    var f = e.target.closest && e.target.closest('.field.is-invalid');
    if (f) { f.classList.remove('is-invalid'); }
  });

  /* ---------- Submit ---------- */
  function collect(form) {
    var fd = new FormData(form), o = {};
    fd.forEach(function (v, k) { o[k] = String(v).trim(); });
    o.page = location.pathname;
    o.landing = (function () { try { return sessionStorage.getItem('pride_landing') || ''; } catch (e) { return ''; } })();
    var utm = getUtm(); for (var k in utm) o[k] = utm[k];
    return o;
  }
  function describe(o) {
    var parts = [];
    if (o.club && DATA.clubs[o.club]) parts.push('Зал: ' + DATA.clubs[o.club].name);
    else if (o.club === 'any') parts.push('Зал: не визначився');
    if (o.trainer && DATA.team[o.trainer]) parts.push('Тренер: ' + DATA.team[o.trainer].name);
    if (o.plan && DATA.plans[o.plan]) {
      var p = DATA.plans[o.plan];
      parts.push('Абонемент: ' + p.name + (o.term ? ', ' + termLabel(o.term) + ' — ' + p.prices[o.term] + ' грн' : ''));
    }
    if (o.lastname) parts.push('Прізвище: ' + o.lastname);
    if (o.email) parts.push('Email: ' + o.email);
    if (o.source) parts.push('Джерело: ' + o.source);
    if (o.utm_source) parts.push('UTM: ' + [o.utm_source, o.utm_medium, o.utm_campaign, o.utm_content].filter(Boolean).join(' / '));
    return parts.join('; ');
  }
  function sendLead(o) {
    if (!CFG.leadEndpoint) return Promise.reject(new Error('no-endpoint'));
    if (CFG.leadFormat === 'cf7') {
      var fd = new FormData();
      var details = describe(o);
      fd.append('first-name', o.name + (details ? ' [' + details + ']' : ''));
      fd.append('phone', o.phone);
      fd.append('_wpcf7', '3677');
      fd.append('_wpcf7_unit_tag', 'wpcf7-f3677-o1');
      return fetch(CFG.leadEndpoint, { method: 'POST', body: fd, mode: 'cors', credentials: 'omit' })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && (j.status === 'mail_sent' || j.status === 'mail_sent_ok')) return j; throw new Error(j && j.status || 'cf7-error'); });
    }
    return fetch(CFG.leadEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ summary: describe(o) }, o)), mode: 'cors', credentials: 'omit'
    }).then(function (r) { if (!r.ok) throw new Error('http-' + r.status); return r; });
  }
  function requestPayment(o) {
    var p = DATA.plans[o.plan];
    var body = new URLSearchParams();
    body.append('action', 'generate_payment_link');
    body.append('orderReference', 'ORD_' + Date.now());
    body.append('amount', p.prices[o.term]);
    body.append('productName[]', (DATA.clubs[o.club] ? 'Зал на ' + DATA.clubs[o.club].name : '') + ' - ' + o.term + ' місяців');
    body.append('productPrice[]', p.prices[o.term]);
    body.append('productCount[]', 1);
    body.append('clientFirstName', o.name);
    body.append('clientLastName', o.lastname);
    body.append('clientEmail', o.email);
    body.append('clientPhone', '+38' + phoneDigits(o.phone));
    return fetch(CFG.paymentEndpoint, { method: 'POST', body: body, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.success && j.data && j.data.paymentLink) return j.data.paymentLink; throw new Error('payment-link'); });
  }

  document.addEventListener('submit', function (e) {
    var form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    var status = $('[data-status]', form);
    status.className = 'form__status'; status.innerHTML = '';
    if (form.elements.website && form.elements.website.value) return; // honeypot
    if (!validate(form)) return;
    var kind = form.getAttribute('data-form');
    var o = collect(form);
    var btnSubmit = $('button[type="submit"]', form);
    btnSubmit.classList.add('is-loading'); btnSubmit.disabled = true;
    var done = function () {
      btnSubmit.classList.remove('is-loading'); btnSubmit.disabled = false;
      form.closest('.form-card').classList.add('is-sent');
      track(kind === 'buy' ? 'purchase_request' : 'generate_lead', { source: o.source || '', club: o.club || '', plan: o.plan || '' });
    };
    var fail = function () {
      btnSubmit.classList.remove('is-loading'); btnSubmit.disabled = false;
      status.className = 'form__status is-error';
      status.innerHTML = 'Не вдалося надіслати заявку онлайн. Зателефонуйте нам: <a href="tel:+380677242345">+38 067 724 23 45</a> — запишемо вас за хвилину.';
      track('form_error', { form: kind });
    };
    if (kind === 'buy' && CFG.paymentEndpoint) {
      requestPayment(o).then(function (link) {
        track('begin_checkout', { plan: o.plan, term: o.term, value: DATA.plans[o.plan].prices[o.term] });
        window.location.href = link;
      }).catch(function () { sendLead(o).then(done).catch(fail); });
      return;
    }
    sendLead(o).then(done).catch(fail);
  });

  /* ---------- Contacts map switcher ---------- */
  var mapFrame = $('[data-map-frame]');
  if (mapFrame) {
    $$('[data-map-show]').forEach(function (b, i) {
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.addEventListener('click', function () {
        mapFrame.src = b.getAttribute('data-map-show');
        mapFrame.title = b.getAttribute('data-map-title');
        $$('[data-map-show]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      });
    });
  }

  /* ---------- Cookie notice ---------- */
  var cookie = $('[data-cookie]');
  if (cookie) {
    var seen = false;
    try { seen = localStorage.getItem('pride_cookie_ok') === '1'; } catch (e) {}
    if (!seen) setTimeout(function () { cookie.hidden = false; }, 2500);
    $('[data-cookie-ok]', cookie).addEventListener('click', function () {
      cookie.hidden = true;
      try { localStorage.setItem('pride_cookie_ok', '1'); } catch (e) {}
    });
  }

  /* ---------- Expose for debugging ---------- */
  window.Pride = { openModal: showModal, formatPhone: formatPhone };
})();
