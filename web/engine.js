/*
 * Tunebox Web AI engine: everything runs in the visitor's browser.
 *
 * Credits and licenses (kept here, not in the interface):
 * - Kokoro-82M, text to speech, by hexgrad. Apache-2.0.
 *   https://huggingface.co/hexgrad/Kokoro-82M (ONNX: onnx-community/Kokoro-82M-v1.0-ONNX)
 * - English text normalization and phoneme fixes are adapted from kokoro.js
 *   (hexgrad/kokoro, Apache-2.0). Non-English phoneme mapping follows misaki's
 *   EspeakG2P (hexgrad/misaki, Apache-2.0).
 * - eSpeak NG, text to phonemes, GPL-3.0, loaded at runtime from the
 *   espeak-ng npm package (https://github.com/espeak-ng/espeak-ng).
 * - Whisper base, speech to text, by OpenAI. MIT. (onnx-community/whisper-base)
 * - Qwen3-0.6B, text clean-up, by the Qwen team (Alibaba). Apache-2.0.
 *   (onnx-community/Qwen3-0.6B-ONNX-OPT)
 * - Transformers.js and ONNX Runtime Web by Hugging Face and Microsoft. Apache-2.0 / MIT.
 */

const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const ESPEAK_URL = 'https://cdn.jsdelivr.net/npm/espeak-ng@1.0.2/dist/espeak-ng.js';
const KOKORO_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const WHISPER_ID = 'onnx-community/whisper-base';
const QWEN_ID = 'onnx-community/Qwen3-0.6B-ONNX-OPT';

export const SAMPLE_RATE = 24000;

// ---------------------------------------------------------------- voices
// Kokoro v1.0 voices whose language can be phonemized in the browser.
// Japanese and Mandarin need misaki's own tools, which have no browser build.
export const LANGUAGES = {
  'en-us': { label: 'Inglês (EUA)', short: 'EN', espeak: 'en-us', sample: 'Hello! This is how my voice sounds in Tunebox Web.' },
  'en-gb': { label: 'Inglês (Reino Unido)', short: 'EN', espeak: 'en', sample: 'Hello! This is how my voice sounds in Tunebox Web.' },
  pt: { label: 'Português', short: 'PT', espeak: 'pt-br', sample: 'Olá! Esta é a minha voz no Tunebox Web.' },
  es: { label: 'Espanhol', short: 'ES', espeak: 'es', sample: '¡Hola! Así suena mi voz en Tunebox Web.' },
  fr: { label: 'Francês', short: 'FR', espeak: 'fr-fr', sample: 'Bonjour ! Voici ma voix dans Tunebox Web.' },
  it: { label: 'Italiano', short: 'IT', espeak: 'it', sample: 'Ciao! Questa è la mia voce su Tunebox Web.' },
  hi: { label: 'Hindi', short: 'HI', espeak: 'hi', sample: 'नमस्ते! ट्यूनबॉक्स वेब में मेरी आवाज़ ऐसी है।' },
};

const V = (id, name, lang) => ({ id, name, lang, gender: id[1] === 'f' ? 'Feminina' : 'Masculina' });
export const VOICES = [
  V('pf_dora', 'Dora', 'pt'), V('pm_alex', 'Alex', 'pt'), V('pm_santa', 'Santa', 'pt'),
  V('af_heart', 'Heart', 'en-us'), V('af_bella', 'Bella', 'en-us'), V('af_nicole', 'Nicole', 'en-us'),
  V('af_sarah', 'Sarah', 'en-us'), V('af_sky', 'Sky', 'en-us'), V('af_nova', 'Nova', 'en-us'),
  V('af_alloy', 'Alloy', 'en-us'), V('af_aoede', 'Aoede', 'en-us'), V('af_jessica', 'Jessica', 'en-us'),
  V('af_kore', 'Kore', 'en-us'), V('af_river', 'River', 'en-us'),
  V('am_adam', 'Adam', 'en-us'), V('am_michael', 'Michael', 'en-us'), V('am_fenrir', 'Fenrir', 'en-us'),
  V('am_puck', 'Puck', 'en-us'), V('am_echo', 'Echo', 'en-us'), V('am_eric', 'Eric', 'en-us'),
  V('am_liam', 'Liam', 'en-us'), V('am_onyx', 'Onyx', 'en-us'), V('am_santa', 'Santa', 'en-us'),
  V('bf_emma', 'Emma', 'en-gb'), V('bf_isabella', 'Isabella', 'en-gb'), V('bf_alice', 'Alice', 'en-gb'),
  V('bf_lily', 'Lily', 'en-gb'), V('bm_george', 'George', 'en-gb'), V('bm_lewis', 'Lewis', 'en-gb'),
  V('bm_daniel', 'Daniel', 'en-gb'), V('bm_fable', 'Fable', 'en-gb'),
  V('ef_dora', 'Dora', 'es'), V('em_alex', 'Alex', 'es'), V('em_santa', 'Santa', 'es'),
  V('ff_siwis', 'Siwis', 'fr'),
  V('if_sara', 'Sara', 'it'), V('im_nicola', 'Nicola', 'it'),
  V('hf_alpha', 'Alpha', 'hi'), V('hf_beta', 'Beta', 'hi'), V('hm_omega', 'Omega', 'hi'), V('hm_psi', 'Psi', 'hi'),
];
export const voiceById = (id) => VOICES.find((v) => v.id === id) || VOICES[0];

// ---------------------------------------------------------------- loading
let transformers = null;
async function lib() {
  if (!transformers) {
    transformers = import(TRANSFORMERS_URL).then((H) => {
      H.env.allowLocalModels = false;
      return H;
    });
  }
  return transformers;
}

let gpuCheck = null;
function gpuInfo() {
  if (!gpuCheck) {
    gpuCheck = (async () => {
      try {
        const adapter = navigator.gpu && (await navigator.gpu.requestAdapter());
        return { gpu: !!adapter, f16: !!adapter && adapter.features.has('shader-f16') };
      } catch {
        return { gpu: false, f16: false };
      }
    })();
  }
  return gpuCheck;
}
export async function hasWebGPU() {
  return (await gpuInfo()).gpu;
}

// Download progress shared by every model, so the page can show one bar.
const listeners = new Set();
export function onProgress(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function progressFor(task) {
  const files = new Map();
  return (p) => {
    if (p.status === 'progress' && p.total) files.set(p.file, [p.loaded, p.total]);
    if (p.status === 'done' && files.has(p.file)) files.set(p.file, [files.get(p.file)[1], files.get(p.file)[1]]);
    let loaded = 0;
    let total = 0;
    for (const [l, t] of files.values()) {
      loaded += l;
      total += t;
    }
    const pct = total ? Math.round((loaded / total) * 100) : 0;
    for (const fn of listeners) fn({ task, pct, done: p.status === 'ready' });
  };
}
function emitReady(task) {
  for (const fn of listeners) fn({ task, pct: 100, done: true });
}

// ---------------------------------------------------------------- eSpeak
let espeakModule = null;
async function espeak(lines, language, tie) {
  if (!espeakModule) espeakModule = import(ESPEAK_URL).then((m) => m.default);
  const ESpeakNg = await espeakModule;
  const args = ['--phonout', 'out', '-q', '--ipa', '-l', '1000', '-v', language];
  if (tie) args.splice(3, 0, '--tie=^');
  // "-l 1000": every input line is its own clause, so each line maps to one output line.
  const es = await ESpeakNg({
    arguments: [...args, '-f', 'in'],
    preRun: [(mod) => mod.FS.writeFile('in', `${lines.join('\n')}\n`)],
  });
  return es.FS.readFile('out', { encoding: 'utf8' }).split('\n').map((s) => s.trim()).filter(Boolean);
}

// ---------------------------------------------------------------- text to phonemes
const PUNCT = ';:,.!?¡¿—…"«»“”(){}[]';
const PUNCT_RE = new RegExp(`(\\s*[${PUNCT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}]+\\s*)+`, 'g');

function splitPunct(text) {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(PUNCT_RE)) {
    if (last < m.index) parts.push({ punct: false, text: text.slice(last, m.index) });
    if (m[0].length) parts.push({ punct: true, text: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ punct: false, text: text.slice(last) });
  return parts;
}

// English normalization from kokoro.js (numbers, money, titles).
function enTime(t) {
  if (t.includes('.')) return t;
  if (t.includes(':')) {
    const [h, m] = t.split(':').map(Number);
    return m === 0 ? `${h} o'clock` : m < 10 ? `${h} oh ${m}` : `${h} ${m}`;
  }
  const y = parseInt(t.slice(0, 4), 10);
  if (y < 1100 || y % 1000 < 10) return t;
  const a = t.slice(0, 2);
  const b = parseInt(t.slice(2, 4), 10);
  const s = t.endsWith('s') ? 's' : '';
  if (y % 1000 >= 100 && y % 1000 <= 999) {
    if (b === 0) return `${a} hundred${s}`;
    if (b < 10) return `${a} oh ${b}${s}`;
  }
  return `${a} ${b}${s}`;
}
function enMoney(t) {
  const unit = t[0] === '$' ? 'dollar' : 'pound';
  if (Number.isNaN(Number(t.slice(1)))) return `${t.slice(1)} ${unit}s`;
  if (!t.includes('.')) return `${t.slice(1)} ${unit}${t.slice(1) === '1' ? '' : 's'}`;
  const [w, f] = t.slice(1).split('.');
  const c = parseInt(f.padEnd(2, '0'), 10);
  const cents = t[0] === '$' ? (c === 1 ? 'cent' : 'cents') : c === 1 ? 'penny' : 'pence';
  return `${w} ${unit}${w === '1' ? '' : 's'} and ${c} ${cents}`;
}
function enPoint(t) {
  const [a, b] = t.split('.');
  return `${a} point ${b.split('').join(' ')}`;
}
function normalizeEnglish(text) {
  return text
    .replace(/[‘’]/g, "'").replace(/«/g, '“').replace(/»/g, '”').replace(/[“”]/g, '"')
    .replace(/\(/g, '«').replace(/\)/g, '»')
    .replace(/[^\S \n]/g, ' ').replace(/  +/, ' ').replace(/(?<=\n) +(?=\n)/g, '')
    .replace(/\bD[Rr]\.(?= [A-Z])/g, 'Doctor')
    .replace(/\b(?:Mr\.|MR\.(?= [A-Z]))/g, 'Mister')
    .replace(/\b(?:Ms\.|MS\.(?= [A-Z]))/g, 'Miss')
    .replace(/\b(?:Mrs\.|MRS\.(?= [A-Z]))/g, 'Mrs')
    .replace(/\betc\.(?! [A-Z])/gi, 'etc')
    .replace(/\b(y)eah?\b/gi, "$1e'a")
    .replace(/\d*\.\d+|\b\d{4}s?\b|(?<!:)\b(?:[1-9]|1[0-2]):[0-5]\d\b(?!:)/g, enTime)
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/[$£]\d+(?:\.\d+)?(?: hundred| thousand| (?:[bm]|tr)illion)*\b|[$£]\d+\.\d\d?\b/gi, enMoney)
    .replace(/\d*\.\d+/g, enPoint)
    .replace(/(?<=\d)-(?=\d)/g, ' to ')
    .replace(/(?<=\d)S/g, ' S')
    .replace(/(?<=[BCDFGHJ-NP-TV-Z])'?s\b/g, "'S")
    .replace(/(?<=X')S\b/g, 's')
    .replace(/(?:[A-Za-z]\.){2,} [a-z]/g, (m) => m.replace(/\./g, '-'))
    .replace(/(?<=[A-Z])\.(?=[A-Z])/gi, '-')
    .trim();
}
function fixEnglish(ps, american) {
  let s = ps
    .replace(/kəkˈoːɹoʊ/g, 'kˈoʊkəɹoʊ').replace(/kəkˈɔːɹəʊ/g, 'kˈəʊkəɹəʊ')
    .replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l')
    .replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, ' ')
    .replace(/ z(?=[;:,.!?¡¿—…"«»“” ]|$)/g, 'z');
  if (american) s = s.replace(/(?<=nˈaɪn)ti(?!ː)/g, 'di');
  return s.trim();
}
// misaki EspeakG2P (v1.0 voices).
const E2M = [
  ['a^ɪ', 'I'], ['a^ʊ', 'W'], ['d^z', 'ʣ'], ['d^ʒ', 'ʤ'], ['e^ɪ', 'A'], ['o^ʊ', 'O'],
  ['ə^ʊ', 'Q'], ['s^s', 'S'], ['t^s', 'ʦ'], ['t^ʃ', 'ʧ'], ['ɔ^ɪ', 'Y'],
];
function fixOther(ps) {
  let s = ps;
  for (const [a, b] of E2M) s = s.split(a).join(b);
  return s.replace(/\^/g, '').replace(/-/g, '');
}

async function phonemize(text, lang) {
  const english = lang === 'en-us' || lang === 'en-gb';
  let src = english ? normalizeEnglish(text) : text.replace(/\(/g, '«').replace(/\)/g, '»');
  src = src.replace(/\s+/g, ' ');
  const parts = splitPunct(src);
  const words = parts.filter((p) => !p.punct && p.text.trim());
  if (!words.length) return '';
  let lines = await espeak(words.map((p) => p.text.trim()), LANGUAGES[lang].espeak, !english);
  if (lines.length !== words.length) {
    // eSpeak split a line further: run line by line so punctuation stays aligned.
    lines = [];
    for (const w of words) lines.push((await espeak([w.text.trim()], LANGUAGES[lang].espeak, !english)).join(' '));
  }
  let i = 0;
  let out = parts
    .map((p) => {
      if (p.punct) return p.text;
      if (!p.text.trim()) return p.text;
      const ps = lines[i++] || '';
      const lead = p.text.match(/^\s*/)[0];
      const trail = p.text.match(/\s*$/)[0];
      return lead + ps + trail;
    })
    .join('');
  out = english ? fixEnglish(out, lang === 'en-us') : fixOther(out);
  return out.replace(/«/g, '(').replace(/»/g, ')').trim();
}

// Split long text into pieces Kokoro can take (at most 510 tokens each).
function chunkText(text) {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?…。]+[.!?…。]*\s*/g) || [text];
  const chunks = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + s).length > 240 && cur) {
      chunks.push(cur.trim());
      cur = '';
    }
    if (s.length > 240) {
      for (const part of s.match(/[^,;:]+[,;:]*\s*/g) || [s]) {
        if ((cur + part).length > 240 && cur) {
          chunks.push(cur.trim());
          cur = '';
        }
        cur += part;
      }
    } else cur += s;
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

// ---------------------------------------------------------------- Kokoro
let kokoro = null;
const voiceData = new Map();
async function loadKokoro() {
  if (!kokoro) {
    kokoro = (async () => {
      const H = await lib();
      const gpu = await hasWebGPU();
      const progress_callback = progressFor('voz');
      const [model, tokenizer] = await Promise.all([
        H.StyleTextToSpeech2Model.from_pretrained(KOKORO_ID, { dtype: gpu ? 'fp32' : 'q8', device: gpu ? 'webgpu' : 'wasm', progress_callback }),
        H.AutoTokenizer.from_pretrained(KOKORO_ID),
      ]);
      emitReady('voz');
      return { H, model, tokenizer };
    })();
    kokoro.catch(() => { kokoro = null; });
  }
  return kokoro;
}
async function loadVoice(id) {
  if (!voiceData.has(id)) {
    const p = fetch(`https://huggingface.co/${KOKORO_ID}/resolve/main/voices/${id}.bin`)
      .then((r) => {
        if (!r.ok) throw new Error(`voice ${id}: HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((b) => new Float32Array(b));
    voiceData.set(id, p);
    p.catch(() => voiceData.delete(id));
  }
  return voiceData.get(id);
}

/** Text to speech. Returns 24 kHz mono samples. */
export async function speak(text, voiceId, speed = 1) {
  const voice = voiceById(voiceId);
  const [{ H, model, tokenizer }, style] = await Promise.all([loadKokoro(), loadVoice(voice.id)]);
  const pieces = [];
  const gap = new Float32Array(Math.round(SAMPLE_RATE * 0.12));
  for (const chunk of chunkText(text)) {
    const ps = await phonemize(chunk, voice.lang);
    if (!ps) continue;
    const { input_ids } = tokenizer(ps, { truncation: true });
    const n = input_ids.dims.at(-1);
    const off = 256 * Math.min(Math.max(n - 2, 0), 509);
    const { waveform } = await model({
      input_ids,
      style: new H.Tensor('float32', style.slice(off, off + 256), [1, 256]),
      speed: new H.Tensor('float32', [speed], [1]),
    });
    if (pieces.length) pieces.push(gap);
    pieces.push(waveform.data);
  }
  const total = pieces.reduce((s, p) => s + p.length, 0);
  const out = new Float32Array(total);
  let o = 0;
  for (const p of pieces) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

// ---------------------------------------------------------------- Whisper
let whisper = null;
async function loadWhisper() {
  if (!whisper) {
    whisper = (async () => {
      const H = await lib();
      const gpu = await hasWebGPU();
      const asr = await H.pipeline('automatic-speech-recognition', WHISPER_ID, {
        device: gpu ? 'webgpu' : 'wasm',
        dtype: gpu ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
        progress_callback: progressFor('texto'),
      });
      emitReady('texto');
      return asr;
    })();
    whisper.catch(() => { whisper = null; });
  }
  return whisper;
}

const WHISPER_LANG = { pt: 'portuguese', en: 'english', es: 'spanish', fr: 'french', it: 'italian', hi: 'hindi' };

/** Speech to text. `samples` are 16 kHz mono. */
export async function transcribe(samples, lang) {
  const asr = await loadWhisper();
  const opts = { task: 'transcribe', return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 };
  if (lang && WHISPER_LANG[lang]) opts.language = WHISPER_LANG[lang];
  const out = await asr(samples, opts);
  const chunks = (out.chunks || []).map((c) => ({ start: c.timestamp[0] || 0, text: c.text.trim() })).filter((c) => c.text);
  return { text: out.text.trim(), chunks: chunks.length ? chunks : [{ start: 0, text: out.text.trim() }] };
}

// ---------------------------------------------------------------- Qwen3
let qwen = null;
async function loadQwen() {
  if (!qwen) {
    qwen = (async () => {
      const H = await lib();
      const { gpu, f16 } = await gpuInfo();
      const progress_callback = progressFor('ajuste');
      // GPUs without shader-f16 cannot run q4f16 (it returns only "!"), and
      // q4 garbles Portuguese, so they get the 8-bit model.
      const dtype = gpu && f16 ? 'q4f16' : 'q8';
      const [tokenizer, model] = await Promise.all([
        H.AutoTokenizer.from_pretrained(QWEN_ID),
        H.AutoModelForCausalLM.from_pretrained(QWEN_ID, { dtype, device: gpu ? 'webgpu' : 'wasm', progress_callback }),
      ]);
      emitReady('ajuste');
      return { tokenizer, model };
    })();
    qwen.catch(() => { qwen = null; });
  }
  return qwen;
}

const REFINE_PROMPT =
  'Corrija a pontuação e as letras maiúsculas do texto do usuário. Responda apenas com o texto corrigido, no mesmo idioma, sem mudar as palavras.';
// One worked example keeps the 0.6B model from answering the text instead of fixing it.
const REFINE_EXAMPLE = [
  { role: 'user', content: 'oi tudo bem amanhã eu chego cedo' },
  { role: 'assistant', content: 'Oi, tudo bem? Amanhã eu chego cedo.' },
];

/** Tidies a transcript with Qwen3 0.6B. */
export async function refine(text) {
  const { tokenizer, model } = await loadQwen();
  const messages = [
    { role: 'system', content: REFINE_PROMPT },
    ...REFINE_EXAMPLE,
    { role: 'user', content: text },
  ];
  const inputs = tokenizer.apply_chat_template(messages, { add_generation_prompt: true, return_dict: true, enable_thinking: false });
  const max = Math.min(1024, Math.round(text.length / 2) + 64);
  const out = await model.generate({ ...inputs, max_new_tokens: max, do_sample: false });
  const result = tokenizer
    .batch_decode(out.slice(null, [inputs.input_ids.dims.at(-1), null]), { skip_special_tokens: true })[0]
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .trim();
  return result || text;
}

// ---------------------------------------------------------------- audio helpers
/** 16-bit PCM WAV file from mono samples. */
export function toWav(samples, rate = SAMPLE_RATE) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Decodes any audio file or recording to 16 kHz mono for Whisper. */
export async function decodeTo16k(blob) {
  const data = await blob.arrayBuffer();
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    const decoded = await ctx.decodeAudioData(data);
    const length = Math.ceil(decoded.duration * 16000);
    const off = new OfflineAudioContext(1, length, 16000);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const rendered = await off.startRendering();
    return { samples: rendered.getChannelData(0), duration: decoded.duration };
  } finally {
    ctx.close();
  }
}

/** Peaks for drawing a waveform. */
export function peaks(samples, count) {
  const out = [];
  const step = Math.max(1, Math.floor(samples.length / count));
  for (let i = 0; i < count; i++) {
    let max = 0;
    for (let j = i * step; j < Math.min(samples.length, (i + 1) * step); j++) max = Math.max(max, Math.abs(samples[j]));
    out.push(max);
  }
  const top = Math.max(...out, 0.0001);
  return out.map((p) => p / top);
}
