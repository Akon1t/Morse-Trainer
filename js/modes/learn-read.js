(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let target = null;
  let streak = 0;
  let locked = false;
  let timer = null;

  function answer(choice) {
    if (locked || !target || !root) return;
    locked = true;
    const ok = MT.record('read', target, choice, { koch: false });
    if (ok) streak += 1;
    else streak = 0;

    root.querySelector('#readStreak').textContent = String(streak);
    root.querySelectorAll('.opt-btn').forEach(b => {
      b.disabled = true;
      if (b.dataset.char === target) b.classList.add('correct');
      else if (b.dataset.char === choice && !ok) b.classList.add('wrong');
    });

    const fb = root.querySelector('#readFeedback');
    fb.className = 'quiz-feedback ' + (ok ? 'ok' : 'bad');
    fb.textContent = ok ? `Верно! ${target}` : `Неверно: это ${target}`;

    timer = setTimeout(() => {
      if (root) nextQuestion();
    }, ok ? 800 : 1200);
  }

  function nextQuestion() {
    clearTimeout(timer);
    if (!root) return;
    locked = false;

    const unlocked = MT.ui.getUnlockedChars();
    target = MT.ui.weightedPick(unlocked, target, 'read');
    const options = MT.ui.buildOptions(target, unlocked);

    root.querySelector('#readStreak').textContent = String(streak);
    const prompt = root.querySelector('#readPrompt');
    prompt.innerHTML = '';
    prompt.appendChild(MT.ui.morseVisual(MT.MORSE[target], 'lg'));

    const fb = root.querySelector('#readFeedback');
    fb.textContent = '';
    fb.className = 'quiz-feedback';

    const grid = root.querySelector('#readOptions');
    grid.className = 'options-grid' + (options.length === 2 ? ' two' : '');
    grid.innerHTML = '';
    for (const ch of options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn';
      b.textContent = ch;
      b.dataset.char = ch;
      b.addEventListener('click', () => answer(ch));
      grid.appendChild(b);
    }
  }

  MT.modes.learn_read = {
    mount(container) {
      root = container;
      root.innerHTML = `
        <div class="quiz-stats">
          <span>Серия: <strong id="readStreak">${streak}</strong></span>
          <span class="muted">Чтение не влияет на открытие символов</span>
        </div>
        <div class="card quiz-stage">
          <div class="muted">Какой это символ?</div>
          <div id="readPrompt" style="color:var(--accent); padding:10px 0;"></div>
          <div class="quiz-feedback" id="readFeedback"></div>
        </div>
        <div class="options-grid" id="readOptions"></div>
      `;
      nextQuestion();
    },
    unmount() {
      clearTimeout(timer);
      root = null;
    },
    onKey(e, type) {
      if (type !== 'down' || e.repeat || !root) return;
      const key = e.key.toUpperCase();
      if (/^[A-Z0-9]$/.test(key)) {
        const btn = root.querySelector(`.opt-btn[data-char="${key}"]`);
        if (btn && !btn.disabled) btn.click();
      }
    }
  };
})(window.MT = window.MT || {});
