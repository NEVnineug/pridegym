// Static site generator for Pride Elite Gym.
// Usage: node src/build.mjs  →  writes HTML pages into ./docs
import { mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, clubs, team, plans, terms, directions, benefits, steps, reviews, faq, rhythm } from './data.mjs';
import { icons as I } from './icons.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'docs');
const VERSION = Date.now().toString(36);

// ---------- helpers ----------
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const club = (slug) => clubs.find((c) => c.slug === slug);
const pad = (n) => String(n).padStart(2, '0');
const fmt = (n) => n.toLocaleString('uk-UA').replace(/ /g, ' ');
const mapsDir = (c) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(c.mapQuery)}`;
const mapsEmbed = (c) => `https://maps.google.com/maps?q=${encodeURIComponent(c.mapQuery)}&z=16&hl=uk&output=embed`;
const termLabel = (t) => (t === 1 ? '1 місяць' : t < 5 ? `${t} місяці` : `${t} місяців`);
const minPrice = Math.min(...plans.map((p) => p.prices[1]));
const trainersIn = (slug) => team.filter((t) => t.club === slug);

const img = (r, path, alt, { sizes = '100vw', widths = [640, 960, 1280], cls = '', eager = false, w, h } = {}) => {
  const srcset = widths.map((x) => `${r}assets/img/${path}-${x}.webp ${x}w`).join(', ');
  const src = `${r}assets/img/${path}-${widths[0]}.webp`;
  return `<img src="${src}" srcset="${srcset}" sizes="${sizes}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''}${w ? ` width="${w}" height="${h}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};
const coachImg = (r, t, sizes = '(min-width:1000px) 25vw, 50vw') =>
  `<img src="${r}assets/img/team/${t.slug}-480.webp" srcset="${r}assets/img/team/${t.slug}-320.webp 320w, ${r}assets/img/team/${t.slug}-480.webp 480w" sizes="${sizes}" width="480" height="600" alt="${esc(t.name)} — ${esc(t.role.toLowerCase())}, Pride Elite Gym" loading="lazy" decoding="async">`;

const btn = (label, { href, cls = '', attrs = '', icon = I.arrow } = {}) => {
  const inner = `<span class="btn__label">${label}</span><span class="btn__icon">${icon}</span>`;
  return href
    ? `<a class="btn ${cls}" href="${href}" ${attrs}>${inner}</a>`
    : `<button type="button" class="btn ${cls}" ${attrs}>${inner}</button>`;
};
const leadBtn = (label, data = {}, cls = '') =>
  btn(label, { cls, attrs: `data-modal="lead"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}` });

// ---------- layout ----------
const NAV = [
  { href: 'kluby/', label: 'Клуби', key: 'kluby' },
  { href: 'tsiny/', label: 'Ціни', key: 'tsiny' },
  { href: 'komanda/', label: 'Тренери', key: 'komanda' },
  { href: 'kontakty/', label: 'Контакти', key: 'kontakty' },
];

const header = (r, active) => `
<a class="skip-link" href="#main">Перейти до змісту</a>
<header class="header${active === 'legal' || active === '404' ? ' header--solid' : ''}" data-header>
  <div class="container header__inner">
    <a class="brand" href="${r || './'}">
      <img class="brand__emblem" src="${r}assets/img/ui/emblem-128.webp" width="48" height="48" alt="">
      <span class="brand__word"><span class="brand__name">Pride</span><span class="brand__sub">Elite Gym</span></span>
    </a>
    <nav class="nav" aria-label="Головна навігація">
      <ul class="nav__list">
        ${NAV.map((n) => `<li><a class="nav__link" href="${r}${n.href}"${active === n.key ? ' aria-current="page"' : ''}>${n.label}</a></li>`).join('')}
      </ul>
    </nav>
    <div class="header__actions">
      <a class="header__phone" href="tel:${site.phone}">${I.phone}<span class="header__phone-num">${site.phoneHuman}</span></a>
      ${btn('Записатися', { cls: 'btn--sm header__cta', attrs: 'data-modal="lead" data-source="header"' })}
      <button class="burger" type="button" aria-label="Меню" aria-expanded="false" aria-controls="mnav" data-burger><span></span><span></span><span></span></button>
    </div>
  </div>
</header>
<div class="mnav" id="mnav" data-mnav aria-hidden="true">
  <ul class="mnav__list">
    <li><a class="mnav__link" href="${r || './'}"${active === 'home' ? ' aria-current="page"' : ''}>Головна <span class="index">00</span></a></li>
    ${NAV.map((n, i) => `<li><a class="mnav__link" href="${r}${n.href}"${active === n.key ? ' aria-current="page"' : ''}>${n.label} <span class="index">${pad(i + 1)}</span></a></li>`).join('')}
  </ul>
  ${btn('Записатися на тренування', { cls: 'btn--block', attrs: 'data-modal="lead" data-source="mobile-menu"' })}
  <div class="mnav__meta">
    <span>${site.hours.days} · ${site.hours.time}</span>
    <a href="tel:${site.phone}">${site.phoneHuman}</a>
    <div class="socials">
      <a href="${site.instagram}" target="_blank" rel="noopener" aria-label="Instagram">${I.instagram}</a>
      <a href="${site.facebook}" target="_blank" rel="noopener" aria-label="Facebook">${I.facebook}</a>
    </div>
  </div>
</div>`;

const footer = (r) => `
<footer class="footer">
  <div class="container">
    <div class="footer__top">
      <div class="footer__brand">
        <a class="brand" href="${r || './'}">
          <img class="brand__emblem" src="${r}assets/img/ui/emblem-128.webp" width="48" height="48" alt="" loading="lazy">
          <span class="brand__word"><span class="brand__name">Pride</span><span class="brand__sub">Elite Gym</span></span>
        </a>
        <p>Мережа з ${clubs.length} фітнес-клубів у Львові. ${site.slogan}!</p>
        <div class="socials">
          <a href="${site.instagram}" target="_blank" rel="noopener" aria-label="Instagram ${site.instagramHandle}">${I.instagram}</a>
          <a href="${site.facebook}" target="_blank" rel="noopener" aria-label="Facebook Pride Elite Gym">${I.facebook}</a>
        </div>
      </div>
      <div>
        <p class="footer__title">Клуби</p>
        <ul class="footer__list">
          ${clubs.map((c) => `<li><a href="${r}kluby/${c.slug}/">${c.short}</a></li>`).join('')}
        </ul>
      </div>
      <div>
        <p class="footer__title">Навігація</p>
        <ul class="footer__list">
          ${NAV.map((n) => `<li><a href="${r}${n.href}">${n.label}</a></li>`).join('')}
          <li><a href="${r}tsiny/#faq">Питання та відповіді</a></li>
        </ul>
      </div>
      <div>
        <p class="footer__title">Зв’язок</p>
        <a class="footer__phone" href="tel:${site.phone}">${site.phoneHuman}</a>
        <ul class="footer__list">
          <li><a href="mailto:${site.email}">${site.email}</a></li>
          <li class="muted">${site.hours.days}: ${site.hours.time}<br>(${site.hours.note})</li>
        </ul>
      </div>
    </div>
    <div class="footer__word" aria-hidden="true">Будь у прайді</div>
    <div class="footer__bottom">
      <p>© ${new Date().getFullYear()} Pride Elite Gym. Усі права захищено.</p>
      <ul>
        <li><a href="${r}polityka-konfidentsiynosti/">Політика конфіденційності</a></li>
        <li><a href="${r}umovy-povernennya-koshtiv/">Повернення коштів</a></li>
        <li><a href="${r}publichna-oferta/">Публічна оферта</a></li>
      </ul>
    </div>
  </div>
</footer>
<div class="cookie" data-cookie hidden>
  <p>Ми використовуємо cookies, щоб сайт працював краще. Продовжуючи користуватися сайтом, ви погоджуєтеся з їх використанням. <a href="${r}polityka-konfidentsiynosti/">Детальніше</a></p>
  <button class="btn btn--sm" type="button" data-cookie-ok><span class="btn__label">Добре</span></button>
</div>
<div class="mbar" data-mbar>
  <a class="mbar__call" href="tel:${site.phone}" aria-label="Зателефонувати">${I.phone}</a>
  ${btn('Записатися', { cls: 'btn--block', attrs: 'data-modal="lead" data-source="sticky-bar"' })}
</div>`;

const clubOptions = (selected = '') =>
  `<option value="">Оберіть зал</option>${clubs.map((c) => `<option value="${c.slug}"${c.slug === selected ? ' selected' : ''}>${c.short}</option>`).join('')}<option value="any">Ще не визначився(-лась)</option>`;

const consent = (r, action = 'Надіслати') =>
  `<p class="form__consent">Натискаючи «${action}», ви погоджуєтеся з <a href="${r}polityka-konfidentsiynosti/" target="_blank">політикою конфіденційності</a>.</p>`;

const successBlock = (title, text) => `
<div class="form-success" role="status" aria-live="polite">
  <div class="form-success__icon">${I.check}</div>
  <h3>${title}</h3>
  <p>${text}</p>
</div>`;

const leadFields = (r, idp, { club = '', source = '' } = {}) => `
<form class="form" novalidate data-form="lead">
  <input type="hidden" name="source" value="${esc(source)}">
  <input type="hidden" name="trainer" value="">
  <input type="hidden" name="plan" value="">
  <div class="form__hp" aria-hidden="true"><label>Не заповнюйте<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
  <div class="field">
    <label class="field__label" for="${idp}-name">Ваше ім’я <span class="req">*</span></label>
    <input class="field__control" id="${idp}-name" name="name" type="text" autocomplete="given-name" placeholder="Як до вас звертатися?" required minlength="2" maxlength="60">
    <span class="field__error">Вкажіть, будь ласка, ім’я</span>
  </div>
  <div class="field">
    <label class="field__label" for="${idp}-phone">Телефон <span class="req">*</span></label>
    <input class="field__control" id="${idp}-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+38 (0__) ___-__-__" required data-phone>
    <span class="field__error">Вкажіть номер у форматі +38 (0XX) XXX-XX-XX</span>
  </div>
  <div class="field">
    <label class="field__label" for="${idp}-club">Зручний зал</label>
    <select class="field__control" id="${idp}-club" name="club">${clubOptions(club)}</select>
  </div>
  <div class="form__status" data-status></div>
  ${btn('Надіслати заявку', { cls: 'btn--block', attrs: 'type="submit"' }).replace('type="button" ', '')}
  ${consent(r, 'Надіслати заявку')}
</form>`;

const modals = (r) => `
<div class="modal" id="modal-lead" data-modal-root="lead" aria-hidden="true">
  <div class="modal__backdrop" data-close></div>
  <div class="modal__dialog" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="lead-title">
    <div class="form-card">
      <button class="modal__close" type="button" aria-label="Закрити" data-close>${I.close}</button>
      <div class="form-card__head">
        <p class="eyebrow">Запис у Pride</p>
        <h2 class="form-card__title mt-5" id="lead-title" data-lead-title>Записатися на тренування</h2>
        <p class="form-card__sub" data-lead-sub>Залиште контакти — адміністратор зателефонує, відповість на запитання та допоможе обрати зал і абонемент.</p>
      </div>
      ${leadFields(r, 'm')}
      ${successBlock('Заявку надіслано!', 'Дякуємо! Ми зателефонуємо вам найближчим часом. Якщо питання термінове — дзвоніть: <a href="tel:' + site.phone + '">' + site.phoneHuman + '</a>')}
    </div>
  </div>
</div>

<div class="modal" id="modal-buy" data-modal-root="buy" aria-hidden="true">
  <div class="modal__backdrop" data-close></div>
  <div class="modal__dialog" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="buy-title">
    <div class="form-card">
      <button class="modal__close" type="button" aria-label="Закрити" data-close>${I.close}</button>
      <div class="form-card__head">
        <p class="eyebrow">Оформлення абонемента</p>
        <h2 class="form-card__title mt-5" id="buy-title">Придбати абонемент</h2>
        <p class="form-card__sub">Ціни однакові в усіх клубах мережі.</p>
      </div>
      <form class="form" novalidate data-form="buy">
        <input type="hidden" name="source" value="buy-modal">
        <div class="form__hp" aria-hidden="true"><label>Не заповнюйте<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
        <div class="form__row form__row--2">
          <div class="field">
            <label class="field__label" for="b-plan">Абонемент</label>
            <select class="field__control" id="b-plan" name="plan">${plans.map((p) => `<option value="${p.id}">${p.name} (${p.time})</option>`).join('')}</select>
          </div>
          <div class="field">
            <label class="field__label" for="b-term">Термін</label>
            <select class="field__control" id="b-term" name="term">${terms.map((t) => `<option value="${t}">${termLabel(t)}</option>`).join('')}</select>
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="b-club">Зал <span class="req">*</span></label>
          <select class="field__control" id="b-club" name="club" required>${clubOptions().replace('<option value="any">Ще не визначився(-лась)</option>', '')}</select>
          <span class="field__error">Оберіть зал</span>
        </div>
        <div class="form__row form__row--2">
          <div class="field">
            <label class="field__label" for="b-name">Ім’я <span class="req">*</span></label>
            <input class="field__control" id="b-name" name="name" type="text" autocomplete="given-name" required minlength="2" maxlength="60">
            <span class="field__error">Вкажіть ім’я</span>
          </div>
          <div class="field">
            <label class="field__label" for="b-lastname">Прізвище <span class="req">*</span></label>
            <input class="field__control" id="b-lastname" name="lastname" type="text" autocomplete="family-name" required minlength="2" maxlength="60">
            <span class="field__error">Вкажіть прізвище</span>
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="b-phone">Телефон <span class="req">*</span></label>
          <input class="field__control" id="b-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+38 (0__) ___-__-__" required data-phone>
          <span class="field__error">Вкажіть номер у форматі +38 (0XX) XXX-XX-XX</span>
        </div>
        <div class="field">
          <label class="field__label" for="b-email">Email <span class="req">*</span></label>
          <input class="field__control" id="b-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required>
          <span class="field__error">Вкажіть коректний email</span>
        </div>
        <div class="summary" data-summary aria-live="polite">
          <div class="summary__row"><span>Абонемент</span><b data-sum-plan>—</b></div>
          <div class="summary__row"><span>Термін</span><b data-sum-term>—</b></div>
          <div class="summary__row summary__total"><span>До сплати</span><b data-sum-total>—</b></div>
        </div>
        <div class="form__status" data-status></div>
        ${btn('Оформити абонемент', { cls: 'btn--block', icon: I.card, attrs: 'type="submit"' }).replace('type="button" ', '')}
        ${consent(r, 'Оформити абонемент')}
      </form>
      ${successBlock('Заявку прийнято!', 'Ми зв’яжемося з вами, щоб підтвердити абонемент і надіслати посилання на оплату. Оплата відбувається перед першим заняттям.')}
    </div>
  </div>
</div>

<div class="lightbox" data-lightbox aria-hidden="true" role="dialog" aria-modal="true" aria-label="Перегляд фото">
  <div class="lightbox__top">
    <span class="lightbox__count" data-lb-count></span>
    <button class="icon-btn" type="button" aria-label="Закрити" data-lb-close>${I.close}</button>
  </div>
  <div class="lightbox__stage">
    <button class="icon-btn lightbox__nav lightbox__nav--prev" type="button" aria-label="Попереднє фото" data-lb-prev>${I.arrowLeft}</button>
    <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="" data-lb-img>
    <button class="icon-btn lightbox__nav lightbox__nav--next" type="button" aria-label="Наступне фото" data-lb-next>${I.arrow}</button>
  </div>
  <div></div>
</div>`;

const PLAN_DATA = JSON.stringify(Object.fromEntries(plans.map((p) => [p.id, { name: p.name, time: p.time, packageId: p.packageId, prices: p.prices }])));
const CLUB_DATA = JSON.stringify(Object.fromEntries(clubs.map((c) => [c.slug, { name: c.short, street: c.street }])));
const TEAM_DATA = JSON.stringify(Object.fromEntries(team.map((t) => [t.slug, { name: t.name, club: t.club }])));

const ldOrg = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: site.name,
  url: site.url + '/',
  logo: site.url + '/icon-512.png',
  telephone: site.phone,
  email: site.email,
  sameAs: [site.instagram, site.facebook],
  department: clubs.map((c) => ldGym(c)),
});
const ldGym = (c) => ({
  '@type': 'ExerciseGym',
  name: `Pride Elite Gym — ${c.short}`,
  url: `${site.url}/kluby/${c.slug}/`,
  image: `${site.url}/assets/img/clubs/${c.slug}/01-1280.webp`,
  telephone: site.phone,
  priceRange: `${minPrice}–${Math.max(...plans.map((p) => p.prices[1]))} грн/міс`,
  address: { '@type': 'PostalAddress', streetAddress: c.street, addressLocality: 'Львів', addressCountry: 'UA' },
  openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '07:00', closes: '22:00' }],
});
const ldCrumbs = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${site.url}/${path}` })),
});

const page = ({ path, title, description, active, body, depth, ld = [], ogImage = 'assets/img/og-image.jpg', noindex = false, preload = [], clubSlug = '' }) => {
  const r = '../'.repeat(depth);
  const canonical = `${site.url}/${path}`;
  return `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
${active === '404' ? `<script>(function(){var p=location.pathname.split('/');var b=/github\\.io$/.test(location.hostname)&&p.length>2?'/'+p[1]+'/':'/';document.write('<base href="'+b+'">')})()</script>` : ''}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<meta name="theme-color" content="#0a0a0a">
<meta name="format-detection" content="telephone=no">
<meta property="og:type" content="website">
<meta property="og:locale" content="uk_UA">
<meta property="og:site_name" content="Pride Elite Gym">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site.url}/${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${r}favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="${r}favicon-32.png">
<link rel="apple-touch-icon" href="${r}apple-touch-icon.png">
<link rel="manifest" href="${r}site.webmanifest">
<link rel="preload" href="${r}assets/fonts/oswald-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${r}assets/fonts/manrope-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
${preload.map((p) => `<link rel="preload" as="image" href="${r}${p.href}"${p.srcset ? ` imagesrcset="${p.srcset.replace(/\{r\}/g, r)}" imagesizes="${p.sizes}"` : ''} fetchpriority="high">`).join('\n')}
<link rel="stylesheet" href="${r}assets/css/main.css?v=${VERSION}">
<script>document.documentElement.classList.add('js')</script>
<script src="${r}assets/js/config.js?v=${VERSION}" defer></script>
<script src="${r}assets/js/main.js?v=${VERSION}" defer></script>
${[ldOrg(), ...ld].map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body data-root="${r}"${clubSlug ? ` data-club="${clubSlug}"` : ''}>
${header(r, active)}
<main id="main">
${body(r)}
</main>
${footer(r)}
${modals(r)}
<script>window.PRIDE_DATA={plans:${PLAN_DATA},clubs:${CLUB_DATA},team:${TEAM_DATA}};</script>
</body>
</html>
`;
};

// ---------- shared sections ----------
const sectionHead = ({ eyebrow, title, lead, side = '', split = true, center = false }) => `
<div class="section-head${split ? ' section-head--split' : ''}${center ? ' center' : ''}">
  <div>
    <p class="eyebrow" data-reveal>${eyebrow}</p>
    <h2 class="h2 mt-5" data-reveal style="--d:.05s">${title}</h2>
  </div>
  ${lead || side ? `<div data-reveal style="--d:.1s">${lead ? `<p class="lead">${lead}</p>` : ''}${side}</div>` : ''}
</div>`;

const pricingSection = (r, { light = true, id = 'price', heading = true } = {}) => `
<section class="section ${light ? 'section--light' : ''}" id="${id}" aria-labelledby="${id}-title">
  <div class="container">
    ${heading ? `
    <div class="section-head section-head--split">
      <div>
        <p class="eyebrow" data-reveal>Абонементи</p>
        <h2 class="h2 mt-5" id="${id}-title" data-reveal style="--d:.05s">Обирайте свій<br>ритм тренувань</h2>
      </div>
      <div data-reveal style="--d:.1s"><p class="lead">Три тарифи під різний графік. Що довший термін — то нижча ціна за місяць.</p></div>
    </div>` : `<h2 class="sr-only" id="${id}-title">Вартість абонементів</h2>`}
    <div class="pricing-head" data-reveal>
      <div class="segmented" role="group" aria-label="Термін абонемента" data-terms>
        <span class="segmented__pill" aria-hidden="true"></span>
        ${terms.map((t) => {
          const save = Math.round((1 - plans[0].prices[t] / (plans[0].prices[1] * t)) * 100);
          return `<button type="button" class="segmented__btn${save > 0 ? ' has-save' : ''}" data-term="${t}" aria-pressed="${t === 1 ? 'true' : 'false'}">${t} міс${save > 0 ? `<span class="segmented__save">−${save}%</span>` : ''}</button>`;
        }).join('')}
      </div>
      <p class="pricing-note">${I.info}<span>Ціни однакові в усіх ${clubs.length} клубах мережі</span></p>
    </div>
    <div class="plans" data-reveal style="--d:.05s">
      ${plans.map((p) => `
      <article class="plan${p.featured ? ' plan--featured' : ''}" data-plan="${p.id}">
        ${p.featured ? '<span class="plan__flag">Найпопулярніший</span>' : ''}
        <div class="plan__top">
          <h3 class="plan__name">${p.name}</h3>
          <span class="plan__time">${p.time}</span>
        </div>
        <p class="plan__tagline">${p.tagline}</p>
        <div class="plan__price"><span class="plan__amount" data-amount>${fmt(p.prices[1])}</span><span class="plan__currency">грн</span></div>
        <p class="plan__per" data-per>за 1 місяць</p>
        <ul class="plan__list">
          ${terms.map((t) => `<li data-row="${t}"${t === 1 ? ' class="is-active"' : ''}><span>${termLabel(t)}</span><b>${fmt(p.prices[t])} грн</b></li>`).join('')}
        </ul>
        <div class="plan__cta">
          ${btn('Придбати', { cls: p.featured ? '' : 'btn--dark', attrs: `data-modal="buy" data-plan="${p.id}" data-buy-btn`, icon: I.arrow })}
        </div>
      </article>`).join('')}
    </div>
    <div class="pricing-foot" data-reveal>
      <p>Не знаєте, який тариф підійде? Залиште заявку — адміністратор підкаже найвигідніший варіант під ваш графік і цілі.</p>
      ${leadBtn('Отримати консультацію', { source: 'pricing-consult' }, 'btn--ghost')}
    </div>
  </div>
</section>`;

const ctaSection = (r, { title = 'Перестаньте бажати.<br><span class="accent">Починайте робити!</span>', lead = 'Приходьте в Pride Elite Gym та зробіть найкращу версію себе вже зараз. Залиште заявку — ми зателефонуємо, відповімо на запитання та допоможемо з вибором.', club = '', source = 'cta', bg = 'clubs/mazepy/01' } = {}) => `
<section class="section cta" id="zapys" aria-labelledby="cta-title">
  <div class="cta__bg" aria-hidden="true">${img(r, bg, '', { sizes: '100vw' })}</div>
  <div class="container cta__grid">
    <div>
      <p class="eyebrow" data-reveal>${site.slogan}</p>
      <h2 class="h1 cta__title" id="cta-title" data-reveal style="--d:.05s">${title}</h2>
      <p class="lead" data-reveal style="--d:.1s">${lead}</p>
      <ul class="cta__points" data-reveal style="--d:.15s">
        <li>${I.check}<span>Підберемо зал і абонемент під ваш графік</span></li>
        <li>${I.check}<span>Порадимо тренера під вашу ціль</span></li>
        <li>${I.check}<span>Розповімо про план харчування та старт тренувань</span></li>
      </ul>
      <div class="cta__contact" data-reveal style="--d:.2s">
        <div>Телефон<a href="tel:${site.phone}">${site.phoneHuman}</a></div>
        <div>Instagram<a href="${site.instagram}" target="_blank" rel="noopener">${site.instagramHandle}</a></div>
      </div>
    </div>
    <div class="form-card" data-reveal style="--d:.1s">
      <div class="form-card__head">
        <h3 class="form-card__title">Залиште заявку</h3>
        <p class="form-card__sub">Відповімо на всі запитання та запишемо на тренування.</p>
      </div>
      ${leadFields(r, 'c-' + source, { club, source })}
      ${successBlock('Заявку надіслано!', 'Дякуємо! Ми зателефонуємо вам найближчим часом.')}
    </div>
  </div>
</section>`;

const marquee = () => {
  const group = rhythm.map((w, i) => `<span class="marquee__item${i % 2 ? ' marquee__item--outline' : ''}">${w}</span><span class="marquee__star">${I.spark}</span>`).join('') + `<span class="marquee__item accent">${site.slogan}</span><span class="marquee__star">${I.spark}</span>`;
  return `<div class="marquee" aria-hidden="true"><div class="marquee__track"><div class="marquee__group">${group}</div><div class="marquee__group">${group}</div></div></div>`;
};

const coachCard = (r, t, { showClub = true, sizes, eager = false } = {}) => {
  const c = club(t.club);
  return `
<article class="coach" data-club="${t.club}" id="${t.slug}">
  <div class="coach__photo">
    ${eager ? coachImg(r, t, sizes).replace('loading="lazy"', 'fetchpriority="high"') : coachImg(r, t, sizes)}
    ${t.certified ? `<span class="coach__badge">${I.shield}Сертифікований</span>` : ''}
    <div class="coach__book">${btn('Записатися', { cls: 'btn--sm btn--block', attrs: `data-modal="lead" data-trainer="${t.slug}" data-club="${t.club}" data-source="trainer"` })}</div>
  </div>
  <h3 class="coach__name">${t.name}</h3>
  <p class="coach__meta">${t.role}${showClub ? ` · <a href="${r}kluby/${c.slug}/">${c.short}</a>` : ''}</p>
  ${t.bio ? `<p class="coach__bio">${t.bio}</p>` : ''}
</article>`;
};

const reviewsSection = () => `
<section class="section section--light" id="testimonials" aria-labelledby="rev-title">
  <div class="container">
    ${sectionHead({ eyebrow: 'Відгуки', title: 'Що кажуть<br>про Pride', lead: 'Музика, тренери, розташування — ось за що відвідувачі цінують наші зали.' }).replace('<h2 class="h2 mt-5"', '<h2 class="h2 mt-5" id="rev-title"')}
    <div class="reviews">
      ${reviews.map((rv, i) => `
      <figure class="review" data-reveal style="--d:${i * 0.08}s">
        <div class="review__mark" aria-hidden="true">“</div>
        <blockquote class="review__text"><p>${rv.text}</p></blockquote>
        <figcaption class="review__author"><span class="review__avatar" aria-hidden="true">${rv.name[0]}</span><span>${rv.name}</span></figcaption>
      </figure>`).join('')}
    </div>
    <div class="reviews-more" data-reveal>
      <p>Більше відгуків і щоденне життя клубу — в Instagram ${site.instagramHandle}.</p>
      ${btn('Дивитися Instagram', { href: site.instagram, cls: 'btn--ghost', icon: I.instagram, attrs: 'target="_blank" rel="noopener"' })}
    </div>
  </div>
</section>`;

const faqSection = (r, items = faq, { light = false } = {}) => `
<section class="section${light ? ' section--light' : ' section--coal'}" id="faq" aria-labelledby="faq-title">
  <div class="container faq">
    <div class="faq__intro">
      <p class="eyebrow" data-reveal>FAQ</p>
      <h2 class="h2 mt-5" id="faq-title" data-reveal style="--d:.05s">Питання<br>та відповіді</h2>
      <p class="lead" data-reveal style="--d:.1s">Не знайшли відповідь? Зателефонуйте нам або залиште заявку — ми передзвонимо.</p>
      <div class="btn-row" data-reveal style="--d:.15s">
        ${leadBtn('Поставити питання', { source: 'faq' })}
        ${btn(site.phoneHuman, { href: `tel:${site.phone}`, cls: 'btn--ghost', icon: I.phone })}
      </div>
    </div>
    <div class="acc" data-reveal>
      ${items.map((f, i) => `
      <div class="acc__item">
        <h3><button class="acc__q" type="button" aria-expanded="false" aria-controls="faq-a${i}" id="faq-q${i}">${f.q}<span class="acc__icon" aria-hidden="true"></span></button></h3>
        <div class="acc__a" id="faq-a${i}" role="region" aria-labelledby="faq-q${i}"><div><p>${f.a}${f.link ? ` <a href="${r}${f.link.href}">${f.link.text}</a>.` : ''}</p></div></div>
      </div>`).join('')}
    </div>
  </div>
</section>`;

const ldFaq = (items = faq) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

const videoBlock = (r, label = 'Атмосфера Pride · Балабана, 12') => `
<div class="video" data-video>
  <img src="${r}assets/video/poster.webp" alt="Кадр з промо-відео клубу Pride Elite Gym на Балабана, 12" loading="lazy" width="1280" height="544">
  <button class="video__play" type="button" aria-label="Відтворити відео про клуб" data-video-play data-src="${r}assets/video/pride.mp4"><span>${I.play}</span></button>
  <span class="video__label">${label}</span>
</div>`;

// ---------- pages ----------
const heroSlides = [
  { path: 'clubs/basarab/01', club: 'basarab' },
  { path: 'clubs/mazepy/01', club: 'mazepy' },
  { path: 'clubs/vyhovskoho/02', club: 'vyhovskoho' },
  { path: 'clubs/balabana/01', club: 'balabana' },
  { path: 'clubs/sadova/01', club: 'sadova' },
];

const home = () => page({
  path: '',
  depth: 0,
  active: 'home',
  title: 'Pride Elite Gym — мережа тренажерних залів у Львові | Абонементи від 800 грн',
  description: `Pride Elite Gym — ${clubs.length} фітнес-клубів у Львові: Басараб, Мазепи, Виговського, Балабана, Садова. Сертифіковані тренери, якісне обладнання, абонементи від ${minPrice} грн/міс. Пн–Сб 07:00–22:00.`,
  preload: [{ href: 'assets/img/clubs/basarab/01-640.webp', srcset: '{r}assets/img/clubs/basarab/01-640.webp 640w, {r}assets/img/clubs/basarab/01-960.webp 960w, {r}assets/img/clubs/basarab/01-1280.webp 1280w', sizes: '(min-width:1000px) 40vw, 100vw' }],
  body: (r) => `
<section class="hero" aria-labelledby="hero-title">
  <div class="container hero__grid">
    <div class="hero__content">
      <p class="eyebrow">Мережа фітнес-клубів · Львів</p>
      <h1 class="display hero__title" id="hero-title">
        <span class="line"><span style="--d:.05s">Тренажерні</span></span>
        <span class="line"><span style="--d:.15s">зали <em>Pride</em></span></span>
        <span class="line"><span style="--d:.25s">у Львові</span></span>
      </h1>
      <p class="hero__lead"><strong>${clubs.length} залів</strong> у різних районах міста, сертифіковані тренери та якісне обладнання. Тренуйтеся поруч із домом чи роботою — за єдиними цінами.</p>
      <div class="btn-row">
        ${leadBtn('Записатися на тренування', { source: 'hero' })}
        ${btn('Ціни на абонементи', { href: '#price', cls: 'btn--ghost' })}
      </div>
    </div>
    <div class="hero__media">
      <div class="badge-ring" aria-hidden="true">
        <svg viewBox="0 0 132 132"><defs><path id="ring" d="M66,66 m-52,0 a52,52 0 1,1 104,0 a52,52 0 1,1 -104,0"/></defs><text><textPath href="#ring">Будь у прайді • Pride Elite Gym • </textPath></text></svg>
        <img src="${r}assets/img/ui/emblem-128.webp" alt="" width="74" height="74">
      </div>
      <div class="hero__frame" data-hero-slider>
        ${heroSlides.map((s, i) => {
          let im = img(r, s.path, `Тренажерний зал Pride на ${club(s.club).short}`, { sizes: '(min-width:1000px) 40vw, 100vw', eager: i === 0 });
          if (i > 0) im = im.replace(' src="', ' data-src="').replace(' srcset="', ' data-srcset="').replace(' loading="lazy"', '');
          return `<div class="hero__slide${i === 0 ? ' is-active' : ''}" data-caption="${club(s.club).short}">${im}</div>`;
        }).join('')}
        <div class="hero__caption">
          <div><span class="muted">Зал на</span><strong data-hero-caption>${club(heroSlides[0].club).short}</strong></div>
          <div class="hero__dots" role="group" aria-label="Фото залів">${heroSlides.map((s, i) => `<button type="button" aria-label="${club(s.club).short}" aria-current="${i === 0}"></button>`).join('')}</div>
        </div>
      </div>
    </div>
  </div>
  <div class="container hero__bar">
    <dl class="facts">
      <div class="fact"><dt class="sr-only">Кількість залів</dt><dd><div class="fact__value">${clubs.length}<small>залів</small></div><p class="fact__label">у різних районах Львова</p></dd></div>
      <div class="fact"><dt class="sr-only">Графік</dt><dd><div class="fact__value">07–22</div><p class="fact__label">${site.hours.days}, ${site.hours.note}</p></dd></div>
      <div class="fact"><dt class="sr-only">Ціна</dt><dd><div class="fact__value">${minPrice}<small>грн</small></div><p class="fact__label">мінімальна вартість за місяць</p></dd></div>
      <div class="fact"><dt class="sr-only">Тренери</dt><dd><div class="fact__value">${team.length}<small>тренерів</small></div><p class="fact__label">${team.filter((t) => t.certified).length} з них — сертифіковані</p></dd></div>
    </dl>
  </div>
</section>

${marquee()}

<section class="section" id="clubs" aria-labelledby="clubs-title">
  <div class="container">
    ${sectionHead({ eyebrow: 'Наші клуби', title: 'Оберіть<br>свій зал', lead: `${clubs.length} залів Pride Elite Gym працюють за єдиним графіком і цінами. Обирайте найзручніший — або тренуйтеся там, де ви зараз.` }).replace('<h2 class="h2 mt-5"', '<h2 class="h2 mt-5" id="clubs-title"')}
    <div class="clubs">
      <div class="clubs__preview" aria-hidden="true">
        <span class="clubs__preview-tag" data-preview-tag>${clubs[0].short}</span>
        ${clubs.map((c, i) => img(r, `clubs/${c.slug}/01`, '', { sizes: '45vw', cls: i === 0 ? 'is-active' : '' }).replace('<img ', `<img data-preview="${c.slug}" `)).join('')}
      </div>
      <ol class="club-list">
        ${clubs.map((c, i) => `
        <li class="club-row${i === 0 ? ' is-active' : ''}" data-club-row="${c.slug}" data-reveal style="--d:${i * 0.05}s">
          ${img(r, `clubs/${c.slug}/01`, '', { sizes: '96px', widths: [640], cls: 'club-row__thumb' })}
          <span class="index club-row__index">${pad(i + 1)}</span>
          <div>
            <h3 class="club-row__name"><a class="club-row__link" href="${r}kluby/${c.slug}/">${c.short}</a></h3>
            <p class="club-row__meta"><span>${c.street}</span><span>${site.hours.days} ${site.hours.time}</span><span>${trainersIn(c.slug).length} тренерів</span></p>
            <div class="club-row__extra"><a href="${mapsDir(c)}" target="_blank" rel="noopener">Прокласти маршрут</a><a href="#" data-modal="lead" data-club="${c.slug}" data-source="clubs-list">Записатися сюди</a></div>
          </div>
          <span class="club-row__arrow" aria-hidden="true">${I.arrow}</span>
        </li>`).join('')}
      </ol>
    </div>
  </div>
</section>

${pricingSection(r)}

<section class="section" id="directions" aria-labelledby="dir-title">
  <div class="container">
    ${sectionHead({ eyebrow: 'Напрями', title: 'Тренуйтеся<br>так, як вам потрібно', lead: 'Силові та кардіо тренування, самостійно або з персональним тренером — під будь-яку ціль.' }).replace('<h2 class="h2 mt-5"', '<h2 class="h2 mt-5" id="dir-title"')}
    <div class="directions">
      ${directions.map((d, i) => `
      <article class="direction" data-reveal style="--d:${i * 0.08}s">
        ${img(r, d.img, d.title, { sizes: '(min-width:900px) 33vw, 100vw' })}
        <span class="direction__num">${pad(i + 1)}</span>
        <div class="direction__body">
          <h3 class="direction__title">${d.title}</h3>
          <p class="direction__text">${d.text}</p>
        </div>
      </article>`).join('')}
    </div>
  </div>
</section>

<section class="section section--paper" id="why" aria-labelledby="why-title">
  <div class="container benefits">
    <div class="benefits__intro">
      <p class="eyebrow" data-reveal>Чому Pride</p>
      <h2 class="h2 mt-5" id="why-title" data-reveal style="--d:.05s">Встановлюйте<br>високі цілі!</h2>
      <p class="lead" data-reveal style="--d:.1s">Після того як ви почнете тренуватися, ми подбаємо, щоб ви отримали найкращу фітнес-програму. Наші експерти й сучасне обладнання — виграшна комбінація.</p>
      <div class="benefits__photo" data-reveal style="--d:.15s">${img(r, 'clubs/basarab/05', 'Функціональна зона залу Pride на Ольги Басараб, 3', { sizes: '(min-width:1000px) 40vw, 100vw' })}</div>
    </div>
    <ul class="benefit-list">
      ${benefits.map((b, i) => `
      <li class="benefit" data-reveal style="--d:${i * 0.06}s">
        <span class="benefit__icon">${[I.dumbbell, I.apple, I.shower, I.target][i]}</span>
        <h3 class="benefit__title">${b.title}</h3>
        <p class="benefit__text">${b.text}</p>
      </li>`).join('')}
    </ul>
  </div>
</section>

<section class="section" id="path" aria-labelledby="path-title">
  <div class="container">
    ${sectionHead({ eyebrow: 'Шлях до результату', title: 'Мрієте про красиве тіло?<br><span class="accent">Це легко!</span>', lead: 'Чотири складові, з яких ми будуємо вашу трансформацію разом із тренером.' }).replace('<h2 class="h2 mt-5"', '<h2 class="h2 mt-5" id="path-title"')}
    <ol class="steps">
      ${steps.map((s, i) => `
      <li class="step" data-reveal style="--d:${i * 0.08}s">
        <div class="step__num" aria-hidden="true">${pad(i + 1)}</div>
        <h3 class="step__title">${s.title}</h3>
        <p class="step__text">${s.text}</p>
      </li>`).join('')}
    </ol>
  </div>
</section>

<section class="section section--coal" id="team" aria-labelledby="team-title">
  <div class="container">
    <div class="section-head section-head--split">
      <div>
        <p class="eyebrow" data-reveal>Команда</p>
        <h2 class="h2 mt-5" id="team-title" data-reveal style="--d:.05s">Тренери,<br>які ведуть до цілі</h2>
      </div>
      <div class="row-between" data-reveal style="--d:.1s">
        <p class="lead">${team.length} тренерів у ${clubs.length} клубах. Оберіть свого — і запишіться на тренування.</p>
        <div class="scroller-nav">
          <button class="icon-btn" type="button" aria-label="Попередні тренери" data-scroll-prev="team">${I.arrowLeft}</button>
          <button class="icon-btn" type="button" aria-label="Наступні тренери" data-scroll-next="team">${I.arrow}</button>
        </div>
      </div>
    </div>
    <div class="team-scroller" data-scroller="team" tabindex="0" aria-label="Тренери Pride Elite Gym">
      ${[...team].sort((a, b) => (b.certified ? 1 : 0) - (a.certified ? 1 : 0)).map((t) => coachCard(r, t, { sizes: '(min-width:1000px) 25vw, 70vw' })).join('')}
    </div>
    <div class="mt-6" data-reveal>${btn('Усі тренери за залами', { href: `${r}komanda/`, cls: 'btn--ghost' })}</div>
  </div>
</section>

<section class="section" id="video" aria-labelledby="video-title">
  <div class="container atmo">
    <div>
      <p class="eyebrow" data-reveal>Атмосфера</p>
      <h2 class="h2 mt-5" id="video-title" data-reveal style="--d:.05s">Тренуватися<br>не покладаючи <span class="accent">рук</span></h2>
      <p class="lead mt-5" data-reveal style="--d:.08s">Всі мріють про красиве і струнке тіло. У Pride Elite Gym ви зможете досягти поставлених цілей і зробити своє життя кращим!</p>
      <ul class="atmo__list" data-reveal style="--d:.1s">
        ${club('balabana').facts.map((f) => `<li>${I.check}<span>${f}</span></li>`).join('')}
      </ul>
      <div class="mt-6" data-reveal>${btn('Зал на Балабана, 12', { href: `${r}kluby/balabana/`, cls: 'btn--ghost' })}</div>
    </div>
    <div data-reveal style="--d:.1s">${videoBlock(r)}</div>
  </div>
</section>

${reviewsSection()}

${faqSection(r, faq.slice(0, 6))}

${ctaSection(r, { source: 'home-cta' })}
`,
  ld: [ldFaq(faq.slice(0, 6))],
});

const clubsPage = () => page({
  path: 'kluby/',
  depth: 1,
  active: 'kluby',
  title: `Клуби Pride Elite Gym у Львові — ${clubs.length} тренажерних залів | Адреси та фото`,
  description: `Адреси, фото та тренери всіх ${clubs.length} залів Pride Elite Gym у Львові: Ольги Басараб, 3; Мазепи, 11; Виговського, 5Б; Балабана, 12; Садова, 2а/1. Пн–Сб 07:00–22:00.`,
  ld: [ldCrumbs([['Головна', ''], ['Клуби', 'kluby/']])],
  body: (r) => `
<section class="page-hero">
  <div class="container">
    <nav aria-label="Хлібні крихти"><ol class="crumbs"><li><a href="${r}">Головна</a></li><li aria-current="page">Клуби</li></ol></nav>
    <h1 class="h1 page-hero__title">${clubs.length} залів Pride<br><span class="accent">у Львові</span></h1>
    <p class="lead">Єдиний графік, єдині ціни та сертифіковані тренери в кожному районі. Оберіть зал поруч із вами.</p>
    <dl class="club-info">
      <div><dt>Графік</dt><dd>${site.hours.days}, ${site.hours.time}</dd></div>
      <div><dt>Вхід</dt><dd>до 21:00</dd></div>
      <div><dt>Абонемент</dt><dd>від ${minPrice} грн / міс</dd></div>
      <div><dt>Телефон</dt><dd><a href="tel:${site.phone}">${site.phoneHuman}</a></dd></div>
    </dl>
  </div>
</section>
<section class="section" style="padding-top:0">
  <div class="container">
    ${clubs.map((c, i) => {
      const tr = trainersIn(c.slug);
      return `
    <article class="club-block" id="${c.slug}">
      <div class="club-block__media" data-reveal>
        ${[1, 2, 3].map((n) => `<a href="${r}kluby/${c.slug}/" tabindex="-1" aria-hidden="true">${img(r, `clubs/${c.slug}/${pad(n)}`, '', { sizes: n === 1 ? '(min-width:1000px) 36vw, 66vw' : '(min-width:1000px) 18vw, 33vw' })}</a>`).join('')}
      </div>
      <div data-reveal style="--d:.08s">
        <span class="index">${pad(i + 1)} / ${pad(clubs.length)}</span>
        <h2 class="h2 club-block__title">${c.short}</h2>
        <p class="lead">${c.lead}</p>
        <p class="club-row__meta"><span>${c.street}, Львів</span><span>${site.hours.days} ${site.hours.time}</span></p>
        <div class="club-block__coaches"><span class="avatars">${tr.slice(0, 5).map((t) => `<img src="${r}assets/img/team/${t.slug}-320.webp" alt="" width="40" height="40" loading="lazy">`).join('')}</span><span>${tr.length} тренерів у цьому залі</span></div>
        <div class="btn-row">
          ${btn('Детальніше про зал', { href: `${r}kluby/${c.slug}/` })}
          ${leadBtn('Записатися', { club: c.slug, source: 'clubs-page' }, 'btn--ghost')}
        </div>
      </div>
    </article>`;
    }).join('')}
  </div>
</section>
${pricingSection(r)}
${ctaSection(r, { source: 'clubs-cta', bg: 'clubs/basarab/02' })}
`,
});

const clubPage = (c) => {
  const others = clubs.filter((x) => x.slug !== c.slug);
  const tr = trainersIn(c.slug);
  return page({
    path: `kluby/${c.slug}/`,
    depth: 2,
    clubSlug: c.slug,
    active: 'kluby',
    title: `${c.title}, Львів — Pride Elite Gym | Фото, тренери, ціни`,
    description: `${c.title} у Львові (${c.street}). ${c.lead} ${site.hours.days} ${site.hours.time}. Абонементи від ${minPrice} грн/міс.`,
    preload: [{ href: `assets/img/clubs/${c.slug}/01-1280.webp`, srcset: `{r}assets/img/clubs/${c.slug}/01-640.webp 640w, {r}assets/img/clubs/${c.slug}/01-960.webp 960w, {r}assets/img/clubs/${c.slug}/01-1280.webp 1280w`, sizes: '100vw' }],
    ld: [{ '@context': 'https://schema.org', ...ldGym(c) }, ldCrumbs([['Головна', ''], ['Клуби', 'kluby/'], [c.short, `kluby/${c.slug}/`]])],
    body: (r) => `
<section class="page-hero page-hero--media">
  <div class="page-hero__bg">${img(r, `clubs/${c.slug}/01`, `${c.title}`, { sizes: '100vw', eager: true })}</div>
  <div class="container">
    <nav aria-label="Хлібні крихти"><ol class="crumbs"><li><a href="${r}">Головна</a></li><li><a href="${r}kluby/">Клуби</a></li><li aria-current="page">${c.short}</li></ol></nav>
    <h1 class="h1 page-hero__title">${c.title.replace(/ на /, '<br>на ')}</h1>
    <p class="lead">${c.lead}</p>
    ${c.facts.length ? `<ul class="club-facts">${c.facts.map((f) => `<li>${f}</li>`).join('')}</ul>` : ''}
    <div class="btn-row">
      ${leadBtn('Записатися в цей зал', { club: c.slug, source: `club-${c.slug}-hero` })}
      ${btn('Прокласти маршрут', { href: mapsDir(c), cls: 'btn--ghost', icon: I.route, attrs: 'target="_blank" rel="noopener"' })}
    </div>
    <dl class="club-info">
      <div><dt>Адреса</dt><dd>${c.street}, Львів</dd></div>
      <div><dt>Графік</dt><dd>${site.hours.days}, ${site.hours.time}</dd></div>
      <div><dt>Вхід</dt><dd>до 21:00</dd></div>
      <div><dt>Телефон</dt><dd><a href="tel:${site.phone}">${site.phoneHuman}</a></dd></div>
    </dl>
  </div>
</section>

<section class="section" aria-labelledby="gal-title">
  <div class="container">
    ${sectionHead({ eyebrow: 'Фото залу', title: 'Подивіться,<br>де ви будете тренуватися', lead: 'Натисніть на фото, щоб переглянути його у повному розмірі.' }).replace('<h2 class="h2 mt-5"', '<h2 class="h2 mt-5" id="gal-title"')}
    <div class="gallery" data-gallery>
      ${Array.from({ length: c.photos }, (_, i) => `<a class="gallery__item" href="${r}assets/img/clubs/${c.slug}/${pad(i + 1)}-1280.webp" data-lb-item data-reveal style="--d:${(i % 3) * 0.05}s">${img(r, `clubs/${c.slug}/${pad(i + 1)}`, `${c.title} — фото ${i + 1}`, { sizes: i < 2 ? '(min-width:700px) 50vw, 100vw' : '(min-width:700px) 33vw, 50vw' })}</a>`).join('')}
    </div>
  </div>
</section>

${c.video ? `
<section class="section section--coal" aria-labelledby="vid-title">
  <div class="container atmo">
    <div>
      <p class="eyebrow">Відео</p>
      <h2 class="h2 mt-5" id="vid-title">Атмосфера<br>залу</h2>
      <ul class="atmo__list">${c.facts.map((f) => `<li>${I.check}<span>${f}</span></li>`).join('')}</ul>
    </div>
    ${videoBlock(r, c.short)}
  </div>
</section>` : ''}

<section class="section${c.video ? '' : ' section--coal'}" aria-labelledby="tr-title">
  <div class="container">
    ${sectionHead({ eyebrow: 'Тренери залу', title: `Команда<br>на ${c.short}`, lead: 'Оберіть тренера та запишіться на тренування — ми підберемо зручний час.' }).replace('<h2 class="h2 mt-5"', '<h2 class="h2 mt-5" id="tr-title"')}
    <div class="team-grid">
      ${tr.map((t) => coachCard(r, t, { showClub: false, sizes: '(min-width:1000px) 25vw, 50vw' })).join('')}
    </div>
  </div>
</section>

${pricingSection(r)}

<section class="section" aria-labelledby="loc-title">
  <div class="container location">
    <div>
      <p class="eyebrow" data-reveal>Як дістатися</p>
      <h2 class="h2 mt-5" id="loc-title" data-reveal style="--d:.05s">${c.street.replace('вул. ', '')}</h2>
      <p class="lead mt-5" data-reveal style="--d:.1s">${c.street}, Львів<br>${site.hours.days}: ${site.hours.time} (${site.hours.note})</p>
      <div class="btn-row mt-6" data-reveal style="--d:.15s">
        ${btn('Прокласти маршрут', { href: mapsDir(c), icon: I.route, attrs: 'target="_blank" rel="noopener"' })}
        ${btn(site.phoneHuman, { href: `tel:${site.phone}`, cls: 'btn--ghost', icon: I.phone })}
      </div>
    </div>
    <div class="map-wrap" data-reveal>
      <iframe src="${mapsEmbed(c)}" title="Карта: ${c.title}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
    </div>
  </div>
</section>

<section class="section section--coal" aria-labelledby="other-title">
  <div class="container">
    ${sectionHead({ eyebrow: 'Інші клуби мережі', title: 'Тренуйтеся<br>в будь-якому районі', lead: 'Ціни й графік однакові в усіх залах Pride Elite Gym.' }).replace('<h2 class="h2 mt-5"', '<h2 class="h2 mt-5" id="other-title"')}
    <div class="other-clubs">
      ${others.map((o, i) => `
      <a class="club-card" href="${r}kluby/${o.slug}/" data-reveal style="--d:${i * 0.05}s">
        ${img(r, `clubs/${o.slug}/01`, `Зал Pride на ${o.short}`, { sizes: '(min-width:1000px) 25vw, 50vw', widths: [640] })}
        <div class="club-card__body"><h3 class="club-card__name">${o.short}</h3><p class="club-card__sub">${o.street}</p></div>
      </a>`).join('')}
    </div>
  </div>
</section>

${ctaSection(r, { club: c.slug, source: `club-${c.slug}-cta`, title: `Почніть тренування<br>на <span class="accent">${c.short}</span>`, bg: `clubs/${c.slug}/02` })}
`,
  });
};

const pricesPage = () => page({
  path: 'tsiny/',
  depth: 1,
  active: 'tsiny',
  title: `Ціни на абонементи в тренажерний зал Pride у Львові — від ${minPrice} грн/міс`,
  description: `Вартість абонементів Pride Elite Gym: Безліміт від 980 грн, Ранковий від 850 грн, Денний від 800 грн на місяць. Знижки на 3, 6 і 12 місяців. Ціни однакові в усіх ${clubs.length} залах.`,
  ld: [ldFaq(), ldCrumbs([['Головна', ''], ['Ціни', 'tsiny/']])],
  body: (r) => `
<section class="page-hero">
  <div class="container">
    <nav aria-label="Хлібні крихти"><ol class="crumbs"><li><a href="${r}">Головна</a></li><li aria-current="page">Ціни</li></ol></nav>
    <h1 class="h1 page-hero__title">Абонементи<br><span class="accent">Pride Elite Gym</span></h1>
    <p class="lead">Три тарифи під ваш графік — безліміт, ранковий і денний. Що довший термін, то вигідніше: до ${Math.round((1 - plans[0].prices[12] / (plans[0].prices[1] * 12)) * 100)}% економії на річному абонементі.</p>
  </div>
</section>
${pricingSection(r, { heading: false, light: true, id: 'price' })}
<section class="section" aria-labelledby="cmp-title">
  <div class="container">
    ${sectionHead({ eyebrow: 'Порівняння', title: 'Скільки коштує<br>місяць тренувань', lead: 'Середня вартість одного місяця залежно від терміну абонемента.' }).replace('<h2 class="h2 mt-5"', '<h2 class="h2 mt-5" id="cmp-title"')}
    <div class="table-wrap" data-reveal>
      <table class="cmp">
        <caption class="sr-only">Вартість абонементів за терміном</caption>
        <thead><tr><th scope="col">Термін</th>${plans.map((p) => `<th scope="col">${p.name}<span>${p.time}</span></th>`).join('')}</tr></thead>
        <tbody>
          ${terms.map((t) => `<tr><th scope="row">${termLabel(t)}</th>${plans.map((p) => `<td data-label="${p.name}"><b>${fmt(p.prices[t])} грн</b>${t > 1 ? `<span>≈ ${fmt(Math.round(p.prices[t] / t))} грн/міс</span>` : '<span>помісячно</span>'}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>
</section>
${faqSection(r)}
${ctaSection(r, { source: 'prices-cta', title: 'Допоможемо обрати<br><span class="accent">вигідний абонемент</span>' })}
`,
});

const teamPage = () => page({
  path: 'komanda/',
  depth: 1,
  active: 'komanda',
  title: 'Тренери Pride Elite Gym у Львові — персональні та сертифіковані тренери',
  description: `Команда Pride Elite Gym: ${team.length} тренерів у ${clubs.length} залах Львова, ${team.filter((t) => t.certified).length} з них — сертифіковані. Оберіть тренера та запишіться на тренування.`,
  ld: [ldCrumbs([['Головна', ''], ['Тренери', 'komanda/']])],
  body: (r) => `
<section class="page-hero">
  <div class="container">
    <nav aria-label="Хлібні крихти"><ol class="crumbs"><li><a href="${r}">Головна</a></li><li aria-current="page">Тренери</li></ol></nav>
    <h1 class="h1 page-hero__title">Команда<br><span class="accent">Pride</span></h1>
    <p class="lead">${team.length} тренерів у ${clubs.length} клубах. Допоможуть підібрати ідеальне тренування, програму та план харчування саме під вашу ціль.</p>
  </div>
</section>
<section class="section" style="padding-top:0" aria-label="Список тренерів">
  <div class="container">
    <div class="filters" role="group" aria-label="Фільтр за залом" data-filters>
      <button class="chip" type="button" data-filter="all" aria-pressed="true">Усі зали <span>${team.length}</span></button>
      ${clubs.map((c) => `<button class="chip" type="button" data-filter="${c.slug}" aria-pressed="false">${c.short} <span>${trainersIn(c.slug).length}</span></button>`).join('')}
    </div>
    <h2 class="sr-only">Список тренерів</h2>
    <div class="team-grid" data-team-grid>
      ${team.map((t, i) => coachCard(r, t, { eager: i < 4 })).join('')}
    </div>
  </div>
</section>
${ctaSection(r, { source: 'team-cta', title: 'Не знаєте,<br>кого <span class="accent">обрати?</span>', lead: 'Розкажіть про свою ціль — ми порадимо тренера, який підійде саме вам, і запишемо на тренування в зручний зал.' })}
`,
});

const contactsPage = () => page({
  path: 'kontakty/',
  depth: 1,
  active: 'kontakty',
  title: 'Контакти Pride Elite Gym — адреси залів у Львові, телефон, графік',
  description: `Телефон Pride Elite Gym: ${site.phoneHuman}. Адреси ${clubs.length} залів у Львові, графік роботи Пн–Сб 07:00–22:00, Instagram ${site.instagramHandle}.`,
  ld: [ldCrumbs([['Головна', ''], ['Контакти', 'kontakty/']])],
  body: (r) => `
<section class="page-hero">
  <div class="container contact-grid">
    <div>
      <nav aria-label="Хлібні крихти"><ol class="crumbs"><li><a href="${r}">Головна</a></li><li aria-current="page">Контакти</li></ol></nav>
      <h1 class="h1 page-hero__title">Ще залишились<br><span class="accent">запитання?</span></h1>
      <p class="lead">Дзвоніть, пишіть в Instagram або залиште заявку — ми зв’яжемося з вами.</p>
      <div class="contact-cards">
        <div class="contact-card"><span class="contact-card__label">Телефон</span><span class="contact-card__value"><a href="tel:${site.phone}">${site.phoneHuman}</a></span></div>
        <div class="contact-card"><span class="contact-card__label">Графік</span><span class="contact-card__value">${site.hours.days}, ${site.hours.time}</span><span class="muted">${site.hours.note}</span></div>
        <div class="contact-card"><span class="contact-card__label">Instagram</span><span class="contact-card__value"><a href="${site.instagram}" target="_blank" rel="noopener">${site.instagramHandle}</a></span></div>
        <div class="contact-card"><span class="contact-card__label">Email</span><span class="contact-card__value"><a href="mailto:${site.email}">${site.email}</a></span></div>
      </div>
      <ul class="address-list">
        ${clubs.map((c) => `
        <li class="address">
          <a class="address__name" href="${r}kluby/${c.slug}/">${c.short}</a>
          <span class="address__meta">${c.street}, Львів · ${site.hours.days} ${site.hours.time}</span>
          <span class="address__links"><button class="icon-btn" type="button" aria-label="Показати на мапі: ${c.short}" data-map-show="${mapsEmbed(c)}" data-map-title="Карта: зал Pride на ${c.short}">${I.pin}</button><a class="icon-btn" href="${mapsDir(c)}" target="_blank" rel="noopener" aria-label="Маршрут до залу на ${c.short}">${I.route}</a></span>
        </li>`).join('')}
      </ul>
      <div class="map-wrap mt-6"><iframe src="${mapsEmbed(clubs[0])}" title="Карта: зал Pride на ${clubs[0].short}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen data-map-frame></iframe></div>
    </div>
    <div class="form-card" id="form">
      <div class="form-card__head">
        <h2 class="form-card__title">Залиште заявку</h2>
        <p class="form-card__sub">Ми передзвонимо, відповімо на запитання та запишемо на тренування.</p>
      </div>
      ${leadFields(r, 'k', { source: 'contacts' })}
      ${successBlock('Заявку надіслано!', 'Дякуємо! Ми зателефонуємо вам найближчим часом.')}
    </div>
  </div>
</section>
`,
});

const legalPage = async (slug, title, description) => {
  const content = await readFile(join(ROOT, 'src/content', `${slug}.html`), 'utf8');
  const links = [
    ['polityka-konfidentsiynosti', 'Політика конфіденційності'],
    ['umovy-povernennya-koshtiv', 'Повернення коштів'],
    ['publichna-oferta', 'Публічна оферта'],
  ];
  return page({
    path: `${slug}/`,
    depth: 1,
    active: 'legal',
    title: `${title} — Pride Elite Gym`,
    description,
    body: (r) => `
<section class="page-hero">
  <div class="container">
    <nav aria-label="Хлібні крихти"><ol class="crumbs"><li><a href="${r}">Головна</a></li><li aria-current="page">${title}</li></ol></nav>
    <h1 class="h1 page-hero__title">${title}</h1>
    <div class="legal-nav">${links.map(([s, t]) => `<a class="chip" href="${r}${s}/"${s === slug ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div>
  </div>
</section>
<section class="section" style="padding-top:0">
  <div class="container"><div class="legal">${content}</div></div>
</section>`,
  });
};

const redirectPage = (target, title) => `<!DOCTYPE html>
<html lang="uk"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${site.url}/${target}">
<meta http-equiv="refresh" content="0; url=../../${target}">
</head><body><p><a href="../../${target}">${esc(title)}</a></p></body></html>
`;

const notFound = () => page({
  path: '404.html',
  depth: 0,
  active: '404',
  noindex: true,
  title: 'Сторінку не знайдено — Pride Elite Gym',
  description: 'Сторінку не знайдено. Перейдіть на головну Pride Elite Gym.',
  body: () => `
<style>
.pg404{position:relative;overflow:hidden;padding:calc(var(--header-h) + clamp(2.5rem,1.5rem + 4vw,5.5rem)) 0 clamp(4rem,3rem + 4vw,7rem);background:radial-gradient(48% 60% at 76% 48%,rgba(255,170,0,.09) 0%,transparent 70%),var(--bg)}
.pg404__grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:clamp(2rem,1rem + 4vw,5rem);align-items:center}
.pg404__title{font-size:clamp(2.6rem,1.5rem + 3.6vw,5rem);margin-top:var(--s-5)}
.pg404 .lead{margin-top:var(--s-5);max-width:44ch}
.pg404 .btn-row{margin-top:var(--s-6)}
.pg404__label{margin-top:var(--s-7);font-size:var(--fs-micro);font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:var(--fg-muted)}
.pg404__links{display:flex;flex-wrap:wrap;gap:var(--s-2);margin-top:var(--s-4)}
.pg404__links .chip:hover{border-color:var(--amber);color:var(--amber)}
.pg404__phone{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .75rem;margin-top:var(--s-6);color:var(--fg-muted);font-size:var(--fs-small)}
.pg404__phone svg{width:20px;height:20px;color:var(--amber)}
.pg404__phone a{font-family:var(--font-display);font-size:1.125rem;font-weight:600;letter-spacing:.04em;color:var(--fg);border-bottom:1px solid var(--line-strong)}
.pg404__phone a:hover{color:var(--amber);border-color:var(--amber)}
.pg404__art{position:relative;width:100%;max-width:620px;justify-self:center}
.pg404__art svg{width:100%;height:auto;overflow:visible}
.pg404__num{font-family:var(--font-display);font-weight:700;font-size:250px;fill:none;stroke:var(--amber);stroke-width:2.5}
.pg404__txt{font-family:var(--font-display);font-weight:600;letter-spacing:.18em;text-transform:uppercase}
.pg404__plate{transform-origin:300px 268px;animation:pg404Wobble 5s ease-in-out infinite}
.pg404__lamp{opacity:0;animation:pg404Lamp 6s ease-in-out infinite}
.pg404__lamp--2{animation-delay:.35s}
.pg404__lamp--3{animation-delay:.7s}
.pg404__verdict{opacity:0;animation:pg404Verdict 6s ease-in-out infinite;animation-delay:.9s}
.pg404__dust circle{fill:#f4f1ea;opacity:0;animation:pg404Dust 4.5s ease-out infinite}
.pg404__dust circle:nth-child(2){animation-delay:1.1s}
.pg404__dust circle:nth-child(3){animation-delay:2.3s}
.pg404__dust circle:nth-child(4){animation-delay:3.2s}
.pg404__dust circle:nth-child(5){animation-delay:.6s}
@keyframes pg404Wobble{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes pg404Lamp{0%,8%{opacity:0}14%,86%{opacity:1}94%,100%{opacity:0}}
@keyframes pg404Verdict{0%,10%{opacity:0}18%,84%{opacity:1}92%,100%{opacity:0}}
@keyframes pg404Dust{0%{opacity:0;transform:translateY(0)}20%{opacity:.5}100%{opacity:0;transform:translateY(-46px)}}
@media (max-width:900px){
  .pg404__grid{grid-template-columns:1fr}
  .pg404__art{order:-1;max-width:460px}
}
@media (max-width:520px){
  .pg404 .btn-row .btn{flex:1 1 100%}
  .pg404 .btn-row .btn__label{flex:1;justify-content:center}
}
@media (prefers-reduced-motion:reduce){
  .pg404 *{animation:none!important}
  .pg404__lamp,.pg404__verdict{opacity:1}
}
</style>
<section class="pg404" aria-labelledby="pg404-title">
  <div class="container pg404__grid">
    <div class="pg404__text">
      <p class="eyebrow">Помилка 404</p>
      <h1 class="h1 pg404__title" id="pg404-title">Сторінка <span class="accent">пропустила</span> тренування</h1>
      <p class="lead">Спробу не зараховано: за цією адресою нічого немає. Можливо, сторінку перенесли або в посиланні помилка. Не зупиняйтеся — оберіть, куди йти далі.</p>
      <div class="btn-row">
        <a class="btn" href="./" data-root-link><span class="btn__label">На головну</span><span class="btn__icon">${I.arrow}</span></a>
        ${leadBtn('Записатися', { source: '404' }, 'btn--ghost')}
      </div>
      <p class="pg404__label">Куди далі</p>
      <nav class="pg404__links" aria-label="Розділи сайту">
        <a class="chip" href="kluby/">Клуби</a>
        <a class="chip" href="tsiny/">Абонементи та ціни</a>
        <a class="chip" href="komanda/">Тренери</a>
        <a class="chip" href="kontakty/">Контакти</a>
        <a class="chip" href="tsiny/#faq">Питання та відповіді</a>
      </nav>
      <p class="pg404__phone">${I.phone}<span>Або зателефонуйте адміністратору:</span><a href="tel:${site.phone}">${site.phoneHuman}</a></p>
    </div>
    <div class="pg404__art" aria-hidden="true">
      <svg viewBox="0 0 600 420" focusable="false">
        <!-- floor -->
        <path d="M20 372H580" stroke="#2a2a2a" stroke-width="2"/>
        <path d="M60 392H540M110 410H490" stroke="#1b1b1b" stroke-width="2"/>
        <ellipse cx="300" cy="373" rx="112" ry="7" fill="#000" opacity=".55"/>
        <!-- judges' lights -->
        <rect x="196" y="6" width="208" height="62" rx="6" fill="#121212" stroke="#2a2a2a"/>
        <g fill="#1f1f1f" stroke="#2a2a2a"><circle cx="250" cy="37" r="15"/><circle cx="300" cy="37" r="15"/><circle cx="350" cy="37" r="15"/></g>
        <g class="pg404__lamp"><circle cx="250" cy="37" r="24" fill="#ff6b57" opacity=".18"/><circle cx="250" cy="37" r="15" fill="#ff6b57"/></g>
        <g class="pg404__lamp pg404__lamp--2"><circle cx="300" cy="37" r="24" fill="#ff6b57" opacity=".18"/><circle cx="300" cy="37" r="15" fill="#ff6b57"/></g>
        <g class="pg404__lamp pg404__lamp--3"><circle cx="350" cy="37" r="24" fill="#f4f1ea" opacity=".14"/><circle cx="350" cy="37" r="15" fill="#f4f1ea"/></g>
        <text class="pg404__txt pg404__verdict" x="300" y="96" text-anchor="middle" font-size="15" fill="#ff6b57">Не зараховано</text>
        <!-- 4 · plate · 4 -->
        <text class="pg404__num" x="100" y="372" text-anchor="middle">4</text>
        <text class="pg404__num" x="500" y="372" text-anchor="middle">4</text>
        <g class="pg404__plate">
          <circle cx="300" cy="268" r="104" fill="#161616" stroke="#ffaa00" stroke-width="3"/>
          <circle cx="300" cy="268" r="93" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="2"/>
          <circle cx="300" cy="268" r="78" fill="#121212" stroke="#2a2a2a" stroke-width="2"/>
          <g fill="#0a0a0a" stroke="#2a2a2a">
            <rect x="272" y="198" width="56" height="16" rx="8"/>
            <rect x="272" y="198" width="56" height="16" rx="8" transform="rotate(120 300 268)"/>
            <rect x="272" y="198" width="56" height="16" rx="8" transform="rotate(240 300 268)"/>
          </g>
          <text class="pg404__txt" x="300" y="182" text-anchor="middle" font-size="15" fill="#ffaa00">20 kg</text>
          <text class="pg404__txt" x="300" y="364" text-anchor="middle" font-size="13" fill="#d6a556">Pride</text>
          <circle cx="300" cy="268" r="32" fill="#2a2a2a" stroke="#8c8c8c" stroke-width="1.5"/>
          <circle cx="300" cy="268" r="22" fill="#b7b3ab"/>
          <path d="M286 258a18 18 0 0 1 20-8" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>
          <circle cx="300" cy="268" r="7" fill="#8c8c8c"/>
        </g>
        <!-- chalk dust -->
        <g class="pg404__dust"><circle cx="232" cy="366" r="2.2"/><circle cx="258" cy="368" r="1.6"/><circle cx="346" cy="366" r="2"/><circle cx="370" cy="368" r="1.4"/><circle cx="300" cy="370" r="1.8"/></g>
      </svg>
    </div>
  </div>
</section>`,
});

// ---------- write ----------
const write = async (rel, html) => {
  const file = join(OUT, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
};

const pages = [
  ['index.html', home()],
  ['kluby/index.html', clubsPage()],
  ...clubs.map((c) => [`kluby/${c.slug}/index.html`, clubPage(c)]),
  ['tsiny/index.html', pricesPage()],
  ['komanda/index.html', teamPage()],
  ['kontakty/index.html', contactsPage()],
  ['polityka-konfidentsiynosti/index.html', await legalPage('polityka-konfidentsiynosti', 'Політика конфіденційності', 'Політика конфіденційності та обробки персональних даних Pride Elite Gym.')],
  ['publichna-oferta/index.html', await legalPage('publichna-oferta', 'Публічна оферта', 'Публічна оферта (договір) про надання фізкультурно-спортивних послуг мережею Pride Elite Gym.')],
  ['umovy-povernennya-koshtiv/index.html', await legalPage('umovy-povernennya-koshtiv', 'Умови повернення коштів', 'Умови повного та часткового повернення коштів за абонементи Pride Elite Gym.')],
  ['404.html', notFound()],
  ...team.map((t) => [`team-member/${t.slug}/index.html`, redirectPage(`komanda/#${t.slug}`, `${t.name} — тренер Pride Elite Gym`)]),
];

for (const [rel, html] of pages) await write(rel, html);

// sitemap + robots
const urls = ['', 'kluby/', ...clubs.map((c) => `kluby/${c.slug}/`), 'tsiny/', 'komanda/', 'kontakty/', 'polityka-konfidentsiynosti/', 'publichna-oferta/', 'umovy-povernennya-koshtiv/'];
const today = new Date().toISOString().slice(0, 10);
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.url}/${u}</loc><lastmod>${today}</lastmod><priority>${u === '' ? '1.0' : u.includes('/') && u.split('/').length > 2 ? '0.8' : '0.9'}</priority></url>`).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
await write('site.webmanifest', JSON.stringify({ name: 'Pride Elite Gym', short_name: 'Pride', start_url: './', display: 'standalone', background_color: '#0a0a0a', theme_color: '#0a0a0a', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }, null, 2));
await write('.nojekyll', '');

console.log(`Built ${pages.length} pages → docs/`);
