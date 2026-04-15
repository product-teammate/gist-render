// gist-render — main entry point
// Reads ?type= & ?gist= from URL, fetches JSON, dispatches to the right renderer.

import { renderQuiz } from './quiz.js';
import { renderFlashcard } from './flashcard.js';

const stage = document.getElementById('stage');
const titleEl = document.getElementById('title');
const submetaEl = document.getElementById('submeta');
const counterEl = document.getElementById('counter');
const progressBar = document.getElementById('progress-bar');

const VALID_TYPES = new Set(['quiz', 'flashcard']);

function renderError(heading, body) {
  titleEl.textContent = 'Error';
  submetaEl.textContent = '';
  counterEl.textContent = '';
  stage.innerHTML = '';
  const el = document.createElement('section');
  el.className = 'error-card';
  el.setAttribute('role', 'alert');
  const h2 = document.createElement('h2');
  h2.textContent = heading;
  el.appendChild(h2);
  if (typeof body === 'string') {
    const p = document.createElement('p');
    p.textContent = body;
    el.appendChild(p);
  } else if (body instanceof Node) {
    el.appendChild(body);
  }
  stage.appendChild(el);
}

function usageHelp() {
  const frag = document.createDocumentFragment();
  const p1 = document.createElement('p');
  p1.textContent = 'Expected URL:';
  const pre = document.createElement('pre');
  pre.style.whiteSpace = 'pre-wrap';
  pre.style.wordBreak = 'break-all';
  const code = document.createElement('code');
  code.textContent = 'viewer/?type=quiz|flashcard&gist=<raw-gist-url>';
  pre.appendChild(code);
  const p2 = document.createElement('p');
  p2.innerHTML = 'See <a href="../">the home page</a> to build a URL.';
  frag.appendChild(p1);
  frag.appendChild(pre);
  frag.appendChild(p2);
  return frag;
}

async function main() {
  const params = new URLSearchParams(window.location.search);
  const type = (params.get('type') || '').trim().toLowerCase();
  const gist = (params.get('gist') || '').trim();
  const titleOverride = (params.get('title') || '').trim();

  if (!type || !gist) {
    renderError('Missing parameters', usageHelp());
    return;
  }
  if (!VALID_TYPES.has(type)) {
    renderError('Unknown type', `type="${type}" is not supported. Use "quiz" or "flashcard".`);
    return;
  }

  // Resolve gist URL. Allow relative paths (for bundled examples) and absolute URLs.
  let fetchUrl;
  try {
    fetchUrl = new URL(gist, window.location.href).toString();
  } catch (err) {
    renderError('Invalid gist URL', String(err && err.message || err));
    return;
  }

  titleEl.textContent = 'Loading…';
  submetaEl.textContent = fetchUrl;

  let data;
  try {
    const res = await fetch(fetchUrl, { cache: 'no-store' });
    if (!res.ok) {
      renderError('Failed to fetch gist', `HTTP ${res.status} from ${fetchUrl}`);
      return;
    }
    const text = await res.text();
    try {
      data = JSON.parse(text);
    } catch (err) {
      renderError('Invalid JSON', String(err && err.message || err));
      return;
    }
  } catch (err) {
    renderError('Network error', String(err && err.message || err));
    return;
  }

  const effectiveTitle = titleOverride || data.title || (type === 'quiz' ? 'Quiz' : 'Flashcards');
  titleEl.textContent = effectiveTitle;
  document.title = `${effectiveTitle} — gist-render`;

  const submetaBits = [];
  if (data.author) submetaBits.push(`by ${data.author}`);
  if (data.created_at) submetaBits.push(data.created_at);
  submetaEl.textContent = submetaBits.join(' · ');

  const gistKey = hash(fetchUrl);

  const ctx = {
    stage,
    data,
    type,
    gistKey,
    title: effectiveTitle,
    setProgress(fraction) {
      const pct = Math.max(0, Math.min(1, fraction)) * 100;
      progressBar.style.width = pct.toFixed(1) + '%';
    },
    setCounter(text) {
      counterEl.textContent = text;
    },
  };

  try {
    if (type === 'quiz') {
      await renderQuiz(ctx);
    } else {
      await renderFlashcard(ctx);
    }
  } catch (err) {
    console.error(err);
    renderError('Render error', String(err && err.message || err));
  }
}

// Small stable hash for storage keys.
function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

main();
