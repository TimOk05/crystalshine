import { enableGlassScene } from './glass.js';

const header = document.querySelector('.header');
const menu = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.site-nav');
const compactHeader = matchMedia('(max-width: 850px)');

function setMenu(open) {
  navigation.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
}

header.classList.add('is-enhanced');
menu.hidden = false;
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
navigation.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || !compactHeader.matches) return;
  const destination = document.querySelector(link.hash);
  destination?.focus({ preventScroll: true });
  if (document.activeElement === link) menu.focus({ preventScroll: true });
  setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
compactHeader.addEventListener('change', () => setMenu(false));

const requestForm = document.querySelector('#request-form');
const requestFields = document.querySelector('#request-fields');
const requestPreview = document.querySelector('#request-preview');
const previewTitle = document.querySelector('#preview-title');
const draft = document.querySelector('#draft');
const editDraft = document.querySelector('#edit-draft');
const copyDraft = document.querySelector('#copy-draft');
const copyStatus = document.querySelector('.copy-status');
const service = requestForm.elements.namedItem('service');
const postcode = requestForm.elements.namedItem('postcode');
const preferredDate = requestForm.elements.namedItem('date');
const formatDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const today = new Date();
preferredDate.min = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, '0'),
  String(today.getDate()).padStart(2, '0')
].join('-');

postcode.addEventListener('input', () => postcode.setCustomValidity(''));
postcode.addEventListener('blur', () => { postcode.value = postcode.value.trim(); });
postcode.addEventListener('invalid', () => {
  if (postcode.validity.patternMismatch) {
    postcode.setCustomValidity('Enter a postcode such as SW11 2AA or SW11.');
  }
});

for (const link of document.querySelectorAll('[data-service]')) {
  link.addEventListener('click', () => {
    requestForm.hidden = false;
    requestPreview.hidden = true;
    service.value = link.dataset.service;
    document.querySelector('#quote').focus({ preventScroll: true });
  });
}

requestForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(requestForm);
  const date = fields.get('date');
  const notes = fields.get('notes').trim();
  const propertyPostcode = fields.get('postcode').trim().toUpperCase();
  const lines = [
    'Hi CrystalShine, could I get a quote for the following clean?',
    '',
    `Cleaning type: ${fields.get('service')}`,
    `Postcode: ${propertyPostcode}`,
    `Property: ${fields.get('property')}`,
    `Bedrooms: ${fields.get('bedrooms')}`,
    `Bathrooms: ${fields.get('bathrooms')}`,
    `Frequency: ${fields.get('frequency')}`
  ];
  if (date) lines.push(`Preferred date: ${formatDate.format(new Date(date))}`);
  if (notes) lines.push('', `Notes: ${notes}`);

  draft.value = lines.join('\n');
  copyStatus.textContent = '';
  requestForm.hidden = true;
  requestPreview.hidden = false;
  previewTitle.focus();
});

copyDraft.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    copyStatus.textContent = 'Copied. Nothing has been sent.';
  } catch {
    draft.focus();
    draft.select();
    copyStatus.textContent = 'Select Copy on your device to copy the highlighted draft.';
  }
});

editDraft.addEventListener('click', () => {
  requestPreview.hidden = true;
  requestForm.hidden = false;
  service.focus();
});

requestFields.disabled = false;
enableGlassScene();
