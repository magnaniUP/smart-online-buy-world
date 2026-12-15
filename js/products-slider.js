/**
 * Offerte Salute — Mobile Slider for Altri Prodotti
 */
(function () {
  'use strict';

  var track = document.getElementById('other-products-track');
  var prevBtn = document.querySelector('.slider-btn--prev');
  var nextBtn = document.querySelector('.slider-btn--next');
  var dotsContainer = document.querySelector('.slider-dots');

  if (!track || !prevBtn || !nextBtn || !dotsContainer) {
    return;
  }

  var cards = Array.prototype.slice.call(track.querySelectorAll('.product-card'));
  if (!cards.length) {
    return;
  }

  var dots = cards.map(function (card, index) {
    var dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'slider-dot' + (index === 0 ? ' is-active' : '');
    dot.setAttribute('aria-label', 'Przejdź do produktu ' + (index + 1));
    dot.addEventListener('click', function () {
      track.scrollTo({
        left: card.offsetLeft - track.offsetLeft,
        behavior: 'smooth'
      });
    });
    dotsContainer.appendChild(dot);
    return dot;
  });

  function getStepWidth() {
    var first = cards[0];
    return first ? first.offsetWidth + 14 : 260;
  }

  prevBtn.addEventListener('click', function () {
    track.scrollBy({ left: -getStepWidth(), behavior: 'smooth' });
  });

  nextBtn.addEventListener('click', function () {
    track.scrollBy({ left: getStepWidth(), behavior: 'smooth' });
  });

  var scrollTimer;
  track.addEventListener('scroll', function () {
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(function () {
      var scrollLeft = track.scrollLeft;
      var activeIndex = 0;
      var minDiff = Infinity;

      cards.forEach(function (card, index) {
        var diff = Math.abs((card.offsetLeft - track.offsetLeft) - scrollLeft);
        if (diff < minDiff) {
          minDiff = diff;
          activeIndex = index;
        }
      });

      dots.forEach(function (dot, index) {
        dot.classList.toggle('is-active', index === activeIndex);
      });
    }, 60);
  });
})();
