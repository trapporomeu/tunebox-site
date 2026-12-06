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

  // Download links point straight at the files of the newest GitHub release,
  // so a new installer shows up here as soon as it is published.
  var ASSETS = {
    windows: [/-setup\.exe$/i, /\.exe$/i, /\.msi$/i],
    appimage: [/\.AppImage$/],
    deb: [/\.deb$/],
  };
  var pick = function (assets, kind) {
    var rules = ASSETS[kind] || [];
    for (var i = 0; i < rules.length; i++) {
      for (var j = 0; j < assets.length; j++) {
        if (rules[i].test(assets[j].name)) return assets[j];
      }
    }
    return null;
  };
  var applyRelease = function (release) {
    var assets = (release && release.assets) || [];
    var version = document.querySelector('.js-version');
    if (version && release && release.tag) version.textContent = release.tag;
    document.querySelectorAll('[data-asset]').forEach(function (link) {
      var kind = link.getAttribute('data-asset');
      if (kind === 'auto') kind = os === 'Linux' ? 'appimage' : os === 'Windows' ? 'windows' : null;
      var asset = kind && pick(assets, kind);
      if (asset) {
        link.href = asset.browser_download_url;
        link.setAttribute('download', '');
      } else if (link.getAttribute('data-asset') !== 'auto') {
        link.addEventListener('click', function (e) {
          e.preventDefault();
          var note = document.querySelector('.js-dl-note');
          if (!note) return;
          note.textContent = release
            ? 'Este arquivo ainda não está na versão mais nova.'
            : 'Ainda não há uma versão publicada. Volte em breve.';
          note.hidden = false;
        });
      }
    });
  };
  if (document.querySelector('[data-asset], .js-version') && window.fetch) {
    var cached = null;
    try {
      cached = JSON.parse(sessionStorage.getItem('tunebox-release') || 'null');
    } catch (e) {}
    // Entries saved before the version was kept have no tag: fetch again.
    if (cached && cached.release && !cached.release.tag) cached = null;
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
      applyRelease(cached.release);
    } else {
      fetch('https://api.github.com/repos/trapporomeu/tunebox/releases/latest', {
        headers: { Accept: 'application/vnd.github+json' },
      })
        .then(function (res) {
          if (res.status === 404) return null;
          if (!res.ok) throw new Error(res.status);
          return res.json();
        })
        .then(function (release) {
          var slim = release && {
            tag: release.tag_name,
            assets: release.assets.map(function (a) {
              return { name: a.name, browser_download_url: a.browser_download_url };
            }),
          };
          try {
            sessionStorage.setItem('tunebox-release', JSON.stringify({ at: Date.now(), release: slim }));
          } catch (e) {}
          applyRelease(slim);
        })
        .catch(function () {
          // GitHub unreachable or rate-limited: links keep their release page.
        });
    }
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
