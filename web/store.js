/*
 * Tunebox Web storage. Until there is a server, accounts and everything they
 * create live in this browser (IndexedDB). Passwords are never stored: only a
 * PBKDF2 hash with a random salt.
 */

const DB_NAME = 'tunebox-web';
const SESSION_KEY = 'tunebox-web-session';

let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        d.createObjectStore('users', { keyPath: 'id' }).createIndex('email', 'email', { unique: true });
        d.createObjectStore('gens', { keyPath: 'id' }).createIndex('user', 'user');
        d.createObjectStore('caps', { keyPath: 'id' }).createIndex('user', 'user');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

function wrap(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function store(name, mode = 'readonly') {
  return (await db()).transaction(name, mode).objectStore(name);
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const normEmail = (e) => e.trim().toLowerCase();

// ---------------------------------------------------------------- passwords
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function hashPassword(password, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, key, 256);
  return { salt: b64(salt), hash: b64(bits) };
}

// ---------------------------------------------------------------- accounts
export class AuthError extends Error {}

async function userByEmail(email) {
  return wrap((await store('users')).index('email').get(normEmail(email)));
}

export async function signUp({ name, email, password }) {
  if (await userByEmail(email)) throw new AuthError('Já existe uma conta com esse email neste navegador. Entre com ela.');
  const pass = await hashPassword(password);
  const user = {
    id: uid(), name: name.trim(), email: normEmail(email), pass, google: false, createdAt: Date.now(),
    prefs: { voice: 'pf_dora', speed: 1, refine: true, favorites: [] },
  };
  await wrap((await store('users', 'readwrite')).add(user));
  setSession(user.id);
  return user;
}

export async function signIn({ email, password }) {
  const user = await userByEmail(email);
  if (!user) throw new AuthError('Não achamos uma conta com esse email neste navegador.');
  if (!user.pass) throw new AuthError('Essa conta entra com o Google. Use o botão do Google.');
  const { hash } = await hashPassword(password, user.pass.salt);
  if (hash !== user.pass.hash) throw new AuthError('Senha errada. Confira e tente de novo.');
  setSession(user.id);
  return user;
}

/** Google sign-in: `profile` comes from the Google ID token. */
export async function signInGoogle(profile) {
  let user = await userByEmail(profile.email);
  if (!user) {
    user = {
      id: uid(), name: profile.name || profile.email.split('@')[0], email: normEmail(profile.email), pass: null,
      google: true, createdAt: Date.now(), prefs: { voice: 'pf_dora', speed: 1, refine: true, favorites: [] },
    };
    await wrap((await store('users', 'readwrite')).add(user));
  } else if (!user.google) {
    user.google = true;
    await saveUser(user);
  }
  setSession(user.id);
  return user;
}

export async function currentUser() {
  const id = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
  if (!id) return null;
  return (await wrap((await store('users')).get(id))) || null;
}
let remember = true;
export function setRemember(value) { remember = value; }
function setSession(id) {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, id);
}
export function signOut() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export async function saveUser(user) {
  await wrap((await store('users', 'readwrite')).put(user));
  return user;
}

export async function changeEmail(user, email) {
  const other = await userByEmail(email);
  if (other && other.id !== user.id) throw new AuthError('Esse email já é de outra conta neste navegador.');
  user.email = normEmail(email);
  return saveUser(user);
}

export async function setPassword(user, password, current) {
  if (user.pass && current !== undefined) {
    const { hash } = await hashPassword(current, user.pass.salt);
    if (hash !== user.pass.hash) throw new AuthError('A senha atual está errada.');
  }
  user.pass = await hashPassword(password);
  return saveUser(user);
}

export async function deleteAccount(user) {
  for (const name of ['gens', 'caps']) {
    const items = await list(name, user.id);
    const s = await store(name, 'readwrite');
    await Promise.all(items.map((i) => wrap(s.delete(i.id))));
  }
  await wrap((await store('users', 'readwrite')).delete(user.id));
  signOut();
}

// ---------------------------------------------------------------- speech and captures
async function list(name, userId) {
  const items = await wrap((await store(name)).index('user').getAll(userId));
  return items.sort((a, b) => b.createdAt - a.createdAt);
}
export const listGens = (userId) => list('gens', userId);
export const listCaps = (userId) => list('caps', userId);

export async function addGen(userId, gen) {
  const item = { id: uid(), user: userId, createdAt: Date.now(), fav: false, ...gen };
  await wrap((await store('gens', 'readwrite')).add(item));
  return item;
}
export async function addCap(userId, cap) {
  const item = { id: uid(), user: userId, createdAt: Date.now(), ...cap };
  await wrap((await store('caps', 'readwrite')).add(item));
  return item;
}
export async function updateItem(name, item) {
  await wrap((await store(name, 'readwrite')).put(item));
  return item;
}
export async function deleteItem(name, id) {
  await wrap((await store(name, 'readwrite')).delete(id));
}
