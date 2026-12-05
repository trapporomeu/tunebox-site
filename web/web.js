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
  var app = $('.a-app');
  if (!app) return;

  // Theme select in Settings mirrors the toggle.
  var themeSel = $('[data-theme-select]');
  if (themeSel) {
    themeSel.value = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    themeSel.addEventListener('change', function () {
      var dark = themeSel.value === 'dark';
      if (dark) document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      try { localStorage.setItem('tunebox-site-theme', dark ? 'dark' : 'light'); } catch (e) {}
    });
  }

  // Views by hash.
  var views = $$('[data-page]');
  function route() {
    var name = (location.hash || '#gerar').slice(1);
    if (!views.some(function (v) { return v.getAttribute('data-page') === name; })) name = 'gerar';
    views.forEach(function (v) { v.hidden = v.getAttribute('data-page') !== name; });
    $$('.a-item').forEach(function (a) {
      if (a.getAttribute('data-view') === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();

  // Fake waveforms.
  function fillWave(el) {
    var n = +el.getAttribute('data-wave') || 60;
    var seed = n * 7 + 3;
    var html = '';
    for (var i = 0; i < n; i++) {
      seed = (seed * 9301 + 49297) % 233280;
      html += '<i style="height:' + (18 + Math.round((seed / 233280) * 82)) + '%"></i>';
    }
    el.innerHTML = html;
  }
  $$('[data-wave]').forEach(fillWave);

  function bindPlay(root) {
    $$('[data-play]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var on = !btn.classList.contains('is-on');
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-label', on ? 'Pausar' : 'Tocar');
        btn.firstElementChild.className = 'ic ' + (on ? 'wi-pause' : 'wi-play');
        var wave = btn.parentElement.querySelector('.a-wave');
        if (wave) wave.classList.toggle('is-on', on);
      });
    });
  }
  bindPlay(document);

  // Kokoro's ready-made voices.
  var LANGS = { pt: 'Português', en: 'Inglês', es: 'Espanhol', fr: 'Francês', it: 'Italiano', ja: 'Japonês', zh: 'Chinês', hi: 'Hindi' };
  var VOICES = [
    ['Dora', 'pt', 'f', 'Brasil', 12], ['Alex', 'pt', 'm', 'Brasil', 6], ['Santa', 'pt', 'm', 'Brasil', 0],
    ['Heart', 'en', 'f', 'EUA', 3], ['Bella', 'en', 'f', 'EUA', 0], ['Nicole', 'en', 'f', 'EUA', 0], ['Sarah', 'en', 'f', 'EUA', 0], ['Sky', 'en', 'f', 'EUA', 0],
    ['Adam', 'en', 'm', 'EUA', 0], ['Michael', 'en', 'm', 'EUA', 1], ['Fenrir', 'en', 'm', 'EUA', 0], ['Puck', 'en', 'm', 'EUA', 0],
    ['Emma', 'en', 'f', 'Reino Unido', 2], ['Isabella', 'en', 'f', 'Reino Unido', 0], ['George', 'en', 'm', 'Reino Unido', 0], ['Lewis', 'en', 'm', 'Reino Unido', 0],
    ['Dora', 'es', 'f', 'Espanha', 0], ['Alex', 'es', 'm', 'Espanha', 0], ['Santa', 'es', 'm', 'Espanha', 0],
    ['Siwis', 'fr', 'f', 'França', 1],
    ['Sara', 'it', 'f', 'Itália', 0], ['Nicola', 'it', 'm', 'Itália', 0],
    ['Alpha', 'ja', 'f', 'Japão', 0], ['Gongitsune', 'ja', 'f', 'Japão', 0], ['Kumo', 'ja', 'm', 'Japão', 0],
    ['Xiaobei', 'zh', 'f', 'China', 0], ['Yunjian', 'zh', 'm', 'China', 0],
    ['Alpha', 'hi', 'f', 'Índia', 0], ['Omega', 'hi', 'm', 'Índia', 0]
  ].map(function (v, i) {
    return { id: i, name: v[0], lang: v[1], gender: v[2] === 'f' ? 'Feminina' : 'Masculina', accent: v[3], uses: v[4], color: 'c' + ((i % 5) + 1) };
  });
  var FEATURED = [0, 1, 3, 12, 19, 9];
  var current = VOICES[0];

  function initials(name) { return name.slice(0, 2).toUpperCase(); }
  function avatar(v) {
    var a = document.createElement('span');
    a.className = 'w-avatar ' + v.color;
    a.textContent = initials(v.name);
    return a;
  }

  // Generate: voice cards.
  var vgrid = $('[data-voice-grid]');
  var genText = $('[data-gen-text]');
  function selectVoice(v) {
    current = v;
    $$('.a-vcard', vgrid).forEach(function (c) { c.classList.toggle('is-selected', +c.getAttribute('data-id') === v.id); });
    if (genText) genText.placeholder = 'Gerar fala usando ' + v.name + '...';
    var toSpeech = $('[data-to-speech]');
    if (toSpeech) toSpeech.lastChild.textContent = 'Ouvir como ' + v.name;
  }
  function renderCards() {
    vgrid.innerHTML = '';
    var ids = FEATURED.indexOf(current.id) === -1 ? [current.id].concat(FEATURED.slice(0, 5)) : FEATURED;
    ids.forEach(function (id) {
      var v = VOICES[id];
      var card = document.createElement('div');
      card.className = 'a-vcard';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('data-id', v.id);
      card.innerHTML =
        '<span class="a-check"><span class="ic wi-check"></span></span><b></b><span class="desc"></span>' +
        '<span class="tags"><span class="a-chip soft"></span><span class="a-chip">Kokoro</span></span>' +
        '<span class="acts"><button class="a-icon-btn" type="button" aria-label="Ouvir amostra"><span class="ic wi-play"></span></button>' +
        '<button class="a-icon-btn" type="button" aria-label="Favoritar" aria-pressed="false" data-fav><span class="ic wi-star"></span></button></span>';
      card.insertBefore(avatar(v), card.children[1]);
      $('b', card).textContent = v.name;
      $('.desc', card).textContent = v.gender + ' · ' + v.accent;
      $('.a-chip.soft', card).textContent = v.lang.toUpperCase();
      card.addEventListener('click', function (e) {
        var fav = e.target.closest('[data-fav]');
        if (fav) { fav.setAttribute('aria-pressed', fav.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); return; }
        if (e.target.closest('button')) { toast('Tocando amostra de ' + v.name + ' (exemplo)'); return; }
        selectVoice(v);
      });
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectVoice(v); } });
      vgrid.appendChild(card);
    });
    selectVoice(current);
  }
  if (vgrid) renderCards();

  // Generate: list of generations on the right.
  var gens = $('[data-gens]');
  function addGen(v, text, when, secs, atTop) {
    var item = document.createElement('article');
    item.className = 'a-genitem';
    item.innerHTML =
      '<button class="a-play" type="button" aria-label="Tocar" data-play><span class="ic wi-play"></span></button>' +
      '<div class="a-gen-meta"><b></b><span class="lang"></span><span class="when"></span><span class="a-mono"></span></div>' +
      '<div class="a-bubble"></div>' +
      '<div class="a-gen-acts"><button class="a-icon-btn" type="button" aria-label="Favoritar" aria-pressed="false" data-fav><span class="ic wi-star"></span></button>' +
      '<button class="a-icon-btn" type="button" aria-label="Baixar"><span class="ic wi-download"></span></button>' +
      '<button class="a-icon-btn" type="button" aria-label="Mais opções"><span class="ic wi-more"></span></button></div>';
    $('b', item).textContent = v.name;
    $('.lang', item).textContent = v.lang.toUpperCase() + '  Kokoro';
    $('.lang', item).style.display = 'block';
    $('.when', item).textContent = when;
    $('.when', item).style.display = 'block';
    $('.a-mono', item).textContent = secs + 's · gerado em 2s';
    $('.a-bubble', item).textContent = text;
    $('[data-fav]', item).addEventListener('click', function (e) {
      var b = e.currentTarget;
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    });
    bindPlay(item);
    if (atTop) gens.insertBefore(item, gens.firstChild); else gens.appendChild(item);
  }
  if (gens) {
    addGen(VOICES[0], 'Olá! Este é o Tunebox Web. Escreva um texto e ele vira fala em poucos segundos.', 'agora', '6.1');
    addGen(VOICES[1], 'Capítulo 3: a travessia. O barco saiu antes do amanhecer.', 'há 5 minutos', '8.4');
    addGen(VOICES[0], 'Bem-vindos ao episódio de hoje. Vamos falar de como gravar em casa.', 'há 1 hora', '9.8');
    addGen(VOICES[3], 'Good morning! Here is your daily summary.', 'ontem', '4.1');
  }
  var gen = $('[data-fake-generate]');
  if (gen && genText) {
    var grow = function () { genText.style.height = 'auto'; genText.style.height = Math.min(genText.scrollHeight, 160) + 'px'; };
    genText.addEventListener('input', grow);
    gen.addEventListener('click', function () {
      var text = genText.value.trim();
      if (!text) { genText.focus(); toast('Escreva um texto primeiro'); return; }
      addGen(current, text, 'agora', (Math.max(2, text.length / 14)).toFixed(1), true);
      genText.value = '';
      grow();
      toast('Fala pronta (exemplo)');
    });
  }

  // Voices: table, language filters and inspector.
  var rows = $('[data-voice-rows]');
  var filters = $('[data-voice-filters]');
  var search = $('[data-voice-search]');
  var inspected = VOICES[0];
  function inspect(v) {
    inspected = v;
    $$('tr', rows).forEach(function (r) { r.classList.toggle('is-selected', +r.getAttribute('data-id') === v.id); });
    var av = $('[data-i-avatar]');
    if (av) { av.className = 'w-avatar ' + v.color; av.textContent = initials(v.name); }
    var set = function (sel, text) { var el = $(sel); if (el) el.textContent = text; };
    set('[data-i-name]', v.name);
    set('[data-i-desc]', v.gender + ' · ' + v.accent);
    set('[data-i-lang]', LANGS[v.lang]);
  }
  if (rows && filters) {
    var activeLang = 'all';
    var applyFilter = function () {
      var q = search ? search.value.trim().toLowerCase() : '';
      $$('tr', rows).forEach(function (r) {
        var v = VOICES[+r.getAttribute('data-id')];
        r.hidden = !((activeLang === 'all' || v.lang === activeLang) && (!q || v.name.toLowerCase().indexOf(q) !== -1));
      });
    };
    [['all', 'Todas']].concat(Object.keys(LANGS).map(function (k) { return [k, LANGS[k]]; })).forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'a-filter';
      b.textContent = c[1];
      b.setAttribute('aria-pressed', c[0] === 'all' ? 'true' : 'false');
      b.addEventListener('click', function () {
        activeLang = c[0];
        $$('.a-filter', filters).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        applyFilter();
      });
      filters.appendChild(b);
    });
    VOICES.forEach(function (v) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-id', v.id);
      tr.innerHTML =
        '<td><div class="a-who"><div><b></b><span></span></div></div></td><td class="lang"></td>' +
        '<td class="a-hide-sm accent"></td><td class="a-hide-sm a-mono uses"></td>' +
        '<td><button class="a-btn sm" type="button" data-use>Usar</button></td>';
      $('.a-who', tr).insertBefore(avatar(v), $('.a-who', tr).firstChild);
      $('b', tr).textContent = v.name;
      $('.a-who div span', tr).textContent = v.gender;
      $('.lang', tr).textContent = v.lang.toUpperCase();
      $('.accent', tr).textContent = v.accent;
      $('.uses', tr).textContent = v.uses;
      tr.addEventListener('click', function (e) {
        if (e.target.closest('[data-use]')) { useVoice(v); return; }
        inspect(v);
      });
      rows.appendChild(tr);
    });
    if (search) search.addEventListener('input', applyFilter);
    inspect(VOICES[0]);
  }
  function useVoice(v) {
    current = v;
    if (vgrid) renderCards();
    location.hash = '#gerar';
    toast('Voz ' + v.name + ' escolhida');
  }
  var useInspected = $('[data-use-inspected]');
  if (useInspected) useInspected.addEventListener('click', function (e) { e.preventDefault(); useVoice(inspected); });

  // Captures: list + detail.
  var CAPS = [
    { when: 'agora', date: '5 de dez., 19:40', dur: '0:06', kind: 'Gravação', icon: 'wi-microphone', refined: true,
      text: 'Lembrar de mandar o orçamento para a Ana amanhã cedo.',
      raw: [['0:00', 'lembrar de mandar o orçamento pra ana amanhã cedo']] },
    { when: 'há 2 horas', date: '5 de dez., 17:12', dur: '0:48', kind: 'Gravação', icon: 'wi-microphone', refined: true,
      text: 'Ideia para o vídeo novo: começar mostrando o estúdio e depois explicar como gravo as vozes.',
      raw: [['0:00', 'ideia pro vídeo novo começar mostrando o estúdio'], ['0:21', 'e depois explicar como eu gravo as vozes']] },
    { when: 'ontem', date: '4 de dez., 10:03', dur: '2:05', kind: 'Arquivo', icon: 'wi-file', refined: false,
      text: 'Entrevista com o produtor sobre o disco novo. Ele conta que gravou tudo em casa, em três semanas.',
      raw: [['0:00', 'entrevista com o produtor sobre o disco novo'], ['0:09', 'ele conta que gravou tudo em casa'], ['0:15', 'em três semanas']] }
  ];
  var capList = $('[data-cap-list]');
  var capIndex = 0;
  function showCap(i) {
    capIndex = i;
    var c = CAPS[i];
    $$('.a-capitem', capList).forEach(function (b, j) { b.classList.toggle('is-selected', j === i); });
    $('[data-cap-date]').textContent = c.date;
    $('[data-cap-dur]').textContent = c.dur;
    $('[data-cap-kind]').innerHTML = '<span class="ic ' + c.icon + '"></span>';
    $('[data-cap-kind]').appendChild(document.createTextNode(c.kind));
    $('[data-cap-refined]').textContent = c.text;
    var raw = $('[data-cap-raw]');
    raw.innerHTML = '';
    c.raw.forEach(function (r) {
      var t = document.createElement('span'); t.className = 'a-mono'; t.textContent = r[0];
      var s = document.createElement('span'); s.textContent = r[1];
      raw.appendChild(t); raw.appendChild(s);
    });
  }
  function renderCaps() {
    capList.innerHTML = '';
    CAPS.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'a-capitem';
      b.innerHTML = '<span class="top"><span class="when"></span><span class="dur"></span></span><p></p><span class="tags"></span>';
      $('.when', b).textContent = c.when;
      $('.dur', b).textContent = c.dur;
      $('p', b).textContent = c.text;
      $('.tags', b).innerHTML = '<span class="a-chip"><span class="ic ' + c.icon + '"></span>' + c.kind + '</span>' +
        (c.refined ? '<span class="a-chip teal"><span class="ic wi-sparkle"></span>Refinada</span>' : '');
      b.addEventListener('click', function () { showCap(i); });
      capList.appendChild(b);
    });
    showCap(capIndex);
  }
  if (capList) renderCaps();

  var toSpeech = $('[data-to-speech]');
  if (toSpeech) {
    toSpeech.addEventListener('click', function () {
      if (genText) genText.value = CAPS[capIndex].text;
    });
  }

  // Segmented tabs: [data-txt] (Captures) and [data-set] (Settings).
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
  tabs('data-txt', 'data-txt-panel');
  tabs('data-set', 'data-set-page');

  // Simulated recording: adds a new capture when stopped.
  var rec = $('[data-rec]');
  var recBtn = $('[data-rec-btn]');
  if (rec && recBtn) {
    var recTime = $('[data-rec-time]');
    var timer = null;
    var secs = 0;
    recBtn.addEventListener('click', function () {
      if (timer) return;
      secs = 0;
      recTime.textContent = '0:00';
      rec.classList.add('is-on');
      timer = setInterval(function () {
        secs++;
        recTime.textContent = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
      }, 1000);
    });
    $('[data-rec-stop]').addEventListener('click', function () {
      clearInterval(timer);
      timer = null;
      rec.classList.remove('is-on');
      var dur = Math.floor(secs / 60) + ':' + String(Math.max(secs, 1) % 60).padStart(2, '0');
      CAPS.unshift({ when: 'agora', date: 'agora', dur: dur, kind: 'Gravação', icon: 'wi-microphone', refined: true,
        text: 'Exemplo de texto transcrito da sua gravação.', raw: [['0:00', 'exemplo de texto transcrito da sua gravação']] });
      capIndex = 0;
      renderCaps();
      toast('Gravação transcrita (exemplo)');
    });
  }
})();
