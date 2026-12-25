(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let customGroup = null;
  let activeGroup = null;
  let target = null;
  let locked = false;
  let comparing = false;
  let timer = null;
  let roundId = 0;

  function groupsList() {
    const base = MT.CONFUSABLE_GROUPS.slice();
    if (customGroup && customGroup.length >= 2) {
      return [customGroup, ...base];
    }
    return base;
  }

  function delay(ms) {
    return new Promise(r => { timer = setTimeout(r, ms); });
  }

  async function compareAll() {
    if (comparing || !activeGroup || !root) return;
    comparing = true;
    const btn = root.querySelector('#confCompareBtn');
    if (btn) btn.disabled = true;

    for (const ch of activeGroup) {
      if (!root || !comparing) break;
      const opt = root.querySelector(`.opt-btn[data-char="${ch}"]`);
      if (opt) opt.classList.add('highlight');
      await MT.audio.playCode(MT.MORSE[ch], { noise: false });
      if (opt) opt.classList.remove('highlight');
      if (!root || !comparing) break;
      await delay(400);
    }

    comparing = false;
    if (btn && root) btn.disabled = false;
  }

  function nextQuestion() {
    clearTimeout(timer);
    if (!root || !activeGroup) return;
    locked = false;
    target = MT.ui.weightedPick(activeGroup, target, 'listen');
    const fb = root.querySelector('#confFeedback');
    fb.textContent = '';
    fb.className = 'quiz-feedback';

    const grid = root.querySelector('#confOptions');
    grid.className = 'options-grid' + (activeGroup.length <= 2 ? ' two' : '');
    grid.innerHTML = '';
    const audioOnly = Boolean(MT.state.settings.audioOnly);
    for (const ch of activeGroup) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn';
      b.dataset.char = ch;
      b.innerHTML = `<div>${ch}</div>`;
      if (!audioOnly) {
        b.appendChild(MT.ui.morseVisual(MT.MORSE[ch], 'sm'));
      }
      b.addEventListener('click', () => answer(ch));
      grid.appendChild(b);
    }

    const isIntro = MT.isIntroChar(target);
    const introNum = isIntro ? MT.consumeIntro(target) : 0;
    if (MT.state.settings.difficulty === 'easy' || isIntro) {
      if (isIntro) {
        const tag = document.createElement('span');
        tag.className = 'badge';
        tag.textContent = `Новая буква: ${target} (${introNum}/3)`;
        fb.appendChild(tag);
      }
      const mnEl = document.createElement('span');
      mnEl.className = 'mnemonic-hint';
      fb.appendChild(mnEl);
      MT.ui.playWithSyllables(target, MT.MORSE[target], mnEl, { noise: true });
    } else {
      MT.audio.playCode(MT.MORSE[target], { noise: true });
    }
  }

  function answer(choice) {
    if (locked || !target || !root) return;
    comparing = false;
    locked = true;
    const ok = MT.record('listen', target, choice, { koch: false });

    root.querySelectorAll('.opt-btn').forEach(b => {
      b.disabled = true;
      if (b.dataset.char === target) b.classList.add('correct');
      else if (b.dataset.char === choice && !ok) b.classList.add('wrong');
    });

    const fb = root.querySelector('#confFeedback');
    fb.className = 'quiz-feedback ' + (ok ? 'ok' : 'bad');
    fb.innerHTML = '';
    fb.appendChild(document.createTextNode(ok ? `Верно! ${target}` : `Неверно: это ${target}`));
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

  function render() {
    if (!root) return;
    const list = groupsList();
    if (!activeGroup) activeGroup = list[0];

    root.innerHTML = `
      <div class="chips-row" id="confChips">
        ${list.map((g, idx) => `<button type="button" class="chip-btn ${g.join('') === activeGroup.join('') ? 'active' : ''}" data-idx="${idx}">${g.join(' / ')}</button>`).join('')}
      </div>
      <div class="card quiz-stage">
        <div class="muted">Различайте похожие символы: <strong>${activeGroup.join(' · ')}</strong></div>
        <div class="row" style="justify-content:center; flex-wrap:wrap; gap:8px;">
          <button type="button" class="btn primary" id="confRepeatBtn">▶ Повторить</button>
          <button type="button" class="btn small" id="confCompareBtn">Сравнить все</button>
        </div>
        <div class="quiz-feedback" id="confFeedback"></div>
      </div>
      <div class="options-grid" id="confOptions"></div>
    `;

    root.querySelectorAll('#confChips .chip-btn').forEach(btn => {
      if (btn.classList.contains('active') && btn.scrollIntoView) {
        btn.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' });
      }
      btn.addEventListener('click', () => {
        comparing = false;
        activeGroup = list[Number(btn.dataset.idx)];
        target = null;
        render();
      });
    });
    root.querySelector('#confRepeatBtn').addEventListener('click', () => {
      comparing = false;
      if (target) MT.audio.playCode(MT.MORSE[target], { noise: true });
    });
    root.querySelector('#confCompareBtn').addEventListener('click', compareAll);

    nextQuestion();
  }

  MT.modes.learn_confusables = {
    mount(container, arg) {
      root = container;
      if (Array.isArray(arg) && arg.length >= 2) {
        customGroup = arg.map(c => String(c).toUpperCase()).filter(c => MT.MORSE[c]);
        activeGroup = customGroup.length >= 2 ? customGroup : null;
      } else {
        customGroup = null;
      }
      render();
    },
    unmount() {
      comparing = false;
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
      const btn = root.querySelector(`.opt-btn[data-char="${key}"]`);
      if (btn && !btn.disabled) btn.click();
    }
  };
})(window.MT = window.MT || {});
