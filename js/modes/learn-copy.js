(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let groups = [];

  function generateGroups() {
    const unlocked = MT.ui.getUnlockedChars();
    const size = MT.state.settings.copyGroupSize;
    const count = MT.state.settings.copyGroupCount;
    const out = [];
    for (let g = 0; g < count; g++) {
      let s = '';
      for (let i = 0; i < size; i++) {
        s += MT.ui.weightedPick(unlocked, null, 'listen', { boostNew: true });
      }
      out.push(s);
    }
    return out;
  }

  function playCurrent() {
    if (!groups.length) return;
    MT.audio.playText(groups.join(' '), { noise: true });
  }

  function startNew() {
    groups = generateGroups();
    if (!root) return;
    const input = root.querySelector('#copyInput');
    const res = root.querySelector('#copyResult');
    if (input) {
      input.value = '';
      input.focus();
    }
    if (res) res.innerHTML = '';
    playCurrent();
  }

  function check() {
    if (!groups.length || !root) return;
    const input = root.querySelector('#copyInput');
    const res = root.querySelector('#copyResult');
    const aligned = MT.alignGroups(groups, input.value);

    let total = 0;
    let right = 0;
    res.innerHTML = '';

    const groupsWrap = document.createElement('div');
    groupsWrap.className = 'diff-groups';

    for (const grp of aligned) {
      const gEl = document.createElement('div');
      gEl.className = 'diff-group';
      for (const cell of grp) {
        total += 1;
        if (cell.ok) right += 1;
        MT.record('listen', cell.expected, cell.got || '', { koch: true });

        const cEl = document.createElement('span');
        cEl.className = 'diff-cell ' + (cell.ok ? 'ok' : 'bad');
        const top = document.createElement('span');
        top.className = 'diff-exp';
        top.textContent = cell.expected;
        cEl.appendChild(top);
        if (!cell.ok) {
          const bot = document.createElement('span');
          bot.className = 'diff-got';
          bot.textContent = cell.got || '_';
          cEl.appendChild(bot);
        }
        gEl.appendChild(cEl);
      }
      groupsWrap.appendChild(gEl);
    }

    const pct = total > 0 ? Math.round((right / total) * 100) : 0;
    const summary = document.createElement('div');
    summary.className = 'diff-summary ' + (pct >= 90 ? 'ok' : pct >= 70 ? 'mid' : 'bad');
    summary.textContent = `Точность: ${pct}% (${right} из ${total})`;
    res.appendChild(summary);
    res.appendChild(groupsWrap);

    if (pct >= 90) {
      if (MT.state.settings.wpm > MT.state.records.copyWpm) {
        MT.state.records.copyWpm = MT.state.settings.wpm;
        MT.save();
        MT.checkAchievements();
        MT.ui.toast(`Новый рекорд приёма: ${MT.state.settings.wpm} WPM`);
      }
      MT.maybeAutoSpeed();
    }
  }

  MT.modes.learn_copy = {
    mount(container) {
      root = container;
      const size = MT.state.settings.copyGroupSize;
      const count = MT.state.settings.copyGroupCount;
      root.innerHTML = `
        <div class="card">
          <div class="row" style="margin-bottom:10px; flex-wrap:wrap; gap:8px;">
            <label class="inline-select">
              <span class="muted">Знаков в группе</span>
              <select id="copySize">
                <option value="3" ${size === 3 ? 'selected' : ''}>3</option>
                <option value="4" ${size === 4 ? 'selected' : ''}>4</option>
                <option value="5" ${size === 5 ? 'selected' : ''}>5</option>
              </select>
            </label>
            <label class="inline-select">
              <span class="muted">Групп</span>
              <select id="copyCount">
                <option value="3" ${count === 3 ? 'selected' : ''}>3</option>
                <option value="5" ${count === 5 ? 'selected' : ''}>5</option>
                <option value="10" ${count === 10 ? 'selected' : ''}>10</option>
              </select>
            </label>
          </div>
          <div class="row" style="flex-wrap:wrap; gap:8px; justify-content:center;">
            <button type="button" class="btn primary" id="copyStartBtn">▶ Начать</button>
            <button type="button" class="btn small" id="copyRepeatBtn">Повторить</button>
            <button type="button" class="btn small" id="copyNewBtn">Новые группы</button>
          </div>
        </div>
        <div class="card">
          <div class="muted" style="margin-bottom:6px;">Записывайте группы через пробел:</div>
          <textarea id="copyInput" class="text-area" rows="2"
            autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"
            placeholder="Например: KMRMU ENRKM"></textarea>
          <div style="margin-top:10px; display:flex; justify-content:flex-end;">
            <button type="button" class="btn primary small" id="copyCheckBtn">Проверить</button>
          </div>
        </div>
        <div id="copyResult"></div>
      `;

      root.querySelector('#copySize').addEventListener('change', (e) => {
        MT.state.settings.copyGroupSize = Number(e.target.value);
        MT.save();
      });
      root.querySelector('#copyCount').addEventListener('change', (e) => {
        MT.state.settings.copyGroupCount = Number(e.target.value);
        MT.save();
      });
      root.querySelector('#copyStartBtn').addEventListener('click', startNew);
      root.querySelector('#copyRepeatBtn').addEventListener('click', playCurrent);
      root.querySelector('#copyNewBtn').addEventListener('click', startNew);
      root.querySelector('#copyCheckBtn').addEventListener('click', check);
    },
    unmount() {
      MT.audio.stop();
      root = null;
    }
  };
})(window.MT = window.MT || {});
