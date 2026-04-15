// Quiz renderer: MCQ + fill-blank, scoring, sessionStorage progress.

export async function renderQuiz(ctx) {
  const { stage, data, gistKey, setProgress, setCounter } = ctx;

  const rawItems = Array.isArray(data.items) ? data.items.filter(Boolean) : [];
  if (rawItems.length === 0) {
    stage.innerHTML = '';
    const empty = document.createElement('div');
    empty.className = 'empty-card';
    empty.textContent = 'No questions in this quiz.';
    stage.appendChild(empty);
    return;
  }

  const storageKey = `quiz:${gistKey}`;
  const saved = loadState(storageKey);

  let items = rawItems;
  if (saved && Array.isArray(saved.order) && saved.order.length === rawItems.length) {
    items = saved.order.map(i => rawItems[i]).filter(Boolean);
    if (items.length !== rawItems.length) items = rawItems;
  } else if (data.shuffle) {
    const order = shuffleIndices(rawItems.length);
    items = order.map(i => rawItems[i]);
    saveState(storageKey, { order, index: 0, answers: [] });
  } else {
    saveState(storageKey, { order: items.map((_, i) => i), index: 0, answers: [] });
  }

  const state = loadState(storageKey) || { order: items.map((_, i) => i), index: 0, answers: [] };
  let index = Math.min(state.index || 0, items.length);
  const answers = Array.isArray(state.answers) ? state.answers.slice() : [];

  function persist() {
    saveState(storageKey, {
      order: state.order,
      index,
      answers,
    });
  }

  function renderCurrent() {
    if (index >= items.length) {
      renderSummary();
      return;
    }
    setProgress(index / items.length);
    setCounter(`Question ${index + 1} / ${items.length}`);

    const item = items[index];
    stage.innerHTML = '';

    const card = document.createElement('section');
    card.className = 'item-card';

    const q = document.createElement('p');
    q.className = 'question';
    q.textContent = item.q || '(no question text)';
    card.appendChild(q);

    if (item.type === 'mcq') {
      renderMCQ(card, item);
    } else if (item.type === 'fill-blank') {
      renderFillBlank(card, item);
    } else {
      const note = document.createElement('p');
      note.className = 'muted';
      note.textContent = `Unknown question type: ${item.type}`;
      card.appendChild(note);
      appendNext(card, true);
    }

    stage.appendChild(card);

    const hint = document.createElement('p');
    hint.className = 'kbd-hint';
    if (item.type === 'mcq') {
      hint.innerHTML = 'Shortcuts: <kbd>1</kbd>-<kbd>4</kbd> to select, <kbd>Space</kbd> for next';
    } else {
      hint.innerHTML = 'Shortcuts: <kbd>Enter</kbd> to check, <kbd>Space</kbd> for next';
    }
    stage.appendChild(hint);
  }

  function renderMCQ(card, item) {
    const options = Array.isArray(item.options) ? item.options : [];
    const correctIdx = typeof item.correct === 'number' ? item.correct : -1;

    const list = document.createElement('div');
    list.className = 'options';
    list.setAttribute('role', 'radiogroup');

    const buttons = [];

    options.forEach((opt, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'option';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      const idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = String(i + 1);
      const label = document.createElement('span');
      label.textContent = String(opt);
      b.appendChild(idx);
      b.appendChild(label);
      b.addEventListener('click', () => selectMCQ(i));
      list.appendChild(b);
      buttons.push(b);
    });

    card.appendChild(list);

    let answered = false;
    function selectMCQ(i) {
      if (answered) return;
      answered = true;
      const isCorrect = i === correctIdx;
      buttons.forEach((b, j) => {
        b.setAttribute('disabled', 'true');
        b.setAttribute('aria-checked', j === i ? 'true' : 'false');
        if (j === correctIdx) b.classList.add('correct');
        if (j === i && !isCorrect) b.classList.add('wrong');
      });
      answers[index] = { type: 'mcq', choice: i, correct: isCorrect };
      showFeedback(card, isCorrect, item.explanation);
      appendNext(card);
      persist();
    }

    // Keyboard shortcuts for MCQ handled at document level via currentHandlers.
    currentKeyHandler = (e) => {
      if (answered) {
        if (e.code === 'Space' || e.key === ' ') {
          e.preventDefault();
          advance();
        }
        return;
      }
      const n = parseInt(e.key, 10);
      if (!isNaN(n) && n >= 1 && n <= options.length) {
        e.preventDefault();
        selectMCQ(n - 1);
      }
    };
  }

  function renderFillBlank(card, item) {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'fill-input';
    input.setAttribute('aria-label', 'Your answer');
    input.autocomplete = 'off';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    card.appendChild(input);

    const controls = document.createElement('div');
    controls.className = 'controls';
    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'btn primary';
    checkBtn.textContent = 'Check';
    controls.appendChild(checkBtn);
    card.appendChild(controls);

    let answered = false;

    function check() {
      if (answered) return;
      answered = true;
      const given = normalize(input.value);
      const accepts = [];
      if (item.answer) accepts.push(item.answer);
      if (Array.isArray(item.accept)) accepts.push(...item.accept);
      const isCorrect = accepts.some(a => normalize(String(a)) === given);
      input.disabled = true;
      checkBtn.disabled = true;
      answers[index] = { type: 'fill-blank', given: input.value, correct: isCorrect };
      showFeedback(card, isCorrect, item.explanation, accepts[0]);
      appendNext(card);
      persist();
    }

    checkBtn.addEventListener('click', check);

    currentKeyHandler = (e) => {
      if (answered) {
        if (e.code === 'Space' || e.key === ' ') {
          if (document.activeElement !== input) {
            e.preventDefault();
            advance();
          }
        }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
      }
    };

    setTimeout(() => input.focus(), 0);
  }

  function showFeedback(card, isCorrect, explanation, canonicalAnswer) {
    const fb = document.createElement('div');
    fb.className = 'feedback ' + (isCorrect ? 'ok' : 'bad');
    const h = document.createElement('h3');
    h.textContent = isCorrect ? '✓ Correct' : '✗ Not quite';
    fb.appendChild(h);
    if (!isCorrect && canonicalAnswer) {
      const a = document.createElement('p');
      a.innerHTML = '<strong>Answer:</strong> ' + escapeHtml(canonicalAnswer);
      fb.appendChild(a);
    }
    if (explanation) {
      const p = document.createElement('p');
      p.textContent = explanation;
      fb.appendChild(p);
    }
    card.appendChild(fb);
  }

  function appendNext(card, immediate) {
    let controls = card.querySelector('.controls');
    if (!controls) {
      controls = document.createElement('div');
      controls.className = 'controls';
      card.appendChild(controls);
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn primary';
    btn.textContent = index + 1 >= items.length ? 'See summary' : 'Next →';
    btn.addEventListener('click', advance);
    controls.appendChild(btn);
    if (immediate) btn.focus();
    else setTimeout(() => btn.focus(), 0);
  }

  function advance() {
    index += 1;
    persist();
    renderCurrent();
  }

  function renderSummary() {
    setProgress(1);
    setCounter(`Finished · ${items.length} / ${items.length}`);
    stage.innerHTML = '';
    const correctCount = answers.filter(a => a && a.correct).length;
    const pct = items.length ? Math.round(100 * correctCount / items.length) : 0;

    const card = document.createElement('section');
    card.className = 'item-card summary';

    const h = document.createElement('h2');
    h.textContent = 'Summary';
    card.appendChild(h);

    const score = document.createElement('p');
    score.className = 'score';
    score.textContent = `${correctCount} / ${items.length}  ·  ${pct}%`;
    card.appendChild(score);

    const wrongs = items
      .map((it, i) => ({ it, i, ans: answers[i] }))
      .filter(x => !x.ans || !x.ans.correct);

    if (wrongs.length) {
      const sub = document.createElement('h3');
      sub.textContent = 'Review';
      card.appendChild(sub);
      const ul = document.createElement('ul');
      wrongs.forEach(({ it }) => {
        const li = document.createElement('li');
        li.textContent = it.q || '(unknown)';
        ul.appendChild(li);
      });
      card.appendChild(ul);
    } else {
      const p = document.createElement('p');
      p.textContent = 'All correct. ';
      card.appendChild(p);
    }

    const controls = document.createElement('div');
    controls.className = 'controls';
    const restart = document.createElement('button');
    restart.type = 'button';
    restart.className = 'btn primary';
    restart.textContent = 'Restart';
    restart.addEventListener('click', () => {
      sessionStorage.removeItem(storageKey);
      window.location.reload();
    });
    controls.appendChild(restart);
    card.appendChild(controls);

    stage.appendChild(card);
    currentKeyHandler = null;
  }

  let currentKeyHandler = null;
  document.addEventListener('keydown', (e) => {
    if (currentKeyHandler) currentKeyHandler(e);
  });

  renderCurrent();
}

function normalize(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

function shuffleIndices(n) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function loadState(key) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveState(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}
