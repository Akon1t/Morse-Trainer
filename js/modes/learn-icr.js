(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let target = null;
  let streak = 0;
  let locked = false;
  let timer = null;
  let rafId = null;
  let startedAt = 0;
  let timeLimitMs = 1200;

  function stopTimer() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearTimeout(timer);
    timer = null;
  }

  function startCountdown() {
    startedAt = performance.now();
    timeLimitMs = MT.state.settings.icrTimeMs || 1200;
    const bar = root ? root.querySelector('#icrBarFill') : null;
    const tick = () => {
      if (!root || locked) return;
      const elapsed = performance.now() - startedAt;
      const remainPct = Math.max(0, 100 - (elapsed / timeLimitMs) * 100);
      if (bar) bar.style.width = remainPct + '%';
      if (elapsed >= timeLimitMs) {
        handleTimeout();
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function handleTimeout() {
    if (locked || !root) return;
    locked = true;
    stopTimer();
    streak = 0;
    MT.record('listen', target, '', { koch: false, rtMs: timeLimitMs });

    root.querySelectorAll('.opt-btn').forEach(b => {
      b.disabled = true;
      if (b.dataset.char === target) b.classList.add('correct');
    });
    const fb = root.querySelector('#icrFeedback');
    fb.className = 'quiz-feedback bad';
    fb.innerHTML = '';
    fb.appendChild(document.createTextNode(`Время вышло: это ${target} `));
    fb.appendChild(MT.ui.morseVisual(MT.MORSE[target], 'sm'));
    root.querySelector('#icrStreak').textContent = '0';

    timer = setTimeout(() => { if (root) nextQuestion(); }, 1100);
  }

  function answer(choice) {
    if (locked || !target || !root) return;
    locked = true;
    const rtMs = startedAt > 0 ? Math.max(0, Math.round(performance.now() - startedAt)) : 0;
    stopTimer();

    const ok = MT.record('listen', target, choice, { koch: false, rtMs });
    if (ok) {
      streak += 1;
      if (streak > (MT.state.records.icrStreak || 0)) {
        MT.state.records.icrStreak = streak;
        MT.save();
        MT.checkAchievements();
      }
    } else {
      streak = 0;
    }

    root.querySelector('#icrStreak').textContent = String(streak);
    root.querySelector('#icrBest').textContent = String(MT.state.records.icrStreak || 0);
    root.querySelectorAll('.opt-btn').forEach(b => {
      b.disabled = true;
      if (b.dataset.char === target) b.classList.add('correct');
      else if (b.dataset.char === choice && !ok) b.classList.add('wrong');
    });

    const fb = root.querySelector('#icrFeedback');
    fb.className = 'quiz-feedback ' + (ok ? 'ok' : 'bad');
    fb.innerHTML = '';
    const rtText = rtMs > 0 ? ` (${(rtMs / 1000).toFixed(2)} с)` : '';
    fb.appendChild(document.createTextNode(ok ? `Верно! ${target}${rtText}` : `Неверно: это ${target}`));
    if (!ok) fb.appendChild(MT.ui.morseVisual(MT.MORSE[target], 'sm'));

    timer = setTimeout(() => { if (root) nextQuestion(); }, ok ? 500 : 1100);
  }

  function nextQuestion() {
    stopTimer();
    if (!root) return;
    locked = false;
    startedAt = 0;

    const unlocked = MT.ui.getUnlockedChars();
    target = MT.ui.weightedPick(unlocked, target, 'listen', { boostNew: true });
    const options = MT.ui.buildOptions(target, unlocked);

    const bar = root.querySelector('#icrBarFill');
    if (bar) bar.style.width = '100%';
    const fb = root.querySelector('#icrFeedback');
    fb.textContent = '';
    fb.className = 'quiz-feedback';

    const grid = root.querySelector('#icrOptions');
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

    const myTarget = target;
    const isIntro = MT.isIntroChar(target);
    const introNum = isIntro ? MT.consumeIntro(target) : 0;
    const playPromise = isIntro
      ? (() => {
          const tag = document.createElement('span');
          tag.className = 'badge';
          tag.textContent = `Новая буква: ${target} (${introNum}/3)`;
          fb.appendChild(tag);
          const mnEl = document.createElement('span');
          mnEl.className = 'mnemonic-hint';
          fb.appendChild(mnEl);
          return MT.ui.playWithSyllables(target, MT.MORSE[target], mnEl, { noise: true });
        })()
      : MT.audio.playCode(MT.MORSE[target], { noise: true });

    playPromise.then(() => {
      if (root && !locked && target === myTarget) {
        startCountdown();
      }
    });
  }

  function render() {
    if (!root) return;
    const limit = MT.state.settings.icrTimeMs || 1200;
    root.innerHTML = `
      <div class="quiz-stats">
        <span>Серия: <strong id="icrStreak">${streak}</strong> (рекорд: <strong id="icrBest">${MT.state.records.icrStreak || 0}</strong>)</span>
        <label class="inline-select">
          <select id="icrLimit">
            ${[800, 1200, 1600, 2000].map(ms => `<option value="${ms}" ${limit === ms ? 'selected' : ''}>${(ms / 1000).toFixed(1)} с</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="card quiz-stage">
        <div class="muted">Мгновенное узнавание: ответьте до конца таймера</div>
        <div class="icr-bar"><div class="icr-bar-fill" id="icrBarFill" style="width:100%;"></div></div>
        <button class="btn primary small" id="icrRepeatBtn" type="button">▶ Повторить</button>
        <div class="quiz-feedback" id="icrFeedback"></div>
      </div>
      <div class="options-grid" id="icrOptions"></div>
    `;
    root.querySelector('#icrLimit').addEventListener('change', (e) => {
      MT.state.settings.icrTimeMs = Number(e.target.value);
      MT.save();
    });
    root.querySelector('#icrRepeatBtn').addEventListener('click', () => {
      if (target && !locked) {
        stopTimer();
        MT.audio.playCode(MT.MORSE[target], { noise: true }).then(() => {
          if (root && !locked) startCountdown();
        });
      }
    });
    nextQuestion();
  }

  MT.modes.learn_icr = {
    mount(container) {
      root = container;
      render();
    },
    unmount() {
      stopTimer();
      MT.audio.stop();
      root = null;
    },
    onKey(e, type) {
      if (type !== 'down' || e.repeat || !root) return;
      const key = e.key.toUpperCase();
      if (/^[A-Z0-9.,?/=]$/.test(key)) {
        const btn = root.querySelector(`.opt-btn[data-char="${CSS.escape(key)}"]`);
        if (btn && !btn.disabled) btn.click();
      }
    }
  };
})(window.MT = window.MT || {});
