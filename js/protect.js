(function () {
  'use strict';

  var style = document.createElement('style');
  style.textContent =
    'html, body { -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none; user-select: none; } ' +
    'input, textarea, select, option { -webkit-user-select: text !important; -moz-user-select: text !important; -ms-user-select: text !important; user-select: text !important; }';
  if (document.head) {
    document.head.appendChild(style);
  }

  function isFormField(target) {
    if (!target || !target.tagName) return false;
    var tag = target.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION';
  }

  document.addEventListener('contextmenu', function (e) {
    if (!isFormField(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener('selectstart', function (e) {
    if (!isFormField(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener('copy', function (e) {
    if (!isFormField(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener('cut', function (e) {
    if (!isFormField(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener('dragstart', function (e) {
    if (!isFormField(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener('keydown', function (e) {
    var key = (e.key || '').toUpperCase();
    var ctrlOrCmd = e.ctrlKey || e.metaKey;

    if (e.key === 'F12' || e.keyCode === 123) {
      e.preventDefault();
      return false;
    }

    if (ctrlOrCmd && e.shiftKey && (key === 'I' || key === 'J' || key === 'C' || key === 'K')) {
      e.preventDefault();
      return false;
    }

    if (ctrlOrCmd && e.altKey && (key === 'I' || key === 'J' || key === 'C' || key === 'U')) {
      e.preventDefault();
      return false;
    }

    if (ctrlOrCmd && (key === 'U' || key === 'S' || key === 'P')) {
      e.preventDefault();
      return false;
    }

    if (ctrlOrCmd && !isFormField(e.target) && (key === 'C' || key === 'X' || key === 'A')) {
      e.preventDefault();
      return false;
    }
  });
})();
