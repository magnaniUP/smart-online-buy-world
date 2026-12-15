/**
 * Offerte Salute — Mobile Navigation Toggle (Etapa 01)
 */
(function () {
  'use strict';

  var MOBILE_BREAKPOINT = 860;
  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('primary-navigation');

  if (!header || !toggle || !nav) {
    return;
  }

  var navLinks = nav.querySelectorAll('.nav-link');

  function setMenuState(isOpen) {
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute(
      'aria-label',
      isOpen ? 'Chiudi menu di navigazione' : 'Apri menu di navigazione'
    );
    nav.classList.toggle('is-open', isOpen);
  }

  toggle.addEventListener('click', function () {
    var expanded = toggle.getAttribute('aria-expanded') === 'true';
    setMenuState(!expanded);
  });

  navLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      if (window.innerWidth <= MOBILE_BREAKPOINT) {
        setMenuState(false);
      }
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenuState(false);
      toggle.focus();
    }
  });

  document.addEventListener('click', function (event) {
    if (nav.classList.contains('is-open') && !header.contains(event.target)) {
      setMenuState(false);
    }
  });

  window.addEventListener('resize', function () {
    if (window.innerWidth > MOBILE_BREAKPOINT && nav.classList.contains('is-open')) {
      setMenuState(false);
    }
  });
})();
