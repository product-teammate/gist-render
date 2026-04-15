// gist-render — raw HTML viewer
// Reads ?gist=<raw-gist-url> from URL, fetches HTML, renders in sandboxed iframe.
// Purpose: let AI-generated artifacts (slides, demos, visualizations) render
// from a Gist without needing a JSON schema.

const titleEl = document.getElementById('title');
const submetaEl = document.getElementById('submeta');
const frame = document.getElementById('html-frame');
const rawLink = document.getElementById('raw-link');
const fullscreenBtn = document.getElementById('fullscreen-btn');

function renderError(heading, body) {
  titleEl.textContent = 'Error';
  submetaEl.textContent = '';
  frame.removeAttribute('src');
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><body style="font-family:system-ui;padding:2rem;">
    <h2>${escapeHtml(heading)}</h2><p>${escapeHtml(body)}</p>
    <p><a href="../">Back to home</a></p></body>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

async function main() {
  const params = new URLSearchParams(window.location.search);
  const gist = (params.get('gist') || '').trim();
  const titleOverride = (params.get('title') || '').trim();

  if (!gist) {
    renderError('Missing parameter', 'Expected URL: htmlviewer/?gist=<raw-gist-url>&title=<optional>');
    return;
  }

  let fetchUrl;
  try {
    fetchUrl = new URL(gist, window.location.href).toString();
  } catch (err) {
    renderError('Invalid gist URL', String((err && err.message) || err));
    return;
  }

  rawLink.href = fetchUrl;
  titleEl.textContent = titleOverride || 'Loading…';
  submetaEl.textContent = fetchUrl;

  let html;
  try {
    const res = await fetch(fetchUrl, { cache: 'no-store' });
    if (!res.ok) {
      renderError('Failed to fetch gist', `HTTP ${res.status} from ${fetchUrl}`);
      return;
    }
    html = await res.text();
  } catch (err) {
    renderError('Network error', String((err && err.message) || err));
    return;
  }

  const effectiveTitle = titleOverride || extractTitle(html) || 'HTML viewer';
  titleEl.textContent = effectiveTitle;
  document.title = `${effectiveTitle} — gist-render`;

  // Use srcdoc so relative URLs resolve against "about:srcdoc" (no same-origin
  // leak to the parent). Sandbox is set on the iframe element in HTML.
  frame.srcdoc = html;
}

function extractTitle(html) {
  const m = /<title>([^<]*)<\/title>/i.exec(html);
  return m ? m[1].trim() : '';
}

fullscreenBtn.addEventListener('click', () => {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    frame.requestFullscreen?.();
  }
});

main();
