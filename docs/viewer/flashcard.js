// Flashcard renderer: flip cards + Leitner SRS in localStorage.

const DAY_MS = 24 * 60 * 60 * 1000;
const BOX_INTERVALS_DAYS = { 1: 1, 2: 3, 3: 7, 4: 30 };

export async function renderFlashcard(ctx) {
  const { stage, data, gistKey, setProgress, setCounter } = ctx;

  const cards = Array.isArray(data.cards) ? data.cards.filter(Boolean) : [];
  if (cards.length === 0) {
    stage.innerHTML = '';
    const empty = document.createElement('div');
    empty.className = 'empty-card';
    empty.textContent = 'No cards in this deck.';
    stage.appendChild(empty);
    return;
  }

  const storageKey = `srs:${gistKey}`;
  let srs = loadSrs(storageKey);
  srs = ensureSrsShape(srs, cards);

  const now = Date.now();
  const dueIdx = cards
    .map((_, i) => i)
    .filter(i => (srs.cards[i].nextReview || 0) <= now);

  if (dueIdx.length === 0) {
    renderNothingDue(stage, srs, cards, storageKey);
    return;
  }

  let queue = dueIdx.slice();
  let pos = 0;
  let flipped = false;
  let keyHandler = null;

  function renderCard() {
    if (pos >= queue.length) {
      renderSessionDone(stage, queue.length, () => {
        // "Show again" — reset progress
        localStorage.removeItem(storageKey);
        window.location.reload();
      });
      setCounter(`Session complete · ${queue.length} reviewed`);
      setProgress(1);
      return;
    }
    const idx = queue[pos];
    const card = cards[idx];
    const cardSrs = srs.cards[idx];
    flipped = false;

    setProgress(pos / queue.length);
    setCounter(`Card ${pos + 1} / ${queue.length}  ·  box ${cardSrs.box}`);

    stage.innerHTML = '';

    const fc = document.createElement('div');
    fc.className = 'flashcard';
    fc.setAttribute('role', 'button');
    fc.setAttribute('tabindex', '0');
    fc.setAttribute('aria-label', 'Flashcard — tap or press space to flip');

    const inner = document.createElement('div');
    inner.className = 'flashcard-inner';

    const front = document.createElement('div');
    front.className = 'flashcard-face front';
    const frontTerm = document.createElement('p');
    frontTerm.className = 'term';
    frontTerm.textContent = card.front || '(no front)';
    front.appendChild(frontTerm);
    const fhint = document.createElement('p');
    fhint.className = 'hint';
    fhint.textContent = 'Tap / Space to flip';
    front.appendChild(fhint);

    const back = document.createElement('div');
    back.className = 'flashcard-face back';
    const backDef = document.createElement('p');
    backDef.className = 'definition';
    backDef.textContent = card.back || '(no back)';
    back.appendChild(backDef);
    if (card.example) {
      const ex = document.createElement('p');
      ex.className = 'example';
      ex.textContent = card.example;
      back.appendChild(ex);
    }
    if (Array.isArray(card.tags) && card.tags.length) {
      const tags = document.createElement('div');
      tags.className = 'tags';
      card.tags.forEach(t => {
        const tg = document.createElement('span');
        tg.className = 'tag';
        tg.textContent = t;
        tags.appendChild(tg);
      });
      back.appendChild(tags);
    }

    inner.appendChild(front);
    inner.appendChild(back);
    fc.appendChild(inner);

    function flip() {
      if (flipped) return;
      flipped = true;
      fc.classList.add('flipped');
      renderSrsControls();
    }

    fc.addEventListener('click', flip);
    fc.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        flip();
      }
    });

    stage.appendChild(fc);

    function renderSrsControls() {
      const wrap = document.createElement('div');
      wrap.className = 'srs-controls';
      const defs = [
        { label: 'Hard', cls: 'hard', grade: 'hard' },
        { label: 'Good', cls: 'good', grade: 'good' },
        { label: 'Easy', cls: 'easy', grade: 'easy' },
      ];
      defs.forEach(d => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + d.cls;
        b.textContent = d.label;
        b.addEventListener('click', () => gradeAndNext(d.grade));
        wrap.appendChild(b);
      });
      stage.appendChild(wrap);

      const hint = document.createElement('p');
      hint.className = 'kbd-hint';
      hint.innerHTML = '<kbd>1</kbd> Hard · <kbd>2</kbd> Good · <kbd>3</kbd> Easy';
      stage.appendChild(hint);
    }

    keyHandler = (e) => {
      if (!flipped) {
        if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          flip();
        }
        return;
      }
      if (e.key === '1') { e.preventDefault(); gradeAndNext('hard'); }
      else if (e.key === '2') { e.preventDefault(); gradeAndNext('good'); }
      else if (e.key === '3') { e.preventDefault(); gradeAndNext('easy'); }
    };

    setTimeout(() => fc.focus(), 0);
  }

  function gradeAndNext(grade) {
    const idx = queue[pos];
    const cardSrs = srs.cards[idx];
    applyGrade(cardSrs, grade);
    saveSrs(storageKey, srs);
    pos += 1;
    renderCard();
  }

  document.addEventListener('keydown', (e) => {
    if (keyHandler) keyHandler(e);
  });

  renderCard();
}

function renderNothingDue(stage, srs, cards, storageKey) {
  stage.innerHTML = '';
  const card = document.createElement('section');
  card.className = 'item-card';
  const h = document.createElement('h2');
  h.textContent = 'Nothing due right now';
  card.appendChild(h);
  const p = document.createElement('p');
  const nextTs = cards.reduce((min, _, i) => {
    const t = srs.cards[i].nextReview || 0;
    return t && (min === 0 || t < min) ? t : min;
  }, 0);
  if (nextTs) {
    const when = new Date(nextTs);
    p.textContent = `Next card due: ${when.toLocaleString()}.`;
  } else {
    p.textContent = 'All cards reviewed.';
  }
  card.appendChild(p);
  const controls = document.createElement('div');
  controls.className = 'controls';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn primary';
  btn.textContent = 'Show again (reset)';
  btn.addEventListener('click', () => {
    localStorage.removeItem(storageKey);
    window.location.reload();
  });
  controls.appendChild(btn);
  card.appendChild(controls);
  stage.appendChild(card);
}

function renderSessionDone(stage, reviewedCount, onReset) {
  stage.innerHTML = '';
  const card = document.createElement('section');
  card.className = 'item-card summary';
  const h = document.createElement('h2');
  h.textContent = 'Session complete';
  card.appendChild(h);
  const p = document.createElement('p');
  p.textContent = `Reviewed ${reviewedCount} card${reviewedCount === 1 ? '' : 's'}. Come back tomorrow for the next batch.`;
  card.appendChild(p);
  const controls = document.createElement('div');
  controls.className = 'controls';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn';
  btn.textContent = 'Show again (reset)';
  btn.addEventListener('click', onReset);
  controls.appendChild(btn);
  card.appendChild(controls);
  stage.appendChild(card);
}

function applyGrade(cardSrs, grade) {
  const now = Date.now();
  let box = cardSrs.box || 1;
  if (grade === 'hard') box = 1;
  else if (grade === 'good') box = Math.min(4, box + 1);
  else if (grade === 'easy') box = Math.min(4, box + 2);
  const days = BOX_INTERVALS_DAYS[box] || 1;
  cardSrs.box = box;
  cardSrs.nextReview = now + days * DAY_MS;
  cardSrs.lastReviewed = now;
  cardSrs.reviews = (cardSrs.reviews || 0) + 1;
}

function ensureSrsShape(srs, cards) {
  const base = srs && typeof srs === 'object' ? srs : {};
  const out = {
    version: 1,
    cards: Array.isArray(base.cards) ? base.cards.slice() : [],
  };
  // Extend / truncate to match card count.
  while (out.cards.length < cards.length) {
    out.cards.push({ box: 1, nextReview: 0, lastReviewed: 0, reviews: 0 });
  }
  if (out.cards.length > cards.length) out.cards.length = cards.length;
  return out;
}

function loadSrs(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSrs(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}
