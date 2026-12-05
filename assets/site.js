// Tunebox site: theme toggle, download label, tab groups, copy buttons,
// small demo animations and reveal on scroll.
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

  // Name the visitor's system on the main download button.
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

  // Every [data-tabs] group: buttons with role="tab" switch their panels.
  document.querySelectorAll('[data-tabs]').forEach(function (group) {
    var tabs = Array.prototype.slice.call(group.querySelectorAll('[role="tab"]'));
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
        e.preventDefault();
        var t = tabs[(next + tabs.length) % tabs.length];
        select(t);
        t.focus();
      });
    });
  });

  // A copy button inside a tabbed code box copies the visible example.
  document.querySelectorAll('[data-copy-visible]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var box = btn.closest('.code');
      var pre = box && box.querySelector('pre:not([hidden])');
      if (!pre || !navigator.clipboard) return;
      navigator.clipboard.writeText(pre.textContent).then(function () {
        var label = btn.querySelector('span');
        label.textContent = 'Copiado';
        setTimeout(function () {
          label.textContent = 'Copiar';
        }, 1600);
      });
    });
  });

  // Copy buttons copy the text of the <pre> they point at.
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pre = document.getElementById(btn.getAttribute('data-copy'));
      if (!pre || !navigator.clipboard) return;
      navigator.clipboard.writeText(pre.textContent).then(function () {
        var label = btn.querySelector('span');
        label.textContent = 'Copiado';
        setTimeout(function () {
          label.textContent = 'Copiar';
        }, 1600);
      });
    });
  });

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Recorder demo: a timer that counts up to 0:30 and starts over.
  var time = document.querySelector('.js-rec-time');
  if (time && !reduced) {
    var s = 4;
    setInterval(function () {
      s = s >= 30 ? 0 : s + 1;
      time.textContent = '0:' + (s < 10 ? '0' : '') + s;
    }, 1000);
  }

  // Personality demo: "Gerar outra" cycles through improvised lines.
  var lines = [
    'Boa madrugada, ouvinte querido. Pega o cafezinho e fica comigo, que a noite ainda é uma criança.',
    'Quem madruga Deus ajuda, mas quem fica acordado comigo ganha música boa até o sol nascer.',
    'Alô, alô, você que está na estrada: devagar e sempre, que o rádio vai junto.',
    'Hoje a saudade bateu forte, então vamos de música antiga. Quem não chora, não mama!',
  ];
  var compose = document.querySelector('.js-compose');
  var reroll = document.querySelector('.js-reroll');
  if (compose && reroll) {
    var n = 0;
    var label = compose.querySelector('.tiny').outerHTML;
    reroll.addEventListener('click', function () {
      n = (n + 1) % lines.length;
      compose.innerHTML = label + lines[n];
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
