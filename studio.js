// @ts-check

/** @typedef {(typeof APEX_CONFIG.services)[number]} Service */
/** @typedef {(typeof APEX_CONFIG.gallery)[number]} GalleryImage */

/**
 * @template {Element} T
 * @param {string} id
 * @param {{new(): T}} elementType
 * @returns {T}
 */
function element(id, elementType) {
  const found = document.getElementById(id);
  if (!(found instanceof elementType)) throw new Error('Missing site element: ' + id);
  return found;
}

/** @param {string} value */
function escapeHTML(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

/** @param {HTMLElement} node */
function refresh(node) {
  node.classList.remove('refresh');
  void node.offsetWidth;
  node.classList.add('refresh');
}

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const plurals = new Intl.PluralRules('ru-RU');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
/** @param {number} value */
const formatMoney = value => money.format(value) + ' ₽';
const services = new Map(APEX_CONFIG.services.map(service => [service.id, service]));
/** @type {Set<string>} */
const selected = new Set();
const list = element('service-list', HTMLElement);
const configOptions = element('config-options', HTMLElement);
const bookingOptions = element('booking-options', HTMLElement);
const form = element('booking', HTMLFormElement);
const formStatus = element('form-status', HTMLElement);
const total = element('total', HTMLElement);
const selectionCount = element('selection-count', HTMLElement);
const totalAnnouncement = element('total-announcement', HTMLElement);
const priceNote = element('price-note', HTMLElement);
let displayedTotal = 0;
let animationFrame = 0;

list.innerHTML = APEX_CONFIG.services.map(service => `
  <button class="service" type="button" data-service="${escapeHTML(service.id)}" aria-haspopup="dialog">
    <span class="service-media"><img src="${escapeHTML(service.image)}" alt="" loading="lazy" width="560" height="360"></span>
    <span class="service-text"><strong>${escapeHTML(service.name)}</strong><small>${escapeHTML(service.short)}</small><span class="precision-icon" aria-hidden="true"><i></i></span></span>
  </button>`).join('');

configOptions.innerHTML = APEX_CONFIG.services.map(service => `
  <label class="price-choice">
    <strong>${escapeHTML(service.name)}</strong>
    <span class="row-price" id="price-${escapeHTML(service.id)}">${formatMoney(service.price)}</span>
    <span class="choice-icon" aria-hidden="true"></span>
    <input type="checkbox" value="${escapeHTML(service.id)}" aria-label="${escapeHTML(service.name)}" aria-describedby="price-${escapeHTML(service.id)}">
  </label>`).join('');

bookingOptions.innerHTML = APEX_CONFIG.services.map(service => `
  <label><input type="checkbox" name="service" value="${escapeHTML(service.id)}"><span>${escapeHTML(service.name)}</span></label>`).join('');

if (!APEX_CONFIG.demoPrices) priceNote.textContent = 'Стоимость работ согласовывается после осмотра.';

/** @param {number} amount @param {boolean} animate */
function drawTotal(amount, animate) {
  cancelAnimationFrame(animationFrame);
  if (!animate || motion.matches || amount === displayedTotal) {
    displayedTotal = amount;
    total.textContent = formatMoney(amount);
    return;
  }
  const from = displayedTotal;
  const start = performance.now();
  /** @param {number} now */
  function tick(now) {
    const progress = Math.min(1, (now - start) / 290);
    displayedTotal = Math.round(from + (amount - from) * (1 - (1 - progress) ** 3));
    total.textContent = formatMoney(displayedTotal);
    if (progress < 1) animationFrame = requestAnimationFrame(tick);
  }
  animationFrame = requestAnimationFrame(tick);
}

/** @param {boolean} [animate] */
function sync(animate = true) {
  for (const box of [...configOptions.querySelectorAll('input'), ...bookingOptions.querySelectorAll('input')]) {
    box.checked = selected.has(box.value);
  }
  const amount = [...selected].reduce((sum, id) => sum + (services.get(id)?.price ?? 0), 0);
  drawTotal(amount, animate);
  const formWord = { zero: 'услуг', one: 'услуга', two: 'услуги', few: 'услуги', many: 'услуг', other: 'услуг' };
  selectionCount.textContent = selected.size
    ? selected.size + ' ' + formWord[plurals.select(selected.size)]
    : 'Услуги пока не выбраны';
  totalAnnouncement.textContent = 'Итоговая оценка ' + formatMoney(amount);
  formStatus.textContent = '';
}

/** @param {Event} event */
function selectFromInput(event) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !services.has(input.value)) return;
  if (input.checked) selected.add(input.value);
  else selected.delete(input.value);
  sync();
}

configOptions.addEventListener('change', selectFromInput);
bookingOptions.addEventListener('change', selectFromInput);
motion.addEventListener('change', () => sync(false));

const serviceDialog = element('service-dialog', HTMLDialogElement);
const serviceTitle = element('service-title', HTMLElement);
const serviceDetail = element('service-detail', HTMLElement);
const servicePhoto = element('service-photo', HTMLImageElement);
const serviceBook = element('service-book', HTMLButtonElement);
/** @type {Service | undefined} */
let viewedService;

/** @param {string} id */
function openService(id) {
  const service = services.get(id);
  if (!service) return;
  viewedService = service;
  serviceDialog.dataset.service = service.id;
  serviceTitle.textContent = service.name;
  serviceDetail.textContent = service.detail;
  servicePhoto.src = service.image;
  serviceDialog.showModal();
}

/** @param {Event} event */
function serviceClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest('button');
  if (button?.dataset.service) openService(button.dataset.service);
}

list.addEventListener('click', serviceClick);
serviceBook.addEventListener('click', () => {
  if (!viewedService) return;
  selected.add(viewedService.id);
  sync();
  serviceDialog.close();
  location.hash = 'booking';
  form.scrollIntoView({ block: 'start' });
  const name = form.elements.namedItem('name');
  if (name instanceof HTMLInputElement) name.focus({ preventScroll: true });
});

const zoneOptions = element('zone-options', HTMLElement);
const zoneResult = element('zone-result', HTMLElement);
zoneOptions.innerHTML = APEX_CONFIG.zones.map(zone =>
  `<button type="button" data-zone="${escapeHTML(zone.id)}">${escapeHTML(zone.name)}</button>`).join('');
const zoneButtons = [...document.querySelectorAll('button[data-zone]')];
/** @param {string} id @param {boolean} [animate] */
function showZone(id, animate = true) {
  const zone = APEX_CONFIG.zones.find(item => item.id === id);
  if (!zone) return;
  for (const button of zoneButtons) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-zone') === id));
  }
  const options = zone.services.map(key => {
    const service = services.get(key);
    return service ? `<li><button type="button" data-service="${escapeHTML(key)}" aria-haspopup="dialog">${escapeHTML(service.name)}</button></li>` : '';
  }).join('');
  zoneResult.innerHTML = `<h3>${escapeHTML(zone.name)}</h3><p>${escapeHTML(zone.note)}</p><ul>${options}</ul>`;
  if (animate) refresh(zoneResult);
}
for (const button of zoneButtons) button.addEventListener('click', () => showZone(button.getAttribute('data-zone') ?? ''));
zoneResult.addEventListener('click', serviceClick);
showZone(APEX_CONFIG.zones[0].id, false);

const compare = element('compare-view', HTMLElement);
const slider = element('compare-range', HTMLInputElement);
const before = element('compare-before', HTMLImageElement);
const after = element('compare-after', HTMLImageElement);
const realPair = APEX_CONFIG.comparison.before && APEX_CONFIG.comparison.after;
before.src = realPair ? APEX_CONFIG.comparison.before : APEX_CONFIG.comparison.demoBefore;
after.src = realPair ? APEX_CONFIG.comparison.after : APEX_CONFIG.comparison.demoAfter;
if (realPair) {
  element('compare-caption', HTMLElement).textContent = 'Один ракурс автомобиля до и после обработки.';
  element('compare-left', HTMLElement).textContent = 'До';
  element('compare-right', HTMLElement).textContent = 'После';
  after.alt = 'Автомобиль после обработки';
}
slider.addEventListener('input', () => compare.style.setProperty('--split', slider.value + '%'));

const faqQuestions = element('faq-questions', HTMLElement);
let openQuestion = /** @type {HTMLButtonElement | null} */ (null);

/** @param {HTMLButtonElement} button @param {boolean} expanded */
function setQuestion(button, expanded) {
  const answer = element(button.getAttribute('aria-controls') ?? '', HTMLElement);
  button.setAttribute('aria-expanded', String(expanded));
  answer.inert = !expanded;
}

faqQuestions.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  const question = event.target.closest('button[aria-controls]');
  if (!(question instanceof HTMLButtonElement)) return;
  const nextQuestion = openQuestion === question ? null : question;
  if (openQuestion) setQuestion(openQuestion, false);
  if (nextQuestion) setQuestion(nextQuestion, true);
  openQuestion = nextQuestion;
});

const filters = [...document.querySelectorAll('button[data-filter]')];
const gallery = element('gallery-grid', HTMLElement);
if (!APEX_CONFIG.demoGallery) {
  element('gallery-note', HTMLElement).textContent = 'Кузов, интерьер и детали автомобилей после работ в студии.';
}
const galleryDialog = element('gallery-dialog', HTMLDialogElement);
const fullImage = element('gallery-large', HTMLImageElement);
const galleryCaption = element('gallery-caption', HTMLElement);
const prev = element('gallery-prev', HTMLButtonElement);
const next = element('gallery-next', HTMLButtonElement);
/** @type {GalleryImage[]} */
let visibleGallery = [];
let galleryIndex = 0;
let activeCategory = '';

/** @param {string} category @param {boolean} [animate] */
function renderGallery(category, animate = true) {
  if (activeCategory === category) return;
  activeCategory = category;
  visibleGallery = APEX_CONFIG.gallery.filter(image => category === 'all' || image.category === category);
  for (const button of filters) button.setAttribute('aria-pressed', String(button.getAttribute('data-filter') === category));
  gallery.innerHTML = visibleGallery.map((image, index) => `
    <button type="button" class="gallery-item" data-gallery="${index}" aria-label="${escapeHTML(image.title)}" aria-haspopup="dialog">
      <img src="${escapeHTML(image.image)}" alt="${escapeHTML(image.alt)}" loading="lazy" width="720" height="480"><span class="gallery-label" aria-hidden="true">${escapeHTML(image.title)}</span><span class="plus" aria-hidden="true"></span>
    </button>`).join('') || '<p>В этой категории пока нет кадров.</p>';
  if (animate) refresh(gallery);
}

/** @param {number} index */
function showImage(index) {
  const count = visibleGallery.length;
  if (!count) return;
  galleryIndex = (index + count) % count;
  const image = visibleGallery[galleryIndex];
  fullImage.src = image.image;
  fullImage.alt = image.alt;
  galleryCaption.textContent = image.title + ' · ' + (galleryIndex + 1) + ' / ' + count;
  prev.disabled = count === 1;
  next.disabled = count === 1;
}

for (const button of filters) button.addEventListener('click', () => renderGallery(button.getAttribute('data-filter') ?? 'all'));
gallery.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest('button');
  if (!button?.dataset.gallery) return;
  showImage(Number(button.dataset.gallery));
  galleryDialog.showModal();
});
prev.addEventListener('click', () => showImage(galleryIndex - 1));
next.addEventListener('click', () => showImage(galleryIndex + 1));
element('gallery-close', HTMLButtonElement).addEventListener('click', () => galleryDialog.close());
galleryDialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showImage(galleryIndex - 1);
  if (event.key === 'ArrowRight') showImage(galleryIndex + 1);
});
galleryDialog.addEventListener('click', event => {
  if (event.target === galleryDialog) galleryDialog.close();
});
renderGallery('all', false);

const contacts = APEX_CONFIG.contacts;
/** @param {string} value */
function messengerURL(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}
const phoneNumber = contacts.phone.replace(/[^+0-9]/g, '');
const contactRows = [
  { name: 'Телефон', value: contacts.phone, href: phoneNumber ? 'tel:' + phoneNumber : '' },
  { name: 'Адрес', value: contacts.address },
  { name: 'График', value: contacts.hours },
  { name: 'Telegram', value: messengerURL(contacts.telegram) ? 'Написать в Telegram' : '', href: messengerURL(contacts.telegram) },
  { name: 'WhatsApp', value: messengerURL(contacts.whatsapp) ? 'Написать в WhatsApp' : '', href: messengerURL(contacts.whatsapp) },
];
element('contact-list', HTMLElement).innerHTML = contactRows.map(row => {
  const value = escapeHTML(row.value || 'Уточняется');
  return `<div><dt>${row.name}</dt><dd>${row.href ? `<a href="${escapeHTML(row.href)}">${value}</a>` : value}</dd></div>`;
}).join('');

const phone = form.elements.namedItem('phone');
const nameField = form.elements.namedItem('name');
if (!(phone instanceof HTMLInputElement) || !(nameField instanceof HTMLInputElement)) throw new Error('Booking fields are missing');
phone.addEventListener('input', () => {
  phone.setCustomValidity('');
  formStatus.textContent = '';
});
nameField.addEventListener('input', () => {
  nameField.setCustomValidity('');
  formStatus.textContent = '';
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const phoneText = phone.value.trim();
  const digits = phoneText.replace(/\D/g, '');
  phone.setCustomValidity(/^[+\d\s().-]+$/.test(phoneText) && digits.length >= 8 && digits.length <= 15
    ? '' : 'Укажите телефон с кодом страны или города.');
  nameField.setCustomValidity(nameField.value.trim() ? '' : 'Укажите ваше имя.');
  if (!form.reportValidity()) return;
  const choices = [...selected].map(id => services.get(id)?.name).filter(Boolean).join(', ');
  formStatus.textContent = 'Демонстрационная проверка пройдена. Заявка осталась в этой вкладке.'
    + (choices ? ' Выбранные услуги: ' + choices + '.' : ' Запрос на консультацию без выбранных услуг.');
});
element('booking-submit', HTMLButtonElement).disabled = false;

const menuToggle = document.querySelector('.menu-toggle');
const menu = element('menu', HTMLElement);
/** @param {boolean} open */
function toggleMenu(open) {
  menuToggle?.setAttribute('aria-expanded', String(open));
  menu.classList.toggle('is-open', open);
}
menuToggle?.addEventListener('click', () => toggleMenu(!menu.classList.contains('is-open')));
menu.addEventListener('click', () => toggleMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('is-open')) {
    toggleMenu(false);
    if (menuToggle instanceof HTMLElement) menuToggle.focus();
  }
});
document.addEventListener('click', event => {
  if (event.target instanceof Element && !event.target.closest('.header')) toggleMenu(false);
});

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (!motion.matches) entry.target.classList.add('in-view');
    }
  }, { threshold: .12 });
  const targets = document.querySelectorAll('#studio h2, #services h2, #car h2, #comparison h2, #gallery h2, #contacts h2, .service-media, .compare, .steps');
  for (const target of targets) observer.observe(target);
}
sync(false);
