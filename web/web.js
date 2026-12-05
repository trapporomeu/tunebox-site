// Tunebox Web: layout preview only. Nothing here talks to a server yet;
// login, generation and transcription are simulated so the screens can be seen.
(function () {
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // Theme (same storage key as the main site).
  $$('.theme-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dark = document.documentElement.getAttribute('data-theme') !== 'dark';
      if (dark) document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      try { localStorage.setItem('tunebox-site-theme', dark ? 'dark' : 'light'); } catch (e) {}
    });
  });

  // Toast.
  var toastEl = $('.w-toast');
  var toastTimer;
  function toast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2600);
  }
  $$('[data-toast]').forEach(function (el) {
    el.addEventListener('click', function () { toast(el.getAttribute('data-toast')); });
  });

  // ---- Login page ----
  function showAuth(name) {
    $$('[data-auth]').forEach(function (s) { s.hidden = s.getAttribute('data-auth') !== name; });
  }
  $$('[data-go]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      showAuth(el.getAttribute('data-go'));
    });
  });
  $$('[data-peek]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = document.getElementById(btn.getAttribute('data-peek'));
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-label', show ? 'Esconder senha' : 'Mostrar senha');
      btn.firstElementChild.className = 'ic ' + (show ? 'wi-invisible' : 'wi-visible');
    });
  });
  $$('[data-fake-login]').forEach(function (el) {
    el.addEventListener(el.tagName === 'FORM' ? 'submit' : 'click', function (e) {
      e.preventDefault();
      location.href = 'app.html#gerar';
    });
  });
  $$('[data-fake-sent]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      toast('Link enviado. Confira seu email.');
      showAuth('entrar');
    });
  });

  // ---- App page ----
  var app = $('.w-app');
  if (!app) return;

  // Views by hash.
  var views = $$('[data-page]');
  function route() {
    var name = (location.hash || '#gerar').slice(1);
    if (!views.some(function (v) { return v.getAttribute('data-page') === name; })) name = 'gerar';
    views.forEach(function (v) { v.hidden = v.getAttribute('data-page') !== name; });
    $$('.w-nav a').forEach(function (a) {
      if (a.getAttribute('data-view') === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    app.classList.remove('is-menu');
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  $$('[data-href]').forEach(function (el) {
    el.addEventListener('click', function () { location.hash = el.getAttribute('data-href'); });
  });
  route();

  // Mobile menu.
  $$('[data-open-menu]').forEach(function (b) { b.addEventListener('click', function () { app.classList.add('is-menu'); }); });
  $$('[data-close-menu]').forEach(function (b) { b.addEventListener('click', function () { app.classList.remove('is-menu'); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') app.classList.remove('is-menu'); });

  // Fake waveforms.
  function fillBars(el) {
    var n = +el.getAttribute('data-bars') || 40;
    var seed = el.textContent.length + n;
    var html = '';
    for (var i = 0; i < n; i++) {
      seed = (seed * 9301 + 49297) % 233280;
      var h = 20 + Math.round((seed / 233280) * 80);
      html += '<i style="height:' + h + '%"></i>';
    }
    el.innerHTML = html;
  }
  $$('[data-bars]').forEach(fillBars);

  function bindPlay(root) {
    $$('[data-play]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var on = btn.getAttribute('aria-label') === 'Tocar';
        btn.setAttribute('aria-label', on ? 'Pausar' : 'Tocar');
        btn.firstElementChild.className = 'ic ' + (on ? 'wi-pause' : 'wi-play');
        var bars = $('.w-bars', btn.closest('.w-item'));
        if (bars) bars.classList.toggle('is-on', on);
      });
    });
  }
  bindPlay(document);

  // Character count and speed label.
  var text = $('#gen-text');
  var count = $('[data-count]');
  if (text && count) {
    var upd = function () { count.textContent = text.value.length; };
    text.addEventListener('input', upd);
    upd();
  }
  var speed = $('#gen-speed');
  if (speed) {
    speed.addEventListener('input', function () {
      speed.nextElementSibling.textContent = Number(speed.value).toFixed(1).replace('.', ',') + '×';
    });
  }

  // Simulated generation: adds a card to "Recentes".
  var current = { name: 'Dora', lang: 'PT' };
  var gen = $('[data-fake-generate]');
  if (gen) {
    gen.addEventListener('click', function () {
      var list = $('[data-recent]');
      var card = document.createElement('article');
      card.className = 'w-card w-item';
      card.innerHTML =
        '<button class="w-round is-primary" type="button" aria-label="Tocar" data-play><span class="ic wi-play"></span></button>' +
        '<div class="w-item-body"><div class="w-item-head"><b></b><span class="w-pill"></span><span class="w-mono">0:06 · agora</span></div>' +
        '<p class="w-item-text"></p><div class="w-wave-row"><div class="w-bars" data-bars="48"></div>' +
        '<button class="w-round" type="button" aria-label="Baixar"><span class="ic wi-download"></span></button></div></div>';
      $('b', card).textContent = current.name;
      $('.w-pill', card).textContent = current.lang;
      $('.w-item-text', card).textContent = text ? text.value : '';
      list.insertBefore(card, list.firstChild);
      fillBars($('[data-bars]', card));
      bindPlay(card);
      toast('Fala pronta (exemplo)');
    });
  }

  // Voices: Kokoro's ready-made voices.
  var LANGS = { pt: 'Português', en: 'Inglês', es: 'Espanhol', fr: 'Francês', it: 'Italiano', ja: 'Japonês', zh: 'Chinês', hi: 'Hindi' };
  var VOICES = [
    ['Dora', 'pt', 'f'], ['Alex', 'pt', 'm'], ['Santa', 'pt', 'm'],
    ['Heart', 'en', 'f', 'EUA'], ['Bella', 'en', 'f', 'EUA'], ['Nicole', 'en', 'f', 'EUA'], ['Sarah', 'en', 'f', 'EUA'], ['Sky', 'en', 'f', 'EUA'],
    ['Adam', 'en', 'm', 'EUA'], ['Michael', 'en', 'm', 'EUA'], ['Fenrir', 'en', 'm', 'EUA'], ['Puck', 'en', 'm', 'EUA'],
    ['Emma', 'en', 'f', 'Reino Unido'], ['Isabella', 'en', 'f', 'Reino Unido'], ['George', 'en', 'm', 'Reino Unido'], ['Lewis', 'en', 'm', 'Reino Unido'],
    ['Dora', 'es', 'f'], ['Alex', 'es', 'm'], ['Santa', 'es', 'm'],
    ['Siwis', 'fr', 'f'],
    ['Sara', 'it', 'f'], ['Nicola', 'it', 'm'],
    ['Alpha', 'ja', 'f'], ['Gongitsune', 'ja', 'f'], ['Kumo', 'ja', 'm'],
    ['Xiaobei', 'zh', 'f'], ['Yunjian', 'zh', 'm'],
    ['Alpha', 'hi', 'f'], ['Omega', 'hi', 'm']
  ];
  var grid = $('[data-voices]');
  var filters = $('[data-voice-filters]');
  var search = $('[data-voice-search]');
  if (grid && filters) {
    var activeLang = 'all';
    var chips = [['all', 'Todas']].concat(Object.keys(LANGS).map(function (k) { return [k, LANGS[k]]; }));
    chips.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'w-chip';
      b.textContent = c[1];
      b.setAttribute('aria-pressed', c[0] === 'all' ? 'true' : 'false');
      b.addEventListener('click', function () {
        activeLang = c[0];
        $$('.w-chip', filters).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        applyFilter();
      });
      filters.appendChild(b);
    });

    VOICES.forEach(function (v, i) {
      var card = document.createElement('article');
      card.className = 'w-card w-voice' + (i === 0 ? ' is-selected' : '');
      card.setAttribute('data-lang', v[1]);
      card.setAttribute('data-name', v[0].toLowerCase());
      card.innerHTML =
        '<div class="w-voice-head"><span class="w-avatar c' + ((i % 5) + 1) + '"></span>' +
        '<span class="w-me-text"><b></b><span></span></span>' +
        '<button class="w-round w-fav" type="button" aria-label="Favoritar" aria-pressed="false"><span class="ic wi-star"></span></button></div>' +
        '<div class="w-voice-tags"><span class="w-pill"></span>' + (v[3] ? '<span class="w-pill soft"></span>' : '') + '</div>' +
        '<div class="w-voice-actions"><button class="btn btn-outline" type="button"><span class="ic wi-play"></span>Ouvir</button>' +
        '<button class="btn btn-primary" type="button" data-use><span class="ic wi-check"></span>Usar</button></div>';
      $('.w-avatar', card).textContent = v[0].slice(0, 2).toUpperCase();
      $('b', card).textContent = v[0];
      $('.w-me-text span', card).textContent = v[2] === 'f' ? 'Feminina' : 'Masculina';
      $('.w-pill', card).textContent = LANGS[v[1]];
      if (v[3]) $('.w-pill.soft', card).textContent = v[3];
      $('.w-fav', card).addEventListener('click', function (e) {
        var b = e.currentTarget;
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      });
      $('[data-use]', card).addEventListener('click', function () {
        $$('.w-voice', grid).forEach(function (x) { x.classList.toggle('is-selected', x === card); });
        current = { name: v[0], lang: v[1].toUpperCase() };
        var pick = $('.w-voice-pick');
        if (pick) {
          $('.w-avatar', pick).textContent = v[0].slice(0, 2).toUpperCase();
          $('b', pick).textContent = v[0];
          $('.w-me-text span', pick).textContent = LANGS[v[1]] + ' · ' + (v[2] === 'f' ? 'feminina' : 'masculina');
        }
        toast('Voz ' + v[0] + ' escolhida');
      });
      grid.appendChild(card);
    });

    var applyFilter = function () {
      var q = search ? search.value.trim().toLowerCase() : '';
      $$('.w-voice', grid).forEach(function (card) {
        var okLang = activeLang === 'all' || card.getAttribute('data-lang') === activeLang;
        var okName = !q || card.getAttribute('data-name').indexOf(q) !== -1;
        card.hidden = !(okLang && okName);
      });
    };
    if (search) search.addEventListener('input', applyFilter);
  }

  // Generic segmented tabs: [data-src] and [data-hist].
  function tabs(attr, panelAttr) {
    var btns = $$('[' + attr + ']');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var name = b.getAttribute(attr);
        btns.forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        $$('[' + panelAttr + ']').forEach(function (p) { p.hidden = p.getAttribute(panelAttr) !== name; });
      });
    });
  }
  tabs('data-src', 'data-src-panel');
  tabs('data-hist', 'data-hist-panel');

  // Simulated recording with a timer.
  var rec = $('[data-rec]');
  if (rec) {
    var recBtn = $('[data-rec-btn]', rec);
    var recTime = $('[data-rec-time]', rec);
    var recHint = $('[data-rec-hint]', rec);
    var timer = null;
    var secs = 0;
    recBtn.addEventListener('click', function () {
      if (timer) {
        clearInterval(timer);
        timer = null;
        rec.classList.remove('is-recording');
        recBtn.setAttribute('aria-label', 'Começar a gravar');
        recBtn.firstElementChild.className = 'ic wi-microphone';
        recHint.textContent = 'Pronto! O texto aparece ao lado.';
        toast('Gravação transcrita (exemplo)');
        return;
      }
      secs = 0;
      recTime.textContent = '0:00';
      rec.classList.add('is-recording');
      recBtn.setAttribute('aria-label', 'Parar de gravar');
      recBtn.firstElementChild.className = 'ic wi-stop';
      recHint.textContent = 'Gravando... aperte de novo para parar.';
      timer = setInterval(function () {
        secs++;
        recTime.textContent = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
      }, 1000);
    });
  }
})();
