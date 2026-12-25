(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let category = 'words'; // 'words' | 'calls' | 'qcodes'
  let onlyUnlocked = false;
  let current = null; // { code, meaning? }

  function pickItem() {
    const unlockedSet = new Set(MT.ui.getUnlockedChars());
    const fits = (str) => !onlyUnlocked || str.split('').every(ch => unlockedSet.has(ch));

    if (category === 'words') {
      const pool = MT.WORDS.filter(fits);
      if (pool.length < 3) return null;
      const word = pool[Math.floor(Math.random() * pool.length)];
      return { code: word, meaning: '' };
    }
    if (category === 'qcodes') {
      const pool = MT.QCODES.filter(q => fits(q.code));
      if (pool.length < 3) return null;
      const item = pool[Math.floor(Math.random() * pool.length)];
      return { code: item.code, meaning: item.meaning };
    }
    if (category === 'prosigns') {
      const item = MT.PROSIGNS[Math.floor(Math.random() * MT.PROSIGNS.length)];
      return { code: item.code, morse: item.morse, meaning: item.meaning };
    }
    // callsigns
    if (onlyUnlocked && unlockedSet.size < 4) return null;
    for (let attempt = 0; attempt < 200; attempt++) {
      const cs = MT.makeCallsign();
      if (fits(cs)) return { code: cs, meaning: 'позывной' };
    }
    return null;
  }

  function showAnswerBlock(isReveal) {
    if (!root || !current) return;
    const fb = root.querySelector('#wordsFeedback');
    const enc = MT.encodeText(current.code);
    fb.className = 'card word-answer';
    fb.innerHTML = '';
    const title = document.createElement('div');
    title.style.fontWeight = '800';
    title.style.fontSize = '20px';
    title.textContent = current.code;
    fb.appendChild(title);

    const codeRow = document.createElement('div');
    codeRow.className = 'muted';
    codeRow.style.marginTop = '4px';
    codeRow.textContent = enc.morse;
    fb.appendChild(codeRow);

    if (current.meaning) {
      const m = document.createElement('div');
      m.style.marginTop = '4px';
      m.style.color = 'var(--accent)';
      m.textContent = current.meaning;
      fb.appendChild(m);
    }
    if (isReveal) {
      const note = document.createElement('div');
      note.className = 'muted';
      note.style.marginTop = '6px';
      note.textContent = 'Ответ показан';
      fb.appendChild(note);
    }
  }

  function check() {
    if (!root || !current) return;
    const inp = root.querySelector('#wordsInput');
    const got = inp.value.toUpperCase().replace(/\s+/g, '');
    const exp = current.code.toUpperCase();
    let right = 0;
    for (let i = 0; i < exp.length; i++) {
      const ok = MT.record('listen', exp[i], got[i] || '', { koch: false });
      if (ok) right += 1;
    }
    showAnswerBlock(false);
    const fb = root.querySelector('#wordsFeedback');
    const badge = document.createElement('div');
    const allOk = got === exp;
    badge.style.marginTop = '6px';
    badge.style.fontWeight = '700';
    badge.style.color = allOk ? 'var(--ok)' : 'var(--bad)';
    badge.textContent = allOk ? 'Верно!' : `Совпало: ${right} из ${exp.length} (введено: ${got || '—'})`;
    fb.appendChild(badge);
  }

  function nextItem() {
    if (!root) return;
    current = pickItem();
    const warn = root.querySelector('#wordsWarn');
    const stage = root.querySelector('#wordsStage');
    const fb = root.querySelector('#wordsFeedback');
    const inp = root.querySelector('#wordsInput');
    fb.innerHTML = '';
    fb.className = '';
    inp.value = '';

    if (!current) {
      warn.style.display = 'block';
      stage.style.opacity = '0.45';
      return;
    }
    warn.style.display = 'none';
    stage.style.opacity = '1';
    if (current.morse) MT.audio.playCode(current.morse, { noise: true });
    else MT.audio.playText(current.code, { noise: true });
    inp.focus();
  }

  function render() {
    if (!root) return;
    root.innerHTML = `
      <div class="chips-row">
        <button type="button" class="chip-btn ${category === 'words' ? 'active' : ''}" data-cat="words">Слова</button>
        <button type="button" class="chip-btn ${category === 'calls' ? 'active' : ''}" data-cat="calls">Позывные</button>
        <button type="button" class="chip-btn ${category === 'qcodes' ? 'active' : ''}" data-cat="qcodes">Q-коды</button>
        <button type="button" class="chip-btn ${category === 'prosigns' ? 'active' : ''}" data-cat="prosigns">Служебные</button>
      </div>
      <label class="toggle-row card" style="padding:10px 14px; margin-bottom:10px;">
        <span>Только открытые символы</span>
        <input type="checkbox" id="wordsOnlyOpen" ${onlyUnlocked ? 'checked' : ''}>
      </label>
      <div class="card" id="wordsWarn" style="display:none; color:var(--warn);">
        Мало открытых символов — снимите фильтр
      </div>
      <div class="card" id="wordsStage">
        <div class="row" style="justify-content:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
          <button type="button" class="btn primary" id="wordsRepeatBtn">▶ Повторить</button>
          <button type="button" class="btn small" id="wordsShowBtn">Показать</button>
          <button type="button" class="btn small" id="wordsNextBtn">Далее →</button>
        </div>
        <input type="text" id="wordsInput" class="text-input"
          autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"
          placeholder="Введите услышанное...">
        <div style="margin-top:10px; display:flex; justify-content:flex-end;">
          <button type="button" class="btn primary small" id="wordsCheckBtn">Проверить</button>
        </div>
      </div>
      <div id="wordsFeedback"></div>
    `;

    root.querySelectorAll('.chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        category = btn.dataset.cat;
        render();
      });
    });
    root.querySelector('#wordsOnlyOpen').addEventListener('change', (e) => {
      onlyUnlocked = e.target.checked;
      nextItem();
    });
    root.querySelector('#wordsRepeatBtn').addEventListener('click', () => {
      if (!current) return;
      if (current.morse) MT.audio.playCode(current.morse, { noise: true });
      else MT.audio.playText(current.code, { noise: true });
    });
    root.querySelector('#wordsShowBtn').addEventListener('click', () => showAnswerBlock(true));
    root.querySelector('#wordsNextBtn').addEventListener('click', nextItem);
    root.querySelector('#wordsCheckBtn').addEventListener('click', check);
    root.querySelector('#wordsInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
      }
    });

    nextItem();
  }

  MT.modes.learn_words = {
    mount(container) {
      root = container;
      render();
    },
    unmount() {
      MT.audio.stop();
      root = null;
    }
  };
})(window.MT = window.MT || {});
