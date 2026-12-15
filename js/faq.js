/**
 * Offerte Salute — FAQ Accordion (Etapa 12)
 */
(function () {
  'use strict';

  var faqList = document.querySelector('.faq-list');
  if (!faqList) {
    return;
  }

  var triggers = Array.prototype.slice.call(faqList.querySelectorAll('.faq-trigger'));

  function setItemState(trigger, isOpen) {
    var panelId = trigger.getAttribute('aria-controls');
    var panel = panelId ? document.getElementById(panelId) : null;
    var icon = trigger.querySelector('.faq-icon');

    trigger.setAttribute('aria-expanded', String(isOpen));
    if (icon) {
      icon.textContent = isOpen ? '\u2212' : '+';
    }
    if (panel) {
      panel.classList.toggle('is-open', isOpen);
      panel.setAttribute('aria-hidden', String(!isOpen));
    }
  }

  triggers.forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      var isCurrentlyOpen = trigger.getAttribute('aria-expanded') === 'true';

      triggers.forEach(function (other) {
        if (other !== trigger) {
          setItemState(other, false);
        }
      });

      setItemState(trigger, !isCurrentlyOpen);
    });
  });
})();
