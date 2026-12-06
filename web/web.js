// Tunebox Web pages: sign-in (index.html) and the studio (app.html).
// Accounts and data live in this browser (store.js); the AI runs here too (engine.js).
import * as store from './store.js';
import { GOOGLE_CLIENT_ID } from './config.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// ---------------------------------------------------------------- custom select menus
// Each <select class="a-select"> stays the source of truth (value, change events);
// a button shows its choice and opens a styled list in place of the system popup.
const selectValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
const selectIndex = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
let openMenu = null;

function closeMenu(focusButton = false) {
  if (!openMenu) return;
  const { menu, btn } = openMenu;
  openMenu = null;
  menu.remove();
  btn.setAttribute('aria-expanded', 'false');
  if (focusButton) btn.focus();
}

function enhanceSelect(sel) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `${sel.className} a-dd`;
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
  const label = document.createElement('span');
  btn.append(label);
  const sync = () => {
    const opt = sel.options[selectIndex.get.call(sel)];
    label.textContent = opt ? opt.textContent : '';
  };
  Object.defineProperty(sel, 'value', {
    configurable: true,
    get() { return selectValue.get.call(this); },
    set(v) { selectValue.set.call(this, v); sync(); },
  });
  Object.defineProperty(sel, 'selectedIndex', {
    configurable: true,
    get() { return selectIndex.get.call(this); },
    set(v) { selectIndex.set.call(this, v); sync(); },
  });
  new MutationObserver(sync).observe(sel, { childList: true, subtree: true, attributes: true, characterData: true });
  sel.addEventListener('change', sync);
  sel.hidden = true;
  sel.after(btn);
  sync();

  const choose = (i) => {
    closeMenu(true);
    if (i === selectIndex.get.call(sel)) return;
    sel.selectedIndex = i;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const open = () => {
    closeMenu();
    const menu = document.createElement('ul');
    menu.className = 'a-menu';
    menu.setAttribute('role', 'listbox');
    menu.tabIndex = -1;
    if (sel.getAttribute('aria-label')) menu.setAttribute('aria-label', sel.getAttribute('aria-label'));
    const items = Array.from(sel.options).map((opt, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(opt.selected));
      li.innerHTML = '<span></span><span class="ic wi-check" aria-hidden="true"></span>';
      li.firstChild.textContent = opt.textContent;
      li.addEventListener('click', () => choose(i));
      li.addEventListener('pointermove', () => setActive(i));
      menu.append(li);
      return li;
    });
    let active = Math.max(0, selectIndex.get.call(sel));
    const setActive = (i) => {
      active = (i + items.length) % items.length;
      items.forEach((li, j) => li.classList.toggle('is-active', j === active));
      items[active]?.scrollIntoView({ block: 'nearest' });
    };
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') setActive(active + 1);
      else if (e.key === 'ArrowUp') setActive(active - 1);
      else if (e.key === 'Home') setActive(0);
      else if (e.key === 'End') setActive(items.length - 1);
      else if (e.key === 'Enter' || e.key === ' ') choose(active);
      else if (e.key === 'Escape') closeMenu(true);
      else if (e.key === 'Tab') { closeMenu(); return; }
      else return;
      e.preventDefault();
    });
    document.body.append(menu);
    // Below the button when it fits, otherwise above; never wider than the screen.
    const r = btn.getBoundingClientRect();
    const gap = 6;
    const margin = 8;
    menu.style.minWidth = `${r.width}px`;
    const below = innerHeight - r.bottom - gap - margin;
    const above = r.top - gap - margin;
    const up = menu.offsetHeight > below && above > below;
    menu.style.maxHeight = `${Math.min(320, up ? above : below)}px`;
    menu.style.top = up ? `${r.top - gap - menu.offsetHeight}px` : `${r.bottom + gap}px`;
    menu.style.left = `${Math.max(margin, Math.min(r.left, innerWidth - menu.offsetWidth - margin))}px`;
    menu.classList.toggle('is-up', up);
    openMenu = { menu, btn, sel };
    btn.setAttribute('aria-expanded', 'true');
    setActive(active);
    menu.focus({ preventScroll: true });
  };

  btn.addEventListener('click', () => (openMenu && openMenu.sel === sel ? closeMenu() : open()));
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
  });
}

document.addEventListener('pointerdown', (e) => {
  if (openMenu && !openMenu.menu.contains(e.target) && !openMenu.btn.contains(e.target)) closeMenu();
});
window.addEventListener('resize', () => closeMenu());
document.addEventListener('scroll', (e) => {
  if (openMenu && !openMenu.menu.contains(e.target)) closeMenu();
}, true);
$$('select.a-select').forEach(enhanceSelect);

// ---------------------------------------------------------------- theme and toast
function setTheme(dark) {
  if (dark) document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  try { localStorage.setItem('tunebox-site-theme', dark ? 'dark' : 'light'); } catch {}
  const sel = $('[data-theme-select]');
  if (sel) sel.value = dark ? 'dark' : 'light';
}
const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
$$('.theme-toggle').forEach((b) => b.addEventListener('click', () => setTheme(!isDark())));

const toastEl = $('.w-toast');
let toastTimer;
function toast(text, ms = 2800) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), ms);
}

// ---------------------------------------------------------------- Google sign-in
// Opens Google's sign-in window, then reads the account's name and email.
let gisLoaded = null;
function loadGoogle() {
  if (!gisLoaded) {
    gisLoaded = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.onload = resolve;
      s.onerror = () => { gisLoaded = null; reject(new Error('Não deu para carregar o login do Google. Confira a internet.')); };
      document.head.appendChild(s);
    });
  }
  return gisLoaded;
}
async function googleSignIn(onUser) {
  if (!GOOGLE_CLIENT_ID) {
    toast('O login com o Google ainda não foi ligado. Por enquanto, use email e senha.', 4200);
    return;
  }
  await loadGoogle();
  const client = window.google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID,
    scope: 'openid email profile',
    callback: async (resp) => {
      try {
        if (resp.error) throw new Error(resp.error);
        const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${resp.access_token}` } });
        const p = await r.json();
        if (!r.ok || !p.email) throw new Error('userinfo');
        onUser(await store.signInGoogle({ email: p.email, name: p.name }));
      } catch {
        toast('Não deu para entrar com o Google. Tente de novo.');
      }
    },
    error_callback: (e) => {
      if (e && e.type === 'popup_failed_to_open') toast('O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.', 4200);
    },
  });
  client.requestAccessToken();
}

// ================================================================ sign-in page
if ($('.w-auth')) {
  store.currentUser().then((u) => { if (u) location.replace('app.html#gerar'); });

  const showAuth = (name) => $$('[data-auth]').forEach((s) => { s.hidden = s.getAttribute('data-auth') !== name; });
  $$('[data-go]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); showAuth(el.getAttribute('data-go')); }));
  $$('[data-peek]').forEach((btn) => btn.addEventListener('click', () => {
    const input = document.getElementById(btn.getAttribute('data-peek'));
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-label', show ? 'Esconder senha' : 'Mostrar senha');
    btn.firstElementChild.className = `ic ${show ? 'wi-invisible' : 'wi-visible'}`;
  }));

  const go = () => location.replace('app.html#gerar');
  const handle = (form, action) => form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('[data-error]', form);
    const btn = $('button[type=submit]', form);
    err.hidden = true;
    btn.disabled = true;
    try {
      await action(form);
      go();
    } catch (ex) {
      err.textContent = ex instanceof store.AuthError ? ex.message : 'Algo deu errado. Tente de novo.';
      err.hidden = false;
      if (!(ex instanceof store.AuthError)) console.error(ex);
    } finally {
      btn.disabled = false;
    }
  });
  const remember = $('[data-remember]');
  handle($('[data-signin]'), async () => {
    store.setRemember(!remember || remember.checked);
    await store.signIn({ email: $('#in-email').value, password: $('#in-pass').value });
  });
  handle($('[data-signup]'), async () => {
    await store.signUp({ name: $('#up-name').value, email: $('#up-email').value, password: $('#up-pass').value });
  });
  if (GOOGLE_CLIENT_ID) loadGoogle().catch(() => {});
  $$('[data-google]').forEach((b) => b.addEventListener('click', () => googleSignIn(go).catch((e) => toast(e.message))));
}

// ================================================================ studio
if ($('.a-app')) startApp();

async function startApp() {
  const user = await store.currentUser();
  if (!user) {
    location.replace('index.html');
    return;
  }
  document.body.classList.add('is-ready');
  const E = await import('./engine.js');
  const prefs = user.prefs;
  const saveUser = () => store.saveUser(user);

  // ------------------------------------------------------------ helpers
  const initials = (name) => (name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || '?').toUpperCase();
  const colorOf = (key) => `c${([...key].reduce((s, c) => s + c.charCodeAt(0), 0) % 5) + 1}`;
  const avatarFor = (voice) => {
    const a = document.createElement('span');
    a.className = `w-avatar ${colorOf(voice.id)}`;
    a.textContent = voice.name.slice(0, 2).toUpperCase();
    return a;
  };
  const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
  const when = (t) => {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'agora';
    if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
    if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
    if (s < 86400 * 7) return rtf.format(-Math.round(s / 86400), 'day');
    return new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
  };
  const fullDate = (t) => new Date(t).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const download = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-|-$/g, '') || 'tunebox';
  const errorText = (e) => {
    console.error(e);
    const m = String(e && e.message || e);
    if (/fetch|network|Failed to load/i.test(m)) return 'Não deu para baixar o modelo. Confira a internet e tente de novo.';
    if (/memory|Aborted|OrtRun/i.test(m)) return 'O navegador ficou sem memória. Feche outras abas e tente de novo.';
    return 'Algo deu errado. Tente de novo.';
  };

  // ------------------------------------------------------------ dialog
  const dlg = $('[data-dialog]');
  function ask({ title, text = '', fields = [], ok = 'Salvar', danger = false, validate }) {
    $('[data-dialog-title]', dlg).textContent = title;
    $('[data-dialog-text]', dlg).textContent = text;
    $('[data-dialog-text]', dlg).hidden = !text;
    $('[data-dialog-ok]', dlg).textContent = ok;
    dlg.classList.toggle('is-danger', danger);
    const box = $('[data-dialog-fields]', dlg);
    box.innerHTML = '';
    const inputs = fields.map((f) => {
      const wrap = document.createElement('div');
      wrap.className = 'a-field';
      const label = document.createElement('label');
      label.textContent = f.label;
      const input = document.createElement('input');
      input.className = 'a-input';
      input.type = f.type || 'text';
      input.value = f.value || '';
      input.required = f.required !== false;
      if (f.minlength) input.minLength = f.minlength;
      if (f.autocomplete) input.autocomplete = f.autocomplete;
      label.htmlFor = input.id = `dlg-${Math.random().toString(36).slice(2)}`;
      wrap.append(label, input);
      box.appendChild(wrap);
      return input;
    });
    const err = $('[data-dialog-error]', dlg);
    err.hidden = true;
    return new Promise((resolve) => {
      const form = $('form', dlg);
      const onSubmit = async (e) => {
        if (e.submitter && e.submitter.value === 'cancel') return;
        e.preventDefault();
        const values = inputs.map((i) => i.value);
        try {
          if (validate) await validate(values);
          cleanup();
          dlg.close();
          resolve(values);
        } catch (ex) {
          err.textContent = ex.message || 'Confira os dados.';
          err.hidden = false;
        }
      };
      const onClose = () => { cleanup(); resolve(null); };
      const cleanup = () => {
        form.removeEventListener('submit', onSubmit);
        dlg.removeEventListener('close', onClose);
      };
      form.addEventListener('submit', onSubmit);
      dlg.addEventListener('close', onClose);
      dlg.showModal();
      (inputs[0] || $('[data-dialog-ok]', dlg)).focus();
    });
  }

  // ------------------------------------------------------------ model progress
  const prog = $('[data-progress]');
  const TASKS = { voz: 'modelo de voz (Kokoro)', texto: 'modelo de transcrição (Whisper)', ajuste: 'modelo que arruma o texto (Qwen3)' };
  const active = new Map();
  E.onProgress(({ task, pct, done }) => {
    if (done) active.delete(task);
    else active.set(task, pct);
    if (!active.size) {
      prog.hidden = true;
      return;
    }
    const [t, p] = [...active.entries()].at(-1);
    prog.hidden = false;
    $('[data-progress-title]', prog).textContent = `Baixando o ${TASKS[t]}`;
    $('[data-progress-text]', prog).textContent = `${p}% · só na primeira vez, depois fica guardado`;
    $('[data-progress-bar]', prog).style.width = `${p}%`;
  });
  E.hasWebGPU().then((gpu) => { const n = $('[data-gpu-note]'); if (n) n.hidden = gpu; });

  // ------------------------------------------------------------ audio player (one at a time)
  const audio = new Audio();
  let playing = null; // { key, btn, wave }
  const urls = new Map();
  const urlFor = (key, blob) => {
    if (!urls.has(key)) urls.set(key, URL.createObjectURL(blob));
    return urls.get(key);
  };
  function setPlayBtn(btn, on) {
    if (!btn) return;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-label', on ? 'Pausar' : 'Tocar');
    btn.firstElementChild.className = `ic ${on ? 'wi-pause' : 'wi-play'}`;
  }
  function stopPlaying() {
    audio.pause();
    if (playing) {
      setPlayBtn(playing.btn, false);
      if (playing.wave) paintWave(playing.wave, 0);
    }
    playing = null;
  }
  function play(key, blob, btn, wave) {
    if (playing && playing.key === key) {
      stopPlaying();
      return;
    }
    stopPlaying();
    playing = { key, btn, wave };
    audio.muted = false;
    audio.src = urlFor(key, blob);
    audio.play().catch(() => stopPlaying());
    setPlayBtn(btn, true);
  }
  audio.addEventListener('ended', stopPlaying);
  // iPhone and iPad only let a page start audio from a tap. Speech is ready
  // seconds after the tap, so the first tap plays a moment of silence to
  // unlock the player for the rest of the visit.
  let unlocked = false;
  function unlockAudio() {
    if (unlocked || playing) return;
    unlocked = true;
    audio.muted = true;
    audio.src = urlFor('silence', E.toWav(new Float32Array(2400)));
    audio.play()
      .then(() => { if (!playing) audio.pause(); })
      .catch(() => { unlocked = false; })
      .finally(() => { if (!playing) audio.muted = false; });
  }
  document.addEventListener('touchend', unlockAudio, { passive: true });
  document.addEventListener('click', unlockAudio);
  audio.addEventListener('timeupdate', () => {
    if (playing && playing.wave && audio.duration) paintWave(playing.wave, audio.currentTime / audio.duration);
  });

  function drawWave(el, samples) {
    const n = Math.max(20, Math.floor(el.clientWidth / 5) || 90);
    const p = samples ? E.peaks(samples, n) : new Array(n).fill(0.2);
    el.innerHTML = p.map((v) => `<i style="height:${Math.max(8, Math.round(v * 100))}%"></i>`).join('');
  }
  function paintWave(el, frac) {
    const bars = el.children;
    const lit = Math.round(bars.length * frac);
    for (let i = 0; i < bars.length; i++) bars[i].style.background = i < lit ? 'hsl(var(--primary))' : '';
  }

  // ------------------------------------------------------------ account in the sidebar and settings
  function renderMe() {
    $('[data-me-avatar]').textContent = initials(user.name);
    $('[data-me-name]').textContent = user.name;
    $('[data-me-email]').textContent = user.email;
    const nameInput = $('[data-set-name]');
    if (document.activeElement !== nameInput) nameInput.value = user.name;
    $('[data-set-email]').textContent = user.google ? `${user.email} · conectado com o Google` : user.email;
    $('[data-set-pass-desc]').textContent = user.pass ? 'Troque a senha usada para entrar' : 'Crie uma senha para entrar também sem o Google';
    $('[data-set-pass-btn]').textContent = user.pass ? 'Trocar senha' : 'Criar senha';
  }
  renderMe();

  // ------------------------------------------------------------ routing
  const views = $$('[data-page]');
  function route() {
    let name = (location.hash || '#gerar').slice(1);
    if (!views.some((v) => v.getAttribute('data-page') === name)) name = 'gerar';
    views.forEach((v) => { v.hidden = v.getAttribute('data-page') !== name; });
    $$('.a-item').forEach((a) => {
      if (a.getAttribute('data-view') === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
    if (name === 'capturas') requestAnimationFrame(() => showCap(currentCap && currentCap.id));
  }
  window.addEventListener('hashchange', route);

  // ------------------------------------------------------------ data
  let gens = await store.listGens(user.id);
  let caps = await store.listCaps(user.id);
  let current = E.voiceById(prefs.voice);

  // ------------------------------------------------------------ voice samples
  const samples = new Map();
  async function playSample(voice, btn) {
    const key = `sample:${voice.id}`;
    if (playing && playing.key === key) {
      stopPlaying();
      return;
    }
    if (!samples.has(voice.id)) {
      btn.disabled = true;
      try {
        const wav = E.toWav(await E.speak(E.LANGUAGES[voice.lang].sample, voice.id, 1));
        samples.set(voice.id, wav);
      } catch (e) {
        toast(errorText(e));
        return;
      } finally {
        btn.disabled = false;
      }
    }
    play(key, samples.get(voice.id), btn);
  }

  // ------------------------------------------------------------ Generate: voice cards
  const vgrid = $('[data-voice-grid]');
  const genText = $('[data-gen-text]');
  const langSel = $('[data-gen-lang]');
  const speedSel = $('[data-gen-speed]');

  for (const [code, l] of Object.entries(E.LANGUAGES)) langSel.add(new Option(l.label, code));
  speedSel.value = String(prefs.speed || 1);
  if (![...speedSel.options].some((o) => o.value === speedSel.value)) speedSel.value = '1';

  function selectVoice(v, save = true) {
    current = v;
    langSel.value = v.lang;
    genText.placeholder = `Gerar fala usando ${v.name}...`;
    $('[data-to-speech-label]').textContent = `Ouvir como ${v.name}`;
    renderCards();
    if (save) {
      prefs.voice = v.id;
      saveUser();
    }
  }
  function cardVoices() {
    const ids = [];
    const add = (id) => { if (!ids.includes(id) && E.VOICES.some((v) => v.id === id)) ids.push(id); };
    add(current.id);
    (prefs.favorites || []).forEach(add);
    for (const g of gens) { if (ids.length >= 6) break; add(g.voice); }
    for (const v of E.VOICES.filter((x) => x.lang === current.lang)) { if (ids.length >= 6) break; add(v.id); }
    for (const id of ['pf_dora', 'pm_alex', 'af_heart', 'bf_emma', 'ef_dora', 'ff_siwis']) { if (ids.length >= 6) break; add(id); }
    return ids.map(E.voiceById);
  }
  function toggleFav(id) {
    prefs.favorites = prefs.favorites || [];
    const i = prefs.favorites.indexOf(id);
    if (i === -1) prefs.favorites.push(id);
    else prefs.favorites.splice(i, 1);
    saveUser();
    renderCards();
    renderRows();
  }
  function renderCards() {
    vgrid.innerHTML = '';
    for (const v of cardVoices()) {
      const card = document.createElement('div');
      card.className = `a-vcard${v.id === current.id ? ' is-selected' : ''}`;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `Usar a voz ${v.name}`);
      card.innerHTML =
        '<span class="a-check"><span class="ic wi-check"></span></span><b></b><span class="desc"></span>' +
        '<span class="tags"><span class="a-chip soft"></span><span class="a-chip">Kokoro</span></span>' +
        '<span class="acts"><button class="a-icon-btn" type="button" aria-label="Ouvir amostra" data-sample><span class="ic wi-play"></span></button>' +
        '<button class="a-icon-btn" type="button" aria-label="Favoritar" data-fav><span class="ic wi-star"></span></button></span>';
      card.insertBefore(avatarFor(v), card.children[1]);
      $('b', card).textContent = v.name;
      $('.desc', card).textContent = `${v.gender} · ${E.LANGUAGES[v.lang].label}`;
      $('.a-chip.soft', card).textContent = E.LANGUAGES[v.lang].short;
      $('[data-fav]', card).setAttribute('aria-pressed', String((prefs.favorites || []).includes(v.id)));
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-fav]')) return toggleFav(v.id);
        const s = e.target.closest('[data-sample]');
        if (s) return playSample(v, s);
        if (v.id !== current.id) selectVoice(v);
      });
      card.addEventListener('keydown', (e) => {
        if (e.target === card && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          selectVoice(v);
        }
      });
      vgrid.appendChild(card);
    }
  }
  langSel.addEventListener('change', () => {
    if (current.lang === langSel.value) return;
    const fav = (prefs.favorites || []).map(E.voiceById).find((v) => v.lang === langSel.value);
    selectVoice(fav || E.VOICES.find((v) => v.lang === langSel.value));
  });
  speedSel.addEventListener('change', () => {
    prefs.speed = Number(speedSel.value);
    saveUser();
  });

  // ------------------------------------------------------------ Generate: list of speech
  const gensEl = $('[data-gens]');
  const gensSearch = $('[data-gens-search]');
  $('[data-gens-search-btn]').addEventListener('click', () => {
    const wrap = $('[data-gens-search-wrap]');
    wrap.hidden = !wrap.hidden;
    if (!wrap.hidden) gensSearch.focus();
    else { gensSearch.value = ''; renderGens(); }
  });
  gensSearch.addEventListener('input', () => renderGens());

  function genItem(g, isNew) {
    const v = E.voiceById(g.voice);
    const item = document.createElement('article');
    item.className = `a-genitem${isNew ? ' is-new' : ''}`;
    item.innerHTML =
      '<button class="a-play" type="button" aria-label="Tocar"><span class="ic wi-play"></span></button>' +
      '<div class="a-gen-meta"><b></b><span class="l1"></span><span class="l2"></span><span class="a-mono"></span></div>' +
      '<div class="a-bubble"></div>' +
      '<div class="a-gen-acts"><button class="a-icon-btn" type="button" aria-label="Favoritar" data-fav><span class="ic wi-star"></span></button>' +
      '<button class="a-icon-btn" type="button" aria-label="Baixar áudio" data-dl><span class="ic wi-download"></span></button>' +
      '<button class="a-icon-btn" type="button" aria-label="Apagar" data-del><span class="ic wi-trash"></span></button></div>';
    $('b', item).textContent = v.name;
    $('.l1', item).textContent = `${E.LANGUAGES[v.lang].short}  Kokoro`;
    $('.l2', item).textContent = when(g.createdAt);
    $('.l1', item).style.display = $('.l2', item).style.display = 'block';
    $('.a-mono', item).textContent = `${g.duration.toFixed(1)}s · gerado em ${(g.took / 1000).toFixed(1)}s`;
    $('.a-bubble', item).textContent = g.text;
    $('.a-bubble', item).title = g.text;
    const fav = $('[data-fav]', item);
    fav.setAttribute('aria-pressed', String(!!g.fav));
    const playBtn = $('.a-play', item);
    if (playing && playing.key === g.id) {
      playing.btn = playBtn;
      setPlayBtn(playBtn, true);
    }
    playBtn.addEventListener('click', () => play(g.id, g.audio, playBtn));
    fav.addEventListener('click', async () => {
      g.fav = !g.fav;
      fav.setAttribute('aria-pressed', String(g.fav));
      await store.updateItem('gens', g);
    });
    $('[data-dl]', item).addEventListener('click', () => download(g.audio, `${slug(g.text)}.wav`));
    $('[data-del]', item).addEventListener('click', async () => {
      const ok = await ask({ title: 'Apagar esta fala?', text: 'O áudio sai do seu histórico. Não dá para desfazer.', ok: 'Apagar', danger: true });
      if (!ok) return;
      if (playing && playing.key === g.id) stopPlaying();
      await store.deleteItem('gens', g.id);
      gens = gens.filter((x) => x.id !== g.id);
      renderGens();
      renderRows();
    });
    return item;
  }
  function renderGens(newId) {
    const q = gensSearch.value.trim().toLowerCase();
    const list = q ? gens.filter((g) => g.text.toLowerCase().includes(q) || E.voiceById(g.voice).name.toLowerCase().includes(q)) : gens;
    gensEl.innerHTML = '';
    list.forEach((g) => gensEl.appendChild(genItem(g, g.id === newId)));
    $('[data-gens-count]').textContent = gens.length === 1 ? '1 fala' : `${gens.length} falas`;
    $('[data-gens-end]').textContent = !gens.length
      ? 'Suas falas aparecem aqui. Escreva um texto embaixo e aperte a seta.'
      : !list.length ? 'Nada encontrado.' : 'Você chegou ao fim';
  }

  const send = $('[data-fake-generate]');
  let generating = false;
  async function generate() {
    const text = genText.value.trim();
    if (!text) {
      genText.focus();
      toast('Escreva um texto primeiro');
      return;
    }
    if (generating) return;
    generating = true;
    send.disabled = true;
    send.classList.add('is-busy');
    const voice = current;
    const speed = Number(speedSel.value);
    try {
      const t0 = performance.now();
      const samplesOut = await E.speak(text, voice.id, speed);
      const took = performance.now() - t0;
      if (!samplesOut.length) throw new Error('empty');
      const g = await store.addGen(user.id, {
        voice: voice.id, text, speed, duration: samplesOut.length / E.SAMPLE_RATE, took, audio: E.toWav(samplesOut),
      });
      gens.unshift(g);
      genText.value = '';
      grow();
      renderGens(g.id);
      renderRows();
      play(g.id, g.audio, $('.a-play', gensEl.firstElementChild));
      const hist = $('.a-history');
      if (hist && getComputedStyle(hist).display !== 'none' && hist.scrollHeight > hist.clientHeight) hist.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      toast(e.message === 'empty' ? 'Não deu para ler esse texto. Tente com outras palavras.' : errorText(e), 4000);
    } finally {
      generating = false;
      send.disabled = false;
      send.classList.remove('is-busy');
    }
  }
  const grow = () => {
    genText.style.height = 'auto';
    genText.style.height = `${Math.min(genText.scrollHeight, 160)}px`;
  };
  genText.addEventListener('input', grow);
  genText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      generate();
    }
  });
  send.addEventListener('click', generate);

  // ------------------------------------------------------------ Voices
  const rows = $('[data-voice-rows]');
  const filters = $('[data-voice-filters]');
  const vsearch = $('[data-voice-search]');
  let activeLang = 'all';
  let inspected = current;
  function inspect(v) {
    inspected = v;
    $$('tr', rows).forEach((r) => r.classList.toggle('is-selected', r.getAttribute('data-id') === v.id));
    const av = $('[data-i-avatar]');
    av.className = `w-avatar ${colorOf(v.id)}`;
    av.textContent = v.name.slice(0, 2).toUpperCase();
    $('[data-i-name]').textContent = v.name;
    $('[data-i-desc]').textContent = v.gender;
    $('[data-i-lang]').textContent = E.LANGUAGES[v.lang].label;
    const b = $('[data-i-play]');
    if (!(playing && playing.key === `sample:${v.id}`)) setPlayBtn(b, false);
  }
  [['all', 'Todas'], ['fav', 'Favoritas'], ...Object.entries(E.LANGUAGES).map(([k, l]) => [k, l.label])].forEach(([k, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'a-filter';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(k === 'all'));
    b.addEventListener('click', () => {
      activeLang = k;
      $$('.a-filter', filters).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      filterRows();
    });
    filters.appendChild(b);
  });
  function filterRows() {
    const q = vsearch.value.trim().toLowerCase();
    $$('tr', rows).forEach((r) => {
      const v = E.voiceById(r.getAttribute('data-id'));
      const okLang = activeLang === 'all' || (activeLang === 'fav' ? (prefs.favorites || []).includes(v.id) : v.lang === activeLang);
      r.hidden = !(okLang && (!q || v.name.toLowerCase().includes(q)));
    });
  }
  function renderRows() {
    const counts = {};
    gens.forEach((g) => { counts[g.voice] = (counts[g.voice] || 0) + 1; });
    rows.innerHTML = '';
    for (const v of E.VOICES) {
      const tr = document.createElement('tr');
      tr.setAttribute('data-id', v.id);
      tr.innerHTML =
        '<td><div class="a-who"><div><b></b><span></span></div></div></td><td class="lang"></td>' +
        '<td class="a-hide-sm accent"></td><td class="a-hide-sm a-mono uses"></td>' +
        '<td><button class="a-btn sm" type="button" data-use>Usar</button></td>';
      $('.a-who', tr).insertBefore(avatarFor(v), $('.a-who', tr).firstChild);
      $('b', tr).textContent = v.name + ((prefs.favorites || []).includes(v.id) ? ' ★' : '');
      $('.a-who div span', tr).textContent = v.gender;
      $('.lang', tr).textContent = E.LANGUAGES[v.lang].short;
      $('.accent', tr).textContent = E.LANGUAGES[v.lang].label;
      $('.uses', tr).textContent = counts[v.id] || 0;
      tr.addEventListener('click', (e) => {
        if (e.target.closest('[data-use]')) return useVoice(v);
        inspect(v);
        openSheet();
      });
      rows.appendChild(tr);
    }
    filterRows();
    inspect(inspected);
  }
  vsearch.addEventListener('input', filterRows);
  // Below 1180 px the voice details open as a panel from the bottom.
  const sheet = $('[data-inspector]');
  const sheetBg = $('.a-sheet-backdrop');
  const narrow = window.matchMedia('(max-width: 1180px)');
  function openSheet() {
    if (!narrow.matches) return;
    sheet.classList.add('is-open');
    sheetBg.hidden = false;
  }
  function closeSheet() {
    sheet.classList.remove('is-open');
    sheetBg.hidden = true;
  }
  $$('[data-i-close]').forEach((el) => el.addEventListener('click', closeSheet));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  narrow.addEventListener('change', closeSheet);
  window.addEventListener('hashchange', closeSheet);

  function useVoice(v) {
    selectVoice(v);
    location.hash = '#gerar';
    toast(`Voz ${v.name} escolhida`);
  }
  $('[data-use-inspected]').addEventListener('click', (e) => { e.preventDefault(); useVoice(inspected); });
  $('[data-i-play]').addEventListener('click', (e) => playSample(inspected, e.currentTarget));

  // ------------------------------------------------------------ Captures
  const capList = $('[data-cap-list]');
  const capSearch = $('[data-cap-search]');
  const capWave = $('.a-cap-detail .a-wave');
  let currentCap = caps[0] || null;
  let capTab = 'refinada';
  const KIND = { rec: ['wi-microphone', 'Gravação'], file: ['wi-file', 'Arquivo'] };

  function renderCaps() {
    const q = capSearch.value.trim().toLowerCase();
    const list = q ? caps.filter((c) => (c.refined || c.text).toLowerCase().includes(q) || c.text.toLowerCase().includes(q)) : caps;
    capList.innerHTML = '';
    if (!list.length) {
      const p = document.createElement('p');
      p.className = 'a-note';
      p.style.padding = '16px 8px';
      p.textContent = caps.length ? 'Nada encontrado.' : 'Suas transcrições aparecem aqui.';
      capList.appendChild(p);
    }
    for (const c of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `a-capitem${currentCap && c.id === currentCap.id ? ' is-selected' : ''}`;
      b.innerHTML = '<span class="top"><span class="when"></span><span class="dur"></span></span><p></p><span class="tags"></span>';
      $('.when', b).textContent = when(c.createdAt);
      $('.dur', b).textContent = fmtDur(c.duration);
      $('p', b).textContent = c.refined || c.text;
      const [icon, label] = KIND[c.kind];
      $('.tags', b).innerHTML = `<span class="a-chip"><span class="ic ${icon}"></span>${label}</span>${c.refined ? '<span class="a-chip teal"><span class="ic wi-sparkle"></span>Refinada</span>' : ''}`;
      b.addEventListener('click', async () => {
        await showCap(c.id);
        // On phones the text sits below the list.
        if (phone.matches) $('[data-cap-body]').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      capList.appendChild(b);
    }
  }
  const phone = window.matchMedia('(max-width: 700px)');
  const capPcm = new Map();
  async function showCap(id) {
    currentCap = caps.find((c) => c.id === id) || caps[0] || null;
    renderCaps();
    $('[data-cap-empty]').hidden = !!currentCap;
    $('[data-cap-body]').hidden = !currentCap;
    if (!currentCap) return;
    const c = currentCap;
    $('[data-cap-date]').textContent = c.name ? `${fullDate(c.createdAt)} · ${c.name}` : fullDate(c.createdAt);
    const [icon, label] = KIND[c.kind];
    $('[data-cap-kind]').innerHTML = `<span class="ic ${icon}"></span>`;
    $('[data-cap-kind]').append(label);
    $('[data-cap-dur]').textContent = fmtDur(c.duration);
    const has = !!c.refined;
    if (!has && capTab === 'refinada') capTab = 'bruta';
    $$('[data-txt]').forEach((b) => b.setAttribute('aria-selected', String(b.getAttribute('data-txt') === capTab)));
    $$('[data-txt-panel]').forEach((p) => { p.hidden = p.getAttribute('data-txt-panel') !== capTab; });
    $('[data-cap-refined-note]').textContent = has ? 'Refinada com Qwen3 0.6B' : 'Ainda não refinada';
    $('[data-cap-refined]').textContent = c.refined || 'Aperte "Refinar de novo" para arrumar a pontuação com a IA.';
    const raw = $('[data-cap-raw]');
    raw.innerHTML = '';
    for (const ch of c.chunks) {
      const t = document.createElement('span');
      t.className = 'a-mono';
      t.textContent = fmtDur(ch.start);
      const s = document.createElement('span');
      s.textContent = ch.text;
      raw.append(t, s);
    }
    const playBtn = $('[data-cap-play]');
    setPlayBtn(playBtn, !!(playing && playing.key === c.id));
    if (playing && playing.key === c.id) { playing.btn = playBtn; playing.wave = capWave; }
    if (!capPcm.has(c.id)) {
      drawWave(capWave, null);
      capPcm.set(c.id, E.decodeTo16k(c.audio).then((r) => r.samples).catch(() => null));
    }
    const pcm = await capPcm.get(c.id);
    if (currentCap === c) drawWave(capWave, pcm);
  }
  capSearch.addEventListener('input', renderCaps);
  $('[data-cap-play]').addEventListener('click', (e) => currentCap && play(currentCap.id, currentCap.audio, e.currentTarget, capWave));
  $$('[data-txt]').forEach((b) => b.addEventListener('click', () => {
    capTab = b.getAttribute('data-txt');
    showCap(currentCap && currentCap.id);
  }));
  const capText = (c) => (capTab === 'refinada' && c.refined) || c.text;
  $('[data-cap-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(capText(currentCap));
      toast('Texto copiado');
    } catch {
      toast('Não deu para copiar. Selecione o texto e copie.');
    }
  });
  $('[data-cap-export]').addEventListener('click', () => {
    download(new Blob([capText(currentCap)], { type: 'text/plain;charset=utf-8' }), `${slug(capText(currentCap))}.txt`);
  });
  $('[data-cap-delete]').addEventListener('click', async () => {
    const ok = await ask({ title: 'Excluir esta captura?', text: 'O áudio e o texto saem do seu histórico. Não dá para desfazer.', ok: 'Excluir', danger: true });
    if (!ok) return;
    const c = currentCap;
    if (playing && playing.key === c.id) stopPlaying();
    await store.deleteItem('caps', c.id);
    caps = caps.filter((x) => x.id !== c.id);
    capPcm.delete(c.id);
    showCap(caps[0] && caps[0].id);
  });
  $('[data-to-speech]').addEventListener('click', () => {
    if (!currentCap) return;
    genText.value = capText(currentCap);
    grow();
    setTimeout(() => genText.focus(), 50);
  });

  // Busy line in the captures detail
  let busy = false;
  const busyEl = $('[data-cap-busy]');
  function setBusy(text) {
    busy = !!text;
    busyEl.hidden = !text;
    if (text) $('[data-cap-busy-text]').textContent = text;
    $$('[data-rec-btn], [data-upload-btn], [data-cap-refine]').forEach((b) => { b.disabled = busy; });
  }

  async function refineCap(c) {
    setBusy('Arrumando o texto com a IA...');
    try {
      c.refined = await E.refine(c.text);
      await store.updateItem('caps', c);
      capTab = 'refinada';
    } catch (e) {
      toast(errorText(e), 4000);
    } finally {
      setBusy(null);
    }
  }
  $('[data-cap-refine]').addEventListener('click', async () => {
    if (!currentCap || busy) return;
    await refineCap(currentCap);
    showCap(currentCap.id);
  });

  // Whisper in the browser cannot detect the language, so the person picks it.
  const capLangSel = $('[data-cap-lang-select]');
  capLangSel.value = user.prefs.capLang || 'pt';
  capLangSel.addEventListener('change', () => { user.prefs.capLang = capLangSel.value; saveUser(); });

  async function processAudio(blob, kind, name) {
    setBusy('Lendo o áudio...');
    try {
      const { samples: pcm, duration } = await E.decodeTo16k(blob);
      if (duration < 0.3) throw new Error('short');
      setBusy('Transcrevendo...');
      const lang = capLangSel.value;
      const { text, chunks } = await E.transcribe(pcm, lang);
      if (!text) throw new Error('silence');
      const c = await store.addCap(user.id, { kind, name: name || '', duration, text, chunks, refined: '', audio: blob });
      caps.unshift(c);
      capPcm.set(c.id, Promise.resolve(pcm));
      currentCap = c;
      capTab = 'bruta';
      setBusy(null);
      await showCap(c.id);
      if (prefs.refine) {
        await refineCap(c);
        showCap(c.id);
      }
    } catch (e) {
      setBusy(null);
      if (e.message === 'short') toast('O áudio ficou curto demais.');
      else if (e.message === 'silence') toast('Não deu para ouvir nenhuma fala nesse áudio.');
      else if (e.name === 'EncodingError') toast('Esse arquivo não é um áudio que o navegador consegue abrir.');
      else toast(errorText(e), 4000);
    }
  }

  // Upload
  const upload = $('[data-upload]');
  $('[data-upload-btn]').addEventListener('click', () => upload.click());
  upload.addEventListener('change', () => {
    const f = upload.files[0];
    upload.value = '';
    if (f) processAudio(f, 'file', f.name);
  });

  // Recording
  const recBox = $('[data-rec]');
  const recTime = $('[data-rec-time]');
  let recorder = null;
  let recTimer = null;
  $('[data-rec-btn]').addEventListener('click', async () => {
    if (recorder || busy) return;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast('Não deu para usar o microfone. Libere o acesso ao microfone no navegador.', 4200);
      return;
    }
    const parts = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      clearInterval(recTimer);
      recBox.classList.remove('is-on');
      const blob = new Blob(parts, { type: recorder.mimeType || 'audio/webm' });
      recorder = null;
      processAudio(blob, 'rec');
    };
    recorder.start();
    const t0 = Date.now();
    recTime.textContent = '0:00';
    recTimer = setInterval(() => { recTime.textContent = fmtDur((Date.now() - t0) / 1000); }, 500);
    recBox.classList.add('is-on');
  });
  $('[data-rec-stop]').addEventListener('click', () => { if (recorder) recorder.stop(); });

  // ------------------------------------------------------------ Settings
  function settingsTabs() {
    const btns = $$('[data-set]');
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      $$('[data-set-page]').forEach((p) => { p.hidden = p.getAttribute('data-set-page') !== b.getAttribute('data-set'); });
    }));
  }
  settingsTabs();

  const nameInput = $('[data-set-name]');
  nameInput.addEventListener('change', async () => {
    const v = nameInput.value.trim();
    if (!v) { nameInput.value = user.name; return; }
    user.name = v;
    await saveUser();
    renderMe();
    toast('Nome salvo');
  });
  $('[data-set-email-btn]').addEventListener('click', async () => {
    const r = await ask({
      title: 'Trocar email', fields: [{ label: 'Email novo', type: 'email', value: user.email, autocomplete: 'email' }],
      validate: async ([email]) => {
        if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Digite um email válido.');
        await store.changeEmail(user, email);
      },
    });
    if (r) { renderMe(); toast('Email trocado'); }
  });
  $('[data-set-pass-btn]').addEventListener('click', async () => {
    const hasPass = !!user.pass;
    const fields = [];
    if (hasPass) fields.push({ label: 'Senha atual', type: 'password', autocomplete: 'current-password' });
    fields.push({ label: 'Senha nova', type: 'password', minlength: 8, autocomplete: 'new-password' });
    const r = await ask({
      title: hasPass ? 'Trocar senha' : 'Criar senha', text: 'Use pelo menos 8 caracteres.', fields,
      validate: async (vals) => {
        const next = vals.at(-1);
        if (next.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        await store.setPassword(user, next, hasPass ? vals[0] : undefined);
      },
    });
    if (r) { renderMe(); toast(hasPass ? 'Senha trocada' : 'Senha criada'); }
  });
  $('[data-signout]').addEventListener('click', () => {
    store.signOut();
    location.replace('index.html');
  });
  $('[data-delete-account]').addEventListener('click', async () => {
    const r = await ask({
      title: 'Apagar sua conta?', text: `Isso apaga a conta ${user.email}, ${gens.length} ${gens.length === 1 ? 'fala' : 'falas'} e ${caps.length} ${caps.length === 1 ? 'captura' : 'capturas'} deste navegador. Não dá para desfazer. Para confirmar, digite APAGAR.`,
      fields: [{ label: 'Digite APAGAR', value: '' }], ok: 'Apagar tudo', danger: true,
      validate: ([v]) => { if (v.trim().toUpperCase() !== 'APAGAR') throw new Error('Digite APAGAR para confirmar.'); },
    });
    if (!r) return;
    await store.deleteAccount(user);
    location.replace('index.html');
  });

  const themeSel = $('[data-theme-select]');
  themeSel.value = isDark() ? 'dark' : 'light';
  themeSel.addEventListener('change', () => setTheme(themeSel.value === 'dark'));

  const voiceSel = $('[data-set-voice]');
  for (const [code, l] of Object.entries(E.LANGUAGES)) {
    const g = document.createElement('optgroup');
    g.label = l.label;
    E.VOICES.filter((v) => v.lang === code).forEach((v) => g.appendChild(new Option(`${v.name} (${v.gender.toLowerCase()})`, v.id)));
    voiceSel.appendChild(g);
  }
  voiceSel.value = prefs.voice;
  voiceSel.addEventListener('change', () => { selectVoice(E.voiceById(voiceSel.value)); toast('Voz padrão salva'); });

  const refineSw = $('[data-set-refine]');
  refineSw.checked = prefs.refine !== false;
  refineSw.addEventListener('change', () => { prefs.refine = refineSw.checked; saveUser(); });

  const preload = { voz: () => E.speak('Olá.', 'pf_dora'), texto: () => E.transcribe(new Float32Array(16000)), ajuste: () => E.refine('oi') };
  $$('[data-preload]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    b.textContent = 'Baixando...';
    try {
      await preload[b.getAttribute('data-preload')]();
      b.textContent = 'Pronto';
    } catch (e) {
      b.disabled = false;
      b.textContent = 'Tentar de novo';
      toast(errorText(e), 4000);
    }
  }));

  // ------------------------------------------------------------ start
  selectVoice(current, false);
  voiceSel.value = current.id;
  renderGens();
  renderRows();
  route();
  showCap(currentCap && currentCap.id);
}
