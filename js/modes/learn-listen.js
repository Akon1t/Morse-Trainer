(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let target = null;
  let streak = 0;
  let locked = false;
  let timer = null;
  let playedDoneAt = 0;
  let roundId = 0;

  function renderHeaderStats() {
    if (!root) return;
    const sEl = root.querySelector('#listenStreak');
    const rEl = root.querySelector('#listenRecentAcc');
    if (sEl) sEl.textContent = String(streak);
    if (rEl) rEl.textContent = MT.ui.kochStatusText();
  }

  function answer(choice) {
    if (locked || !target || !root) return;
    const ch = String(choice || '').toUpperCase().trim();
    if (!/^[A-Z0-9.,?/=]$/.test(ch)) return;
    locked = true;
    const rtMs = playedDoneAt > 0 ? Math.max(0, Math.round(performance.now() - playedDoneAt)) : 0;

    const ok = MT.record('listen', target, ch, { koch: true, rtMs });
    if (ok) streak += 1;
    else streak = 0;
    renderHeaderStats();

    const btns = root.querySelectorAll('.opt-btn');
    btns.forEach(b => {
      b.disabled = true;
      if (b.dataset.char === target) b.classList.add('correct');
      else if (b.dataset.char === ch && !ok) b.classList.add('wrong');
    });

    const input = root.querySelector('#listenTypeInput');
    if (input) input.value = '';

    const fb = root.querySelector('#listenFeedback');
    fb.className = 'quiz-feedback ' + (ok ? 'ok' : 'bad');
    fb.innerHTML = '';
    const rtLabel = rtMs > 0 ? ` · ${(rtMs / 1000).toFixed(1)} с${rtMs > 2000 ? ' (медленно)' : ''}` : '';
    fb.appendChild(document.createTextNode((ok ? `Верно! ${target}` : `Неверно (${ch}): это ${target}`) + rtLabel));
    fb.appendChild(MT.ui.morseVisual(MT.MORSE[target], 'sm'));
    const mnEl = document.createElement('span');
    mnEl.className = 'mnemonic-hint';
    fb.appendChild(mnEl);

    const myRound = ++roundId;
    const isEasy = MT.state.settings.difficulty === 'easy';
    if (MT.state.settings.syllableEcho !== false && (!isEasy || !ok)) {
      MT.ui.playWithSyllables(target, MT.MORSE[target], mnEl, { noise: false }).then(() => {
        if (!root || roundId !== myRound) return;
        timer = setTimeout(() => {
          if (root && roundId === myRound) nextQuestion();
        }, 800);
      });
    } else {
      const mn = MT.mnemonicFor(target);
      if (mn) mnEl.textContent = `♪ ${mn}`;
      timer = setTimeout(() => {
        if (root && roundId === myRound) nextQuestion();
      }, ok ? 850 : 1400);
    }
  }

  function nextQuestion() {
    clearTimeout(timer);
    if (!root) return;
    locked = false;
    playedDoneAt = 0;

    const unlocked = MT.ui.getUnlockedChars();
    target = MT.ui.weightedPick(unlocked, target, 'listen', { boostNew: true });
    const mode = MT.state.ui.listenInput === 'type' ? 'type' : 'choice';

    renderHeaderStats();
    const fb = root.querySelector('#listenFeedback');
    fb.textContent = '';
    fb.className = 'quiz-feedback';

    const area = root.querySelector('#listenAnswerArea');
    area.innerHTML = '';

    if (mode === 'type') {
      const wrap = document.createElement('div');
      wrap.className = 'type-answer-wrap';
      wrap.innerHTML = `
        <input id="listenTypeInput" class="type-answer-input" type="text" maxlength="1"
          autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"
          placeholder="?" aria-label="Введите символ">
        <div class="muted" style="margin-top:8px;">Введите услышанный символ (A–Z, 0–9, .,?/=)</div>
      `;
      area.appendChild(wrap);
      const inp = wrap.querySelector('#listenTypeInput');
      inp.addEventListener('input', () => {
        const val = inp.value.toUpperCase().replace(/[^A-Z0-9.,?/=]/g, '');
        if (val) answer(val[0]);
        else inp.value = '';
      });
      setTimeout(() => { if (inp && root) inp.focus(); }, 20);
    } else {
      const options = MT.ui.buildOptions(target, unlocked);
      const grid = document.createElement('div');
      grid.className = 'options-grid' + (options.length === 2 ? ' two' : '');
      for (const ch of options) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'opt-btn';
        b.textContent = ch;
        b.dataset.char = ch;
        b.addEventListener('click', () => answer(ch));
        grid.appendChild(b);
      }
      area.appendChild(grid);
    }

    const myTarget = target;
    const isIntro = MT.isIntroChar(target);
    const introNum = isIntro ? MT.consumeIntro(target) : 0;
    const showChant = MT.state.settings.difficulty === 'easy' || isIntro;
    const playPromise = showChant
      ? (() => {
          if (isIntro) {
            const tag = document.createElement('span');
            tag.className = 'badge';
            tag.textContent = `Новая буква: ${target} (${introNum}/3)`;
            fb.appendChild(tag);
          }
          const mnEl = document.createElement('span');
          mnEl.className = 'mnemonic-hint';
          fb.appendChild(mnEl);
          return MT.ui.playWithSyllables(target, MT.MORSE[target], mnEl, { noise: true });
        })()
      : MT.audio.playCode(MT.MORSE[target], { noise: true });

    playPromise.then(() => {
      if (root && !locked && target === myTarget) {
        playedDoneAt = performance.now();
      }
    });
  }

  function renderShell() {
    const mode = MT.state.ui.listenInput === 'type' ? 'type' : 'choice';
    const diff = MT.state.settings.difficulty === 'hard' ? 'hard' : 'easy';
    root.innerHTML = `
      <div class="mode-switch" style="margin-bottom:8px;">
        <button type="button" class="mode-switch-btn ${diff === 'easy' ? 'active' : ''}" data-diff="easy">Лёгкий (напевка)</button>
        <button type="button" class="mode-switch-btn ${diff === 'hard' ? 'active' : ''}" data-diff="hard">Сложный (скрыто)</button>
      </div>
      <div class="mode-switch" style="margin-bottom:10px;">
        <button type="button" class="mode-switch-btn ${mode === 'choice' ? 'active' : ''}" data-imode="choice">Варианты</button>
        <button type="button" class="mode-switch-btn ${mode === 'type' ? 'active' : ''}" data-imode="type">Ввод</button>
      </div>
      <div class="quiz-stats">
        <span>Серия: <strong id="listenStreak">${streak}</strong></span>
        <span>Кох (20 посл.): <strong id="listenRecentAcc">${MT.ui.recentAccText()}</strong></span>
      </div>
      <div class="card quiz-stage">
        <div class="muted">Слушайте сигнал и назовите символ</div>
        <div class="row" style="justify-content:center; gap:8px; flex-wrap:wrap;">
          <button class="btn primary" id="listenRepeatBtn" type="button" style="font-size:16px; padding:12px 22px;">
            ▶ Повторить
          </button>
          ${diff === 'hard' ? '<button class="btn small" id="listenHintBtn" type="button">♪ Напевка</button>' : ''}
        </div>
        <div class="quiz-feedback" id="listenFeedback"></div>
      </div>
      <div id="listenAnswerArea"></div>
    `;
    root.querySelectorAll('[data-diff]').forEach(btn => {
      btn.addEventListener('click', () => {
        MT.state.settings.difficulty = btn.dataset.diff;
        MT.save();
        renderShell();
        nextQuestion();
      });
    });
    root.querySelectorAll('[data-imode]').forEach(btn => {
      btn.addEventListener('click', () => {
        MT.state.ui.listenInput = btn.dataset.imode;
        MT.save();
        renderShell();
        nextQuestion();
      });
    });
    root.querySelector('#listenRepeatBtn').addEventListener('click', () => {
      if (!target) return;
      if (MT.state.settings.difficulty === 'easy') {
        const fb = root.querySelector('#listenFeedback');
        fb.className = 'quiz-feedback';
        fb.innerHTML = '';
        const mnEl = document.createElement('span');
        mnEl.className = 'mnemonic-hint';
        fb.appendChild(mnEl);
        MT.ui.playWithSyllables(target, MT.MORSE[target], mnEl, { noise: true });
      } else {
        MT.audio.playCode(MT.MORSE[target], { noise: true });
      }
    });
    const hintBtn = root.querySelector('#listenHintBtn');
    if (hintBtn) {
      hintBtn.addEventListener('click', () => {
        if (!target || locked) return;
        const fb = root.querySelector('#listenFeedback');
        fb.className = 'quiz-feedback';
        fb.innerHTML = '';
        const mnEl = document.createElement('span');
        mnEl.className = 'mnemonic-hint';
        fb.appendChild(mnEl);
        MT.ui.playWithSyllables(target, MT.MORSE[target], mnEl, { noise: false });
      });
    }
  }

  MT.modes.learn_listen = {
    mount(container) {
      root = container;
      renderShell();
      nextQuestion();
    },
    unmount() {
      clearTimeout(timer);
      MT.audio.stop();
      root = null;
    },
    onKey(e, type) {
      if (type !== 'down' || e.repeat || !root) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (target) MT.audio.playCode(MT.MORSE[target], { noise: true });
        return;
      }
      const key = e.key.toUpperCase();
      if (/^[A-Z0-9.,?/=]$/.test(key) && MT.state.ui.listenInput !== 'type') {
        const btn = root.querySelector(`.opt-btn[data-char="${CSS.escape(key)}"]`);
        if (btn && !btn.disabled) btn.click();
      }
    }
  };
})(window.MT = window.MT || {});
