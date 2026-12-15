'use strict';

/**
 * Validação dos formulários (.js-order-form) e preenchimento automático de tracking antes do envio POST.
 */
const HondrovixForm = {
  trackingFields: [
    'sub1',
    'sub2',
    'sub3',
    'sub4',
    'sub5',
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
  ],

  populateTracking(form) {
    const params = new URLSearchParams(window.location.search);
    this.trackingFields.forEach((field) => {
      const input = form.elements[field];
      const value = params.get(field);
      if (input && value) {
        input.value = value;
      }
    });

    if (form.elements.url) {
      form.elements.url.value = window.location.href;
    }
  },

  validate(form) {
    const name = (form.elements.name?.value || '').trim();
    const phoneDigits = (form.elements.phone?.value || '').replace(/\D+/g, '');

    if (name.length < 2) {
      return 'Wpisz swoje imię i nazwisko (minimum 2 znaki).';
    }

    if (phoneDigits.length < 8) {
      return 'Wpisz prawidłowy numer telefonu.';
    }

    return '';
  },

  getUrlErrorMessage() {
    const errorCode = new URLSearchParams(window.location.search).get('error');
    if (!errorCode) return '';

    const messages = {
      token: 'Nieprawidłowy lub nieskonfigurowany token API.',
      offer: 'Brak kodu oferty/stream.',
      name: 'Wpisz prawidłowe imię i nazwisko.',
      phone: 'Wpisz prawidłowy numer telefonu.',
    };

    return messages[errorCode] || 'Wystąpił błąd podczas wysyłania zamówienia.';
  },
};

document.addEventListener('DOMContentLoaded', () => {
  const forms = document.querySelectorAll('.js-order-form');
  if (!forms.length) return;

  const urlError = HondrovixForm.getUrlErrorMessage();

  forms.forEach((form) => {
    const card = form.closest('.order-form-card');
    const errorBox = card ? card.querySelector('.js-order-error') : null;
    const submitBtn = form.querySelector('.order-form__submit');

    HondrovixForm.populateTracking(form);

    if (urlError && errorBox) {
      errorBox.textContent = urlError;
    }

    form.addEventListener('submit', (event) => {
      if (errorBox) {
        errorBox.textContent = '';
      }

      const validationError = HondrovixForm.validate(form);
      if (validationError) {
        event.preventDefault();
        if (errorBox) {
          errorBox.textContent = validationError;
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
      }
    });
  });
});
