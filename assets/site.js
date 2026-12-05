// Tunebox site: theme toggle, download label, code tabs, copy, reveal on scroll.
(function () {
  var root = document.documentElement;

  // Theme toggle (remembers the choice).
  var toggle = document.querySelector('.theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var dark = root.getAttribute('data-theme') !== 'dark';
      if (dark) root.setAttribute('data-theme', 'dark');
      else root.removeAttribute('data-theme');
      try {
        localStorage.setItem('tunebox-site-theme', dark ? 'dark' : 'light');
      } catch (e) {}
    });
  }

  // Name the visitor's system on the main download buttons.
  var ua = navigator.userAgent || '';
  var os = /Windows/i.test(ua) ? 'Windows' : /Linux/i.test(ua) && !/Android/i.test(ua) ? 'Linux' : null;
  if (os) {
    document.querySelectorAll('.js-download-label').forEach(function (el) {
      el.textContent = 'Baixar para ' + os;
    });
  }

  // Header border once the page scrolls.
  var header = document.querySelector('.site-header');
  var onScroll = function () {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Code example tabs.
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.code [role="tab"]'));
  var select = function (tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
  };
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () {
      select(tab);
    });
    tab.addEventListener('keydown', function (e) {
      var next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
      if (next === null) return;
      var t = tabs[(next + tabs.length) % tabs.length];
      select(t);
      t.focus();
    });
  });

  // Copy the visible example.
  var copy = document.querySelector('.code .copy');
  if (copy) {
    copy.addEventListener('click', function () {
      var pre = document.querySelector('.code pre:not([hidden])');
      if (!pre || !navigator.clipboard) return;
      navigator.clipboard.writeText(pre.textContent).then(function () {
        var label = copy.querySelector('span');
        label.textContent = 'Copiado';
        setTimeout(function () {
          label.textContent = 'Copiar';
        }, 1600);
      });
    });
  }

  // Fade sections in as they scroll into view.
  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach(function (el) {
      el.classList.add('is-in');
    });
    return;
  }
  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  items.forEach(function (el) {
    io.observe(el);
  });
})();
