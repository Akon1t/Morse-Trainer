(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  const PHRASES = [
    { code: 'CQ DE R3ABC', meaning: 'общий вызов от R3ABC' },
    { code: 'RST 599', meaning: 'отличная слышимость' },
    { code: 'NAME MAX', meaning: 'имя MAX' },
    { code: 'QTH MOSCOW', meaning: 'местоположение: Москва' },
    { code: 'TNX QSO 73', meaning: 'спасибо за связь, наилучшие пожелания' },
    { code: 'UR RST 589', meaning: 'ваш рапорт 589' },
    { code: 'WX SUNNY', meaning: 'погода солнечная' },
    { code: 'ANT DIPOLE', meaning: 'антенна диполь' },
    { code: 'RIG IC7300', meaning: 'аппаратура IC-7300' },
    { code: 'PSE QRS', meaning: 'пожалуйста, передавайте медленнее' },
    { code: 'GM OM 73', meaning: 'доброе утро, друг, 73' },
    { code: 'QSL UR INFO', meaning: 'подтверждаю вашу информацию' }
  ];

  let root = null;
  let category = 'words'; // 'words' | 'qcodes' | 'phrases'
  let current = null;
  let revealed = false;

  function pick() {
    if (category === 'words') {
      const w = MT.WORDS[Math.floor(Math.random() * MT.WORDS.length)];
      return { code: w, meaning: '' };
    }
    if (category === 'qcodes') {
      const q = MT.QCODES[Math.floor(Math.random() * MT.QCODES.length)];
      return { code: q.code, meaning: q.meaning };
    }
    return PHRASES[Math.floor(Math.random() * PHRASES.length)];
  }

  function nextItem() {
    if (!root) return;
    current = pick();
    revealed = false;
    const ans = root.querySelector('#hcAnswer');
    const grade = root.querySelector('#hcGradeRow');
    const showBtn = root.querySelector('#hcShowBtn');
    if (ans) ans.innerHTML = '<div class="muted" style="font-size:28px; font-weight:800;">? ? ?</div>';
    if (grade) grade.classList.add('hidden');
    if (showBtn) showBtn.classList.remove('hidden');
    MT.audio.playText(current.code, { noise: true });
  }

  function reveal() {
    if (!root || !current || revealed) return;
    revealed = true;
    const ans = root.querySelector('#hcAnswer');
    ans.innerHTML = `
      <div style="font-size:26px; font-weight:800; color:var(--accent);">${current.code}</div>
      ${current.meaning ? `<div class="muted" style="margin-top:4px;">${current.meaning}</div>` : ''}
    `;
    root.querySelector('#hcShowBtn').classList.add('hidden');
    root.querySelector('#hcGradeRow').classList.remove('hidden');
  }

  function grade(ok) {
    const today = MT.dateKey(new Date());
    if (!MT.state.daily[today]) MT.state.daily[today] = { sec: 0, r: 0, w: 0 };
    if (ok) MT.state.daily[today].r += 1;
    else MT.state.daily[today].w += 1;
    MT.touchActivity();
    MT.checkAchievements();
    nextItem();
  }

  function render() {
    if (!root) return;
    root.innerHTML = `
      <div class="chips-row">
        <button type="button" class="chip-btn ${category === 'words' ? 'active' : ''}" data-cat="words">Слова</button>
        <button type="button" class="chip-btn ${category === 'qcodes' ? 'active' : ''}" data-cat="qcodes">Q-коды</button>
        <button type="button" class="chip-btn ${category === 'phrases' ? 'active' : ''}" data-cat="phrases">Фразы</button>
      </div>
      <div class="card quiz-stage">
        <div class="muted">Приём в уме: слушайте, не записывайте, потом проверьте себя</div>
        <div id="hcAnswer" style="padding:10px 0;"></div>
        <div class="row" style="justify-content:center; flex-wrap:wrap; gap:8px;">
          <button type="button" class="btn primary" id="hcPlayBtn">▶ Слушать</button>
          <button type="button" class="btn" id="hcShowBtn">Показать ответ</button>
        </div>
        <div class="row hidden" id="hcGradeRow" style="justify-content:center; gap:10px; margin-top:6px;">
          <button type="button" class="btn" id="hcOkBtn" style="border-color:var(--ok); color:var(--ok);">✓ Узнал</button>
          <button type="button" class="btn" id="hcBadBtn" style="border-color:var(--bad); color:var(--bad);">✗ Не узнал</button>
        </div>
      </div>
    `;
    root.querySelectorAll('.chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        category = btn.dataset.cat;
        render();
      });
    });
    root.querySelector('#hcPlayBtn').addEventListener('click', () => {
      if (current) MT.audio.playText(current.code, { noise: true });
    });
    root.querySelector('#hcShowBtn').addEventListener('click', reveal);
    root.querySelector('#hcOkBtn').addEventListener('click', () => grade(true));
    root.querySelector('#hcBadBtn').addEventListener('click', () => grade(false));

    nextItem();
  }

  MT.modes.learn_headcopy = {
    mount(container) {
      root = container;
      render();
    },
    unmount() {
      MT.audio.stop();
      root = null;
    },
    onKey(e, type) {
      if (type !== 'down' || e.repeat || !root) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (current) MT.audio.playText(current.code, { noise: true });
      }
    }
  };
})(window.MT = window.MT || {});
